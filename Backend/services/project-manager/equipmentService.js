import { pmEquipmentRepository as repo } from "../../repositories/project-manager/equipmentRepository.js";
import { pmActivityRepository } from "../../repositories/project-manager/activityRepository.js";
import { sumAllocatedFromNotes } from "./resourcePlanAllocation.js";
import prisma from "../../config/prisma.js";

const CATEGORIES = new Set([
  "EARTHMOVING",
  "CONCRETE",
  "LIFTING",
  "HAULAGE_TRANSPORT",
  "POWER_ENERGY",
  "COMPACTING",
  "OTHER",
]);
const OWNERSHIPS = new Set(["COMPANY_OWNED", "RENTED"]);
const RATE_UNITS = new Set(["HOUR", "DAY", "WEEK", "MONTH", "FIXED"]);
const DURATION_UNITS = new Set(["HOURS", "DAYS", "WEEKS", "MONTHS"]);

const fail = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  throw error;
};

const text = (value) => String(value || "").trim();
const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;
const toNumber = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.round(parsed * 100) / 100 : 0;
};

const inferCategory = (name) => {
  const value = String(name || "").toLowerCase();
  if (/(crane|lifting|hoist|forklift)/.test(value)) return "LIFTING";
  if (/(truck|dump|tipper|haul|transport|trailer)/.test(value)) return "HAULAGE_TRANSPORT";
  if (/(compact|roller|vibrat)/.test(value)) return "COMPACTING";
  if (/(generator|pump|power|compressor|welder)/.test(value)) return "POWER_ENERGY";
  if (/(mixer|concrete|batch)/.test(value)) return "CONCRETE";
  if (/(excavat|dozer|loader|grader|backhoe|earthmov|bulldozer)/.test(value)) return "EARTHMOVING";
  return "OTHER";
};

const parseQuantity = (value, label = "Planned quantity") => {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 999) {
    fail(400, `${label} must be a whole number between 1 and 999`);
  }
  return parsed;
};

const normalizeUnit = (value, allowed, fallback) => {
  const raw = text(value).toUpperCase();
  if (!raw) return fallback;
  const map = {
    HOURLY: "HOUR",
    HOURS: "HOUR",
    DAILY: "DAY",
    DAYS: "DAY",
    WEEKLY: "WEEK",
    WEEKS: "WEEK",
    MONTHLY: "MONTH",
    MONTHS: "MONTH",
    FIXED: "FIXED",
  };
  const normalized = map[raw] || raw;
  if (allowed === "RATE") {
    if (!RATE_UNITS.has(normalized)) return fallback;
    return normalized;
  }
  if (allowed === "DURATION") {
    const durMap = { HOUR: "HOURS", DAY: "DAYS", WEEK: "WEEKS", MONTH: "MONTHS" };
    const dur = durMap[normalized] || normalized;
    if (!DURATION_UNITS.has(dur)) return fallback;
    return dur;
  }
  return normalized;
};

const computeEstimatedCost = ({ plannedQuantity, duration, durationUnit, estimatedRate, rateUnit }) => {
  const qty = toNumber(plannedQuantity);
  const dur = Math.max(0, toNumber(duration));
  const rate = Math.max(0, toNumber(estimatedRate));
  const dUnit = normalizeUnit(durationUnit, "DURATION", "DAYS");
  const rUnit = normalizeUnit(rateUnit, "RATE", "DAY");
  const hoursPerDuration = { HOURS: 1, DAYS: 24, WEEKS: 168, MONTHS: 720 }[dUnit] || 24;
  const totalHours = dur * hoursPerDuration;
  if (rUnit === "FIXED") return round2(qty * rate);
  const unitsByRate = {
    HOUR: totalHours,
    DAY: totalHours / 24,
    WEEK: totalHours / 168,
    MONTH: totalHours / 720,
  }[rUnit] ?? totalHours / 24;
  return round2(qty * rate * unitsByRate);
};

const mapPlan = (row) => {
  const plannedQuantity = toNumber(row.plannedQuantity);
  const allocatedQuantity = toNumber(row.allocatedQuantity ?? 0);
  return {
    id: row.id,
    projectId: row.projectId,
    name: row.name,
    category: row.category,
    ownership: row.ownership || "COMPANY_OWNED",
    plannedQuantity,
    duration: toNumber(row.duration),
    durationUnit: row.durationUnit || "DAYS",
    estimatedRate: toNumber(row.estimatedRate),
    rateUnit: row.rateUnit || "DAY",
    estimatedCost: toNumber(row.estimatedCost),
    actualCost: toNumber(row.actualCost),
    allocatedQuantity,
    assignedQuantity: allocatedQuantity,
    remainingQuantity: Math.max(0, round2(plannedQuantity - allocatedQuantity)),
    gap: round2(plannedQuantity - allocatedQuantity),
    activityId: row.activityId || null,
    activityName: row.activityName || "",
    startDate: row.startDate || null,
    endDate: row.endDate || null,
    status: row.status || "ACTIVE",
    notes: row.notes || "",
    createdAt: row.createdAt || null,
    updatedAt: row.updatedAt || null,
  };
};

const mapUsageLog = (row) => ({
  id: row.id,
  equipmentId: row.equipmentId,
  equipmentCode: row.equipmentCode,
  equipmentName: row.equipmentName,
  category: row.category,
  ownership: row.ownership || null,
  projectId: row.projectId,
  activityDate: row.activityDate,
  operatingHours: toNumber(row.operatingHours),
  fuelConsumedLiters: toNumber(row.fuelConsumedLiters),
  activityId: row.activityId || null,
  activityName: row.activityName || row.activityTitle || null,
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
  loggedByName: row.loggedByName || null,
});

const mapEquipment = (row) => ({
  id: row.id,
  code: row.code,
  name: row.name,
  model: row.model || "",
  category: row.category,
  ownership: row.ownership,
  supplierName: row.supplierName || "",
  supplierContact: row.supplierContact || "",
  rentalRateDailyETB: row.rentalRateDailyETB === null || row.rentalRateDailyETB === undefined ? null : toNumber(row.rentalRateDailyETB),
  internalCostPerDayETB: row.internalCostPerDayETB === null || row.internalCostPerDayETB === undefined ? null : toNumber(row.internalCostPerDayETB),
  rentalStartDate: row.rentalStartDate || null,
  rentalEndDate: row.rentalEndDate || null,
  hourlyRate: row.hourlyRate === null || row.hourlyRate === undefined ? null : toNumber(row.hourlyRate),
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

const mapAllocation = (a) => ({
  id: a.id,
  equipmentId: a.equipmentId,
  equipmentCode: a.equipmentCode,
  equipmentName: a.equipmentName,
  equipmentModel: a.equipmentModel || "",
  category: a.category,
  ownership: a.ownership,
  equipmentStatus: a.equipmentStatus,
  equipmentCondition: a.equipmentCondition,
  serialOrPlate: a.serialOrPlate || "",
  rentalRateDailyETB: a.rentalRateDailyETB === null || a.rentalRateDailyETB === undefined ? null : toNumber(a.rentalRateDailyETB),
  rentalStartDate: a.rentalStartDate || null,
  rentalEndDate: a.rentalEndDate || null,
  activityId: a.activityId || null,
  activityTitle: a.activityTitle || a.assignedActivityName || "",
  requestId: a.requestId || null,
  quantity: Number(a.quantity || 1),
  returnedQuantity: Number(a.returnedQuantity || 0),
  remainingQuantity: Math.max(0, Number(a.quantity || 1) - Number(a.returnedQuantity || 0)),
  batchId: a.batchId || null,
  startDate: a.startDate,
  endDate: a.endDate,
  status: a.status,
  handoverCondition: a.handoverCondition || null,
  handoverNotes: a.handoverNotes || null,
  handoverAt: a.handoverAt || null,
  dispatchRef: a.dispatchRef || null,
  gatePassRef: a.gatePassRef || null,
  recipientName: a.recipientName || null,
  returnedAt: a.returnedAt || null,
  returnDate: a.returnDate || null,
  returnCondition: a.returnCondition || null,
  returnReport: a.returnReport || a.returnNotes || null,
  returnNotes: a.returnNotes || null,
  finalHourMeter: a.finalHourMeter === null || a.finalHourMeter === undefined ? null : toNumber(a.finalHourMeter),
  createdAt: a.createdAt,
  updatedAt: a.updatedAt,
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

      return planRows
        .filter((row) => (row.status || "ACTIVE") === "ACTIVE")
        .map((row) => {
        const plannedQuantity = toNumber(row.plannedQuantity);
        const allocated = sumAllocatedFromNotes(activities, "requiredEquipment", row.name);
        return {
          planItemId: row.id,
          name: row.name,
          category: row.category,
          ownership: row.ownership || "COMPANY_OWNED",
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

    let category = text(payload.category).toUpperCase();
    if (!category) category = inferCategory(name);
    if (!CATEGORIES.has(category)) fail(400, "Select a valid equipment category");

    const ownershipRaw = text(payload.ownership || "COMPANY_OWNED").toUpperCase().replace(/\s+/g, "_");
    const ownership = ownershipRaw === "RENTED" || ownershipRaw === "COMPANY-OWNED" || ownershipRaw === "COMPANY_OWNED"
      ? (ownershipRaw === "RENTED" ? "RENTED" : "COMPANY_OWNED")
      : "COMPANY_OWNED";
    if (!OWNERSHIPS.has(ownership)) fail(400, "Ownership type must be Company-owned or Rented");

    const plannedQuantity = parseQuantity(payload.plannedQuantity);
    const duration = payload.duration === undefined || payload.duration === "" ? 1 : Number(payload.duration);
    if (!Number.isFinite(duration) || duration < 0) fail(400, "Required duration must be a valid number");
    const durationUnit = normalizeUnit(payload.durationUnit || "DAYS", "DURATION", "DAYS");
    const estimatedRate = payload.estimatedRate === undefined || payload.estimatedRate === "" ? 0 : Number(payload.estimatedRate);
    if (!Number.isFinite(estimatedRate) || estimatedRate < 0) fail(400, "Estimated rate must be a valid non-negative number");
    const rateUnit = normalizeUnit(payload.rateUnit || "DAY", "RATE", "DAY");
    const estimatedCost = computeEstimatedCost({ plannedQuantity, duration, durationUnit, estimatedRate, rateUnit });

    const activityId = payload.activityId ? text(payload.activityId) : null;
    let activityName = text(payload.activityName) || null;
    if (activityId && !activityName) {
      const activities = await repo.findProjectActivities(projectId);
      activityName = activities.find((a) => a.id === activityId)?.title || null;
    }
    const notes = text(payload.notes).slice(0, 500);
    const startDate = payload.startDate ? new Date(payload.startDate) : null;
    const endDate = payload.endDate ? new Date(payload.endDate) : null;
    if (startDate && Number.isNaN(startDate.getTime())) fail(400, "Enter a valid start date");
    if (endDate && Number.isNaN(endDate.getTime())) fail(400, "Enter a valid end date");
    if (startDate && endDate && endDate < startDate) fail(400, "End date cannot be before the start date");

    const existing = await repo.findPlanItemByName(projectId, name);
    if (existing && (existing.status || "ACTIVE") !== "ARCHIVED") {
      fail(409, `${name} is already in the equipment plan`);
    }

    if (existing && existing.status === "ARCHIVED") {
      const restored = await repo.updatePlanItem(existing.id, {
        name,
        category,
        plannedQuantity,
        notes,
        ownership,
        duration,
        durationUnit,
        estimatedRate,
        rateUnit,
        estimatedCost,
        activityId,
        activityName,
        startDate,
        endDate,
        status: "ACTIVE",
      });
      return mapPlan({ ...restored, allocatedQuantity: 0 });
    }

    const row = await repo.insertPlanItem({
      projectId,
      name,
      category,
      plannedQuantity,
      notes,
      ownership,
      duration,
      durationUnit,
      estimatedRate,
      rateUnit,
      estimatedCost,
      activityId,
      activityName,
      startDate,
      endDate,
      status: "ACTIVE",
      createdById: managerId,
    });
    return mapPlan({ ...row, allocatedQuantity: 0 });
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
      payload.category === undefined ? row.category : text(payload.category).toUpperCase() || inferCategory(name);
    if (!CATEGORIES.has(category)) fail(400, "Select a valid equipment category");

    const plannedQuantity =
      payload.plannedQuantity === undefined
        ? Number(row.plannedQuantity)
        : parseQuantity(payload.plannedQuantity);

    const ownershipRaw = payload.ownership === undefined ? row.ownership || "COMPANY_OWNED" : text(payload.ownership).toUpperCase().replace(/\s+/g, "_");
    const ownership = ownershipRaw === "RENTED" ? "RENTED" : "COMPANY_OWNED";
    if (!OWNERSHIPS.has(ownership)) fail(400, "Ownership type must be Company-owned or Rented");

    const duration =
      payload.duration === undefined || payload.duration === ""
        ? Number(row.duration || 0)
        : Number(payload.duration);
    if (!Number.isFinite(duration) || duration < 0) fail(400, "Required duration must be a valid number");
    const durationUnit =
      payload.durationUnit === undefined
        ? normalizeUnit(row.durationUnit || "DAYS", "DURATION", "DAYS")
        : normalizeUnit(payload.durationUnit, "DURATION", "DAYS");
    const estimatedRate =
      payload.estimatedRate === undefined || payload.estimatedRate === ""
        ? Number(row.estimatedRate || 0)
        : Number(payload.estimatedRate);
    if (!Number.isFinite(estimatedRate) || estimatedRate < 0) fail(400, "Estimated rate must be a valid non-negative number");
    const rateUnit =
      payload.rateUnit === undefined
        ? normalizeUnit(row.rateUnit || "DAY", "RATE", "DAY")
        : normalizeUnit(payload.rateUnit, "RATE", "DAY");
    const estimatedCost = computeEstimatedCost({ plannedQuantity, duration, durationUnit, estimatedRate, rateUnit });

    const activityId = payload.activityId === undefined ? row.activityId : payload.activityId ? text(payload.activityId) : null;
    let activityName = payload.activityName === undefined ? row.activityName : text(payload.activityName) || null;
    if (payload.activityId !== undefined && activityId && payload.activityName === undefined) {
      const activities = await repo.findProjectActivities(row.projectId);
      activityName = activities.find((a) => a.id === activityId)?.title || null;
    }
    const startDate = payload.startDate === undefined ? row.startDate : payload.startDate ? new Date(payload.startDate) : null;
    const endDate = payload.endDate === undefined ? row.endDate : payload.endDate ? new Date(payload.endDate) : null;
    if (startDate && Number.isNaN(new Date(startDate).getTime())) fail(400, "Enter a valid start date");
    if (endDate && Number.isNaN(new Date(endDate).getTime())) fail(400, "Enter a valid end date");
    if (startDate && endDate && new Date(endDate) < new Date(startDate)) fail(400, "End date cannot be before the start date");

    const notes = payload.notes === undefined ? text(row.notes) : text(payload.notes).slice(0, 500);
    const status = payload.status ? text(payload.status).toUpperCase() : row.status || "ACTIVE";
    if (!["ACTIVE", "ARCHIVED"].includes(status)) fail(400, "Plan status must be ACTIVE or ARCHIVED");

    const duplicate = await repo.findPlanItemByName(row.projectId, name);
    if (duplicate && duplicate.id !== planItemId) fail(409, `${name} is already in the equipment plan`);

    const updated = await repo.updatePlanItem(planItemId, {
      name,
      category,
      plannedQuantity,
      notes,
      ownership,
      duration,
      durationUnit,
      estimatedRate,
      rateUnit,
      estimatedCost,
      activityId,
      activityName,
      startDate,
      endDate,
      status,
    });
    const detailed = (await repo.findPlanItemsDetailed(row.projectId)).find((item) => item.id === planItemId);
    return mapPlan(detailed || { ...updated, allocatedQuantity: 0 });
  },

  async deletePlanItem(managerId, planItemId) {
    const row = await repo.findPlanItem(planItemId);
    if (!row) fail(404, "Equipment plan line not found");

    const project = await repo.findManagedProject(managerId, row.projectId);
    if (!project) fail(403, "Plan line does not belong to your project");

    const linked = await repo.countPlanAllocations(row.projectId, {
      name: row.name,
      activityId: row.activityId,
      category: row.category,
    });
    if (linked > 0) {
      fail(409, "This plan line has active assignments. Archive it instead of deleting so assignment history is preserved.");
    }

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
        allocations: [],
        activities: [],
        summary: { planLines: 0, plannedUnits: 0, fleetCount: 0, onSite: 0, maintenance: 0, available: 0, assigned: 0, rented: 0 },
      };
    }

    const [planRows, equipmentRows, allocationRows, activities] = await Promise.all([
      repo.findPlanItemsDetailed(project.id),
      repo.findProjectEquipment(project.id),
      repo.listAllocations(project.id),
      repo.findProjectActivities(project.id),
    ]);

    const today = new Date();
    const allocations = allocationRows.map(mapAllocation);
    const equipment = equipmentRows.map((row) => {
      const item = mapEquipment(row);
      const activeForUnit = allocations.filter(
        (a) => a.equipmentId === item.id && a.status === "ACTIVE"
      );
      const busyNow = activeForUnit.some(
        (a) => new Date(a.startDate) <= today && new Date(a.endDate) >= today
      );
      const blocked = ["MAINTENANCE", "UNDER_MAINTENANCE", "RETURNED"].includes(item.status);
      const availableQuantity = blocked || busyNow ? 0 : 1;
      const currentAllocation = activeForUnit.find(
        (a) => new Date(a.startDate) <= today && new Date(a.endDate) >= today
      ) || activeForUnit[0] || null;
      return {
        ...item,
        availableQuantity,
        assignedQuantity: activeForUnit.reduce((sum, a) => sum + (a.remainingQuantity || 0), 0),
        activeAllocationId: currentAllocation?.id || null,
        activityId: currentAllocation?.activityId || item.assignedActivityId || null,
        activityTitle: currentAllocation?.activityTitle || item.assignedActivityName || "",
        rentalStartDate: item.rentalStartDate || currentAllocation?.startDate || null,
        rentalEndDate: item.rentalEndDate || currentAllocation?.endDate || null,
      };
    });
    const planItems = planRows.map(mapPlan);
    return {
      projects,
      project,
      planItems,
      equipment,
      allocations,
      activities,
      summary: {
        planLines: planItems.filter((item) => (item.status || "ACTIVE") === "ACTIVE").length,
        plannedUnits: planItems
          .filter((item) => (item.status || "ACTIVE") === "ACTIVE")
          .reduce((sum, item) => sum + item.plannedQuantity, 0),
        fleetCount: equipment.length,
        onSite: equipment.filter((item) => item.status === "ON_SITE").length,
        maintenance: equipment.filter((item) => item.status === "MAINTENANCE" || item.status === "UNDER_MAINTENANCE").length,
        available: equipment.filter((item) => item.availableQuantity > 0).length,
        assigned: equipment.filter((item) => item.assignedQuantity > 0).length,
        rented: equipment.filter((item) => item.ownership === "RENTED").length,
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
      allocations: allocations.map(mapAllocation),
      usageLogs: logs.map(mapUsageLog),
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
    return rows.map(mapAllocation);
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
    if (Number.isNaN(new Date(startDate).getTime()) || Number.isNaN(new Date(endDate).getTime())) {
      fail(400, "Enter valid start and end dates");
    }
    if (new Date(endDate) < new Date(startDate)) fail(400, "End date must be after start date");

    const quantity = payload.quantity === undefined || payload.quantity === "" ? 1 : Number(payload.quantity);
    if (!Number.isInteger(quantity) || quantity < 1) fail(400, "Assignment quantity must be a whole number of at least 1");
    if (quantity > 1) {
      fail(400, "Each equipment unit can only be assigned one quantity at a time. Register separate units to assign more.");
    }

    const activityId = payload.activityId ? text(payload.activityId) : null;
    let activityName = text(payload.activityName) || null;
    if (activityId && !activityName) {
      const activities = await repo.findProjectActivities(projectId);
      activityName = activities.find((a) => a.id === activityId)?.title || null;
    }
    if (activityId && !activityName) fail(400, "Selected activity was not found on this project");

    const conflict = await repo.findOverlapConflict(equipmentId, startDate, endDate, null);
    if (conflict) fail(409, "Equipment is already assigned during this period");

    const notes = text(payload.notes || payload.handoverNotes) || null;
    const batchId = text(payload.batchId) || null;
    const row = await repo.createAllocation({
      equipmentId,
      projectId,
      activityId,
      activityName,
      requestId: payload.requestId || null,
      startDate,
      endDate,
      quantity,
      batchId,
      allocatedById: managerId,
      handoverCondition: text(payload.handoverCondition) || equipment.condition || null,
      handoverNotes: notes,
    });
    return mapAllocation(row);
  },

  async reassignAllocation(managerId, allocationId, payload = {}) {
    const current = await prisma.$queryRaw`SELECT * FROM equipment_allocations WHERE id = ${allocationId} LIMIT 1`;
    if (!current[0]) fail(404, "Allocation not found");
    const row = current[0];
    const project = await repo.findManagedProject(managerId, row.projectId);
    if (!project) fail(403, "Allocation does not belong to your project");
    if (row.status !== "ACTIVE") fail(409, "Only active assignments can be edited");

    const startDate = payload.startDate || row.startDate;
    const endDate = payload.endDate || row.endDate;
    if (new Date(endDate) < new Date(startDate)) fail(400, "End date must be after start date");

    const quantity = payload.quantity === undefined || payload.quantity === "" ? Number(row.quantity || 1) : Number(payload.quantity);
    if (!Number.isInteger(quantity) || quantity < 1) fail(400, "Assignment quantity must be a whole number of at least 1");
    if (quantity > 1) fail(400, "Each equipment unit can only be assigned a quantity of 1");

    const activityId = payload.activityId === undefined ? row.activityId : text(payload.activityId) || null;
    let activityName = text(payload.activityName) || null;
    if (activityId && !activityName) {
      const activities = await repo.findProjectActivities(row.projectId);
      activityName = activities.find((a) => a.id === activityId)?.title || null;
    }

    const conflict = await repo.findOverlapConflict(row.equipmentId, startDate, endDate, allocationId);
    if (conflict) fail(409, "Equipment is already assigned during this period");

    const updated = await repo.reassignAllocation(allocationId, {
      activityId,
      activityName,
      startDate,
      endDate,
      quantity,
      notes: payload.notes,
    });
    if (updated?.conflict) fail(409, "Equipment is already assigned during this period");
    return mapAllocation(updated);
  },

  async releaseAllocation(managerId, allocationId, payload = {}) {
    const current = await prisma.$queryRaw`SELECT * FROM equipment_allocations WHERE id = ${allocationId} LIMIT 1`;
    if (!current[0]) fail(404, "Allocation not found");
    const row = current[0];
    const project = await repo.findManagedProject(managerId, row.projectId);
    if (!project) fail(403, "Allocation does not belong to your project");
    if (row.status !== "ACTIVE") fail(409, "Assignment is already released or cancelled");

    const totalQty = Number(row.quantity || 1);
    const alreadyReturned = Number(row.returnedQuantity || 0);
    const remainingQty = Math.max(0, totalQty - alreadyReturned);
    if (payload.returnedQuantity !== undefined && payload.returnedQuantity !== null && payload.returnedQuantity !== "") {
      const requestedReturn = Number(payload.returnedQuantity);
      if (!Number.isInteger(requestedReturn) || requestedReturn < 1 || requestedReturn > remainingQty) {
        fail(400, `Return quantity must be a whole number between 1 and ${remainingQty}`);
      }
    }

    const conditionRaw = text(payload.returnCondition || payload.condition).toUpperCase();
    const validConditions = new Set(["EXCELLENT", "GOOD", "FAIR", "POOR", "NEEDS_REPAIR", "DAMAGED"]);
    const returnCondition = conditionRaw && validConditions.has(conditionRaw) ? conditionRaw : conditionRaw ? null : "GOOD";
    if (conditionRaw && !returnCondition) fail(400, "Select a valid return condition");

    const released = await repo.releaseAllocation(allocationId, {
      returnCondition,
      finalHourMeter: payload.finalHourMeter || payload.hourMeter || null,
      returnNotes: payload.returnNotes || payload.notes || null,
      returnReport: text(payload.returnReport || payload.notes) || null,
      returnDate: payload.returnDate || null,
      returnedQuantity: payload.returnedQuantity ?? payload.quantity,
      returnedById: managerId,
      returnToSupplier: payload.returnToSupplier === true,
    });
    if (released?.error) fail(400, released.error);
    const mapped = mapAllocation(released);
    if (mapped.remainingQuantity <= 0) {
      await prisma.equipmentRequest.updateMany({
        where: {
          allocatedEquipmentId: row.equipmentId,
          status: { in: ["CONFIRMED", "IN_USE", "DELIVERED", "PARTIALLY_RECEIVED"] },
        },
        data: { status: "RETURNED" },
      });
    }
    return mapped;
  },

  async listUsageLogs(managerId, { projectId, equipmentId, activityId, dateFrom, dateTo } = {}) {
    if (!managerId) fail(401, "Project Manager ID is required");
    if (!projectId) fail(400, "Project ID is required");
    const project = await repo.findManagedProject(managerId, projectId);
    if (!project) fail(403, "Project not found or not assigned to you");

    const rows = await repo.listUsageLogs(projectId, { equipmentId, activityId, dateFrom, dateTo });
    return rows.map(mapUsageLog);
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

  async getCosts(managerId, query = {}) {
    if (!managerId) fail(401, "Project Manager ID is required");
    const projectId = text(typeof query === "string" ? query : query.projectId);
    if (!projectId) fail(400, "Project ID is required");
    const project = await repo.findManagedProject(managerId, projectId);
    if (!project) fail(403, "Project not found or not assigned to you");

    const filters = typeof query === "string" ? {} : query;
    const ownershipFilter = text(filters.ownership || filters.equipmentType).toUpperCase();
    const statusFilter = text(filters.status).toUpperCase();
    const activityFilter = text(filters.activityId);
    const dateFrom = filters.dateFrom || null;
    const dateTo = filters.dateTo || null;

    const [summary, byActivity, rowsRaw, receiptsRaw, budgetRow, usageRows] = await Promise.all([
      repo.getCostsSummary(projectId),
      repo.getCostsByActivity(projectId),
      repo.findCostEquipmentRows(projectId),
      repo.findProjectReceiptReports(projectId),
      repo.getProjectEquipmentBudget(projectId),
      repo.listUsageLogs(projectId, { activityId: activityFilter || undefined, dateFrom: dateFrom || undefined, dateTo: dateTo || undefined }),
    ]);

    const equipmentBudget = toNumber(budgetRow?.equipmentBudget);
    const actualExpenditure = summary.actualTotal;
    const remainingBudget = round2(equipmentBudget - actualExpenditure);

    const allRows = rowsRaw.map((row) => {
      const rentalCost = toNumber(row.rentalCostTotal);
      const operatingCost = toNumber(row.operatingCostTotal);
      const fuelCost = round2(toNumber(row.fuelLiters) * toNumber(row.fuelPricePerLiter));
      const maintenanceCost = toNumber(row.maintenanceCost);
      const transportationCost = row.ownership === "RENTED" ? toNumber(row.rentalTransportationCost) : 0;
      const actualCost = round2(rentalCost + operatingCost + fuelCost + maintenanceCost + transportationCost);
      const rawStatus = String(row.status || "").toUpperCase();
      const utilizationStatus = ["ASSIGNED", "ON_SITE"].includes(rawStatus)
        ? "IN_USE"
        : ["MAINTENANCE", "UNDER_MAINTENANCE"].includes(rawStatus)
          ? "MAINTENANCE"
          : rawStatus === "RETURNED"
            ? "RETURNED"
            : "AVAILABLE";
      return {
        id: row.id,
        code: row.code,
        name: row.name,
        equipmentName: row.name,
        model: row.model || "",
        category: row.category,
        ownership: row.ownership,
        status: utilizationStatus,
        rawStatus,
        condition: row.condition,
        serialOrPlate: row.serialOrPlate || "",
        activityId: row.assignedActivityId || null,
        activityTitle: row.activityTitle || row.assignedActivityName || "",
        operatingHours: round2(toNumber(row.equipmentOperatingHours) || toNumber(row.loggedHours)),
        loggedHours: round2(toNumber(row.loggedHours)),
        usageCount: Number(row.usageCount || 0),
        assignedQuantity: Number(row.assignedQuantity || 0),
        rentalStartDate: row.rentalStartDate || null,
        rentalEndDate: row.rentalEndDate || null,
        rentalRateDailyETB: row.rentalRateDailyETB === null || row.rentalRateDailyETB === undefined ? null : toNumber(row.rentalRateDailyETB),
        hourlyRate: row.hourlyRate === null || row.hourlyRate === undefined ? null : toNumber(row.hourlyRate),
        rentalCost: round2(rentalCost),
        operatingCost: round2(operatingCost),
        fuelCost,
        maintenanceCost: round2(maintenanceCost),
        transportationCost: round2(transportationCost),
        usageCost: toNumber(row.usageCost),
        actualCost,
        currentHourMeter: toNumber(row.currentHourMeter),
        activityFilter: row.assignedActivityId || null,
      };
    });

    const parsedFrom = dateFrom ? new Date(dateFrom) : null;
    const parsedTo = dateTo ? new Date(dateTo) : null;
    const rangeStart = parsedFrom && !Number.isNaN(parsedFrom.getTime()) ? parsedFrom : null;
    const rangeEnd = parsedTo && !Number.isNaN(parsedTo.getTime()) ? new Date(parsedTo.getTime() + 86400000 - 1) : null;
    const hasDateFilter = Boolean(rangeStart || rangeEnd);
    const usageEquipmentIds = new Set(usageRows.map((log) => log.equipmentId));

    const rows = allRows.filter((row) => {
      if (ownershipFilter && ownershipFilter !== "ALL" && row.ownership !== ownershipFilter) return false;
      if (statusFilter && statusFilter !== "ALL" && row.status !== statusFilter) return false;
      if (activityFilter && activityFilter !== "ALL" && row.activityId !== activityFilter) return false;
      if (hasDateFilter) {
        if (usageEquipmentIds.has(row.id)) return true;
        const rentalStart = row.rentalStartDate ? new Date(row.rentalStartDate) : null;
        const rentalEnd = row.rentalEndDate ? new Date(row.rentalEndDate) : null;
        const startsBeforeEnd = !rangeEnd || (rentalStart && rentalStart <= rangeEnd);
        const endsAfterStart = !rangeStart || !rentalEnd || rentalEnd >= rangeStart;
        if (rentalStart && startsBeforeEnd && endsAfterStart) return true;
        return false;
      }
      return true;
    });

    const usageLogs = usageRows.map(mapUsageLog).filter((log) => {
      if (ownershipFilter && ownershipFilter !== "ALL" && log.ownership && log.ownership !== ownershipFilter) return false;
      if (activityFilter && activityFilter !== "ALL" && log.activityId !== activityFilter) return false;
      return true;
    });

    const receipts = receiptsRaw.map((row) => ({
      id: row.id,
      requestNumber: row.requestNumber,
      equipmentName: row.resolvedEquipmentName || row.equipmentName,
      equipmentCode: row.equipmentCode || null,
      equipmentType: row.equipmentType,
      ownership: row.equipmentOwnership || null,
      allocatedEquipmentId: row.allocatedEquipmentId || null,
      activityId: row.relatedActivityId || null,
      activityTitle: row.activityTitle || row.relatedActivityName || "",
      approvedQuantity: Number(row.approvedQuantity || 0),
      deliveredQuantity: Number(row.deliveredQuantity || 0),
      receivedQuantity: Number(row.receivedQuantity || 0),
      deliveryDate: row.deliveryDate,
      rentalRate: row.rentalRate === null || row.rentalRate === undefined ? toNumber(row.rentalRateDailyETB) : toNumber(row.rentalRate),
      rentalRateUnit: row.rentalRateUnit || "DAY",
      rentalStartDate: row.rentalStartDate || row.equipmentRentalStart || null,
      rentalEndDate: row.rentalEndDate || row.equipmentRentalEnd || null,
      receiptReport: row.receiptReport || "",
      receiptPhotoUrl: row.receiptPhotoUrl || "",
      receiptCondition: row.receiptCondition || "",
      discrepancyReport: row.discrepancyReport || "",
      receivedAt: row.receivedAt || null,
      status: row.status,
      createdAt: row.createdAt,
    }));

    return {
      projectId,
      summary,
      budget: {
        equipmentBudget,
        actualExpenditure,
        remainingBudget,
        projectBudget: toNumber(budgetRow?.projectBudget),
      },
      kpis: {
        availableEquipment: allRows.filter((r) => r.status === "AVAILABLE").length,
        equipmentInUse: allRows.filter((r) => r.status === "IN_USE").length,
        rentedEquipment: allRows.filter((r) => r.ownership === "RENTED").length,
        actualExpenditure,
        remainingBudget,
        equipmentBudget,
      },
      rows,
      usageLogs,
      receipts,
      byActivity: byActivity.map((row) => ({
        activityId: row.id,
        activityTitle: row.activityTitle,
        planned: toNumber(row.planned),
        actual: {
          usageCost: toNumber(row.usageCost),
          fuel: toNumber(row.fuel),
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
