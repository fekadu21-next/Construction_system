import prisma from "../../config/prisma.js";
import { pmResourceRequestRepository as repo } from "../../repositories/project-manager/resourceRequestRepository.js";
import { pmMaterialManagementRepository as materialRepo } from "../../repositories/project-manager/materialManagementRepository.js";
import { notificationService } from "../notificationService.js";

const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;

const toNumber = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? round2(parsed) : NaN;
};

const fail = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  throw error;
};

const NUMERIC = (value) => (value === null || value === undefined ? null : round2(value));

const mapRequest = (request) => ({
  id: request.id,
  requestNumber: request.requestNumber,
  projectId: request.projectId,
  projectName: request.projectName || null,
  activityId: request.activityId,
  activityTitle: request.activityTitle || null,
  requestedById: request.requestedById || null,
  requestedByName: request.requestedByName || "Site Engineer",
  reason: request.reason,
  status: request.status,
  reviewNotes: request.reviewNotes || null,
  reviewedAt: request.reviewedAt || null,
  createdAt: request.createdAt,
  items: (request.items || []).map((item) => ({
    id: item.id,
    type: item.type,
    resourceId: item.resourceId || null,
    resourceName: item.resourceName,
    unit: item.unit,
    requestedQuantity: round2(item.requestedQuantity),
    approvedQuantity: NUMERIC(item.approvedQuantity),
    status: item.status,
  })),
});

const itemStatus = (approved, requested) => {
  if (approved <= 0) return "REJECTED";
  if (approved < requested) return "PARTIALLY_APPROVED";
  return "APPROVED";
};


export const pmResourceRequestService = {
  async getActivityRequests(managerId, activityId) {
    const rows = await prisma.$queryRaw`
      SELECT a.id, a."projectId"
      FROM activities a
      JOIN projects p ON p.id = a."projectId"
      WHERE a.id = ${activityId}
        AND p."projectManagerId" = ${managerId}
        AND p."archivedAt" IS NULL
      LIMIT 1
    `;
    if (!rows[0]) fail(403, "Activity not found in your projects");
    const requests = await repo.listForActivity(activityId);
    return requests.map(mapRequest);
  },

  async getPending(managerId) {
    const requests = await repo.listPendingForManager(managerId);
    return requests.map(mapRequest);
  },

  async listAll(managerId, filters = {}) {
    const requests = await repo.listAllForManager(managerId, filters);
    return requests.map(mapRequest);
  },

  async decide(managerId, requestId, { decision, reviewNotes, items } = {}) {
    const verdict = String(decision || "").toUpperCase();
    if (!["APPROVED", "REJECTED"].includes(verdict)) fail(400, "Decision must be APPROVED or REJECTED");

    const request = await repo.findRequest(requestId);
    if (!request) fail(404, "Resource request not found");
    if (request.projectManagerId !== managerId) fail(403, "Request does not belong to your project");
    if (request.requestedById === managerId) fail(403, "You cannot review your own resource request");
    if (request.status !== "PENDING") {
      fail(400, `Request is already ${request.status.toLowerCase().replace(/_/g, " ")}`);
    }

    const note = String(reviewNotes || "").trim();

    if (verdict === "REJECTED") {
      if (note.length < 3) fail(400, "Enter a short reason for rejecting the request");
      await this.applyDecision({
        managerId,
        request,
        status: "REJECTED",
        reviewNotes: note,
        approvals: request.items.map((item) => ({ item, approvedQuantity: 0 })),
      });
      await this.notify({
        request,
        status: "REJECTED",
        note,
        materialItems: [],
        workforceItems: [],
        equipmentItems: [],
      });
      return mapRequest(await repo.findRequest(requestId));
    }

    if (!request.items.length) fail(400, "Request has no items to approve");

    const provided = new Map();
    for (const entry of items || []) {
      if (entry?.id) provided.set(entry.id, entry);
    }

    const approvals = request.items.map((item) => {
      const requested = round2(item.requestedQuantity);
      const override = provided.get(item.id);
      const approvedQuantity = override ? toNumber(override.approvedQuantity) : requested;

      if (!Number.isFinite(approvedQuantity) || approvedQuantity < 0) {
        fail(400, `Approved quantity for "${item.resourceName}" cannot be negative`);
      }
      if (approvedQuantity > requested) {
        fail(400, `Approved quantity for "${item.resourceName}" cannot exceed the requested ${requested} ${item.unit}`);
      }
      if (["WORKFORCE", "EQUIPMENT"].includes(item.type) && !Number.isInteger(approvedQuantity)) {
        fail(400, `Approved quantity for "${item.resourceName}" must be a whole number`);
      }
      return { item, approvedQuantity };
    });

    if (approvals.every((entry) => entry.approvedQuantity <= 0)) {
      fail(400, "Approve at least one item, or reject the request");
    }

    const finalStatus = approvals.some(
      (entry) => entry.approvedQuantity < round2(entry.item.requestedQuantity)
    )
      ? "PARTIALLY_APPROVED"
      : "APPROVED";

    const outcome = await this.applyDecision({
      managerId,
      request,
      status: finalStatus,
      reviewNotes: note,
      approvals,
    });

    const materialItems = approvals.filter(
      (entry) => entry.item.type === "MATERIAL" && entry.approvedQuantity > 0
    );
    const workforceItems = approvals.filter(
      (entry) => entry.item.type === "WORKFORCE" && entry.approvedQuantity > 0
    );
    const equipmentItems = approvals.filter(
      (entry) => entry.item.type === "EQUIPMENT" && entry.approvedQuantity > 0
    );

    await this.notify({
      request,
      status: finalStatus,
      note,
      materialItems,
      workforceItems,
      equipmentItems,
      equipmentRequestNumbers: (outcome?.equipmentRequests || []).map((row) => row.requestNumber),
    });

    return mapRequest(await repo.findRequest(requestId));
  },

  async applyDecision({ managerId, request, status, reviewNotes, approvals }) {
    let createdEquipmentRequests = [];
    await prisma.$transaction(async (tx) => {
      const locked = await repo.lockRequest(request.id, tx);
      if (!locked) fail(404, "Resource request not found");
      if (locked.status !== "PENDING") fail(409, "This request has already been reviewed");

      const materialItems = approvals.filter(
        (entry) => entry.item.type === "MATERIAL" && entry.approvedQuantity > 0
      );

      for (const entry of materialItems) {
        const materialId = entry.item.resourceId;
        if (!materialId) fail(400, `"${entry.item.resourceName}" is not linked to the material catalogue`);

        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`${request.projectId}:${materialId}`}))`;

        const planItem = await materialRepo.findActivePlanItemByMaterial(request.projectId, materialId, tx);
        if (!planItem) {
          fail(400, `"${entry.item.resourceName}" has no line in the project material plan. Add it to the plan first.`);
        }

        const totals = await materialRepo.sumAllocatedForMaterial(request.projectId, materialId, tx);
        const committed = round2(toNumber(totals.allocated) + toNumber(totals.approved));
        if (committed + entry.approvedQuantity > toNumber(planItem.plannedQuantity)) {
          fail(
            400,
            `Approving ${entry.approvedQuantity} ${entry.item.unit} of "${entry.item.resourceName}" exceeds the planned ${toNumber(planItem.plannedQuantity)} ${planItem.unit}. Revise the project plan first.`
          );
        }
      }

      for (const entry of approvals) {
        const requested = round2(entry.item.requestedQuantity);
        const approved = round2(entry.approvedQuantity);
        await repo.updateItem(
          {
            itemId: entry.item.id,
            approvedQuantity: approved,
            status: status === "REJECTED" ? "REJECTED" : itemStatus(approved, requested),
          },
          tx
        );
      }

      let materialRequest = null;
      if (materialItems.length > 0) {
        const prepared = materialItems.map((entry) => ({
          resourceId: entry.item.resourceId,
          resourceName: entry.item.resourceName,
          unit: entry.item.unit,
          requestedQuantity: round2(entry.item.requestedQuantity),
          approvedQuantity: round2(entry.approvedQuantity),
        }));

        materialRequest = await repo.insertMaterialRequest(
          { request, materialItems: prepared, managerId, reviewNotes },
          tx
        );

        for (const item of prepared) {
          await materialRepo.upsertAllocation(
            {
              projectId: request.projectId,
              activityId: request.activityId,
              materialId: item.resourceId,
              plannedQuantity: 0,
              approvedAdditionalQuantity: item.approvedQuantity,
              createdById: managerId,
            },
            tx
          );
        }
      }

      const equipmentItems = approvals.filter(
        (entry) => entry.item.type === "EQUIPMENT" && entry.approvedQuantity > 0
      );

      if (equipmentItems.length > 0) {
        let activityStart = null;
        let activityEnd = null;
        if (request.activityId) {
          try {
            const activityRows = await tx.$queryRaw`SELECT * FROM activities WHERE id = ${request.activityId} LIMIT 1`;
            const activity = activityRows[0] || {};
            activityStart =
              activity.startDate || activity.plannedStartDate || activity.start_date || activity.plannedStart || null;
            activityEnd =
              activity.endDate || activity.plannedEndDate || activity.end_date || activity.plannedEnd || null;
          } catch {
            activityStart = null;
            activityEnd = null;
          }
        }
        const fallbackStart = new Date();
        const fallbackEnd = new Date(Date.now() + 14 * 86400000);
        const startDate = activityStart ? new Date(activityStart) : fallbackStart;
        const endDate = activityEnd ? new Date(activityEnd) : fallbackEnd;

        for (const entry of equipmentItems) {
          const requestNumber = `EQ-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}${Math.floor(10 + Math.random() * 89)}`;
          const created = await tx.equipmentRequest.create({
            data: {
              requestNumber,
              projectId: request.projectId,
              requestedById: request.requestedById,
              equipmentType: entry.item.resourceName,
              equipmentName: entry.item.resourceName,
              quantity: Math.round(entry.approvedQuantity),
              startDate: Number.isNaN(startDate.getTime()) ? fallbackStart : startDate,
              endDate: Number.isNaN(endDate.getTime()) ? fallbackEnd : endDate,
              location: request.activityTitle || null,
              priority: "NORMAL",
              ownershipPreference: "ANY",
              justification: `Resource request ${request.requestNumber}: ${request.reason || ""}`.slice(0, 500),
              relatedActivityId: request.activityId || null,
              relatedActivityName: request.activityTitle || null,
              status: "PM_APPROVED",
              approvalDecision: "APPROVED",
              reviewedById: managerId,
              reviewedAt: new Date(),
              reviewNotes: reviewNotes || null,
              approvalHistory: [
                {
                  decision: "APPROVED_VIA_RESOURCE_REQUEST",
                  sourceRequest: request.requestNumber,
                  requestedQuantity: round2(entry.item.requestedQuantity),
                  approvedQuantity: round2(entry.approvedQuantity),
                  notes: reviewNotes || null,
                  at: new Date().toISOString(),
                  by: managerId,
                },
              ],
            },
            select: { id: true, requestNumber: true },
          });
          createdEquipmentRequests.push(created);
        }
      }

      const workforceItems = approvals.filter(
        (entry) => entry.item.type === "WORKFORCE" && entry.approvedQuantity > 0
      );

      let createdWorkerRequest = null;
      if (workforceItems.length > 0) {
        let activityStart = null;
        let activityEnd = null;
        if (request.activityId) {
          try {
            const activityRows = await tx.$queryRaw`SELECT * FROM activities WHERE id = ${request.activityId} LIMIT 1`;
            const activity = activityRows[0] || {};
            activityStart =
              activity.startDate || activity.plannedStartDate || activity.start_date || activity.plannedStart || null;
            activityEnd =
              activity.endDate || activity.plannedEndDate || activity.end_date || activity.plannedEnd || null;
          } catch {
            activityStart = null;
            activityEnd = null;
          }
        }
        const fallbackStart = new Date();
        const fallbackEnd = new Date(Date.now() + 30 * 86400000);
        const rawStart = activityStart ? new Date(activityStart) : fallbackStart;
        const rawEnd = activityEnd ? new Date(activityEnd) : fallbackEnd;
        const requiredStartDate = Number.isNaN(rawStart.getTime()) ? fallbackStart : rawStart;
        const expectedEndDate = Number.isNaN(rawEnd.getTime()) ? fallbackEnd : rawEnd;

        const wrNumber = `WR-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}${Math.floor(10 + Math.random() * 89)}`;
        const wrStatus = status === "PARTIALLY_APPROVED" ? "PARTIALLY_APPROVED" : "APPROVED";

        createdWorkerRequest = await tx.workerRequest.create({
          data: {
            requestNumber: wrNumber,
            projectId: request.projectId,
            siteEngineerId: request.requestedById,
            requestDate: request.createdAt ? new Date(request.createdAt) : new Date(),
            priority: "NORMAL",
            justification: request.reason || `Approved resource request ${request.requestNumber}`,
            description: request.activityTitle
              ? `Activity: ${request.activityTitle} (Ref: ${request.requestNumber})`
              : `Ref: ${request.requestNumber}`,
            notes: reviewNotes || null,
            requiredStartDate,
            expectedEndDate,
            status: wrStatus,
            items: {
              create: workforceItems.map((entry) => ({
                workerCategory: "DAILY_LABORER",
                trade: String(entry.item.resourceName || "GENERAL_LABORER")
                  .trim()
                  .toUpperCase()
                  .replace(/\s+/g, "_")
                  .replace(/S$/, ""),
                requestedQuantity: Math.max(1, Math.round(entry.item.requestedQuantity)),
                approvedQuantity: Math.max(1, Math.round(entry.approvedQuantity)),
                assignedQuantity: 0,
                workTeam: request.activityTitle || null,
                workShift: "DAY",
                requiredStartDate,
                expectedEndDate,
              })),
            },
            approvals: {
              create: [
                {
                  projectManagerId: managerId,
                  decision: wrStatus,
                  comments: reviewNotes || null,
                },
              ],
            },
          },
          select: { id: true, requestNumber: true },
        });
      }

      await repo.updateRequest({
        requestId: request.id,
        status,
        managerId,
        reviewNotes,
        tx,
      });

      await repo.createAuditLog(
        {
          managerId,
          action: status === "REJECTED" ? "RESOURCE_REQUEST_REJECTED" : "RESOURCE_REQUEST_APPROVED",
          request,
          details: {
            status,
            reviewNotes: reviewNotes || null,
            materialRequest: materialRequest ? materialRequest.requestNumber : null,
            workerRequest: createdWorkerRequest ? createdWorkerRequest.requestNumber : null,
            items: approvals.map((entry) => ({
              type: entry.item.type,
              resourceName: entry.item.resourceName,
              unit: entry.item.unit,
              requested: round2(entry.item.requestedQuantity),
              approved: round2(entry.approvedQuantity),
            })),
          },
        },
        tx
      );
    });
    return { equipmentRequests: createdEquipmentRequests };
  },

  async notify({ request, status, note, materialItems, workforceItems, equipmentItems, equipmentRequestNumbers = [] }) {
    try {
      const approved = status !== "REJECTED";
      const base = approved
        ? `Project Manager ${status === "PARTIALLY_APPROVED" ? "partially approved" : "approved"} ${request.requestNumber}`
        : `Project Manager rejected ${request.requestNumber}`;
      const message = note ? `${base}. Note: ${note}` : `${base}.`;

      if (request.requestedById) {
        await notificationService.createNotification({
          recipientUserId: request.requestedById,
          recipientRole: "SITE_ENGINEER",
          title: `Resource request ${approved ? "reviewed" : "rejected"}: ${request.requestNumber}`,
          message,
          type: approved ? "SUCCESS" : "WARNING",
          category: "RESOURCE_REQUESTS",
          link: `/site-engineer/activities?activityId=${request.activityId}`,
        });
      }

      if (materialItems.length > 0) {
        await notificationService.createNotification({
          recipientRole: "PROCUREMENT_OFFICER",
          title: `Approved material request: ${request.requestNumber}`,
          message: `${request.requestNumber} for "${request.activityTitle}" is ready for procurement: ${materialItems
            .map((entry) => `${entry.approvedQuantity} ${entry.item.unit} ${entry.item.resourceName}`)
            .join(", ")}.`,
          type: "INFO",
          category: "RESOURCE_REQUESTS",
          link: "/procurement/material-requests",
        });
      }

      if (equipmentItems.length > 0) {
        await notificationService.createNotification({
          recipientRole: "PROCUREMENT_OFFICER",
          title: `Approved equipment request: ${request.requestNumber}`,
          message: `${request.requestNumber} for "${request.activityTitle}" needs equipment: ${equipmentItems
            .map((entry) => `${entry.approvedQuantity} × ${entry.item.resourceName}`)
            .join(", ")}${equipmentRequestNumbers.length ? `. Equipment request(s) ${equipmentRequestNumbers.join(", ")} created for fulfilment (allocate company-owned or rent).` : "."}`,
          type: "INFO",
          category: "EQUIPMENT",
          link: "/procurement/material-requests",
        });
      }

      if (workforceItems.length > 0) {
        await notificationService.createNotification({
          recipientRole: "HR_MANAGER",
          title: `Approved workforce request: ${request.requestNumber}`,
          message: `${request.requestNumber} for "${request.activityTitle}" needs workers: ${workforceItems
            .map((entry) => `${entry.approvedQuantity} ${entry.item.resourceName}`)
            .join(", ")}.`,
          type: "INFO",
          category: "RESOURCE_REQUESTS",
          link: "/hr/workers",
        });
      }
    } catch (error) {
      console.warn("Resource request notification failed:", error.message);
    }
  },
};
