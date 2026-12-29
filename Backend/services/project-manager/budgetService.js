import prisma from "../../config/prisma.js";
import { pmBudgetRepository } from "../../repositories/project-manager/index.js";
import { notificationService } from "../notificationService.js";

const CATEGORY_ORDER = ["MATERIAL", "EQUIPMENT", "WORKFORCE", "OTHER", "CONTINGENCY"];
const AUTO_PLANNED_CATEGORIES = new Set(["MATERIAL", "EQUIPMENT", "WORKFORCE"]);

const CATEGORY_META = {
  MATERIAL: { label: "Material", color: "#3b82f6" },
  EQUIPMENT: { label: "Equipment", color: "#8b5cf6" },
  WORKFORCE: { label: "Workforce", color: "#10b981" },
  OTHER: { label: "Other", color: "#f59e0b" },
  CONTINGENCY: { label: "Contingency", color: "#ec4899" },
};

const LEGACY_ALIASES = {
  MATERIALS: "MATERIAL",
  MATERIAL: "MATERIAL",
  PROCUREMENT: "MATERIAL",
  EQUIPMENT: "EQUIPMENT",
  EQUIPMENT_RENTAL: "EQUIPMENT",
  EQUIPMENT_PURCHASE: "EQUIPMENT",
  EQUIPMENT_REPAIRS: "EQUIPMENT",
  EQUIPMENT_MAINTENANCE: "EQUIPMENT",
  LABOR: "WORKFORCE",
  LABOUR: "WORKFORCE",
  WORKFORCE: "WORKFORCE",
  WAGES: "WORKFORCE",
  PAYROLL: "WORKFORCE",
  SALARY: "WORKFORCE",
  CONTINGENCY: "CONTINGENCY",
  CONTINGENCY_RESERVE: "CONTINGENCY",
};

const CONSOLIDATED_LEGACY_CATEGORIES = new Set([
  "LABOR",
  "LABOUR",
  "WORKFORCE",
  "MATERIALS",
  "MATERIAL",
  "EQUIPMENT",
  "TRANSPORTATION",
  "UTILITIES",
  "OVERHEAD",
  "OTHER",
  "SUBCONTRACTOR",
  "SUBCONTRACTORS",
]);

const fail = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  throw error;
};

const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;
const toNumber = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

function normalizeCategoryKey(value) {
  const key = String(value || "").trim().toUpperCase();
  if (CATEGORY_META[key]) return key;
  if (LEGACY_ALIASES[key]) return LEGACY_ALIASES[key];
  return null;
}

function mapBudgetCategory(value) {
  return normalizeCategoryKey(value) || "OTHER";
}

function mapExpenseCategory(value) {
  const key = normalizeCategoryKey(value);
  if (key === "CONTINGENCY") return "OTHER";
  return key || "OTHER";
}

function categoryLabel(key) {
  return CATEGORY_META[key]?.label || String(key || "Other");
}

function normalizeAllocations(input = {}) {
  const source = input || {};
  const result = {};
  for (const key of CATEGORY_ORDER) {
    const raw = source[key] ?? source[key.toLowerCase()] ?? 0;
    const amount = Number(raw);
    if (!Number.isFinite(amount) || amount < 0) {
      fail(400, `${categoryLabel(key)} budget must be a non-negative number`);
    }
    result[key] = round2(amount);
  }
  return result;
}

function isConsolidatedRow(row) {
  if (!row) return false;
  const category = String(row.category || "").trim().toUpperCase();
  if (!category || category === "FIVE_CATEGORY" || category === "PROJECT_BASELINE") return true;
  const columnValues = [
    row.materialsBudget,
    row.laborBudget,
    row.equipmentBudget,
    row.otherBudget,
    row.contingencyReserve,
    row.transportationBudget,
    row.overheadBudget,
    row.subcontractorBudget,
  ].map(toNumber);
  return columnValues.some((value) => value > 0);
}

function parseBudgetRows(rows = [], project = {}) {
  let consolidated = null;
  const legacy = new Map();

  for (const row of rows) {
    if (!row) continue;
    if (isConsolidatedRow(row)) {
      if (!consolidated) consolidated = row;
      continue;
    }
    const category = mapBudgetCategory(row.category);
    if (!legacy.has(category)) {
      legacy.set(category, toNumber(row.revisedAmount ?? row.allocatedAmount));
    }
  }

  const allocations = { MATERIAL: 0, EQUIPMENT: 0, WORKFORCE: 0, OTHER: 0, CONTINGENCY: 0 };
  let totalBudget = 0;
  let hasBudget = false;
  let lastBudgetUpdate = null;

  if (consolidated) {
    hasBudget = true;
    const categoryUpper = String(consolidated.category || "").trim().toUpperCase();
    allocations.MATERIAL = toNumber(consolidated.materialsBudget);
    allocations.EQUIPMENT = toNumber(consolidated.equipmentBudget);
    allocations.WORKFORCE = toNumber(consolidated.laborBudget);
    allocations.CONTINGENCY = toNumber(consolidated.contingencyReserve);
    if (categoryUpper === "FIVE_CATEGORY") {
      allocations.OTHER = toNumber(consolidated.otherBudget);
    } else {
      allocations.OTHER =
        toNumber(consolidated.otherBudget) +
        toNumber(consolidated.transportationBudget) +
        toNumber(consolidated.overheadBudget) +
        toNumber(consolidated.subcontractorBudget);
      for (const [key, amount] of legacy.entries()) {
        if (CONSOLIDATED_LEGACY_CATEGORIES.has(key)) continue;
        allocations[key] += amount;
      }
    }
    const explicitTotal = toNumber(consolidated.revisedAmount ?? consolidated.allocatedAmount);
    const allocationSum = CATEGORY_ORDER.reduce((sum, key) => sum + allocations[key], 0);
    totalBudget =
      explicitTotal > 0 ? Math.max(explicitTotal, allocationSum) : allocationSum;
    lastBudgetUpdate = consolidated.createdAt || consolidated.updatedAt || null;
  } else if (legacy.size > 0) {
    hasBudget = true;
    for (const [key, amount] of legacy.entries()) {
      allocations[key] += amount;
    }
    totalBudget = CATEGORY_ORDER.reduce((sum, key) => sum + allocations[key], 0);
    lastBudgetUpdate = rows[0]?.createdAt || null;
  } else {
    const fallback = toNumber(project.budget);
    totalBudget = fallback;
  }

  for (const key of CATEGORY_ORDER) allocations[key] = round2(allocations[key]);
  totalBudget = round2(totalBudget);

  return {
    allocations,
    totalBudget,
    hasBudget,
    lastBudgetUpdate,
  };
}

function inclusiveDays(startDate, endDate) {
  if (!startDate) return 1;
  const start = new Date(startDate);
  if (Number.isNaN(start.getTime())) return 1;
  if (!endDate) return 1;
  const end = new Date(endDate);
  if (Number.isNaN(end.getTime())) return 1;
  const diff = Math.floor((end.getTime() - start.getTime()) / 86400000) + 1;
  return Math.max(1, diff);
}

function sourceLabelFor({ sourceType, categoryKey }) {
  const type = String(sourceType || "").trim().toUpperCase();
  if (!type || type === "DIRECT") {
    return categoryKey === "OTHER" ? "Other Expense" : "Expense Ledger (Auto)";
  }
  const labels = {
    PM_MANUAL: "Other (Manual)",
    OTHER_MANUAL: "Other (Manual)",
    LABOR_PAYMENT: "Labor Payment (Auto)",
    MATERIAL_DELIVERY: "Material Delivery (Auto)",
    MATERIAL_PURCHASE: "Material Purchase (Auto)",
    SUPPLIER_INVOICE: "Supplier Invoice (Auto)",
    PURCHASE_ORDER: "Purchase Order (Auto)",
    STOCK_ISSUANCE: "Stock Issuance (Auto)",
    MATERIAL_CONSUMPTION: "Material Consumption (Auto)",
    EQUIPMENT_USAGE: "Equipment Usage (Auto)",
    EQUIPMENT_RENTAL: "Equipment Rental (Auto)",
    EQUIPMENT_MAINTENANCE: "Equipment Maintenance (Auto)",
    ACTIVITY_WORKLOG: "Approved Worklog (Auto)",
    WORKLOG: "Approved Worklog (Auto)",
  };
  if (labels[type]) return labels[type];
  return `${type.replaceAll("_", " ")} (Auto)`;
}

function isReversedStatus(status) {
  return ["REVERSED", "CANCELLED", "CANCELED", "REJECTED"].includes(
    String(status || "").trim().toUpperCase()
  );
}

function isActiveExpense(expense) {
  const approval = String(expense.approvalStatus || "").trim().toUpperCase();
  const status = String(expense.status || "").trim().toUpperCase();
  if (!["APPROVED", "POSTED"].includes(approval)) return false;
  if (isReversedStatus(status)) return false;
  return true;
}

function isManualOtherExpense(expense) {
  const source = String(expense.sourceType || expense.source_type || "").trim().toUpperCase();
  const category = mapExpenseCategory(expense.category);
  return category === "OTHER" && ["PM_MANUAL", "OTHER_MANUAL"].includes(source);
}

function buildHistoryEntry(row) {
  let meta = row.categoryAllocations;
  if (typeof meta === "string") {
    try {
      meta = JSON.parse(meta);
    } catch {
      meta = {};
    }
  }
  meta = meta && typeof meta === "object" ? meta : {};
  const action = String(meta.action || "BUDGET_ADJUSTMENT").toUpperCase();
  const actionLabels = {
    INITIAL_BUDGET: "Initial Budget Set",
    INCREASE: "Budget Increased",
    DECREASE: "Budget Decreased",
    REALLOCATE: "Budget Reallocated",
    CONTINGENCY_TRANSFER: "Contingency Transfer",
    LEGACY_ALLOCATION: "Budget Allocated",
    BUDGET_ADJUSTMENT: "Budget Adjusted",
  };
  return {
    id: row.id,
    action,
    actionLabel: actionLabels[action] || "Budget Adjusted",
    categoryKey: meta.category || null,
    category: meta.categoryLabel || meta.toCategoryLabel || "Overall Budget",
    categoryLabel: meta.categoryLabel || "Overall Budget",
    toCategory: meta.toCategory || null,
    toCategoryLabel: meta.toCategoryLabel || null,
    amountMoved: meta.amountMoved === undefined || meta.amountMoved === null ? null : Number(meta.amountMoved),
    previousAmount: round2(meta.previousAmount ?? Number(row.previousBudget || 0)),
    newAmount: round2(meta.newAmount ?? Number(row.revisedBudget || 0)),
    previousBudget: round2(Number(row.previousBudget || 0)),
    revisedBudget: round2(Number(row.revisedBudget || 0)),
    reason: row.reason || "",
    updatedByName:
      row.currentApprovedByName || row.approvedByName || "Project Manager",
    date: row.revisionDate || row.createdAt,
  };
}

function filterLedger(expenses, filters = {}) {
  let list = [...expenses];
  const { search, category, startDate, endDate } = filters;

  if (search && String(search).trim()) {
    const q = String(search).trim().toLowerCase();
    list = list.filter((item) =>
      [
        item.expenseId,
        item.referenceNumber,
        item.name,
        item.description,
        item.categoryLabel,
        item.source,
        item.relatedActivity,
        item.notes,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q))
    );
  }

  if (category && String(category).toUpperCase() !== "ALL") {
    const normalized = normalizeCategoryKey(category);
    const rawLower = String(category).trim().toLowerCase();
    list = list.filter(
      (item) =>
        (normalized && item.categoryKey === normalized) ||
        item.categoryLabel.toLowerCase() === rawLower ||
        String(item.categoryKey).toLowerCase() === rawLower
    );
  }

  if (startDate) {
    const start = new Date(startDate);
    if (!Number.isNaN(start.getTime())) {
      list = list.filter((item) => new Date(item.date) >= start);
    }
  }
  if (endDate) {
    const end = new Date(endDate);
    if (!Number.isNaN(end.getTime())) {
      end.setUTCHours(23, 59, 59, 999);
      list = list.filter((item) => new Date(item.date) <= end);
    }
  }
  return list;
}

export const pmBudgetService = {
  async getBudgetAndExpenses(managerId, filters = {}) {
    if (!managerId) fail(401, "Project Manager ID is required");

    let project = null;
    if (filters.projectId) {
      project = await pmBudgetRepository.findManagedProject(managerId, filters.projectId);
      if (!project) fail(404, "Project not found or not assigned to your account");
    } else {
      const projects = await pmBudgetRepository.findManagedProjects(managerId);
      project = projects[0] || null;
      if (!project) {
        return {
          project: null,
          summary: {
            totalBudget: 0,
            totalActualExpenses: 0,
            actualExpenses: 0,
            remainingBudget: 0,
            utilizationPercentage: 0,
            currency: "ETB",
            hasBudget: false,
            hasCategoryAllocations: false,
            unallocatedAmount: 0,
            warningLevel: "ok",
            warnings: [],
          },
          categories: [],
          categoryBreakdown: [],
          allocations: { MATERIAL: 0, EQUIPMENT: 0, WORKFORCE: 0, OTHER: 0, CONTINGENCY: 0 },
          charts: { bar: [], pie: [] },
          expenseLedger: { expenses: [], total: 0, unfilteredTotal: 0 },
          budgetHistory: [],
          activities: [],
          meta: { hasBudget: false, lastBudgetUpdate: null, availableContingency: 0 },
        };
      }
    }

    const projectId = project.id;
    const currency = project.currency || "ETB";

    const [
      budgetRows,
      revisions,
      materialPlanCost,
      equipmentPlanCost,
      workforcePlanRows,
      workforceAssignmentRows,
      laborResourcePlanCost,
      deliveries,
      equipmentCostSources,
      workLogs,
      rawExpenses,
      activities,
    ] = await Promise.all([
      pmBudgetRepository.findProjectBudgetRows(projectId),
      pmBudgetRepository.findBudgetRevisions(projectId, 120),
      pmBudgetRepository.findMaterialPlanCost(projectId),
      pmBudgetRepository.findEquipmentPlanCost(projectId),
      pmBudgetRepository.findWorkforcePlanRows(projectId),
      pmBudgetRepository.findWorkforceAssignmentRows(projectId),
      pmBudgetRepository.findResourcePlanLaborCost(projectId),
      pmBudgetRepository.findConfirmedMaterialDeliveries(projectId),
      pmBudgetRepository.findEquipmentCostRows(projectId),
      pmBudgetRepository.findApprovedWorkLogs(projectId),
      pmBudgetRepository.findProjectExpensesDetailed(projectId),
      pmBudgetRepository.findProjectActivities(projectId),
    ]);

    const budgetState = parseBudgetRows(budgetRows, project);
    const { allocations, totalBudget, hasBudget, lastBudgetUpdate } = budgetState;

    // ---- Automatic planned costs from department modules ----
    let workforcePlanCost = 0;
    for (const row of workforcePlanRows) {
      const days = inclusiveDays(row.startDate, row.endDate);
      workforcePlanCost += toNumber(row.plannedWorkers) * toNumber(row.dailyRate) * days;
    }
    if (workforcePlanCost <= 0) {
      for (const row of workforceAssignmentRows) {
        const days = inclusiveDays(row.startDate, row.endDate);
        workforcePlanCost += toNumber(row.dailyRate) * days;
      }
    }
    if (workforcePlanCost <= 0) workforcePlanCost = toNumber(laborResourcePlanCost);

    const plannedCosts = {
      MATERIAL: round2(materialPlanCost),
      EQUIPMENT: round2(equipmentPlanCost),
      WORKFORCE: round2(workforcePlanCost),
      OTHER: 0,
      CONTINGENCY: 0,
    };

    // ---- Unified expense ledger (ProjectExpense + automatic module rows) ----
    const ledger = [];
    const activeExpenses = rawExpenses.filter(isActiveExpense);
    const linkedKeys = new Set();
    const linkedReferences = new Set();
    for (const expense of activeExpenses) {
      if (expense.sourceType && expense.sourceId) {
        linkedKeys.add(
          `${String(expense.sourceType).toUpperCase()}:${expense.sourceId}`
        );
      }
      if (expense.referenceNumber) {
        linkedReferences.add(String(expense.referenceNumber).toLowerCase());
      }
    }

    const toLedgerExpense = (expense, active, manualOther) => {
      const categoryKey = mapExpenseCategory(expense.category);
      const reversed = isReversedStatus(expense.status);
      return {
        id: `expense-${expense.id}`,
        rawId: expense.id,
        expenseId:
          expense.referenceNumber || `EXP-${String(expense.id).slice(0, 8).toUpperCase()}`,
        referenceNumber: expense.referenceNumber || null,
        name: expense.description || "Expense",
        description: expense.description || "Expense",
        categoryKey,
        category: categoryLabel(categoryKey),
        categoryLabel: categoryLabel(categoryKey),
        relatedActivity: expense.activityTitle || "—",
        activityId: expense.activityId || null,
        amount: round2(expense.amount),
        date: expense.expenseDate || expense.createdAt,
        source: sourceLabelFor({ sourceType: expense.sourceType, categoryKey }),
        sourceType: String(expense.sourceType || "DIRECT").toUpperCase(),
        expenseType: expense.expenseType || null,
        paymentStatus: expense.paymentStatus || null,
        status: reversed ? "REVERSED" : expense.status || expense.approvalStatus || "APPROVED",
        approvalStatus: expense.approvalStatus || null,
        isAutomatic: !manualOther,
        isManual: manualOther,
        editable: manualOther && active && !reversed,
        reversible: manualOther && active && !reversed,
        active,
        receiptUrl: expense.receiptUrl || null,
        notes: expense.notes || null,
        recordedByName: expense.recordedByName || "System",
        createdAt: expense.createdAt,
        currency: expense.currency || currency,
      };
    };

    // Generic DIRECT ledger expenses for automatic categories are held back as
    // a fallback so they never double-count confirmed module purchases/costs.
    const directFallbackByCategory = new Map();

    for (const expense of rawExpenses) {
      const active = isActiveExpense(expense);
      const manualOther = isManualOtherExpense(expense);
      if (!active && !manualOther) continue;

      const categoryKey = mapExpenseCategory(expense.category);
      const sourceType = String(expense.sourceType || "DIRECT").trim().toUpperCase();
      if (
        active &&
        !manualOther &&
        AUTO_PLANNED_CATEGORIES.has(categoryKey) &&
        (!sourceType || sourceType === "DIRECT")
      ) {
        if (!directFallbackByCategory.has(categoryKey)) {
          directFallbackByCategory.set(categoryKey, []);
        }
        directFallbackByCategory.get(categoryKey).push(expense);
        continue;
      }

      ledger.push(toLedgerExpense(expense, active, manualOther));
    }

    // Confirmed material purchases → Material actual
    for (const delivery of deliveries) {
      if (!delivery.amount || delivery.amount <= 0) continue;
      const key = `MATERIAL_DELIVERY:${delivery.id}`;
      if (linkedKeys.has(key)) continue;
      if (
        delivery.deliveryNumber &&
        linkedReferences.has(String(delivery.deliveryNumber).toLowerCase())
      ) {
        continue;
      }
      ledger.push({
        id: `delivery-${delivery.id}`,
        rawId: delivery.id,
        expenseId: delivery.deliveryNumber,
        referenceNumber: delivery.deliveryNumber,
        name: `Material purchase — ${delivery.materialName}`,
        description: `Confirmed delivery of ${delivery.materialName}`,
        categoryKey: "MATERIAL",
        category: "Material",
        categoryLabel: "Material",
        relatedActivity: "—",
        activityId: null,
        amount: round2(delivery.amount),
        date: delivery.date,
        source: "Material Delivery (Auto)",
        sourceType: "MATERIAL_DELIVERY",
        expenseType: "MATERIAL_PURCHASE",
        paymentStatus: null,
        status: String(delivery.deliveryStatus || "CONFIRMED").toUpperCase(),
        approvalStatus: "APPROVED",
        isAutomatic: true,
        isManual: false,
        editable: false,
        reversible: false,
        active: true,
        receiptUrl: null,
        notes: [
          delivery.supplierName ? `Supplier: ${delivery.supplierName}` : null,
          `${delivery.receivedQuantity} @ ${delivery.unitPrice} ${currency}`,
        ]
          .filter(Boolean)
          .join(" · "),
        recordedByName: delivery.receivedByName || "Material Module",
        createdAt: delivery.date,
        currency,
      });
    }

    // Equipment rental / operating / fuel / transport costs → Equipment actual
    const addEquipmentRow = ({
      key,
      id,
      expenseId,
      name,
      amount,
      date,
      source,
      sourceType,
      description,
      activityName,
      referenceNumber,
    }) => {
      if (!amount || amount <= 0) return;
      if (linkedKeys.has(key)) return;
      if (referenceNumber && linkedReferences.has(String(referenceNumber).toLowerCase())) return;
      ledger.push({
        id: `equipment-${id}`,
        rawId: id,
        expenseId,
        referenceNumber: referenceNumber || null,
        name,
        description: description || name,
        categoryKey: "EQUIPMENT",
        category: "Equipment",
        categoryLabel: "Equipment",
        relatedActivity: activityName || "—",
        activityId: null,
        amount: round2(amount),
        date,
        source,
        sourceType,
        expenseType: sourceType,
        paymentStatus: null,
        status: "CONFIRMED",
        approvalStatus: "APPROVED",
        isAutomatic: true,
        isManual: false,
        editable: false,
        reversible: false,
        active: true,
        receiptUrl: null,
        notes: null,
        recordedByName: "Equipment Module",
        createdAt: date,
        currency,
      });
    };

    for (const equipment of equipmentCostSources.equipment) {
      const shortCode =
        equipment.code || `EQ-${String(equipment.id).slice(0, 6).toUpperCase()}`;
      addEquipmentRow({
        key: `EQUIPMENT_RENTAL:${equipment.id}`,
        id: `rental-${equipment.id}`,
        expenseId: `RENT-${shortCode}`,
        name: `Rental cost — ${equipment.name}`,
        amount: equipment.rentalCost,
        date: equipment.date,
        source: "Equipment Rental (Auto)",
        sourceType: "EQUIPMENT_RENTAL",
        description: `Confirmed rental cost for ${equipment.name}`,
        activityName: equipment.activityName,
        referenceNumber: equipment.code,
      });
      addEquipmentRow({
        key: `EQUIPMENT_OPERATING:${equipment.id}`,
        id: `operating-${equipment.id}`,
        expenseId: `OPER-${shortCode}`,
        name: `Operating cost — ${equipment.name}`,
        amount: equipment.operatingCost,
        date: equipment.date,
        source: "Equipment Operating (Auto)",
        sourceType: "EQUIPMENT_OPERATING",
        description: `Confirmed operating cost for ${equipment.name}`,
        activityName: equipment.activityName,
        referenceNumber: equipment.code,
      });
      addEquipmentRow({
        key: `EQUIPMENT_FUEL:${equipment.id}`,
        id: `fuel-${equipment.id}`,
        expenseId: `FUEL-${shortCode}`,
        name: `Fuel cost — ${equipment.name}`,
        amount: equipment.fuelCost,
        date: equipment.date,
        source: "Equipment Fuel (Auto)",
        sourceType: "EQUIPMENT_FUEL",
        description: `Fuel consumed by ${equipment.name}`,
        activityName: equipment.activityName,
        referenceNumber: equipment.code,
      });
      addEquipmentRow({
        key: `EQUIPMENT_TRANSPORT:${equipment.id}`,
        id: `transport-${equipment.id}`,
        expenseId: `TRAN-${shortCode}`,
        name: `Rental transport — ${equipment.name}`,
        amount: equipment.transportationCost,
        date: equipment.date,
        source: "Equipment Transport (Auto)",
        sourceType: "EQUIPMENT_TRANSPORT",
        description: `Rental transportation cost for ${equipment.name}`,
        activityName: equipment.activityName,
        referenceNumber: equipment.code,
      });
    }
    for (const maintenance of equipmentCostSources.maintenance) {
      addEquipmentRow({
        key: `EQUIPMENT_MAINTENANCE:${maintenance.id}`,
        id: `maintenance-${maintenance.id}`,
        expenseId: maintenance.maintenanceNumber || `MNT-${String(maintenance.id).slice(0, 6).toUpperCase()}`,
        name: `Maintenance — ${maintenance.equipmentName}`,
        amount: maintenance.amount,
        date: maintenance.date,
        source: "Equipment Maintenance (Auto)",
        sourceType: "EQUIPMENT_MAINTENANCE",
        description: maintenance.description || "Equipment maintenance cost",
        referenceNumber: maintenance.maintenanceNumber,
      });
    }

    // Approved worklogs → Workforce actual (valued at assigned/plan daily rate)
    for (const log of workLogs) {
      if (!log.amount || log.amount <= 0) continue;
      const key = `ACTIVITY_WORKLOG:${log.id}`;
      if (linkedKeys.has(key)) continue;
      ledger.push({
        id: `worklog-${log.id}`,
        rawId: log.id,
        expenseId: `WL-${String(log.id).slice(0, 8).toUpperCase()}`,
        referenceNumber: null,
        name: `Approved worklog — ${log.activityTitle}`,
        description: log.description || "Approved work log",
        categoryKey: "WORKFORCE",
        category: "Workforce",
        categoryLabel: "Workforce",
        relatedActivity: log.activityTitle || "—",
        activityId: log.activityId || null,
        amount: round2(log.amount),
        date: log.date,
        source: "Approved Worklog (Auto)",
        sourceType: "ACTIVITY_WORKLOG",
        expenseType: "WORKFORCE_WORKLOG",
        paymentStatus: null,
        status: "APPROVED",
        approvalStatus: "APPROVED",
        isAutomatic: true,
        isManual: false,
        editable: false,
        reversible: false,
        active: true,
        receiptUrl: null,
        notes: `${log.workersCount} worker(s) @ ${log.dailyRate} ${currency}/day`,
        recordedByName: "Workforce Module",
        createdAt: log.date,
        currency,
      });
    }

    // If a module has no confirmed automatic costs at all, fall back to the
    // approved finance ledger entries for that category so real spend is not hidden.
    for (const categoryKey of AUTO_PLANNED_CATEGORIES) {
      const moduleRows = ledger.filter(
        (item) => item.categoryKey === categoryKey && item.active && item.isAutomatic
      );
      const moduleTotal = moduleRows.reduce((sum, item) => sum + toNumber(item.amount), 0);
      if (moduleTotal > 0) continue;
      for (const expense of directFallbackByCategory.get(categoryKey) || []) {
        ledger.push(toLedgerExpense(expense, true, false));
      }
    }

    ledger.sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime());

    const actualByCategory = { MATERIAL: 0, EQUIPMENT: 0, WORKFORCE: 0, OTHER: 0, CONTINGENCY: 0 };
    for (const item of ledger) {
      if (!item.active) continue;
      actualByCategory[item.categoryKey] =
        (actualByCategory[item.categoryKey] || 0) + toNumber(item.amount);
    }
    for (const key of CATEGORY_ORDER) actualByCategory[key] = round2(actualByCategory[key]);

    const totalActualExpenses = round2(
      actualByCategory.MATERIAL +
        actualByCategory.EQUIPMENT +
        actualByCategory.WORKFORCE +
        actualByCategory.OTHER
    );
    const remainingBudget = round2(totalBudget - totalActualExpenses);
    const utilizationPercentage =
      totalBudget > 0 ? round2((totalActualExpenses / totalBudget) * 100) : 0;

    const categories = CATEGORY_ORDER.map((key) => {
      const budget = round2(allocations[key]);
      const isContingency = key === "CONTINGENCY";
      const plannedCost =
        key === "OTHER" ? 0 : isContingency ? null : round2(plannedCosts[key] || 0);
      const actualExpense = isContingency ? null : round2(actualByCategory[key] || 0);
      const actualValue = actualExpense || 0;
      const remaining = isContingency
        ? budget
        : round2(budget - actualValue);
      const utilization =
        isContingency || budget <= 0
          ? 0
          : round2((actualValue / budget) * 100);
      return {
        key,
        code: key,
        category: categoryLabel(key),
        label: categoryLabel(key),
        color: CATEGORY_META[key].color,
        budget,
        allocated: budget,
        plannedCost,
        actualExpense,
        actual: actualExpense,
        remaining,
        utilizationPercentage: utilization,
        utilization,
        isAutomaticPlanned: AUTO_PLANNED_CATEGORIES.has(key),
        isAutomaticActual: AUTO_PLANNED_CATEGORIES.has(key),
        isManual: key === "OTHER" || key === "CONTINGENCY",
        plannedSource: AUTO_PLANNED_CATEGORIES.has(key)
          ? "Automatic"
          : key === "OTHER"
          ? "Manual"
          : "—",
        actualSource: AUTO_PLANNED_CATEGORIES.has(key)
          ? "Automatic"
          : key === "OTHER"
          ? "Manual"
          : "—",
      };
    });

    const allocatedBudgetTotal = round2(
      CATEGORY_ORDER.reduce((sum, key) => sum + toNumber(allocations[key]), 0)
    );
    const unallocatedAmount = hasBudget ? round2(Math.max(0, totalBudget - allocatedBudgetTotal)) : 0;
    const plannedTotal = round2(
      categories
        .filter((row) => row.key !== "CONTINGENCY")
        .reduce((sum, row) => sum + toNumber(row.plannedCost), 0)
    );

    const warnings = [];
    let warningLevel = "ok";
    if (totalBudget > 0 && utilizationPercentage > 100) {
      warningLevel = "over";
      warnings.push(
        `Actual expenses exceed the total budget by ${currency} ${Math.abs(remainingBudget).toLocaleString()}.`
      );
    } else if (totalBudget > 0 && utilizationPercentage >= 80) {
      warningLevel = "warning";
      warnings.push(
        `Budget utilization is at ${utilizationPercentage.toFixed(1)}% (warning threshold 80%).`
      );
    }
    if (utilizationPercentage > 100) warningLevel = "over";

    const filteredExpenses = filterLedger(ledger, filters);
    const history = revisions.map(buildHistoryEntry);

    const summary = {
      totalBudget: round2(totalBudget),
      totalActualExpenses,
      actualExpenses: totalActualExpenses,
      remainingBudget,
      utilizationPercentage,
      currency,
      totalAllocated: allocatedBudgetTotal,
      hasBudget,
      hasCategoryAllocations: hasBudget && allocatedBudgetTotal > 0,
      unallocatedAmount,
      contingencyBalance: round2(allocations.CONTINGENCY),
      availableContingency: round2(allocations.CONTINGENCY),
      totalPlannedCost: plannedTotal,
      warningLevel,
      warnings,
      lastExpenseDate: ledger[0]?.date || null,
      lastBudgetUpdate,
    };

    const charts = {
      bar: categories.map((row) => ({
        key: row.key,
        label: row.category,
        plannedCost: row.key === "CONTINGENCY" ? 0 : toNumber(row.plannedCost),
        actualExpense: toNumber(row.actualExpense),
        budget: row.budget,
        color: row.color,
      })),
      pie: categories.map((row) => ({
        key: row.key,
        label: row.category,
        value: row.budget,
        amount: row.budget,
        color: row.color,
        percentage: allocatedBudgetTotal > 0 ? round2((row.budget / allocatedBudgetTotal) * 100) : 0,
      })),
    };

    return {
      project: {
        id: project.id,
        name: project.projectName,
        projectName: project.projectName,
        code: project.projectCode,
        projectCode: project.projectCode,
        status: project.status,
        budget: round2(totalBudget),
        currency,
        startDate: project.startDate,
        endDate: project.endDate,
      },
      summary,
      categories,
      categoryBreakdown: categories,
      allocations,
      charts,
      expenseLedger: {
        expenses: filteredExpenses,
        total: filteredExpenses.length,
        unfilteredTotal: ledger.length,
      },
      budgetHistory: history,
      activities: activities.map((row) => ({ id: row.id, title: row.title })),
      meta: {
        hasBudget,
        hasInitialBudget: hasBudget,
        lastBudgetUpdate,
        availableContingency: round2(allocations.CONTINGENCY),
        plannedCosts,
        actualByCategory,
      },
    };
  },

  async setBudget(managerId, payload = {}) {
    if (!managerId) fail(401, "Project Manager ID is required");
    const { projectId, totalBudget, allocations, description, note } = payload;
    if (!projectId) fail(400, "Select a project to set its budget");

    const project = await pmBudgetRepository.findManagedProject(managerId, projectId);
    if (!project) fail(404, "Project not found or not assigned to your account");

    const existingRows = await pmBudgetRepository.findProjectBudgetRows(projectId);
    if (existingRows.length > 0) {
      fail(409, "Initial budget has already been set for this project. Use Adjust Budget to modify it.");
    }

    const total = Number(totalBudget);
    if (!Number.isFinite(total) || total <= 0) {
      fail(400, "Total budget must be greater than zero");
    }
    const normalized = normalizeAllocations(allocations);
    const allocationSum = CATEGORY_ORDER.reduce((sum, key) => sum + normalized[key], 0);
    if (allocationSum > round2(total) + 0.01) {
      fail(
        400,
        `Category allocations (${round2(allocationSum)}) cannot exceed the total budget (${round2(total)})`
      );
    }

    const reason =
      String(description || note || "").trim() || "Initial project budget set by project manager";
    const manager = await pmBudgetRepository.findUserSummary(managerId);

    await pmBudgetRepository.insertBudgetSnapshot({
      projectId,
      managerId,
      managerName: manager?.fullName || "Project Manager",
      allocations: normalized,
      totalBudget: round2(total),
      reason,
      action: "INITIAL_BUDGET",
      category: "OVERALL",
      categoryLabel: "Overall Budget",
      previousAmount: 0,
      newAmount: round2(total),
      previousBudget: 0,
      revisedBudget: round2(total),
      changeAmount: round2(total),
      version: 1,
    });

    try {
      await pmBudgetRepository.updateProjectBudgetField(projectId, round2(total));
    } catch (error) {
      console.warn("PM budget project field sync warning:", error.message);
    }

    try {
      await prisma.auditLog.create({
        data: {
          actorUserId: managerId,
          action: "SET_PROJECT_BUDGET",
          entityType: "ProjectBudget",
          entityId: projectId,
          details: { projectId, totalBudget: round2(total), allocations: normalized, reason },
        },
      });
      await notificationService.createNotification({
        recipientRole: "GENERAL_MANAGER",
        projectId,
        title: "Project Budget Set",
        message: `Project budget of ${round2(total)} ${project.currency || "ETB"} set for "${project.projectName}"`,
        type: "INFO",
        category: "BUDGET",
      });
    } catch (warning) {
      console.warn("PM budget audit/notification warning:", warning.message);
    }

    return { projectId, totalBudget: round2(total), allocations: normalized, unallocatedAmount: round2(total - allocationSum) };
  },

  async adjustBudget(managerId, payload = {}) {
    if (!managerId) fail(401, "Project Manager ID is required");
    const { projectId, mode, type, category, toCategory, amount, reason } = payload;
    if (!projectId) fail(400, "Select a project to adjust its budget");

    const project = await pmBudgetRepository.findManagedProject(managerId, projectId);
    if (!project) fail(404, "Project not found or not assigned to your account");

    const actionMode = String(mode || type || "").trim().toUpperCase();
    if (!["INCREASE", "DECREASE", "REALLOCATE"].includes(actionMode)) {
      fail(400, "Adjustment type must be Increase, Decrease or Reallocate");
    }
    const categoryKey = normalizeCategoryKey(category);
    if (!categoryKey) fail(400, "Select a valid budget category");

    const changeAmount = Number(amount);
    if (!Number.isFinite(changeAmount) || changeAmount <= 0) {
      fail(400, "Adjustment amount must be greater than zero");
    }
    const cleanReason = String(reason || "").trim();
    if (!cleanReason) fail(400, "A reason is required for budget adjustments");

    let toCategoryKey = null;
    if (actionMode === "REALLOCATE") {
      toCategoryKey = normalizeCategoryKey(toCategory);
      if (!toCategoryKey) fail(400, "Select a destination category for reallocation");
      if (toCategoryKey === categoryKey) fail(400, "Source and destination categories must be different");
    }

    const state = await this.getBudgetAndExpenses(managerId, { projectId });
    if (!state.summary.hasBudget) {
      fail(400, "Set the initial project budget before adjusting it");
    }

    const currentTotal = toNumber(state.summary.totalBudget);
    const totalActual = toNumber(state.summary.actualExpenses);
    const currentAllocations = { ...state.allocations };
    const newAllocations = { ...state.allocations };
    const actualByKey = Object.fromEntries(
      (state.categories || []).map((row) => [row.key, toNumber(row.actualExpense)])
    );

    const amountRounded = round2(changeAmount);
    let newTotal = currentTotal;
    let previousAmount = currentAllocations[categoryKey];
    let newAmount = previousAmount;
    let displayCategory = categoryLabel(categoryKey);
    let displayToCategory = null;

    if (actionMode === "INCREASE") {
      newAllocations[categoryKey] = round2(currentAllocations[categoryKey] + amountRounded);
      newAmount = newAllocations[categoryKey];
      newTotal = round2(currentTotal + amountRounded);
    } else if (actionMode === "DECREASE") {
      if (amountRounded > currentAllocations[categoryKey] + 0.001) {
        fail(
          400,
          `Cannot decrease ${categoryLabel(categoryKey)} by more than its current budget (${currentAllocations[categoryKey]})`
        );
      }
      newAllocations[categoryKey] = round2(currentAllocations[categoryKey] - amountRounded);
      newAmount = newAllocations[categoryKey];
      newTotal = round2(currentTotal - amountRounded);

      if (newTotal < totalActual - 0.01) {
        fail(
          400,
          `Budget cannot be reduced below actual expenses (${totalActual}). New total would be ${newTotal}.`
        );
      }
      if (newAllocations[categoryKey] < toNumber(actualByKey[categoryKey]) - 0.01) {
        fail(
          400,
          `${categoryLabel(categoryKey)} budget cannot be reduced below its actual expenses (${toNumber(actualByKey[categoryKey])}).`
        );
      }
    } else {
      if (amountRounded > currentAllocations[categoryKey] + 0.001) {
        fail(
          400,
          `Cannot reallocate more than the ${categoryLabel(categoryKey)} budget (${currentAllocations[categoryKey]})`
        );
      }
      const sourceAfter = round2(currentAllocations[categoryKey] - amountRounded);
      if (sourceAfter < toNumber(actualByKey[categoryKey]) - 0.01) {
        fail(
          400,
          `${categoryLabel(categoryKey)} budget cannot be reduced below its actual expenses (${toNumber(actualByKey[categoryKey])}).`
        );
      }
      newAllocations[categoryKey] = sourceAfter;
      newAllocations[toCategoryKey] = round2(currentAllocations[toCategoryKey] + amountRounded);
      newAmount = sourceAfter;
      displayCategory = `${categoryLabel(categoryKey)} → ${categoryLabel(toCategoryKey)}`;
      displayToCategory = categoryLabel(toCategoryKey);
    }

    if (newTotal <= 0) fail(400, "Total budget must remain greater than zero");

    const manager = await pmBudgetRepository.findUserSummary(managerId);
    const historyCount = state.budgetHistory?.length || 0;

    await pmBudgetRepository.insertBudgetSnapshot({
      projectId,
      managerId,
      managerName: manager?.fullName || "Project Manager",
      allocations: newAllocations,
      totalBudget: newTotal,
      reason: cleanReason,
      action: actionMode,
      category: categoryKey,
      categoryLabel: displayCategory,
      previousAmount,
      newAmount,
      amountMoved: actionMode === "REALLOCATE" ? amountRounded : null,
      toCategory: toCategoryKey,
      toCategoryLabel: displayToCategory,
      previousBudget: currentTotal,
      revisedBudget: newTotal,
      changeAmount: round2(newTotal - currentTotal),
      version: historyCount + 1,
    });

    if (Math.abs(newTotal - currentTotal) > 0.001) {
      try {
        await pmBudgetRepository.updateProjectBudgetField(projectId, newTotal);
      } catch (error) {
        console.warn("PM budget project field sync warning:", error.message);
      }
    }

    try {
      await prisma.auditLog.create({
        data: {
          actorUserId: managerId,
          action: `BUDGET_${actionMode}`,
          entityType: "ProjectBudget",
          entityId: projectId,
          details: {
            projectId,
            mode: actionMode,
            category: categoryKey,
            toCategory: toCategoryKey,
            amount: amountRounded,
            totalBudget: newTotal,
            reason: cleanReason,
          },
        },
      });
    } catch (warning) {
      console.warn("PM budget audit warning:", warning.message);
    }

    return { projectId, mode: actionMode, totalBudget: newTotal, allocations: newAllocations, previousAmount, newAmount };
  },

  async transferContingency(managerId, payload = {}) {
    if (!managerId) fail(401, "Project Manager ID is required");
    const { projectId, toCategory, destinationCategory, amount, reason } = payload;
    if (!projectId) fail(400, "Select a project to transfer contingency");

    const project = await pmBudgetRepository.findManagedProject(managerId, projectId);
    if (!project) fail(404, "Project not found or not assigned to your account");

    const destinationKey = normalizeCategoryKey(toCategory || destinationCategory);
    if (!destinationKey || destinationKey === "CONTINGENCY") {
      fail(400, "Select a destination category other than Contingency");
    }
    const transferAmount = Number(amount);
    if (!Number.isFinite(transferAmount) || transferAmount <= 0) {
      fail(400, "Transfer amount must be greater than zero");
    }
    const cleanReason = String(reason || "").trim();
    if (!cleanReason) fail(400, "A reason is required for contingency transfers");

    const state = await this.getBudgetAndExpenses(managerId, { projectId });
    if (!state.summary.hasBudget) fail(400, "Set the initial project budget before transferring contingency");

    const available = toNumber(state.allocations.CONTINGENCY);
    const transferRounded = round2(transferAmount);
    if (transferRounded > available + 0.001) {
      fail(400, `Transfer amount exceeds available contingency (${available})`);
    }

    const newAllocations = { ...state.allocations };
    newAllocations.CONTINGENCY = round2(available - transferRounded);
    newAllocations[destinationKey] = round2(
      toNumber(state.allocations[destinationKey]) + transferRounded
    );
    const totalBudget = round2(state.summary.totalBudget);
    const manager = await pmBudgetRepository.findUserSummary(managerId);

    await pmBudgetRepository.insertBudgetSnapshot({
      projectId,
      managerId,
      managerName: manager?.fullName || "Project Manager",
      allocations: newAllocations,
      totalBudget,
      reason: cleanReason,
      action: "CONTINGENCY_TRANSFER",
      category: "CONTINGENCY",
      categoryLabel: `Contingency → ${categoryLabel(destinationKey)}`,
      previousAmount: available,
      newAmount: newAllocations.CONTINGENCY,
      amountMoved: transferRounded,
      toCategory: destinationKey,
      toCategoryLabel: categoryLabel(destinationKey),
      previousBudget: totalBudget,
      revisedBudget: totalBudget,
      changeAmount: 0,
      version: (state.budgetHistory?.length || 0) + 1,
    });

    try {
      await prisma.auditLog.create({
        data: {
          actorUserId: managerId,
          action: "TRANSFER_CONTINGENCY",
          entityType: "ProjectBudget",
          entityId: projectId,
          details: {
            projectId,
            toCategory: destinationKey,
            amount: transferRounded,
            reason: cleanReason,
          },
        },
      });
    } catch (warning) {
      console.warn("PM budget audit warning:", warning.message);
    }

    return {
      projectId,
      totalBudget,
      allocations: newAllocations,
      previousContingency: available,
      newContingency: newAllocations.CONTINGENCY,
      toCategory: destinationKey,
      amount: transferRounded,
    };
  },

  async addOtherExpense(managerId, payload = {}) {
    if (!managerId) fail(401, "Project Manager ID is required");
    const { projectId } = payload;
    if (!projectId) fail(400, "Select a project to add an expense");

    const project = await pmBudgetRepository.findManagedProject(managerId, projectId);
    if (!project) fail(404, "Project not found or not assigned to your account");

    const title = String(payload.title ?? payload.name ?? payload.description ?? "").trim();
    if (title.length < 2) fail(400, "Expense title must be at least 2 characters");
    const amount = Number(payload.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      fail(400, "Expense amount must be greater than zero");
    }
    const parsedDate = payload.expenseDate || payload.date ? new Date(payload.expenseDate || payload.date) : new Date();
    if (Number.isNaN(parsedDate.getTime())) fail(400, "Enter a valid expense date");
    const expenseType = String(payload.expenseType || "MISCELLANEOUS").trim().toUpperCase();
    let activityId = payload.activityId ? String(payload.activityId) : null;
    if (activityId) {
      const activities = await pmBudgetRepository.findProjectActivities(projectId);
      if (!activities.some((a) => a.id === activityId)) {
        fail(400, "Related activity does not belong to this project");
      }
    } else {
      activityId = null;
    }
    const notes = payload.notes ?? payload.description ?? null;
    const receiptUrl =
      payload.receiptUrl && typeof payload.receiptUrl === "string"
        ? payload.receiptUrl.slice(0, 2_500_000)
        : null;

    const roundedAmount = round2(amount);
    const duplicate = await pmBudgetRepository.findDuplicateManualOtherExpense({
      projectId,
      description: title,
      amount: roundedAmount,
      expenseDate: parsedDate,
    });
    if (duplicate) {
      fail(
        409,
        `Duplicate expense detected: an identical Other expense (${duplicate.referenceNumber}) already exists for this project and date.`
      );
    }

    const year = new Date().getFullYear();
    const referenceNumber = `OTH-${year}-${Date.now().toString().slice(-6)}-${Math.random()
      .toString(36)
      .slice(2, 5)
      .toUpperCase()}`;

    const created = await pmBudgetRepository.createManualOtherExpense({
      projectId,
      managerId,
      amount: roundedAmount,
      currency: project.currency || "ETB",
      description: title,
      expenseDate: parsedDate,
      referenceNumber,
      expenseType,
      activityId,
      notes: notes ? String(notes).trim() : null,
      receiptUrl,
    });

    try {
      await prisma.auditLog.create({
        data: {
          actorUserId: managerId,
          action: "CREATE_OTHER_EXPENSE",
          entityType: "ProjectExpense",
          entityId: created.id,
          details: {
            projectId,
            referenceNumber,
            title,
            amount: roundedAmount,
            expenseDate: parsedDate,
            expenseType,
          },
        },
      });
    } catch (warning) {
      console.warn("PM other expense audit warning:", warning.message);
    }

    return created;
  },

  async editOtherExpense(managerId, expenseId, payload = {}) {
    if (!managerId) fail(401, "Project Manager ID is required");
    const expense = await pmBudgetRepository.findManualOtherExpense(expenseId);
    if (!expense) fail(404, "Expense not found");

    const project = await pmBudgetRepository.findManagedProject(managerId, expense.projectId);
    if (!project) fail(403, "Expense does not belong to your project");
    if (!isManualOtherExpense(expense)) {
      fail(403, "Only manual Other expenses can be edited here. Correct automatic costs in their original module.");
    }
    if (isReversedStatus(expense.status)) {
      fail(400, "Reversed expenses cannot be edited");
    }

    const reason = String(payload.reason || "").trim();
    if (!reason) fail(400, "A reason is required to edit an expense");

    const title =
      payload.title !== undefined || payload.name !== undefined
        ? String(payload.title ?? payload.name ?? "").trim()
        : expense.description || "";
    if (title.length < 2) fail(400, "Expense title must be at least 2 characters");

    const amount =
      payload.amount !== undefined ? Number(payload.amount) : Number(expense.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      fail(400, "Expense amount must be greater than zero");
    }
    const roundedAmount = round2(amount);

    const nextDate =
      payload.expenseDate !== undefined || payload.date !== undefined
        ? new Date(payload.expenseDate ?? payload.date)
        : new Date(expense.expenseDate);
    if (Number.isNaN(nextDate.getTime())) fail(400, "Enter a valid expense date");

    let activityId =
      payload.activityId !== undefined ? payload.activityId || null : expense.activityId || null;
    if (activityId) {
      const activities = await pmBudgetRepository.findProjectActivities(expense.projectId);
      if (!activities.some((a) => a.id === activityId)) {
        fail(400, "Related activity does not belong to this project");
      }
    }

    const duplicate = await pmBudgetRepository.findDuplicateManualOtherExpense({
      projectId: expense.projectId,
      excludeId: expense.id,
      description: title,
      amount: roundedAmount,
      expenseDate: nextDate,
    });
    if (duplicate) {
      fail(
        409,
        `Duplicate expense detected: an identical Other expense (${duplicate.referenceNumber}) already exists for this project and date.`
      );
    }

    const updateData = {
      description: title,
      amount: roundedAmount,
      expenseDate: nextDate,
      activityId,
      expenseType:
        payload.expenseType !== undefined
          ? String(payload.expenseType || "MISCELLANEOUS").trim().toUpperCase()
          : expense.expenseType || "OTHER_EXPENSE",
    };
    if (payload.notes !== undefined || payload.description !== undefined) {
      const notes = payload.notes ?? payload.description;
      updateData.notes = notes ? String(notes).trim() : null;
    }
    if (payload.receiptUrl !== undefined) {
      updateData.receiptUrl =
        payload.receiptUrl && typeof payload.receiptUrl === "string"
          ? payload.receiptUrl.slice(0, 2_500_000)
          : null;
    }

    const updated = await pmBudgetRepository.updateManualOtherExpense(expense.id, updateData);

    try {
      await prisma.auditLog.create({
        data: {
          actorUserId: managerId,
          action: "EDIT_OTHER_EXPENSE",
          entityType: "ProjectExpense",
          entityId: expense.id,
          details: {
            projectId: expense.projectId,
            reason,
            before: {
              description: expense.description,
              amount: Number(expense.amount),
              expenseDate: expense.expenseDate,
              expenseType: expense.expenseType,
            },
            after: {
              description: updateData.description,
              amount: updateData.amount,
              expenseDate: updateData.expenseDate,
              expenseType: updateData.expenseType,
            },
          },
        },
      });
    } catch (warning) {
      console.warn("PM other expense audit warning:", warning.message);
    }

    return updated;
  },

  async reverseOtherExpense(managerId, expenseId, payload = {}) {
    if (!managerId) fail(401, "Project Manager ID is required");
    const expense = await pmBudgetRepository.findManualOtherExpense(expenseId);
    if (!expense) fail(404, "Expense not found");

    const project = await pmBudgetRepository.findManagedProject(managerId, expense.projectId);
    if (!project) fail(403, "Expense does not belong to your project");
    if (!isManualOtherExpense(expense)) {
      fail(403, "Only manual Other expenses can be reversed here.");
    }
    if (isReversedStatus(expense.status)) fail(400, "Expense has already been reversed");

    const reason = String(payload.reason || "").trim();
    if (!reason) fail(400, "A reason is required to reverse an expense");

    const reversalNote = `[Reversed ${new Date().toISOString()}: ${reason}]`;
    const updated = await pmBudgetRepository.updateManualOtherExpense(expense.id, {
      status: "REVERSED",
      approvalStatus: "REJECTED",
      notes: expense.notes ? `${expense.notes} ${reversalNote}` : reversalNote,
    });

    try {
      await prisma.auditLog.create({
        data: {
          actorUserId: managerId,
          action: "REVERSE_OTHER_EXPENSE",
          entityType: "ProjectExpense",
          entityId: expense.id,
          details: {
            projectId: expense.projectId,
            reason,
            amount: Number(expense.amount),
            description: expense.description,
          },
        },
      });
    } catch (warning) {
      console.warn("PM other expense audit warning:", warning.message);
    }

    return updated;
  },

  /**
   * Legacy allocation endpoint retained for backward compatibility.
   */
  async saveAllocation(managerId, payload = {}) {
    if (!managerId) fail(401, "Project Manager ID is required");
    const { projectId, categories = {}, note } = payload;
    if (!projectId) fail(400, "Select a project to allocate a budget");

    const project = await pmBudgetRepository.findManagedProject(managerId, projectId);
    if (!project) fail(404, "Project not found or not assigned to your account");

    const normalized = {};
    for (const key of ["LABOR", "MATERIALS", "EQUIPMENT", "TRANSPORTATION", "UTILITIES", "OTHER", "FUEL", "MAINTENANCE"]) {
      normalized[key] = round2(Math.max(0, Number(categories[key]) || 0));
    }
    const total = round2(Object.values(normalized).reduce((sum, value) => sum + value, 0));
    if (total <= 0) fail(400, "Enter an amount greater than zero for at least one category");

    const existingRows = await pmBudgetRepository.findProjectBudgetRows(projectId);
    const isReallocation = existingRows.length > 0;
    const five = {
      MATERIAL: normalized.MATERIALS,
      EQUIPMENT: normalized.EQUIPMENT,
      WORKFORCE: normalized.LABOR,
      OTHER:
        normalized.OTHER +
        normalized.TRANSPORTATION +
        normalized.UTILITIES +
        normalized.FUEL +
        normalized.MAINTENANCE,
      CONTINGENCY: 0,
    };
    const manager = await pmBudgetRepository.findUserSummary(managerId);
    await pmBudgetRepository.insertBudgetSnapshot({
      projectId,
      managerId,
      managerName: manager?.fullName || "Project Manager",
      allocations: five,
      totalBudget: total,
      reason: String(note || "").trim() || (isReallocation ? "Reallocation recorded by project manager" : "Allocation recorded by project manager"),
      action: isReallocation ? "REALLOCATE" : "INITIAL_BUDGET",
      category: "OVERALL",
      categoryLabel: isReallocation ? "Allocation Update" : "Overall Budget",
      previousAmount: isReallocation ? 0 : 0,
      newAmount: total,
      previousBudget: 0,
      revisedBudget: total,
      changeAmount: total,
      version: existingRows.length + 1,
    });
    try {
      await pmBudgetRepository.updateProjectBudgetField(projectId, total);
      await prisma.auditLog.create({
        data: {
          actorUserId: managerId,
          action: isReallocation ? "REALLOCATE_PROJECT_BUDGET" : "ALLOCATE_PROJECT_BUDGET",
          entityType: "ProjectBudget",
          entityId: projectId,
          details: { projectId, categories: normalized, total },
        },
      });
      await notificationService.createNotification({
        recipientRole: "GENERAL_MANAGER",
        projectId,
        title: isReallocation ? "Project Budget Reallocated" : "Project Budget Allocated",
        message: `${isReallocation ? "Reallocated" : "Allocated"} ${total} ${project.currency || "ETB"} for "${project.projectName}"`,
        type: "INFO",
        category: "BUDGET",
      });
    } catch (warning) {
      console.warn("PM budget audit/notification warning:", warning.message);
    }

    return { projectId, isReallocation, totalAllocated: total, currency: project.currency || "ETB", categories: normalized };
  },
};
