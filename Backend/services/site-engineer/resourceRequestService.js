import prisma from "../../config/prisma.js";
import { seResourceRequestRepository as repo } from "../../repositories/site-engineer/resourceRequestRepository.js";
import { seMaterialWorkflowRepository as materialRepo } from "../../repositories/site-engineer/materialWorkflowRepository.js";
import { notificationService } from "../notificationService.js";

const TYPES = ["MATERIAL", "WORKFORCE", "EQUIPMENT"];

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
  activityId: request.activityId,
  activityTitle: request.activityTitle || null,
  projectName: request.projectName || null,
  reason: request.reason,
  status: request.status,
  reviewNotes: request.reviewNotes || null,
  reviewedAt: request.reviewedAt || null,
  requestedByName: request.requestedByName || "Site Engineer",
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

const equipmentLabel = (equipment) => {
  const suffix = equipment.code ? ` (${equipment.code})` : "";
  return `${equipment.name}${suffix}`;
};

export const seResourceRequestService = {
  async getActivityResourceOptions(engineerId, activityId) {
    const activity = await materialRepo.findAssignedActivity(engineerId, activityId);
    if (!activity) fail(403, "Activity not found or not assigned to you");

    const [planRows, workforceRows, equipmentRows] = await Promise.all([
      materialRepo.findProjectPlanItems(activity.projectId),
      repo.findWorkforceOptions(),
      repo.findEquipmentOptions(),
    ]);

    const materials = planRows
      .filter((row) => row.materialId)
      .map((row) => ({
        resourceId: row.materialId,
        resourceName: row.materialName || row.name,
        code: row.materialCode || "",
        unit: row.unit,
        availableQuantity: round2(
          Math.max(0, toNumber(row.plannedQuantity) - toNumber(row.allocatedQuantity) - toNumber(row.approvedAdditionalQuantity))
        ),
      }));

    const workforce = workforceRows.map((row) => ({
      resourceId: row.trade,
      resourceName: row.trade.replace(/_/g, " "),
      unit: "workers",
      availableQuantity: Number(row.availableCount) || 0,
    }));

    const equipment = equipmentRows.map((row) => ({
      resourceId: row.id,
      resourceName: equipmentLabel(row),
      code: row.code,
      unit: "unit",
      availableQuantity: 1,
      status: row.status,
      projectName: row.projectName || null,
      model: row.model || null,
      category: row.category,
    }));

    return {
      activity: { id: activity.id, title: activity.title, projectId: activity.projectId },
      materials,
      workforce,
      equipment,
    };
  },

  async listActivityRequests(engineerId, activityId) {
    const activity = await materialRepo.findAssignedActivity(engineerId, activityId);
    if (!activity) fail(403, "Activity not found or not assigned to you");
    const rows = await repo.listActivityRequests(activityId);
    return rows.map(mapRequest);
  },

  async listAllRequests(engineerId, filters = {}) {
    const rows = await repo.listAllForEngineer(engineerId, filters);
    return rows.map(mapRequest);
  },

  async createRequest(engineerId, activityId, { items, reason } = {}) {
    const activity = await materialRepo.findAssignedActivity(engineerId, activityId);
    if (!activity) fail(403, "Activity not found or not assigned to you");

    const project = await materialRepo.findProject(activity.projectId);
    if (!project) fail(404, "Project not found");

    const note = String(reason || "").trim();
    if (note.length < 3) fail(400, "Enter a short reason for the request");
    if (note.length > 500) fail(400, "Reason must be 500 characters or fewer");

    if (!Array.isArray(items) || items.length === 0) fail(400, "Add at least one resource to the request");
    if (items.length > 20) fail(400, "A request can contain at most 20 resource items");

    const prepared = [];
    const seen = new Set();

    for (const raw of items) {
      const type = String(raw.type || "").toUpperCase();
      if (!TYPES.includes(type)) fail(400, "Resource type must be MATERIAL, WORKFORCE or EQUIPMENT");

      const quantity = toNumber(raw.quantity ?? raw.requestedQuantity);
      if (!Number.isFinite(quantity) || quantity <= 0) {
        fail(400, "Requested quantities must be greater than zero");
      }

      let entry;
      if (type === "MATERIAL") {
        const materialId = raw.resourceId || raw.materialId;
        if (!materialId) fail(400, "Select a material from the project plan");

        const planItem = await materialRepo.findPlanMaterial(activity.projectId, materialId);
        if (!planItem) fail(400, "Only materials from this project's material plan can be requested");

        const material = await materialRepo.findMaterial(materialId);
        if (!material) fail(404, "Material not found in the catalogue");

        entry = {
          type,
          resourceId: material.id,
          resourceName: material.name,
          unit: material.unit,
          quantity,
        };
      } else if (type === "WORKFORCE") {
        const trade = String(raw.resourceId || raw.resourceName || "").trim();
        if (!trade) fail(400, "Select a workforce trade");
        if (!Number.isInteger(quantity)) fail(400, "Workforce quantity must be a whole number of workers");

        const tradeRow = await repo.findTrade(trade);
        let resolvedTrade = tradeRow?.trade || null;
        if (!resolvedTrade) {
          const planRows = await prisma.$queryRaw`
            SELECT trade FROM workforce_plan_items
            WHERE "projectId" = ${activity.projectId} AND LOWER(trade) = LOWER(${trade})
            LIMIT 1
          `;
          resolvedTrade = planRows[0]?.trade || null;
        }
        if (!resolvedTrade) fail(400, "Select a workforce trade from the project plan");

        entry = {
          type,
          resourceId: resolvedTrade,
          resourceName: resolvedTrade,
          unit: "workers",
          quantity,
        };
      } else {
        const equipmentId = raw.resourceId;
        if (!equipmentId) fail(400, "Select equipment");

        const equipment = await repo.findEquipment(equipmentId);
        if (!equipment) fail(404, "Equipment not found");
        if (!["AVAILABLE", "STANDBY", "ON_SITE"].includes(equipment.status)) {
          fail(400, `Equipment ${equipment.code} is currently ${equipment.status.toLowerCase().replace(/_/g, " ")}`);
        }
        if (quantity !== 1) fail(400, "Each equipment request is for one unit; add another equipment item for more.");

        entry = {
          type,
          resourceId: equipment.id,
          resourceName: equipmentLabel(equipment),
          unit: "unit",
          quantity,
        };
      }

      const duplicateKey = `${entry.type}:${String(entry.resourceId).toLowerCase()}`;
      if (seen.has(duplicateKey)) fail(400, "Each resource can only appear once in a request");
      seen.add(duplicateKey);
      prepared.push(entry);
    }

    await repo.insertRequest({
      projectId: activity.projectId,
      activityId,
      requestedById: engineerId,
      reason: note,
      items: prepared,
    });

    if (project.projectManagerId) {
      await notificationService.createNotification({
        recipientUserId: project.projectManagerId,
        recipientRole: "PROJECT_MANAGER",
        title: `Resource request for ${activity.title}`,
        message: `A site engineer requested ${prepared.length} resource item(s) for "${activity.title}" on ${project.projectName}.`,
        type: "WARNING",
        category: "RESOURCE_REQUESTS",
        link: `/project-manager/activities?activityId=${activityId}&tab=materials`,
      });
    }

    return this.listActivityRequests(engineerId, activityId);
  },
};
