import { pmEquipmentRepository as repo } from "../../repositories/project-manager/equipmentRepository.js";
import { pmActivityRepository } from "../../repositories/project-manager/activityRepository.js";
import { sumAllocatedFromNotes } from "./resourcePlanAllocation.js";

const CATEGORIES = new Set(["EARTHMOVING", "CONCRETE", "LIFTING", "HAULAGE_TRANSPORT", "POWER_ENERGY"]);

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

const parseQuantity = (value) => {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 999) {
    fail(400, "Planned quantity must be a whole number between 1 and 999");
  }
  return parsed;
};

const mapPlan = (row, equipment) => {
  const plannedQuantity = Number(row.plannedQuantity || 0);
  const assignedCount = equipment.filter((item) => item.category === row.category).length;
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    plannedQuantity,
    assignedCount,
    gap: plannedQuantity - assignedCount,
    notes: row.notes || "",
    updatedAt: row.updatedAt,
  };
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
  category: row.category,
  status: row.status,
  condition: row.condition || null,
  hourMeter: row.hourMeter === null ? null : toNumber(row.hourMeter),
  notes: row.notes || "",
  recordedByName: row.recordedByName || "Site Engineer",
  createdAt: row.createdAt,
});

export const pmEquipmentService = {
  async getOverview(managerId, { projectId } = {}) {
    if (!managerId) fail(401, "Project Manager ID is required");

    const projects = await repo.findManagedProjects(managerId);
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
        summary: { planLines: 0, plannedUnits: 0, fleetCount: 0, onSite: 0, maintenance: 0, usageLogs: 0 },
        planning: [],
        equipment: [],
        history: [],
      };
    }

    const [planRows, equipmentRows, historyRows] = await Promise.all([
      repo.findPlanItems(project.id),
      repo.findProjectEquipment(project.id),
      repo.findProjectHistory(project.id, 100),
    ]);

    const equipment = equipmentRows.map(mapEquipment);
    const history = historyRows.map(mapLog);

    return {
      projects,
      project,
      summary: {
        planLines: planRows.length,
        plannedUnits: planRows.reduce((sum, row) => sum + Number(row.plannedQuantity || 0), 0),
        fleetCount: equipment.length,
        onSite: equipment.filter((item) => item.status === "ON_SITE").length,
        maintenance: equipment.filter((item) => item.status === "MAINTENANCE").length,
        usageLogs: history.length,
      },
      planning: planRows.map((row) => mapPlan(row, equipment)),
      equipment,
      history,
    };
  },

  async getPlanOptions(managerId, projectId) {
    try {
      if (!managerId) fail(401, "Project Manager ID is required");
      if (!projectId) fail(400, "Project ID is required");
      const project = await repo.findManagedProject(managerId, projectId);
      if (!project) fail(403, "Project not found or not assigned to you");

      let planRows = [];
      try {
        planRows = await repo.findPlanItems(project.id);
      } catch (err) {
        console.error("equipment findPlanItems failed:", err.message);
        planRows = [];
      }
      let activities = [];
      try {
        activities = await pmActivityRepository.findProjectResourceNotes(project.id);
      } catch (err) {
        console.error("equipment findProjectResourceNotes failed:", err.message);
        activities = [];
      }

      return planRows.map((row) => {
        const plannedQuantity = toNumber(row.plannedQuantity);
        const allocated = sumAllocatedFromNotes(activities, "requiredEquipment", row.name);
        return {
          planItemId: row.id,
          name: row.name,
          category: row.category,
          unit: "units",
          plannedQuantity,
          availableToAllocate: Math.max(0, Math.round((plannedQuantity - allocated) * 100) / 100),
        };
      });
    } catch (err) {
      if (err.statusCode) throw err;
      console.error("getEquipmentPlanOptions unexpected error:", err);
      return [];
    }
  },

  async createPlanItem(managerId, payload = {}) {
    const projectId = text(payload.projectId);
    if (!projectId) fail(400, "Project is required");

    const project = await repo.findManagedProject(managerId, projectId);
    if (!project) fail(403, "Project not found or not assigned to you");

    const name = text(payload.name);
    if (!name) fail(400, "Equipment name is required");
    if (name.length > 120) fail(400, "Equipment name is too long");

    const category = text(payload.category).toUpperCase();
    if (!CATEGORIES.has(category)) fail(400, "Select a valid equipment category");

    const plannedQuantity = parseQuantity(payload.plannedQuantity);
    const notes = text(payload.notes).slice(0, 500);

    const existing = await repo.findPlanItemByName(projectId, name);
    if (existing) fail(409, `${name} is already in the equipment plan`);

    const row = await repo.insertPlanItem({
      projectId,
      name,
      category,
      plannedQuantity,
      notes,
      createdById: managerId,
    });
    return mapPlan(row, await repo.findProjectEquipment(projectId));
  },

  async updatePlanItem(managerId, planItemId, payload = {}) {
    const row = await repo.findPlanItem(planItemId);
    if (!row) fail(404, "Equipment plan line not found");

    const project = await repo.findManagedProject(managerId, row.projectId);
    if (!project) fail(403, "Plan line does not belong to your project");

    const name = payload.name === undefined ? row.name : text(payload.name);
    if (!name) fail(400, "Equipment name is required");
    if (name.length > 120) fail(400, "Equipment name is too long");

    const category =
      payload.category === undefined ? row.category : text(payload.category).toUpperCase();
    if (!CATEGORIES.has(category)) fail(400, "Select a valid equipment category");

    const plannedQuantity =
      payload.plannedQuantity === undefined
        ? Number(row.plannedQuantity)
        : parseQuantity(payload.plannedQuantity);
    const notes = payload.notes === undefined ? text(row.notes) : text(payload.notes).slice(0, 500);

    const duplicate = await repo.findPlanItemByName(row.projectId, name);
    if (duplicate && duplicate.id !== planItemId) fail(409, `${name} is already in the equipment plan`);

    const updated = await repo.updatePlanItem(planItemId, { name, category, plannedQuantity, notes });
    return mapPlan(updated, (await repo.findProjectEquipment(row.projectId)).map(mapEquipment));
  },

  async deletePlanItem(managerId, planItemId) {
    const row = await repo.findPlanItem(planItemId);
    if (!row) fail(404, "Equipment plan line not found");

    const project = await repo.findManagedProject(managerId, row.projectId);
    if (!project) fail(403, "Plan line does not belong to your project");

    await repo.deletePlanItem(planItemId);
    return { id: planItemId };
  },

  async getEquipmentDetail(managerId, equipmentId) {
    const row = await repo.findEquipmentById(equipmentId);
    if (!row) fail(404, "Equipment not found");
    if (row.projectManagerId !== managerId) fail(403, "Equipment does not belong to your project");

    const logs = await repo.findEquipmentHistory(equipmentId, 60);
    return {
      equipment: mapEquipment(row),
      history: logs.map(mapLog),
    };
  },
};
