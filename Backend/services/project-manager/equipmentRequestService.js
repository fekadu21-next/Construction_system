import prisma from "../../config/prisma.js";
import { notificationService } from "../notificationService.js";
import { mapEquipmentRequestRow } from "../../utils/equipmentWorkflow.js";

const fail = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  throw error;
};

const text = (value, max = 500) => String(value || "").trim().slice(0, max);
const asHistory = (value) => (Array.isArray(value) ? value : []);

export const pmEquipmentRequestService = {
  async listForManager(managerId, { status, projectId } = {}) {
    const where = { project: { projectManagerId: managerId, archivedAt: null } };
    const statusFilter = text(status).toUpperCase();
    if (statusFilter && statusFilter !== "ALL") where.status = statusFilter;
    if (projectId && projectId !== "ALL") where.projectId = projectId;

    const rows = await prisma.equipmentRequest.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      take: 300,
      include: {
        project: { select: { id: true, projectName: true, projectCode: true } },
        requestedBy: { select: { id: true, fullName: true, email: true } },
        reviewedBy: { select: { id: true, fullName: true } },
        allocatedEquipment: {
          select: {
            id: true,
            code: true,
            name: true,
            category: true,
            ownership: true,
            status: true,
            condition: true,
            supplierName: true,
            rentalRateDailyETB: true,
            hourlyRate: true,
            rentalStartDate: true,
            rentalEndDate: true,
            arrivalDate: true,
            initialCondition: true,
            serialOrPlate: true,
            finalHourMeter: true,
            returnedAt: true,
          },
        },
      },
    });

    return rows.map((row) => mapEquipmentRequestRow(row));
  },

  async review(managerId, requestId, payload = {}) {
    const rawDecision = text(payload.decision || payload.approvalDecision || payload.action).toUpperCase().replace(/[\s-]+/g, "_");
    const decisionMap = {
      APPROVE: "APPROVED",
      APPROVED: "APPROVED",
      FULL: "APPROVED",
      PARTIAL: "PARTIALLY_APPROVED",
      PARTIALLY_APPROVE: "PARTIALLY_APPROVED",
      PARTIALLY_APPROVED: "PARTIALLY_APPROVED",
      REJECT: "REJECTED",
      REJECTED: "REJECTED",
    };
    const verdict = decisionMap[rawDecision];
    if (!verdict) fail(400, "Decision must be APPROVED, PARTIALLY_APPROVED or REJECTED");
    const notes = text(payload.reviewNotes || payload.decisionReason || payload.reason || payload.notes, 600);

    const request = await prisma.equipmentRequest.findUnique({
      where: { id: requestId },
      include: {
        project: { select: { id: true, projectName: true, projectManagerId: true, location: true } },
      },
    });
    if (!request) fail(404, "Equipment request not found");
    if (request.project?.projectManagerId !== managerId) {
      fail(403, "Equipment request does not belong to your project");
    }
    if (request.status !== "PENDING_PM" && request.status !== "PENDING") {
      fail(400, `Request is already ${request.status.toLowerCase().replace(/_/g, " ")} and cannot be reviewed again`);
    }

    const requestedQty = Math.max(1, Math.round(Number(request.quantity) || 1));
    let approvedQuantity = 0;
    if (verdict === "APPROVED") {
      approvedQuantity = payload.approvedQuantity === undefined || payload.approvedQuantity === null || payload.approvedQuantity === ""
        ? requestedQty
        : Number(payload.approvedQuantity);
      if (!Number.isInteger(approvedQuantity) || approvedQuantity < 1 || approvedQuantity > requestedQty) {
        fail(400, `Approved quantity must be a whole number between 1 and ${requestedQty}`);
      }
      if (approvedQuantity < requestedQty && notes.length < 3) {
        fail(400, "Explain why only part of the requested quantity is approved");
      }
    } else if (verdict === "PARTIALLY_APPROVED") {
      approvedQuantity = Number(payload.approvedQuantity);
      if (!Number.isInteger(approvedQuantity) || approvedQuantity < 1 || approvedQuantity >= requestedQty) {
        fail(400, `Partially approved quantity must be a whole number between 1 and ${Math.max(1, requestedQty - 1)}`);
      }
      if (notes.length < 3) fail(400, "Enter a reason for partially approving this request");
    } else {
      if (notes.length < 3) fail(400, "Enter a reason for rejecting this request");
    }

    const approved = verdict !== "REJECTED";
    const fullApproval = approved && approvedQuantity >= requestedQty;
    const storedDecision = !approved ? "REJECTED" : fullApproval ? "APPROVED" : "PARTIALLY_APPROVED";
    const historyEntry = {
      decision: storedDecision,
      approvedQuantity: approved ? approvedQuantity : 0,
      requestedQuantity: requestedQty,
      reason: notes || null,
      reviewNotes: notes || null,
      at: new Date().toISOString(),
      by: managerId,
    };

    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.equipmentRequest.update({
        where: { id: requestId },
        data: {
          status: approved ? "PM_APPROVED" : "REJECTED",
          approvalDecision: storedDecision,
          approvedQuantity: approved ? approvedQuantity : 0,
          reviewedById: managerId,
          reviewedAt: new Date(),
          reviewNotes: notes || null,
          approvalHistory: [...asHistory(request.approvalHistory), historyEntry],
        },
        include: {
          project: { select: { id: true, projectName: true, projectCode: true, projectManagerId: true } },
          requestedBy: { select: { id: true, fullName: true, email: true } },
          reviewedBy: { select: { id: true, fullName: true } },
          allocatedEquipment: { select: { id: true, code: true, name: true, ownership: true, status: true } },
        },
      });

      await tx.auditLog.create({
        data: {
          actorUserId: managerId,
          action: approved
            ? fullApproval
              ? "EQUIPMENT_REQUEST_PM_APPROVED"
              : "EQUIPMENT_REQUEST_PM_PARTIALLY_APPROVED"
            : "EQUIPMENT_REQUEST_PM_REJECTED",
          entityType: "EquipmentRequest",
          entityId: requestId,
          details: {
            requestNumber: request.requestNumber,
            equipmentName: request.equipmentName,
            requestedQuantity: requestedQty,
            approvedQuantity: approved ? approvedQuantity : 0,
            reviewNotes: notes || null,
          },
        },
      });

      return next;
    });

    const decisionLabel = !approved
      ? "rejected"
      : fullApproval
        ? "approved"
        : "partially approved";
    const base = approved
      ? `Project Manager ${decisionLabel} equipment request ${request.requestNumber} (${approvedQuantity} of ${requestedQty} × ${request.equipmentName}) for ${request.project?.projectName || "your project"}. It is now with Procurement for company-owned allocation or rental.`
      : `Project Manager rejected equipment request ${request.requestNumber} (${request.equipmentName}). Reason: ${notes}`;

    const jobs = [];
    if (request.requestedById) {
      jobs.push(
        notificationService.createNotification({
          recipientUserId: request.requestedById,
          recipientRole: "SITE_ENGINEER",
          title: `Equipment request ${decisionLabel}: ${request.requestNumber}`,
          message: base,
          type: approved ? "SUCCESS" : "WARNING",
          category: "EQUIPMENT",
          link: "/site-engineer/equipment",
          projectId: request.projectId,
          location: request.project?.location || null,
          ownership: request.ownershipPreference === "RENTED" || request.ownershipPreference === "COMPANY_OWNED" ? request.ownershipPreference : null,
          checkpoint: "equipmentRequests",
        })
      );
    }
    if (approved) {
      jobs.push(
        notificationService.createNotification({
          recipientRole: "PROCUREMENT_OFFICER",
          title: `Equipment fulfilment needed: ${request.requestNumber}`,
          message: `${request.requestNumber} for ${request.project?.projectName || "a project"} needs ${approvedQuantity} × ${request.equipmentName} (${request.ownershipPreference === "ANY" ? "company-owned or rented" : request.ownershipPreference === "RENTED" ? "rental preferred" : "company-owned preferred"}), ${new Date(request.startDate).toLocaleDateString()} – ${new Date(request.endDate).toLocaleDateString()}. Allocate a company-owned unit or arrange a rental in Material & Equipment Requests.`,
          type: "INFO",
          category: "EQUIPMENT",
          link: "/procurement/material-requests",
          projectId: request.projectId,
          location: request.project?.location || null,
          ownership: request.ownershipPreference === "RENTED" || request.ownershipPreference === "COMPANY_OWNED" ? request.ownershipPreference : null,
          checkpoint: "equipmentRequests",
        })
      );
    }
    await Promise.allSettled(jobs);

    return mapEquipmentRequestRow(updated);
  },
};
