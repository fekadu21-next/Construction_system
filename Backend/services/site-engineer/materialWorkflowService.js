import prisma from "../../config/prisma.js";
import { seMaterialWorkflowRepository as repo } from "../../repositories/site-engineer/materialWorkflowRepository.js";
import { materialStockService } from "../materialStockService.js";
import { notificationService } from "../notificationService.js";

const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;

const toNumber = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? round2(parsed) : 0;
};

const fail = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  throw error;
};

const mapRequest = (request) => ({
  id: request.id,
  requestNumber: request.requestNumber,
  status: request.status,
  urgency: request.urgency,
  justification: request.justification,
  reviewNotes: request.reviewNotes,
  rejectionReason: request.rejectionReason,
  requiredDate: request.requiredDate || null,
  createdAt: request.createdAt,
  items: (request.items || []).map((item) => ({
    id: item.id,
    itemName: item.itemName,
    quantity: toNumber(item.quantity),
    unit: item.unit,
    approvedQuantity: item.approvedQuantity === null ? null : toNumber(item.approvedQuantity),
    materialId: item.materialId || null,
  })),
});

const engineerName = async (engineerId) => {
  const rows = await prisma.$queryRaw`SELECT "fullName" FROM users WHERE id = ${engineerId} LIMIT 1`;
  return rows[0]?.fullName || "Site Engineer";
};

export const seMaterialWorkflowService = {
  async getActivityMaterials(engineerId, activityId) {
    const activity = await repo.findAssignedActivity(engineerId, activityId);
    if (!activity) fail(403, "Activity not found or not assigned to you");

    const [allocations, usage, planRows, requests] = await Promise.all([
      repo.findActivityAllocations(activityId),
      materialStockService.getActivityUsageTotals(activityId),
      repo.findProjectPlanItems(activity.projectId),
      repo.findActivityRequests(activityId),
    ]);

    const materials = allocations.map((row) => {
      const consumption = usage[row.materialId] || { used: 0, wasted: 0, returned: 0 };
      const planned = toNumber(row.plannedQuantity);
      const approved = toNumber(row.approvedAdditionalQuantity);
      const used = toNumber(consumption.used);
      const wasted = toNumber(consumption.wasted);
      const returned = toNumber(consumption.returned);

      return {
        allocationId: row.id,
        materialId: row.materialId,
        materialName: row.materialName,
        materialCode: row.materialCode,
        unit: row.unit,
        plannedQuantity: planned,
        approvedAdditionalQuantity: approved,
        totalApproved: round2(planned + approved),
        used,
        wasted,
        returned,
        remaining: round2(Math.max(0, planned + approved - used - wasted + returned)),
      };
    });

    const planOptions = planRows
      .filter((row) => row.materialId)
      .map((row) => ({
        materialId: row.materialId,
        materialName: row.materialName,
        materialCode: row.materialCode,
        unit: row.unit,
        plannedQuantity: toNumber(row.plannedQuantity),
        availableToAllocate: round2(
          Math.max(0, toNumber(row.plannedQuantity) - toNumber(row.allocatedQuantity) - toNumber(row.approvedAdditionalQuantity))
        ),
      }));

    return {
      activity: { id: activity.id, title: activity.title, projectId: activity.projectId },
      materials,
      planOptions,
      requests: requests.map(mapRequest),
    };
  },

  async submitAdditionalRequest(engineerId, activityId, { items, urgency, justification, requiredDate }) {
    const activity = await repo.findAssignedActivity(engineerId, activityId);
    if (!activity) fail(403, "Activity not found or not assigned to you");

    if (!Array.isArray(items) || items.length === 0) fail(400, "Add at least one material to the request");

    const prepared = [];
    for (const item of items) {
      const quantity = toNumber(item.quantity);
      if (quantity <= 0) fail(400, "Requested quantities must be greater than zero");

      let materialId = item.materialId || null;
      let itemName = item.itemName ? item.itemName.trim() : "";
      let unit = item.unit ? item.unit.trim() : "";

      if (materialId) {
        const planItem = await repo.findPlanMaterial(activity.projectId, materialId);
        if (!planItem) fail(400, "Only materials from the project material plan can be requested");

        const material = await repo.findMaterial(materialId);
        if (!material) fail(404, "Material not found in the catalogue");
        itemName = material.name;
        unit = material.unit;
      } else {
        if (!itemName) fail(400, "Enter a name for the new material");
        if (!unit) fail(400, "Enter a unit for the new material");
      }

      prepared.push({ materialId, itemName, quantity, unit });
    }

    const requestedMaterials = prepared.map((item) => `${item.quantity} ${item.unit} ${item.itemName}`).join(", ");

    const request = await repo.insertActivityRequest({
      request: {
        projectId: activity.projectId,
        requestedById: engineerId,
        requestedMaterials,
        urgency: ["LOW", "NORMAL", "HIGH", "EMERGENCY"].includes(urgency) ? urgency : "NORMAL",
        justification: justification ? justification.trim() : null,
        activityId,
        requiredDate: requiredDate || null,
      },
      items: prepared,
    });

    const project = await repo.findProject(activity.projectId);
    if (project?.projectManagerId) {
      await notificationService.createNotification({
        recipientUserId: project.projectManagerId,
        recipientRole: "PROJECT_MANAGER",
        title: `Additional material request: ${request.requestNumber}`,
        message: `Site Engineer requested additional materials for "${activity.title}" on ${project.projectName}.`,
        type: "WARNING",
        category: "MATERIAL_REQUESTS",
        link: `/project-manager/activities?activityId=${activityId}`,
      });
    }

    return this.getActivityMaterials(engineerId, activityId);
  },

  async listActivityRequests(engineerId) {
    const rows = await repo.findEngineerActivityRequests(engineerId);
    return rows.map((row) => ({
      ...mapRequest(row),
      activityId: row.activityId,
      activityTitle: row.activityTitle,
      projectName: row.projectName,
    }));
  },

  async cancelRequest(engineerId, requestId) {
    const cancelled = await repo.cancelRequest(requestId, engineerId);
    if (!cancelled) fail(400, "Request not found or already reviewed");
    return this.listActivityRequests(engineerId);
  },

  async getDeliveries(engineerId, query = {}) {
    const rows = await repo.listDeliveries(engineerId, query);
    return rows.map((row) => ({
      id: row.id,
      deliveryNumber: row.deliveryNumber,
      projectId: row.projectId,
      projectName: row.projectName,
      materialId: row.materialId,
      materialName: row.materialName,
      materialCode: row.materialCode,
      unit: row.unit,
      supplierName: row.supplierName,
      orderedQuantity: toNumber(row.orderedQuantity),
      receivedQuantity: toNumber(row.receivedQuantity),
      confirmedQuantity: toNumber(row.confirmedQuantity),
      remainingToReceive: round2(Math.max(0, toNumber(row.orderedQuantity) - toNumber(row.confirmedQuantity))),
      damagedQuantity: toNumber(row.damagedQuantity),
      missingQuantity: toNumber(row.missingQuantity),
      acceptedQuantity: toNumber(row.acceptedQuantity),
      expectedDeliveryDate: row.expectedDeliveryDate,
      actualDeliveryDate: row.actualDeliveryDate,
      deliveryStatus: row.deliveryStatus,
      inspectionStatus: row.inspectionStatus,
      materialRequestId: row.materialRequestId,
      notes: row.notes,
      discrepancyReason: row.discrepancyReason,
    }));
  },

  async confirmDelivery(engineerId, deliveryId, payload = {}) {
    const delivery = await repo.findDeliveryForEngineer(engineerId, deliveryId);
    if (!delivery) fail(404, "Delivery not found for your assigned projects");

    const ordered = toNumber(delivery.orderedQuantity);
    const confirmed = round2(
      toNumber(delivery.acceptedQuantity) + toNumber(delivery.damagedQuantity) + toNumber(delivery.missingQuantity)
    );
    const remaining = round2(Math.max(0, ordered - confirmed));

    if (remaining <= 0) fail(400, "This delivery has already been fully confirmed");

    const received = toNumber(payload.receivedQuantity);
    const damaged = toNumber(payload.damagedQuantity);
    const missing = toNumber(payload.missingQuantity);

    if (received <= 0) fail(400, "Received quantity must be greater than zero");
    if (received > remaining) {
      fail(400, `Received quantity cannot exceed the remaining ordered quantity (${remaining} ${delivery.unit})`);
    }
    if (damaged < 0 || missing < 0) fail(400, "Damaged and missing quantities cannot be negative");
    if (damaged + missing > received) {
      fail(400, "Damaged plus missing quantity cannot exceed the received quantity");
    }

    const usable = round2(received - damaged - missing);
    const name = await engineerName(engineerId);

    await repo.recordReceipt({
      delivery: {
        id: delivery.id,
        projectId: delivery.projectId,
        materialId: delivery.materialId,
        deliveryNumber: delivery.deliveryNumber,
        orderedQuantity: ordered,
        discrepancyReason: delivery.discrepancyReason,
      },
      engineerId,
      engineerName: name,
      batch: {
        received,
        damaged,
        missing,
        usable,
        notes: payload.notes || delivery.notes || null,
        discrepancyReason: payload.discrepancyReason || null,
        receivedCondition: payload.receivedCondition || null,
      },
    });

    const updated = await repo.findDeliveryForEngineer(engineerId, deliveryId);
    return {
      id: updated.id,
      deliveryNumber: updated.deliveryNumber,
      usableQuantity: usable,
      remainingToReceive: round2(Math.max(0, ordered - confirmed - received)),
      deliveryStatus: updated.deliveryStatus,
      inspectionStatus: updated.inspectionStatus,
      acceptedQuantity: toNumber(updated.acceptedQuantity),
    };
  },

  async recordUsage(engineerId, activityId, { items } = {}) {
    const activity = await repo.findAssignedActivity(engineerId, activityId);
    if (!activity) fail(403, "Activity not found or not assigned to you");

    if (!Array.isArray(items) || items.length === 0) fail(400, "Add at least one material line");

    const [allocations, usage] = await Promise.all([
      repo.findActivityAllocations(activityId),
      materialStockService.getActivityUsageTotals(activityId),
    ]);

    const allocationByMaterial = new Map(allocations.map((row) => [row.materialId, row]));

    const grouped = new Map();
    for (const item of items) {
      const materialId = item.materialId;
      const allocation = allocationByMaterial.get(materialId);
      if (!allocation) fail(400, "Only materials allocated to this activity can be recorded");

      const entry = grouped.get(materialId) || {
        materialId,
        materialName: allocation.materialName,
        unit: allocation.unit,
        quantity: 0,
        wastedQuantity: 0,
        returnedQuantity: 0,
        purpose: item.purpose || null,
        notes: item.notes || null,
      };

      entry.quantity = round2(entry.quantity + toNumber(item.quantity));
      entry.wastedQuantity = round2(entry.wastedQuantity + toNumber(item.wastedQuantity));
      entry.returnedQuantity = round2(entry.returnedQuantity + toNumber(item.returnedQuantity));
      if (item.purpose) entry.purpose = item.purpose;
      if (item.notes) entry.notes = item.notes;

      grouped.set(materialId, entry);
    }

    for (const line of grouped.values()) {
      if (line.quantity < 0 || line.wastedQuantity < 0 || line.returnedQuantity < 0) {
        fail(400, "Material quantities cannot be negative");
      }
      if (line.quantity + line.wastedQuantity + line.returnedQuantity <= 0) {
        fail(400, `Enter a used, damaged or returned quantity for ${line.materialName}`);
      }

      const allocation = allocationByMaterial.get(line.materialId);
      const prior = usage[line.materialId] || { used: 0, wasted: 0, returned: 0 };
      const totalApproved = toNumber(allocation.plannedQuantity) + toNumber(allocation.approvedAdditionalQuantity);
      const remainingBefore = round2(totalApproved - prior.used - prior.wasted + prior.returned);
      const remainingAfter = round2(remainingBefore - line.quantity - line.wastedQuantity + line.returnedQuantity);

      if (remainingAfter < -0.001) {
        fail(
          400,
          `Not enough material available for ${line.materialName}. Approved ${totalApproved} ${line.unit}, already used ${prior.used}, remaining ${remainingBefore} ${line.unit}.`
        );
      }
    }

    await repo.recordConsumption({
      projectId: activity.projectId,
      activityId,
      engineerId,
      engineerName: await engineerName(engineerId),
      lines: [...grouped.values()],
    });

    return this.getActivityMaterials(engineerId, activityId);
  },
};
