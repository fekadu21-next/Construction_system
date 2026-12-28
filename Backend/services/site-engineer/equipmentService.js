import { seEquipmentRepository as repo } from "../../repositories/site-engineer/equipmentRepository.js";
import { pmEquipmentRepository as pmRepo } from "../../repositories/project-manager/equipmentRepository.js";
import prisma from "../../config/prisma.js";
import { notificationService } from "../notificationService.js";

const STATUSES = new Set(["ON_SITE", "AVAILABLE", "STANDBY", "MAINTENANCE", "RETURNED"]);
const CONDITIONS = new Set(["EXCELLENT", "GOOD", "FAIR", "POOR"]);
const PRIORITIES = new Set(["LOW", "NORMAL", "HIGH", "EMERGENCY", "CRITICAL"]);
const OWNERSHIP_PREFERENCES = new Set(["ANY", "RENTED", "COMPANY_OWNED"]);

const fail = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  throw error;
};

const text = (value) => String(value || "").trim();
const toNumber = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.round(parsed * 100) / 100 : 0;
};

const mapEquipment = (row) => ({
  id: row.id,
  code: row.code,
  name: row.name,
  model: row.model || "",
  category: row.category,
  ownership: row.ownership,
  supplierName: row.supplierName || "",
  projectId: row.projectId || null,
  projectName: row.projectName || "",
  status: row.status,
  serialOrPlate: row.serialOrPlate || "",
  currentHourMeter: toNumber(row.currentHourMeter),
  nextServiceHours: row.nextServiceHours === null ? null : toNumber(row.nextServiceHours),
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
  hourMeter: row.hourMeter === null ? null : toNumber(row.hourMeter),
  notes: row.notes || "",
  recordedByName: row.recordedByName || "Site Engineer",
  createdAt: row.createdAt,
});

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
        summary: { fleetCount: 0, onSite: 0, standby: 0, maintenance: 0 },
        equipment: [],
        history: [],
      };
    }

    const [equipmentRows, historyRows] = await Promise.all([
      repo.findProjectEquipment(project.id),
      repo.findProjectHistory(project.id, 60),
    ]);
    const equipment = equipmentRows.map(mapEquipment);

    return {
      projects,
      project,
      summary: {
        fleetCount: equipment.length,
        onSite: equipment.filter((item) => item.status === "ON_SITE").length,
        standby: equipment.filter((item) => item.status === "STANDBY").length,
        maintenance: equipment.filter((item) => item.status === "MAINTENANCE").length,
      },
      equipment,
      history: historyRows.map(mapLog),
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

    const notes = text(payload.notes).slice(0, 500);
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

  async createEquipmentRequest(engineerId, payload = {}) {
    const projectId = text(payload.projectId);
    if (!projectId) fail(400, "Select a project for this equipment request");
    const project = await repo.findAssignedProject(engineerId, projectId);
    if (!project) fail(403, "Project not found or not assigned to you");

    const equipmentName = text(payload.equipmentName);
    const equipmentType = text(payload.equipmentType) || equipmentName;
    if (!equipmentName) fail(400, "Enter the equipment needed (for example, Excavator 20T)");

    const quantity = Number(payload.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
      fail(400, "Quantity must be a whole number between 1 and 50");
    }

    const startDate = payload.startDate ? new Date(payload.startDate) : new Date();
    const endDate = payload.endDate ? new Date(payload.endDate) : new Date(Date.now() + 14 * 86400000);
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) fail(400, "Enter valid start and end dates");
    if (endDate < startDate) fail(400, "End date cannot be before the start date");

    const priorityRaw = text(payload.priority).toUpperCase();
    const priority = PRIORITIES.has(priorityRaw) ? priorityRaw : "NORMAL";
    const ownershipRaw = text(payload.ownershipPreference).toUpperCase().replace(" ", "_");
    const ownershipPreference = OWNERSHIP_PREFERENCES.has(ownershipRaw) ? ownershipRaw : "ANY";

    const requestNumber = `EQ-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}${Math.floor(10 + Math.random() * 89)}`;

    const created = await repo.insertEquipmentRequest({
      requestNumber,
      projectId: project.id,
      requestedById: engineerId,
      equipmentType,
      equipmentName,
      quantity,
      startDate,
      endDate,
      location: text(payload.location, 200) || project.projectName || null,
      priority,
      ownershipPreference,
      justification: text(payload.justification, 500) || null,
      status: "PENDING_PM",
      approvalHistory: [
        {
          decision: "REQUESTED",
          at: new Date().toISOString(),
          by: engineerId,
          ownershipPreference,
          priority,
        },
      ],
    });

    if (project.projectManagerId) {
      await notificationService.createNotification({
        recipientUserId: project.projectManagerId,
        recipientRole: "PROJECT_MANAGER",
        title: `Equipment request awaiting approval: ${requestNumber}`,
        message: `Site Engineer requested ${quantity} × ${equipmentName} (${ownershipPreference === "ANY" ? "any ownership" : ownershipPreference === "RENTED" ? "rental preferred" : "company-owned preferred"}) for ${project.projectName}, needed ${startDate.toLocaleDateString()} – ${endDate.toLocaleDateString()}. Please review in Equipment → Requests.`,
           type: ["CRITICAL", "EMERGENCY", "HIGH"].includes(priority) ? "WARNING" : "INFO",
           category: "EQUIPMENT",
           link: "/project-manager/equipment",
           projectId: project.id || projectId,
           location: project.location || null,
           ownership: ownershipPreference === "RENTED" || ownershipPreference === "COMPANY_OWNED" ? ownershipPreference : null,
           checkpoint: "equipmentRequests",
         });
    }

    return created;
  },

  async listMyEquipmentRequests(engineerId) {
    const rows = await repo.findMyEquipmentRequests(engineerId);
    return rows.map((row) => ({
      ...row,
      allocatedCount: (Array.isArray(row.approvalHistory) ? row.approvalHistory : []).filter((entry) =>
        ["ALLOCATED", "RENTED"].includes(entry.decision)
      ).length,
    }));
  },

  async cancelEquipmentRequest(engineerId, requestId) {
    const request = await repo.findMyEquipmentRequestById(requestId, engineerId);
    if (!request) fail(404, "Equipment request not found");
    if (request.status !== "PENDING_PM") {
      fail(400, `Only requests awaiting PM approval can be cancelled (this one is ${request.status.toLowerCase().replace(/_/g, " ")})`);
    }

    const next = await prisma.equipmentRequest.update({
      where: { id: request.id },
      data: {
        status: "CANCELLED",
        approvalHistory: [
          ...(Array.isArray(request.approvalHistory) ? request.approvalHistory : []),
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

    return next;
  },

  async createUsageLog(engineerId, payload = {}) {
    const projectId = text(payload.projectId);
    if (!projectId) fail(400, "Project is required");
    const project = await repo.findAssignedProject(engineerId, projectId);
    if (!project) fail(403, "Project not found or not assigned to you");

    const equipmentId = text(payload.equipmentId);
    if (!equipmentId) fail(400, "Equipment is required");
    const equipment = await repo.findEquipmentById(equipmentId);
    if (!equipment) fail(404, "Equipment not found");

    const activityDate = payload.activityDate;
    if (!activityDate) fail(400, "Activity date is required");
    const operatingHours = Number(payload.operatingHours);
    if (!Number.isFinite(operatingHours) || operatingHours < 0) fail(400, "Operating hours must be a valid number");

    await pmRepo.createUsageLog({
      equipmentId,
      projectId,
      activityDate,
      operatingHours,
      fuelConsumedLiters: payload.fuelConsumedLiters || null,
      activityId: payload.activityId || null,
      activityName: payload.activityName || null,
      operatorName: payload.operatorName || null,
      remarks: payload.remarks || null,
      loggedById: engineerId,
      condition: payload.condition || null,
      hourMeterOut: payload.hourMeterOut || null,
    });

    await notificationService.createNotification({
      recipientUserId: project.projectManagerId,
      recipientRole: "PROJECT_MANAGER",
      title: `Equipment usage logged: ${equipment.code}`,
      message: `${equipment.name} usage logged for ${operatingHours} hours on ${project.projectName}.`,
      type: "INFO",
      category: "EQUIPMENT",
      link: "/project-manager/equipment",
      projectId: project.id,
    });

    return { id: equipmentId, projectId, activityDate, operatingHours };
  },

  async listUsageLogs(engineerId, { projectId, equipmentId, activityId, dateFrom, dateTo } = {}) {
    if (!projectId) fail(400, "Project is required");
    const project = await repo.findAssignedProject(engineerId, projectId);
    if (!project) fail(403, "Project not found or not assigned to you");

    const rows = await repo.listUsageLogs(projectId, { equipmentId, activityId, dateFrom, dateTo });
    return rows.map((row) => ({
      id: row.id,
      equipmentId: row.equipmentId,
      equipmentCode: row.equipmentCode,
      equipmentName: row.equipmentName,
      activityDate: row.activityDate,
      operatingHours: toNumber(row.operatingHours),
      fuelConsumedLiters: toNumber(row.fuelConsumedLiters),
      activityId: row.activityId,
      activityName: row.activityName,
      operatorName: row.operatorName,
      remarks: row.remarks,
      condition: row.condition,
      createdAt: row.createdAt,
    }));
  },
};
