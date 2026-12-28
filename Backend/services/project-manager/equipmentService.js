import { pmEquipmentRepository as repo } from "../../repositories/project-manager/equipmentRepository.js";
import { pmActivityRepository } from "../../repositories/project-manager/activityRepository.js";
import { sumAllocatedFromNotes } from "./resourcePlanAllocation.js";
import prisma from "../../config/prisma.js";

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

  async getEquipmentWorkspace(managerId, { projectId } = {}) {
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
        planItems: [],
        equipment: [],
        summary: { planLines: 0, plannedUnits: 0, fleetCount: 0, onSite: 0, maintenance: 0 },
      };
    }

    const [planRows, equipmentRows] = await Promise.all([
      repo.findPlanItemsDetailed(project.id),
      repo.findProjectEquipment(project.id),
    ]);

    const equipment = equipmentRows.map(mapEquipment);
    return {
      projects,
      project,
      planItems: planRows.map((row) => ({
        id: row.id,
        name: row.name,
        category: row.category,
        plannedQuantity: Number(row.plannedQuantity || 0),
        allocatedQuantity: Number(row.allocatedQuantity || 0),
        gap: Number(row.plannedQuantity || 0) - Number(row.allocatedQuantity || 0),
        activityId: row.activityId || null,
        activityName: row.activityName || "",
        estimatedCost: toNumber(row.estimatedCost),
        actualCost: toNumber(row.actualCost),
        startDate: row.startDate || null,
        endDate: row.endDate || null,
        status: row.status || "ACTIVE",
        notes: row.notes || "",
      })),
      equipment,
      summary: {
        planLines: planRows.length,
        plannedUnits: planRows.reduce((sum, row) => sum + Number(row.plannedQuantity || 0), 0),
        fleetCount: equipment.length,
        onSite: equipment.filter((item) => item.status === "ON_SITE").length,
        maintenance: equipment.filter((item) => item.status === "MAINTENANCE" || item.status === "UNDER_MAINTENANCE").length,
      },
    };
  },

  async listInventory(managerId, { projectId, category, status, condition, ownership } = {}) {
    if (!managerId) fail(401, "Project Manager ID is required");
    if (!projectId) fail(400, "Project ID is required");
    const project = await repo.findManagedProject(managerId, projectId);
    if (!project) fail(403, "Project not found or not assigned to you");

    const rows = await repo.findInventory(projectId, { category, status, condition, ownership });
    return rows.map(mapEquipment);
  },

  async registerEquipment(managerId, payload = {}) {
    const projectId = text(payload.projectId);
    if (!projectId) fail(400, "Project is required");
    const project = await repo.findManagedProject(managerId, projectId);
    if (!project) fail(403, "Project not found or not assigned to you");

    const name = text(payload.name);
    if (!name) fail(400, "Equipment name is required");
    const category = text(payload.category).toUpperCase();
    if (!CATEGORIES.has(category)) fail(400, "Select a valid equipment category");
    const ownership = text(payload.ownership).toUpperCase();
    if (!new Set(["RENTED", "COMPANY_OWNED"]).has(ownership)) fail(400, "Ownership must be RENTED or COMPANY_OWNED");
    const status = text(payload.status).toUpperCase();
    const validStatuses = new Set(["AVAILABLE", "ON_SITE", "STANDBY", "MAINTENANCE", "ASSIGNED", "RETURNED"]);
    if (!validStatuses.has(status)) fail(400, "Select a valid equipment status");
    const condition = text(payload.condition).toUpperCase();
    const validConditions = new Set(["EXCELLENT", "GOOD", "FAIR", "POOR", "NEEDS_REPAIR", "DAMAGED"]);
    if (!validConditions.has(condition)) fail(400, "Select a valid equipment condition");

    const row = await repo.registerEquipment({
      ...payload,
      name,
      category,
      ownership,
      status,
      condition,
      projectId,
      projectName: project.projectName,
      createdById: managerId,
    });
    return mapEquipment(row);
  },

  async updateEquipment(managerId, equipmentId, payload = {}) {
    const existing = await repo.findEquipmentById(equipmentId);
    if (!existing) fail(404, "Equipment not found");
    if (existing.projectManagerId !== managerId) fail(403, "Equipment does not belong to your project");

    const status = payload.status === undefined ? existing.status : text(payload.status).toUpperCase();
    const validStatuses = new Set(["AVAILABLE", "ON_SITE", "STANDBY", "MAINTENANCE", "ASSIGNED", "RETURNED"]);
    if (!validStatuses.has(status)) fail(400, "Select a valid equipment status");

    const condition = payload.condition === undefined ? existing.condition : text(payload.condition).toUpperCase();
    const validConditions = new Set(["EXCELLENT", "GOOD", "FAIR", "POOR", "NEEDS_REPAIR", "DAMAGED"]);
    if (!validConditions.has(condition)) fail(400, "Select a valid equipment condition");

    const row = await repo.updateEquipment(equipmentId, {
      ...payload,
      status,
      condition,
    });
    return mapEquipment(row);
  },

  async getEquipmentFullDetail(managerId, equipmentId) {
    const row = await repo.findEquipmentById(equipmentId);
    if (!row) fail(404, "Equipment not found");
    if (row.projectManagerId !== managerId) fail(403, "Equipment does not belong to your project");

    const [allocations, logs, maintenances] = await Promise.all([
      repo.listAllocations(row.projectId, { equipmentId }),
      repo.listUsageLogs(row.projectId, { equipmentId }),
      repo.listMaintenances(row.projectId, { equipmentId }),
    ]);

    return {
      equipment: mapEquipment(row),
      allocations: allocations.map((a) => ({
        id: a.id,
        activityId: a.activityId,
        activityTitle: a.activityTitle,
        startDate: a.startDate,
        endDate: a.endDate,
        status: a.status,
        handoverCondition: a.handoverCondition,
        handoverNotes: a.handoverNotes,
        returnedAt: a.returnedAt,
        returnCondition: a.returnCondition,
        createdAt: a.createdAt,
      })),
      usageLogs: logs.map(mapLog),
      maintenances: maintenances.map((m) => ({
        id: m.id,
        maintenanceNumber: m.maintenanceNumber,
        reportDate: m.reportDate,
        issueType: m.issueType,
        severity: m.severity,
        description: m.description,
        status: m.status,
        downtimeHours: toNumber(m.downtimeHours),
        estimatedCost: toNumber(m.estimatedCost),
        actualCost: toNumber(m.actualCost),
        repairDate: m.repairDate,
        reportedByName: m.reportedByName,
      })),
    };
  },

  async listAllocations(managerId, { projectId, status, equipmentId, activityId } = {}) {
    if (!managerId) fail(401, "Project Manager ID is required");
    if (!projectId) fail(400, "Project ID is required");
    const project = await repo.findManagedProject(managerId, projectId);
    if (!project) fail(403, "Project not found or not assigned to you");

    const rows = await repo.listAllocations(projectId, { status, equipmentId, activityId });
    return rows.map((a) => ({
      id: a.id,
      equipmentId: a.equipmentId,
      equipmentCode: a.equipmentCode,
      equipmentName: a.equipmentName,
      activityId: a.activityId,
      activityTitle: a.activityTitle,
      startDate: a.startDate,
      endDate: a.endDate,
      status: a.status,
      handoverCondition: a.handoverCondition,
      handoverNotes: a.handoverNotes,
      handoverAt: a.handoverAt,
      returnedAt: a.returnedAt,
      returnCondition: a.returnCondition,
      createdAt: a.createdAt,
    }));
  },

  async createAllocation(managerId, payload = {}) {
    const projectId = text(payload.projectId);
    if (!projectId) fail(400, "Project is required");
    const project = await repo.findManagedProject(managerId, projectId);
    if (!project) fail(403, "Project not found or not assigned to you");

    const equipmentId = text(payload.equipmentId);
    if (!equipmentId) fail(400, "Equipment is required");

    const equipment = await repo.findEquipmentById(equipmentId);
    if (!equipment) fail(404, "Equipment not found");
    if (equipment.projectManagerId !== managerId) fail(403, "Equipment does not belong to your project");

    const brokenStatuses = new Set(["MAINTENANCE", "UNDER_MAINTENANCE", "DAMAGED", "RETURNED"]);
    if (brokenStatuses.has(equipment.status)) fail(409, `Equipment is ${equipment.status.toLowerCase()} and cannot be allocated`);
    const brokenConditions = new Set(["NEEDS_REPAIR", "DAMAGED"]);
    if (brokenConditions.has(equipment.condition)) fail(409, `Equipment condition is ${equipment.condition.toLowerCase()}`);

    const startDate = payload.startDate;
    const endDate = payload.endDate;
    if (!startDate || !endDate) fail(400, "Start date and end date are required");
    if (new Date(endDate) < new Date(startDate)) fail(400, "End date must be after start date");

    const activityId = payload.activityId || null;

    const conflict = await repo.findOverlapConflict(equipmentId, startDate, endDate, null);
    if (conflict) fail(409, "Equipment is already allocated during this period");

    const row = await repo.createAllocation({
      equipmentId,
      projectId,
      activityId,
      requestId: payload.requestId || null,
      startDate,
      endDate,
      allocatedById: managerId,
      handoverCondition: payload.handoverCondition || null,
      handoverNotes: payload.handoverNotes || null,
    });
    return row;
  },

  async reassignAllocation(managerId, allocationId, payload = {}) {
    const current = await prisma.$queryRaw`SELECT * FROM equipment_allocations WHERE id = ${allocationId} LIMIT 1`;
    if (!current[0]) fail(404, "Allocation not found");
    const row = current[0];
    const project = await repo.findManagedProject(managerId, row.projectId);
    if (!project) fail(403, "Allocation does not belong to your project");

    const startDate = payload.startDate || row.startDate;
    const endDate = payload.endDate || row.endDate;
    if (new Date(endDate) < new Date(startDate)) fail(400, "End date must be after start date");

    const conflict = await repo.findOverlapConflict(row.equipmentId, startDate, endDate, allocationId);
    if (conflict) fail(409, "Equipment is already allocated during this period");

    const updated = await repo.reassignAllocation(allocationId, {
      activityId: payload.activityId || null,
      startDate,
      endDate,
    });
    return updated;
  },

  async releaseAllocation(managerId, allocationId, payload = {}) {
    const current = await prisma.$queryRaw`SELECT * FROM equipment_allocations WHERE id = ${allocationId} LIMIT 1`;
    if (!current[0]) fail(404, "Allocation not found");
    const row = current[0];
    const project = await repo.findManagedProject(managerId, row.projectId);
    if (!project) fail(403, "Allocation does not belong to your project");

    const released = await repo.releaseAllocation(allocationId, {
      returnCondition: payload.returnCondition || null,
      finalHourMeter: payload.finalHourMeter || null,
      returnNotes: payload.returnNotes || null,
      returnToSupplier: payload.returnToSupplier === true,
    });
    return released;
  },

  async listUsageLogs(managerId, { projectId, equipmentId, activityId, dateFrom, dateTo } = {}) {
    if (!managerId) fail(401, "Project Manager ID is required");
    if (!projectId) fail(400, "Project ID is required");
    const project = await repo.findManagedProject(managerId, projectId);
    if (!project) fail(403, "Project not found or not assigned to you");

    const rows = await repo.listUsageLogs(projectId, { equipmentId, activityId, dateFrom, dateTo });
    return rows.map(mapLog);
  },

  async listMaintenances(managerId, { projectId, status, equipmentId, severity } = {}) {
    if (!managerId) fail(401, "Project Manager ID is required");
    if (!projectId) fail(400, "Project ID is required");
    const project = await repo.findManagedProject(managerId, projectId);
    if (!project) fail(403, "Project not found or not assigned to you");

    const rows = await repo.listMaintenances(projectId, { status, equipmentId, severity });
    return rows.map((m) => ({
      id: m.id,
      maintenanceNumber: m.maintenanceNumber,
      equipmentId: m.equipmentId,
      equipmentCode: m.equipmentCode,
      equipmentName: m.equipmentName,
      reportDate: m.reportDate,
      issueType: m.issueType,
      severity: m.severity,
      description: m.description,
      breakdownCause: m.breakdownCause,
      actionTaken: m.actionTaken,
      status: m.status,
      downtimeHours: toNumber(m.downtimeHours),
      estimatedCost: toNumber(m.estimatedCost),
      actualCost: toNumber(m.actualCost),
      repairDate: m.repairDate,
      repairedBy: m.repairedBy,
      reportedByName: m.reportedByName,
      notes: m.notes,
      createdAt: m.createdAt,
    }));
  },

  async createMaintenance(managerId, payload = {}) {
    const projectId = text(payload.projectId);
    if (!projectId) fail(400, "Project is required");
    const project = await repo.findManagedProject(managerId, projectId);
    if (!project) fail(403, "Project not found or not assigned to you");

    const equipmentId = text(payload.equipmentId);
    if (!equipmentId) fail(400, "Equipment is required");
    const equipment = await repo.findEquipmentById(equipmentId);
    if (!equipment) fail(404, "Equipment not found");

    const row = await repo.createMaintenance({
      ...payload,
      equipmentId,
      projectId,
      reportedById: managerId,
    });
    return row;
  },

  async resolveMaintenance(managerId, maintenanceId, payload = {}) {
    const current = await prisma.$queryRaw`SELECT * FROM equipment_maintenances WHERE id = ${maintenanceId} LIMIT 1`;
    if (!current[0]) fail(404, "Maintenance record not found");
    const row = current[0];
    const project = await repo.findManagedProject(managerId, row.projectId);
    if (!project) fail(403, "Maintenance does not belong to your project");

    const resolved = await repo.resolveMaintenance(maintenanceId, {
      status: payload.status || "RESOLVED",
      actionTaken: payload.actionTaken,
      actualCost: payload.actualCost !== undefined ? payload.actualCost : undefined,
      repairDate: payload.repairDate || null,
      repairedBy: payload.repairedBy || null,
    });
    return resolved;
  },

  async getCosts(managerId, projectId) {
    if (!managerId) fail(401, "Project Manager ID is required");
    if (!projectId) fail(400, "Project ID is required");
    const project = await repo.findManagedProject(managerId, projectId);
    if (!project) fail(403, "Project not found or not assigned to you");

    const [summary, byActivity] = await Promise.all([
      repo.getCostsSummary(projectId),
      repo.getCostsByActivity(projectId),
    ]);

    return {
      projectId,
      summary,
      byActivity: byActivity.map((row) => ({
        activityId: row.id,
        activityTitle: row.activityTitle,
        planned: Number(row.planned || 0),
        actual: {
          fuel: Number(row.fuel || 0),
        },
        usageLogs: row.usageLogs,
      })),
    };
  },

  async updatePlanActual(managerId, planItemId, payload = {}) {
    const row = await repo.findPlanItem(planItemId);
    if (!row) fail(404, "Equipment plan line not found");
    const project = await repo.findManagedProject(managerId, row.projectId);
    if (!project) fail(403, "Plan line does not belong to your project");

    const actualCost = Number(payload.actualCost || 0);
    if (!Number.isFinite(actualCost) || actualCost < 0) fail(400, "Actual cost must be a non-negative number");

    await repo.updatePlanActual(planItemId, actualCost);
    return { id: planItemId, actualCost };
  },
};
