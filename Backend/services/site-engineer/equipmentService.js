import { randomUUID } from "crypto";
import { seEquipmentRepository as repo } from "../../repositories/site-engineer/equipmentRepository.js";
import { pmEquipmentRepository as pmRepo } from "../../repositories/project-manager/equipmentRepository.js";
import prisma from "../../config/prisma.js";
import { notificationService } from "../notificationService.js";
import { mapEquipmentRequestRow } from "../../utils/equipmentWorkflow.js";

const STATUSES = new Set(["ON_SITE", "AVAILABLE", "STANDBY", "MAINTENANCE", "RETURNED", "ASSIGNED"]);
const CONDITIONS = new Set(["EXCELLENT", "GOOD", "FAIR", "POOR", "NEEDS_REPAIR", "DAMAGED"]);
const PRIORITIES = new Set(["LOW", "NORMAL", "HIGH", "EMERGENCY", "CRITICAL"]);
const OWNERSHIP_PREFERENCES = new Set(["ANY", "RENTED", "COMPANY_OWNED"]);
const RATE_UNITS = new Set(["HOUR", "DAY", "WEEK", "MONTH", "FIXED"]);

const fail = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  throw error;
};

const text = (value, max = 500) => String(value || "").trim().slice(0, max);
const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;
const toNumber = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.round(parsed * 100) / 100 : 0;
};
const asArray = (value) => (Array.isArray(value) ? value : []);
const dateOnly = (value) => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10);
};

const mapEquipment = (row) => ({
  id: row.id,
  code: row.code,
  name: row.name,
  model: row.model || "",
  category: row.category,
  ownership: row.ownership,
  supplierName: row.supplierName || "",
  supplierContact: row.supplierContact || "",
  rentalRateDailyETB:
    row.rentalRateDailyETB === null || row.rentalRateDailyETB === undefined ? null : toNumber(row.rentalRateDailyETB),
  hourlyRate: row.hourlyRate === null || row.hourlyRate === undefined ? null : toNumber(row.hourlyRate),
  rentalStartDate: row.rentalStartDate || null,
  rentalEndDate: row.rentalEndDate || null,
  rentalCostTotal: toNumber(row.rentalCostTotal),
  operatingCostTotal: toNumber(row.operatingCostTotal),
  assignedActivityId: row.assignedActivityId || null,
  assignedActivityName: row.assignedActivityName || "",
  arrivalDate: row.arrivalDate || null,
  initialCondition: row.initialCondition || null,
  operatingHours: toNumber(row.operatingHours),
  projectId: row.projectId || null,
  projectName: row.projectName || "",
  status: row.status,
  serialOrPlate: row.serialOrPlate || "",
  currentHourMeter: toNumber(row.currentHourMeter),
  nextServiceHours: row.nextServiceHours === null || row.nextServiceHours === undefined ? null : toNumber(row.nextServiceHours),
  condition: row.condition,
  notes: row.notes || "",
  updatedAt: row.updatedAt,
});

const mapLog = (row) => ({
  id: row.id,
  equipmentId: row.equipmentId,
  equipmentCode: row.equipmentCode,
  equipmentName: row.equipmentName,
  status: row.status,
  condition: row.condition || null,
  hourMeter: row.hourMeter === null || row.hourMeter === undefined ? null : toNumber(row.hourMeter),
  notes: row.notes || "",
  recordedByName: row.recordedByName || "Site Engineer",
  createdAt: row.createdAt,
});

const mapAllocation = (row) => ({
  id: row.id,
  equipmentId: row.equipmentId,
  projectId: row.projectId,
  requestId: row.requestId || null,
  activityId: row.activityId || null,
  activityTitle: row.activityTitle || "",
  startDate: row.startDate,
  endDate: row.endDate,
  status: row.status,
  quantity: Number(row.quantity || 1),
  returnedQuantity: Number(row.returnedQuantity || 0),
  remainingQuantity: Math.max(0, Number(row.quantity || 1) - Number(row.returnedQuantity || 0)),
  batchId: row.batchId || null,
  dispatchRef: row.dispatchRef || null,
  gatePassRef: row.gatePassRef || null,
  recipientName: row.recipientName || null,
  handoverCondition: row.handoverCondition || null,
  handoverNotes: row.handoverNotes || null,
  handoverAt: row.handoverAt || null,
  returnedAt: row.returnedAt || null,
  returnDate: row.returnDate || null,
  returnCondition: row.returnCondition || null,
  returnReport: row.returnReport || row.returnNotes || null,
  finalHourMeter: row.finalHourMeter === null || row.finalHourMeter === undefined ? null : toNumber(row.finalHourMeter),
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

const mapUsage = (row) => ({
  id: row.id,
  equipmentId: row.equipmentId,
  equipmentCode: row.equipmentCode,
  equipmentName: row.equipmentName,
  category: row.category,
  ownership: row.ownership || null,
  projectId: row.projectId,
  activityDate: dateOnly(row.activityDate),
  operatingHours: toNumber(row.operatingHours),
  fuelConsumedLiters: row.fuelConsumedLiters === null || row.fuelConsumedLiters === undefined ? null : toNumber(row.fuelConsumedLiters),
  activityId: row.activityId || null,
  activityName: row.activityName || row.activityTitle || "",
  operatorName: row.operatorName || "",
  remarks: row.remarks || "",
  loggedById: row.loggedById,
  condition: row.condition || null,
  startTime: row.startTime || null,
  endTime: row.endTime || null,
  quantityUsed: row.quantityUsed === null || row.quantityUsed === undefined ? null : toNumber(row.quantityUsed),
  usageCost: toNumber(row.usageCost),
  rateApplied: row.rateApplied === null || row.rateApplied === undefined ? null : toNumber(row.rateApplied),
  rateUnitApplied: row.rateUnitApplied || null,
  dailyActivityId: row.dailyActivityId || null,
  createdAt: row.createdAt,
});

const parseClock = (value, label) => {
  const raw = text(value);
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(raw)) fail(400, `${label} must be a valid time (HH:MM)`);
  const [h, m] = raw.split(":").map(Number);
  return h * 60 + m;
};

export const seEquipmentService = {
  async getWorkspace(engineerId, { projectId } = {}) {
    const projects = await repo.findAssignedProjects(engineerId);
    const project = projectId
      ? projects.find((item) => item.id === projectId) || null
      : projects[0] || null;

    if (projectId && !project) {
      fail(403, "Project not found or not assigned to you");
    }

    if (!project) {
      return {
        projects,
        project: null,
        summary: { fleetCount: 0, onSite: 0, standby: 0, maintenance: 0, assigned: 0, available: 0 },
        equipment: [],
        allocations: [],
        activities: [],
        history: [],
      };
    }

    const [equipmentRows, historyRows, allocationRows, activityRows, planItemsRows] = await Promise.all([
      repo.findProjectEquipment(project.id),
      repo.findProjectHistory(project.id, 60),
      repo.findProjectAllocations(project.id),
      repo.findProjectActivities(project.id),
      pmRepo.findPlanItemsDetailed(project.id),
    ]);
    const allocations = allocationRows.map(mapAllocation);
    const planItems = (planItemsRows || []).map((row) => ({
      id: row.id,
      name: row.name,
      category: row.category,
      ownership: row.ownership,
      plannedQuantity: Number(row.plannedQuantity || 0),
      estimatedCost: Number(row.estimatedCost || 0),
    }));

    const equipment = equipmentRows.map((row) => {
      const item = mapEquipment(row);
      const activeAllocations = allocations.filter(
        (a) => a.equipmentId === item.id && a.status === "ACTIVE" && a.remainingQuantity > 0
      );
      const primary = activeAllocations[0] || null;
      const assignedQuantity = activeAllocations.reduce((sum, a) => sum + a.remainingQuantity, 0);
      const blocked = ["MAINTENANCE", "UNDER_MAINTENANCE", "RETURNED"].includes(String(item.status).toUpperCase());
      const availableQuantity = blocked ? 0 : assignedQuantity > 0 ? assignedQuantity : item.status === "AVAILABLE" || item.status === "STANDBY" ? 1 : 0;
      return {
        ...item,
        assignedQuantity,
        availableQuantity,
        allocationId: primary?.id || null,
        activityId: primary?.activityId || item.assignedActivityId || null,
        activityTitle: primary?.activityTitle || item.assignedActivityName || "",
        allocationStartDate: primary?.startDate || null,
        allocationEndDate: primary?.endDate || null,
        activeAllocations,
      };
    });

    return {
      projects,
      project,
      summary: {
        fleetCount: equipment.length,
        onSite: equipment.filter((item) => item.status === "ON_SITE").length,
        standby: equipment.filter((item) => item.status === "STANDBY").length,
        maintenance: equipment.filter((item) => item.status === "MAINTENANCE").length,
        assigned: equipment.filter((item) => item.assignedQuantity > 0).length,
        available: equipment.filter((item) => item.availableQuantity > 0).length,
      },
      equipment,
      allocations,
      planItems,
      activities: activityRows.map((a) => ({
        id: a.id,
        title: a.title,
        status: a.status,
        plannedStartDate: a.plannedStartDate,
        plannedEndDate: a.plannedEndDate,
      })),
      history: historyRows.map(mapLog),
    };
  },

  async getEquipmentDetails(engineerId, equipmentId) {
    const equipment = await repo.findEquipmentById(equipmentId);
    if (!equipment) fail(404, "Equipment not found");
    const project = await repo.findAssignedProject(engineerId, equipment.projectId);
    if (!project) fail(403, "Equipment does not belong to one of your projects");

    const [allocationRows, usageRows, requests] = await Promise.all([
      repo.findEquipmentAllocations(equipmentId),
      pmRepo.listUsageLogs(equipment.projectId, { equipmentId }),
      prisma.equipmentRequest.findMany({
        where: { projectId: equipment.projectId, allocatedEquipmentId: equipmentId },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          requestNumber: true,
          equipmentName: true,
          quantity: true,
          approvedQuantity: true,
          deliveredQuantity: true,
          receivedQuantity: true,
          status: true,
          priority: true,
          ownershipPreference: true,
          startDate: true,
          endDate: true,
          deliveryDate: true,
          rentalRate: true,
          rentalRateUnit: true,
          rentalStartDate: true,
          rentalEndDate: true,
          receiptReport: true,
          receiptCondition: true,
          receivedAt: true,
          justification: true,
          relatedActivityId: true,
          relatedActivityName: true,
          approvalHistory: true,
          createdAt: true,
        },
      }),
    ]);

    return {
      equipment: mapEquipment(equipment),
      allocations: allocationRows.map(mapAllocation),
      usageLogs: usageRows.map((row) => mapUsage(row)),
      requests: requests.map((row) => mapEquipmentRequestRow(row)),
    };
  },

  async updateStatus(engineerId, equipmentId, payload = {}) {
    const equipment = await repo.findEquipmentById(equipmentId);
    if (!equipment) fail(404, "Equipment not found");
    if (!equipment.projectId) fail(400, "Equipment is not assigned to a project");

    const project = await repo.findAssignedProject(engineerId, equipment.projectId);
    if (!project) fail(403, "Equipment does not belong to one of your projects");

    const status = text(payload.status).toUpperCase();
    if (!STATUSES.has(status)) fail(400, "Select a valid equipment status");

    let condition = null;
    if (payload.condition !== undefined && payload.condition !== null && payload.condition !== "") {
      condition = text(payload.condition).toUpperCase();
      if (!CONDITIONS.has(condition)) fail(400, "Select a valid equipment condition");
    }

    let hourMeter = null;
    if (payload.hourMeter !== undefined && payload.hourMeter !== null && payload.hourMeter !== "") {
      const parsed = Number(payload.hourMeter);
      if (!Number.isFinite(parsed) || parsed < 0) fail(400, "Hour meter must be a valid number");
      if (parsed < toNumber(equipment.currentHourMeter)) {
        fail(400, `Hour meter cannot be lower than the current ${toNumber(equipment.currentHourMeter)} hours`);
      }
      hourMeter = Math.round(parsed * 100) / 100;
    }

    const notes = text(payload.notes);
    if (!condition && !hourMeter && notes.length < 3) {
      fail(400, "Add a short note so the Project Manager knows what changed");
    }

    const updated = await repo.updateEquipmentStatus({
      equipmentId,
      projectId: equipment.projectId,
      status,
      condition,
      hourMeter,
      notes,
      recordedById: engineerId,
    });

    await notificationService.createNotification({
      recipientUserId: project.projectManagerId,
      recipientRole: "PROJECT_MANAGER",
      title: `Equipment status updated: ${equipment.code}`,
      message: `${equipment.name} is now ${status.replace(/_/g, " ").toLowerCase()} on ${project.projectName}.${
        notes ? ` Note: ${notes}` : ""
      }`,
      type: status === "MAINTENANCE" ? "WARNING" : "INFO",
      category: "EQUIPMENT",
      link: "/project-manager/equipment",
      projectId: project.id || equipment.projectId || null,
      location: project.location || null,
      ownership: equipment.ownership || null,
      checkpoint: status === "MAINTENANCE" ? "equipmentMaintenance" : null,
    });

    return mapEquipment(updated);
  },

  async _validateRequestPayload(project, payload, { partial = false, existing = null } = {}) {
    const equipmentName =
      payload.equipmentName === undefined && payload.equipment
        ? text(payload.equipment)
        : payload.equipmentName === undefined && partial
          ? existing.equipmentName
          : text(payload.equipmentName);
    if (!equipmentName) fail(400, "Enter the equipment needed (for example, Excavator 20T)");
    if (equipmentName.length > 120) fail(400, "Equipment name is too long");

    const equipmentType =
      payload.equipmentType === undefined ? partial ? existing.equipmentType || equipmentName : equipmentName : text(payload.equipmentType) || equipmentName;

    const quantityRaw = payload.quantity === undefined ? (partial ? existing.quantity : undefined) : payload.quantity;
    const quantity = Number(quantityRaw);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
      fail(400, "Quantity must be a whole number between 1 and 99");
    }

    const startDateRaw = payload.startDate === undefined ? (partial ? existing.startDate : null) : payload.startDate;
    const endDateRaw = payload.endDate === undefined ? (partial ? existing.endDate : null) : payload.endDate;
    if (!startDateRaw || !endDateRaw) fail(400, "Required start and end dates are required");
    const startDate = new Date(startDateRaw);
    const endDate = new Date(endDateRaw);
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) fail(400, "Enter valid required start and end dates");
    if (endDate < startDate) fail(400, "Required end date cannot be before the start date");

    const priorityRaw =
      payload.priority === undefined ? (partial ? existing.priority : "NORMAL") : text(payload.priority).toUpperCase();
    const priority = PRIORITIES.has(priorityRaw) ? priorityRaw : "NORMAL";

    const ownershipProvided =
      payload.ownershipPreference !== undefined
        ? payload.ownershipPreference
        : payload.ownershipType !== undefined
          ? payload.ownershipType
          : payload.ownership;
    const ownershipSource =
      ownershipProvided !== undefined ? ownershipProvided : partial ? existing.ownershipPreference : "ANY";
    let ownershipPreference = text(ownershipSource).toUpperCase().replace(/[\s-]+/g, "_");
    if (ownershipPreference === "COMPANY_OWNED" || ownershipPreference === "RENTED" || ownershipPreference === "ANY") {
      // valid
    } else if (ownershipPreference === "COMPANYOWNED") ownershipPreference = "COMPANY_OWNED";
    else ownershipPreference = "ANY";
    if (!OWNERSHIP_PREFERENCES.has(ownershipPreference)) fail(400, "Select a valid ownership type");

    const activityIdRaw =
      payload.relatedActivityId !== undefined
        ? payload.relatedActivityId
        : payload.activityId !== undefined
          ? payload.activityId
          : partial
            ? existing.relatedActivityId
            : null;
    const activityId = activityIdRaw ? text(activityIdRaw) : null;
    let activityName =
      payload.relatedActivityName !== undefined
        ? text(payload.relatedActivityName)
        : payload.activityName !== undefined
          ? text(payload.activityName)
          : partial
            ? existing.relatedActivityName || ""
            : "";
    if (activityId) {
      const activities = await repo.findProjectActivities(project.id);
      const activity = activities.find((a) => a.id === activityId);
      if (!activity) fail(400, "Selected activity was not found on this project");
      activityName = activity.title;
    } else {
      activityName = activityName || null;
    }

    const justificationRaw =
      payload.justification !== undefined
        ? payload.justification
        : payload.reason !== undefined
          ? payload.reason
          : partial
            ? existing.justification
            : "";
    const justification = text(justificationRaw, 500) || null;

    return {
      equipmentName,
      equipmentType,
      quantity,
      startDate,
      endDate,
      priority,
      ownershipPreference,
      relatedActivityId: activityId,
      relatedActivityName: activityName,
      justification,
      location: text(payload.location, 200) || (partial ? existing.location : project.projectName) || project.projectName || null,
    };
  },

  async createEquipmentRequest(engineerId, payload = {}) {
    const projectId = text(payload.projectId);
    if (!projectId) fail(400, "Select a project for this equipment request");
    const project = await repo.findAssignedProject(engineerId, projectId);
    if (!project) fail(403, "Project not found or not assigned to you");

    const data = await this._validateRequestPayload(project, payload);

    const requestNumber = `EQ-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}${Math.floor(10 + Math.random() * 89)}`;

    const created = await repo.insertEquipmentRequest({
      requestNumber,
      projectId: project.id,
      requestedById: engineerId,
      equipmentType: data.equipmentType,
      equipmentName: data.equipmentName,
      quantity: data.quantity,
      startDate: data.startDate,
      endDate: data.endDate,
      location: data.location,
      priority: data.priority,
      ownershipPreference: data.ownershipPreference,
      justification: data.justification,
      relatedActivityId: data.relatedActivityId,
      relatedActivityName: data.relatedActivityName,
      status: "PENDING_PM",
      approvalHistory: [
        {
          decision: "REQUESTED",
          at: new Date().toISOString(),
          by: engineerId,
          ownershipPreference: data.ownershipPreference,
          priority: data.priority,
          quantity: data.quantity,
          relatedActivityId: data.relatedActivityId,
          relatedActivityName: data.relatedActivityName,
        },
      ],
    });

    if (project.projectManagerId) {
      await notificationService.createNotification({
        recipientUserId: project.projectManagerId,
        recipientRole: "PROJECT_MANAGER",
        title: `Equipment request awaiting approval: ${requestNumber}`,
        message: `Site Engineer requested ${data.quantity} × ${data.equipmentName} (${data.ownershipPreference === "ANY" ? "any ownership" : data.ownershipPreference === "RENTED" ? "rental" : "company-owned"}) for ${project.projectName}, needed ${data.startDate.toLocaleDateString()} – ${data.endDate.toLocaleDateString()}. Please review in Equipment → Requests.`,
        type: ["CRITICAL", "EMERGENCY", "HIGH"].includes(data.priority) ? "WARNING" : "INFO",
        category: "EQUIPMENT",
        link: "/project-manager/equipment",
        projectId: project.id || projectId,
        location: project.location || null,
        ownership: data.ownershipPreference === "RENTED" || data.ownershipPreference === "COMPANY_OWNED" ? data.ownershipPreference : null,
        checkpoint: "equipmentRequests",
      });
    }

    return mapEquipmentRequestRow(created);
  },

  async updateEquipmentRequest(engineerId, requestId, payload = {}) {
    const request = await repo.findMyEquipmentRequestById(requestId, engineerId);
    if (!request) fail(404, "Equipment request not found");
    if (!["PENDING_PM", "PENDING"].includes(request.status)) {
      fail(400, "Only pending requests can be edited");
    }
    const project = await repo.findAssignedProject(engineerId, request.projectId);
    if (!project) fail(403, "Project not found or not assigned to you");

    const data = await this._validateRequestPayload(project, payload, { partial: true, existing: request });
    const history = [
      ...asArray(request.approvalHistory),
      {
        decision: "EDITED",
        at: new Date().toISOString(),
        by: engineerId,
        quantity: data.quantity,
        startDate: data.startDate.toISOString(),
        endDate: data.endDate.toISOString(),
        ownershipPreference: data.ownershipPreference,
      },
    ];

    const updated = await prisma.equipmentRequest.update({
      where: { id: request.id },
      data: {
        equipmentType: data.equipmentType,
        equipmentName: data.equipmentName,
        quantity: data.quantity,
        startDate: data.startDate,
        endDate: data.endDate,
        location: data.location,
        priority: data.priority,
        ownershipPreference: data.ownershipPreference,
        justification: data.justification,
        relatedActivityId: data.relatedActivityId,
        relatedActivityName: data.relatedActivityName,
        approvalHistory: history,
      },
    });
    return mapEquipmentRequestRow(updated);
  },

  async listMyEquipmentRequests(engineerId) {
    const rows = await repo.findMyEquipmentRequests(engineerId);
    return rows.map((row) => mapEquipmentRequestRow(row));
  },

  async cancelEquipmentRequest(engineerId, requestId) {
    const request = await repo.findMyEquipmentRequestById(requestId, engineerId);
    if (!request) fail(404, "Equipment request not found");
    if (!["PENDING_PM", "PENDING"].includes(request.status)) {
      fail(400, `Only requests awaiting PM approval can be cancelled (this one is ${request.status.toLowerCase().replace(/_/g, " ")})`);
    }

    const next = await prisma.equipmentRequest.update({
      where: { id: request.id },
      data: {
        status: "CANCELLED",
        approvalHistory: [
          ...asArray(request.approvalHistory),
          { decision: "CANCELLED_BY_ENGINEER", at: new Date().toISOString(), by: engineerId },
        ],
      },
      include: {
        project: { select: { id: true, projectName: true, projectCode: true, projectManagerId: true } },
      },
    });

    if (next.project?.projectManagerId) {
      await notificationService.createNotification({
        recipientUserId: next.project.projectManagerId,
        recipientRole: "PROJECT_MANAGER",
        title: `Equipment request cancelled: ${next.requestNumber}`,
        message: `Site Engineer cancelled equipment request ${next.requestNumber} (${next.equipmentName}).`,
        type: "INFO",
        category: "EQUIPMENT",
        link: "/project-manager/equipment",
      });
    }

    return mapEquipmentRequestRow(next);
  },

  async receiveEquipmentRequest(engineerId, requestId, payload = {}) {
    const request = await repo.findMyEquipmentRequestById(requestId, engineerId);
    if (!request) fail(404, "Equipment request not found");
    const project = await repo.findAssignedProject(engineerId, request.projectId);
    if (!project) fail(403, "Project not found or not assigned to you");

    const receivableStatuses = ["DELIVERED", "ALLOCATED", "PARTIALLY_ALLOCATED", "PARTIALLY_RECEIVED"];
    if (!receivableStatuses.includes(request.status)) {
      fail(
        400,
        `This request is ${request.status.toLowerCase().replace(/_/g, " ")} and cannot be received now. Wait until Procurement delivers it.`
      );
    }
    if (!request.allocatedEquipmentId) {
      fail(400, "Procurement has not assigned delivered equipment to this request yet");
    }
    const equipment = await repo.findEquipmentById(request.allocatedEquipmentId);
    if (!equipment) fail(404, "Delivered equipment record was not found");

    const approvedQty = Number(request.approvedQuantity) > 0 ? Number(request.approvedQuantity) : Number(request.quantity) || 1;
    const deliveredQty =
      Number(request.deliveredQuantity) > 0 ? Number(request.deliveredQuantity) : approvedQty;
    const alreadyReceived = Number(request.receivedQuantity) || 0;
    const remaining = Math.max(0, approvedQty - alreadyReceived);
    if (remaining <= 0) fail(400, "All approved equipment for this request has already been received");

    const actualRaw = payload.actualReceivedQuantity ?? payload.receivedQuantity;
    const actualReceived = Number(actualRaw);
    if (!Number.isInteger(actualReceived) || actualReceived < 1) {
      fail(400, "Actual received quantity must be a whole number of at least 1");
    }
    if (actualReceived > remaining) {
      fail(400, `Actual received quantity cannot exceed the remaining ${remaining} unit(s) expected`);
    }
    if (actualReceived > deliveredQty - alreadyReceived) {
      fail(400, `Actual received quantity cannot exceed the ${deliveredQty - alreadyReceived} delivered unit(s)`);
    }

    const condition = text(payload.condition || payload.receiptCondition).toUpperCase();
    if (!CONDITIONS.has(condition)) fail(400, "Select the condition of the received equipment");

    const receiptDateRaw = payload.receiptDate || payload.deliveryDate || new Date();
    const receiptDate = new Date(receiptDateRaw);
    if (Number.isNaN(receiptDate.getTime())) fail(400, "Enter a valid receipt date");

    const receiptReport = text(payload.receiptReport || payload.report, 1000);
    const discrepancyReport = text(payload.discrepancyReport, 1000) || null;
    if (receiptReport.length < 3) fail(400, "Enter a short receipt report describing the received equipment");
    if (actualReceived < deliveredQty - alreadyReceived && !discrepancyReport) {
      fail(400, "Enter a discrepancy report explaining why fewer units were received than delivered");
    }
    const receiptPhotoUrl = text(payload.receiptPhotoUrl || payload.photoUrl || payload.photo, 500) || null;

    const newReceived = alreadyReceived + actualReceived;
    const fullyReceived = newReceived >= approvedQty;
    const now = new Date();
    const requestedUnit = text(request.rentalRateUnit || "DAY").toUpperCase();
    const rentalUnit = RATE_UNITS.has(requestedUnit) ? requestedUnit : "DAY";
    const inferredRate =
      equipment.ownership === "RENTED"
        ? rentalUnit === "HOUR"
          ? equipment.hourlyRate ?? equipment.rentalRateDailyETB ?? null
          : equipment.rentalRateDailyETB ?? equipment.hourlyRate ?? null
        : null;
    const rentalRate =
      request.rentalRate !== null && request.rentalRate !== undefined
        ? toNumber(request.rentalRate)
        : inferredRate !== null && inferredRate !== undefined
          ? toNumber(inferredRate)
          : null;
    const rentalStartDate = request.rentalStartDate || (equipment.ownership === "RENTED" ? receiptDate : null);
    const rentalEndDate = request.rentalEndDate || request.endDate || null;
    const rentalRateUnit = rentalUnit;

    const history = [
      ...asArray(request.approvalHistory),
      {
        decision: "RECEIPT_CONFIRMED",
        at: now.toISOString(),
        by: engineerId,
        receivedQuantity: actualReceived,
        totalReceived: newReceived,
        approvedQuantity: approvedQty,
        condition,
        receiptDate: receiptDate.toISOString(),
        receiptReport,
        discrepancyReport,
        receiptPhotoUrl,
      },
    ];

    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.equipmentRequest.update({
        where: { id: request.id },
        data: {
          status: fullyReceived ? "CONFIRMED" : "PARTIALLY_RECEIVED",
          approvedQuantity: approvedQty,
          deliveredQuantity: Math.max(deliveredQty, newReceived),
          receivedQuantity: newReceived,
          receiptReport,
          receiptPhotoUrl,
          receiptCondition: condition,
          discrepancyReport,
          receivedAt: now,
          deliveryDate: request.deliveryDate || receiptDate,
          rentalRate,
          rentalRateUnit,
          rentalStartDate,
          rentalEndDate,
          approvalHistory: history,
        },
        include: {
          project: { select: { id: true, projectName: true, projectCode: true } },
          reviewedBy: { select: { id: true, fullName: true } },
        },
      });

      const activeAllocation = await tx.equipmentAllocation.findFirst({
        where: { equipmentId: equipment.id, status: "ACTIVE" },
        orderBy: { createdAt: "desc" },
      });
      const assignedToActivity = request.relatedActivityId || activeAllocation?.activityId || null;
      const nextEquipmentStatus = assignedToActivity ? "ASSIGNED" : equipment.status === "ON_SITE" ? "ON_SITE" : "AVAILABLE";

      await tx.equipment.update({
        where: { id: equipment.id },
        data: {
          projectId: request.projectId,
          projectName: request.project?.projectName || equipment.projectName || null,
          condition,
          initialCondition: equipment.initialCondition || condition,
          arrivalDate: equipment.arrivalDate || receiptDate,
          status: nextEquipmentStatus,
          ...(request.relatedActivityId
            ? {
                assignedActivityId: request.relatedActivityId,
                assignedActivityName: request.relatedActivityName || null,
              }
            : {}),
          ...(equipment.ownership === "RENTED" || request.ownershipPreference === "RENTED"
            ? {
                rentalStartDate,
                rentalEndDate,
                ...(rentalRate !== null
                  ? rentalRateUnit === "HOUR"
                    ? { hourlyRate: rentalRate }
                    : { rentalRateDailyETB: rentalRate }
                  : {}),
              }
            : {}),
        },
      });

      if (activeAllocation) {
        await tx.equipmentAllocation.update({
          where: { id: activeAllocation.id },
          data: {
            requestId: request.id,
            activityId: activeAllocation.activityId || request.relatedActivityId || null,
            startDate: activeAllocation.startDate || request.startDate,
            endDate: activeAllocation.endDate || request.endDate,
            handoverCondition: condition,
            handoverNotes: receiptReport,
            quantity: Math.max(Number(activeAllocation.quantity || 1), 1),
          },
        });
      }

      await tx.$executeRaw`
        INSERT INTO equipment_status_logs (id, "equipmentId", "projectId", status, condition, "hourMeter", notes, "recordedById", "createdAt")
        VALUES (${randomUUID()}, ${equipment.id}, ${request.projectId}, ${nextEquipmentStatus}, ${condition}, NULL,
                ${`Receipt confirmed: ${actualReceived} of ${approvedQty} unit(s) — ${receiptReport}`}, ${engineerId}, CURRENT_TIMESTAMP)
      `;

      await tx.auditLog.create({
        data: {
          actorUserId: engineerId,
          action: "EQUIPMENT_RECEIPT_CONFIRMED_SE",
          entityType: "EquipmentRequest",
          entityId: request.id,
          details: {
            requestNumber: request.requestNumber,
            equipmentId: equipment.id,
            equipmentCode: equipment.code,
            actualReceived,
            totalReceived: newReceived,
            approvedQuantity: approvedQty,
            condition,
            receiptReport,
            discrepancyReport,
          },
        },
      });

      return next;
    });

    await notificationService.createNotification({
      recipientUserId: project.projectManagerId,
      recipientRole: "PROJECT_MANAGER",
      title: `Equipment receipt ${fullyReceived ? "confirmed" : "partially confirmed"}: ${request.requestNumber}`,
      message: `${actualReceived} × ${equipment.name} received on ${project.projectName} (${condition}). ${newReceived}/${approvedQty} unit(s) confirmed.${discrepancyReport ? ` Discrepancy: ${discrepancyReport}` : ""}`,
      type: discrepancyReport || ["DAMAGED", "NEEDS_REPAIR"].includes(condition) ? "WARNING" : "SUCCESS",
      category: "EQUIPMENT",
      link: "/project-manager/equipment",
      projectId: project.id,
      location: project.location || null,
      ownership: equipment.ownership || null,
      checkpoint: "equipmentRequests",
    });

    return mapEquipmentRequestRow(updated);
  },

  async returnEquipment(engineerId, allocationId, payload = {}) {
    const rows = await prisma.$queryRaw`SELECT * FROM equipment_allocations WHERE id = ${allocationId} LIMIT 1`;
    const allocation = rows[0];
    if (!allocation) fail(404, "Assignment not found");
    const project = await repo.findAssignedProject(engineerId, allocation.projectId);
    if (!project) fail(403, "Assignment does not belong to one of your projects");
    if (allocation.status !== "ACTIVE") fail(409, "This equipment assignment has already been released");

    const condition = text(payload.condition || payload.returnCondition).toUpperCase();
    if (!CONDITIONS.has(condition)) fail(400, "Select the condition of the returned equipment");
    const returnDate = payload.returnDate ? new Date(payload.returnDate) : new Date();
    if (Number.isNaN(returnDate.getTime())) fail(400, "Enter a valid return date");
    const returnReport = text(payload.returnReport || payload.report, 1000);
    if (returnReport.length < 3) fail(400, "Enter a short return report");
    const returnedQuantity = payload.returnedQuantity ?? payload.quantity;
    const totalQty = Number(allocation.quantity || 1);
    const alreadyReturned = Number(allocation.returnedQuantity || 0);
    const remainingQty = Math.max(0, totalQty - alreadyReturned);
    const requestedReturn = Number(returnedQuantity ?? remainingQty);
    if (!Number.isInteger(requestedReturn) || requestedReturn < 1 || requestedReturn > remainingQty) {
      fail(400, `Return quantity must be a whole number between 1 and ${remainingQty}`);
    }
    const returnedEquipment = await repo.findEquipmentById(allocation.equipmentId);

    const released = await pmRepo.releaseAllocation(allocationId, {
      returnCondition: condition,
      finalHourMeter: payload.finalHourMeter || payload.hourMeter || null,
      returnReport,
      returnNotes: returnReport,
      returnDate,
      returnedQuantity: requestedReturn,
      returnedById: engineerId,
      returnToSupplier: payload.returnToSupplier === true,
    });
    if (released?.error) fail(400, released.error);

    const mapped = mapAllocation(released);
    if (mapped.remainingQuantity <= 0) {
      await prisma.equipmentRequest.updateMany({
        where: {
          allocatedEquipmentId: allocation.equipmentId,
          status: { in: ["CONFIRMED", "IN_USE", "DELIVERED", "PARTIALLY_RECEIVED"] },
        },
        data: { status: "RETURNED" },
      });
    }

    await notificationService.createNotification({
      recipientUserId: project.projectManagerId,
      recipientRole: "PROJECT_MANAGER",
      title: `Equipment returned: ${returnedEquipment?.code || allocation.equipmentId}`,
      message: `Site Engineer returned ${mapped.remainingQuantity > 0 ? `${requestedReturn} unit(s) of ` : ""}${returnedEquipment?.name || "equipment"} on ${project.projectName} (${condition}). ${returnReport}`,
      type: "INFO",
      category: "EQUIPMENT",
      link: "/project-manager/equipment",
      projectId: project.id,
      location: project.location || null,
      checkpoint: "equipmentReturned",
    });

    return mapped;
  },

  async createUsageLog(engineerId, payload = {}) {
    const projectId = text(payload.projectId);
    if (!projectId) fail(400, "Project is required");
    const project = await repo.findAssignedProject(engineerId, projectId);
    if (!project) fail(403, "Project not found or not assigned to you");

    const equipmentId = text(payload.equipmentId);
    if (!equipmentId) fail(400, "Select the assigned equipment");
    const equipment = await repo.findEquipmentById(equipmentId);
    if (!equipment) fail(404, "Equipment not found");
    if (equipment.projectId !== projectId) fail(403, "Equipment is not assigned to this project");

    const activityId = text(payload.activityId);
    if (!activityId) fail(400, "Select an activity");
    const activities = await repo.findProjectActivities(projectId);
    const activity = activities.find((a) => a.id === activityId);
    if (!activity) fail(400, "Selected activity was not found on this project");

    const dateStr = dateOnly(payload.activityDate || payload.date);
    if (!dateStr) fail(400, "Enter a valid usage date");

    const startTime = text(payload.startTime);
    const endTime = text(payload.endTime);
    const startMinutes = parseClock(startTime, "Start time");
    const endMinutes = parseClock(endTime, "End time");
    if (endMinutes <= startMinutes) fail(400, "End time must be after start time");
    const operatingHours = round2((endMinutes - startMinutes) / 60);
    if (!(operatingHours > 0)) fail(400, "Operating hours must be greater than zero");

    const allocations = (await repo.findProjectAllocations(projectId))
      .map(mapAllocation)
      .filter((a) => a.equipmentId === equipmentId && a.status === "ACTIVE" && a.remainingQuantity > 0);
    const allocationForDate =
      allocations.find((a) => {
        const start = dateOnly(a.startDate);
        const end = dateOnly(a.endDate);
        return start && end && start <= dateStr && end >= dateStr;
      }) || allocations[0] || null;
    const blocked = ["MAINTENANCE", "UNDER_MAINTENANCE", "RETURNED", "DAMAGED"].includes(
      String(equipment.status || "").toUpperCase()
    );
    if (blocked) fail(409, `Equipment is ${equipment.status.toLowerCase().replace(/_/g, " ")} and cannot be used`);
    const availableQuantity = allocationForDate
      ? allocationForDate.remainingQuantity
      : ["ASSIGNED", "ON_SITE", "AVAILABLE", "STANDBY"].includes(String(equipment.status || "").toUpperCase())
        ? 1
        : 0;
    if (availableQuantity <= 0) fail(409, "Equipment is not currently assigned/available for use");

    const quantityUsed = payload.quantityUsed === undefined || payload.quantityUsed === "" ? 1 : Number(payload.quantityUsed);
    if (!Number.isFinite(quantityUsed) || quantityUsed <= 0) fail(400, "Quantity used must be greater than zero");
    if (round2(quantityUsed) > availableQuantity) {
      fail(400, `Quantity used cannot exceed the available assigned quantity (${availableQuantity})`);
    }

    const overlap = await pmRepo.findUsageOverlap(equipmentId, dateStr, startTime, endTime);
    if (overlap) {
      fail(
        409,
        `This equipment already has a usage record on ${dateStr} between ${overlap.startTime || "?"} and ${overlap.endTime || "?"}. Choose a non-overlapping time window.`
      );
    }

    let condition = text(payload.condition || equipment.condition || "GOOD").toUpperCase();
    if (!CONDITIONS.has(condition)) fail(400, "Select a valid equipment condition");
    const notes = text(payload.notes || payload.remarks, 500);
    const operatorName = text(payload.operatorName, 120) || null;
    const fuelConsumedLiters =
      payload.fuelConsumedLiters === undefined || payload.fuelConsumedLiters === ""
        ? null
        : Math.max(0, toNumber(payload.fuelConsumedLiters));

    const linkedRequest = await prisma.equipmentRequest.findFirst({
      where: {
        projectId,
        allocatedEquipmentId: equipmentId,
        status: { in: ["CONFIRMED", "IN_USE", "PARTIALLY_RECEIVED", "DELIVERED"] },
      },
      orderBy: { updatedAt: "desc" },
    });

    let rateApplied = null;
    let rateUnitApplied = null;
    if (linkedRequest && linkedRequest.rentalRate !== null && linkedRequest.rentalRate !== undefined) {
      rateApplied = toNumber(linkedRequest.rentalRate);
      rateUnitApplied = RATE_UNITS.has(String(linkedRequest.rentalRateUnit || "").toUpperCase())
        ? String(linkedRequest.rentalRateUnit).toUpperCase()
        : "DAY";
    } else if (equipment.hourlyRate !== null && equipment.hourlyRate !== undefined && toNumber(equipment.hourlyRate) > 0) {
      rateApplied = toNumber(equipment.hourlyRate);
      rateUnitApplied = "HOUR";
    } else if (
      equipment.rentalRateDailyETB !== null &&
      equipment.rentalRateDailyETB !== undefined &&
      toNumber(equipment.rentalRateDailyETB) > 0
    ) {
      rateApplied = toNumber(equipment.rentalRateDailyETB);
      rateUnitApplied = "DAY";
    }

    let usageCost = 0;
    if (rateApplied !== null && rateApplied > 0) {
      const units =
        rateUnitApplied === "HOUR"
          ? operatingHours
          : rateUnitApplied === "DAY"
            ? operatingHours / 24
            : rateUnitApplied === "WEEK"
              ? operatingHours / 168
              : rateUnitApplied === "MONTH"
                ? operatingHours / 720
                : 1;
      usageCost = round2(rateApplied * units);
    }

    const hoursValue = payload.hourMeterOut === undefined || payload.hourMeterOut === "" ? null : Number(payload.hourMeterOut);
    const hourMeterOut = hoursValue !== null && Number.isFinite(hoursValue) && hoursValue >= 0 ? round2(hoursValue) : null;

    const dailyActivity = await prisma.dailySiteActivity.create({
      data: {
        projectId,
        siteEngineerId: engineerId,
        activityDate: new Date(`${dateStr}T00:00:00.000Z`),
        activityDescription: `${equipment.name} usage — ${activity.title}`,
        workCompleted: `${round2(quantityUsed)} × ${equipment.name} (${equipment.code}) used for ${operatingHours} hour(s) on ${activity.title}`,
        equipmentUsed: `${equipment.name} (${equipment.code}) — ${operatingHours}h`,
        equipmentBreakdown: [
          {
            equipmentId: equipment.id,
            equipmentCode: equipment.code,
            equipmentName: equipment.name,
            activityId: activity.id,
            activityName: activity.title,
            quantityUsed: round2(quantityUsed),
            operatingHours,
            startTime,
            endTime,
            usageCost,
            rateApplied: rateApplied || 0,
            rateUnitApplied: rateUnitApplied || null,
            condition,
          },
        ],
        workingHours: operatingHours,
        workQuantity: round2(quantityUsed),
        workUnit: "units",
        status: "SUBMITTED",
        submittedAt: new Date(),
        notes: notes || null,
      },
    });

    let logId;
    try {
      logId = await repo.createUsageLog({
        equipmentId,
        projectId,
        activityDate: dateStr,
        operatingHours,
        fuelConsumedLiters,
        activityId: activity.id,
        activityName: activity.title,
        operatorName,
        remarks: notes || null,
        loggedById: engineerId,
        condition,
        startTime,
        endTime,
        quantityUsed: round2(quantityUsed),
        usageCost,
        rateApplied,
        rateUnitApplied,
        dailyActivityId: dailyActivity.id,
        hourMeterOut,
      });
    } catch (error) {
      await prisma.dailySiteActivity.delete({ where: { id: dailyActivity.id } }).catch(() => {});
      throw error;
    }

    if (linkedRequest) {
      const history = asArray(linkedRequest.approvalHistory);
      await prisma.equipmentRequest.update({
        where: { id: linkedRequest.id },
        data: {
          status: linkedRequest.status === "CONFIRMED" || linkedRequest.status === "PARTIALLY_RECEIVED" ? "IN_USE" : linkedRequest.status,
          approvalHistory: [
            ...history,
            {
              decision: "USAGE_LOGGED",
              at: new Date().toISOString(),
              by: engineerId,
              equipmentId,
              equipmentCode: equipment.code,
              activityId: activity.id,
              activityName: activity.title,
              operatingHours,
              usageCost,
            },
          ],
        },
      }).catch(() => {});
    }

    await notificationService.createNotification({
      recipientUserId: project.projectManagerId,
      recipientRole: "PROJECT_MANAGER",
      title: `Equipment usage logged: ${equipment.code}`,
      message: `${equipment.name} used ${round2(quantityUsed)} unit(s) for ${operatingHours} hours on ${activity.title}${usageCost ? ` (cost ETB ${usageCost.toLocaleString()})` : ""}. Saved to ${project.projectName} My Activity.`,
      type: "INFO",
      category: "EQUIPMENT",
      link: "/project-manager/equipment",
      projectId: project.id,
      location: project.location || null,
      ownership: equipment.ownership || null,
    });

    const row = await repo.findUsageById(logId);
    return mapUsage(row);
  },

  async listUsageLogs(engineerId, { projectId, equipmentId, activityId, dateFrom, dateTo } = {}) {
    if (!projectId) fail(400, "Project is required");
    const project = await repo.findAssignedProject(engineerId, projectId);
    if (!project) fail(403, "Project not found or not assigned to you");

    const rows = await repo.listUsageLogs(projectId, { equipmentId, activityId, dateFrom, dateTo });
    return rows.map(mapUsage);
  },
};
