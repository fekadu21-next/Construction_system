import { seEquipmentRepository as repo } from "../../repositories/site-engineer/equipmentRepository.js";
import { notificationService } from "../notificationService.js";

const STATUSES = new Set(["ON_SITE", "AVAILABLE", "STANDBY", "MAINTENANCE", "RETURNED"]);
const CONDITIONS = new Set(["EXCELLENT", "GOOD", "FAIR", "POOR"]);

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
    let project = null;

    if (projectId) {
      project = await repo.findAssignedProject(engineerId, projectId);
      if (!project) fail(403, "Project not found or not assigned to you");
    } else if (projects.length > 0) {
      project = await repo.findAssignedProject(engineerId, projects[0].id);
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
    });

    return mapEquipment(updated);
  },
};
