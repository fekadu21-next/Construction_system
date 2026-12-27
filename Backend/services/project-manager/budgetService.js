import prisma from "../../config/prisma.js";
import { pmDashboardRepository, pmBudgetRepository } from "../../repositories/project-manager/index.js";
import { notificationService } from "../notificationService.js";

const CATEGORY_LABELS = {
  LABOR: "Labor & Wages",
  MATERIALS: "Materials",
  EQUIPMENT: "Equipment",
  TRANSPORTATION: "Transportation",
  FUEL: "Fuel",
  MAINTENANCE: "Maintenance",
  UTILITIES: "Utilities",
  OTHER: "Other",
};

const CATEGORY_ORDER = Object.keys(CATEGORY_LABELS);

// Legacy budget rows use a few category names that differ from expense categories.
const BUDGET_CATEGORY_ALIASES = {
  OVERHEAD: "UTILITIES",
  SUBCONTRACTOR: "OTHER",
  SUBCONTRACTORS: "OTHER",
};

const CONSOLIDATED_COLUMN_CATEGORIES = {
  laborBudget: "LABOR",
  materialsBudget: "MATERIALS",
  equipmentBudget: "EQUIPMENT",
  transportationBudget: "TRANSPORTATION",
  overheadBudget: "UTILITIES",
  subcontractorBudget: "OTHER",
  otherBudget: "OTHER",
};

function round2(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

function normalizeCategory(value) {
  const key = String(value || "").trim().toUpperCase();
  return BUDGET_CATEGORY_ALIASES[key] || key;
}

function addAmount(target, category, amount) {
  if (!CATEGORY_LABELS[category]) return;
  target[category] = (target[category] || 0) + (Number(amount) || 0);
}

// Categories already represented as columns on a consolidated row.
const CONSOLIDATED_LEGACY_CATEGORIES = new Set(Object.values(CONSOLIDATED_COLUMN_CATEGORIES));

/**
 * Reduce budget rows to one allocation set per project. Rows are newest-first,
 * so a consolidated row wins over older legacy per-category rows. Categories
 * without a consolidated column (fuel, maintenance) still come from the newest
 * legacy row of that category.
 */
function buildAllocationsByCategory(rows) {
  const perProject = new Map();

  for (const row of rows) {
    let entry = perProject.get(row.projectId);
    if (!entry) {
      entry = { consolidated: null, legacy: new Map() };
      perProject.set(row.projectId, entry);
    }

    if (!row.category) {
      if (!entry.consolidated) entry.consolidated = row;
      continue;
    }

    const category = normalizeCategory(row.category);
    if (!entry.legacy.has(category)) {
      entry.legacy.set(category, Number(row.revisedAmount ?? row.allocatedAmount ?? 0));
    }
  }

  const totals = {};
  for (const entry of perProject.values()) {
    if (entry.consolidated) {
      for (const [column, category] of Object.entries(CONSOLIDATED_COLUMN_CATEGORIES)) {
        addAmount(totals, category, entry.consolidated[column]);
      }
      for (const [category, amount] of entry.legacy) {
        if (!CONSOLIDATED_LEGACY_CATEGORIES.has(category)) {
          addAmount(totals, category, amount);
        }
      }
    } else {
      for (const [category, amount] of entry.legacy) {
        addAmount(totals, category, amount);
      }
    }
  }
  return totals;
}

function buildCategoryBreakdown(expenseTotals, allocatedTotals) {
  const spent = new Map();
  for (const row of expenseTotals) {
    const category = normalizeCategory(row.category);
    if (!CATEGORY_LABELS[category]) continue;
    spent.set(category, (spent.get(category) || 0) + row.amount);
  }

  return CATEGORY_ORDER.filter(
    (key) => allocatedTotals[key] > 0 || spent.get(key) > 0
  ).map((key) => {
    const allocated = round2(allocatedTotals[key] || 0);
    const actual = round2(spent.get(key) || 0);
    return {
      key,
      category: CATEGORY_LABELS[key],
      allocated,
      actual,
      remaining: round2(allocated - actual),
    };
  });
}

export const pmBudgetService = {
  /**
   * Get budget overview and expense ledger for a PM, optionally scoped to one project
   */
  async getBudgetAndExpenses(managerId, filters = {}) {
    if (!managerId) {
      const error = new Error("Project Manager ID is required");
      error.statusCode = 401;
      throw error;
    }

    const [overview, expenses, expenseTotals, budgetRows] = await Promise.all([
      pmDashboardRepository.getBudgetOverview(managerId),
      pmBudgetRepository.findExpenses(managerId, filters),
      pmBudgetRepository.sumApprovedExpensesByCategory(managerId, filters),
      pmBudgetRepository.findApprovedBudgetRows(managerId, filters.projectId),
    ]);

    let selectedProject = null;
    if (filters.projectId) {
      selectedProject = overview.projects.find((project) => project.id === filters.projectId);
      if (!selectedProject) {
        const error = new Error("Project not found or not assigned to your account");
        error.statusCode = 404;
        throw error;
      }
    }

    const currency = selectedProject?.currency || overview.budgetOverview.currency || "ETB";
    const plannedBudget = Number(
      selectedProject ? selectedProject.plannedBudget : overview.budgetOverview.totalPlannedBudget
    );

    const allocatedTotals = buildAllocationsByCategory(budgetRows);
    const categoryBreakdown = buildCategoryBreakdown(expenseTotals, allocatedTotals);
    const allocatedTotal = round2(
      categoryBreakdown.reduce((sum, row) => sum + row.allocated, 0)
    );

    // A fresh allocation can exceed the project's originally planned budget.
    const totalBudget = round2(
      allocatedTotal > 0 ? Math.max(plannedBudget, allocatedTotal) : plannedBudget
    );
    const actualExpenses = round2(expenseTotals.reduce((sum, row) => sum + row.amount, 0));
    const remainingBudget = round2(Math.max(0, totalBudget - actualExpenses));
    const utilizationPercentage =
      totalBudget > 0 ? round2((actualExpenses / totalBudget) * 100) : 0;

    return {
      project: selectedProject
        ? {
            id: selectedProject.id,
            name: selectedProject.projectName,
            code: selectedProject.projectCode,
            status: selectedProject.status,
            budget: totalBudget,
            currency,
            startDate: selectedProject.startDate,
            endDate: selectedProject.endDate,
          }
        : null,
      summary: {
        totalBudget: round2(totalBudget),
        totalAllocated: allocatedTotal > 0 ? allocatedTotal : round2(totalBudget),
        hasCategoryAllocations: allocatedTotal > 0,
        actualExpenses,
        remainingBudget,
        utilizationPercentage,
        currency,
        lastExpenseDate: expenses.expenses[0]?.expenseDate || null,
        lastBudgetUpdate: budgetRows[0]?.createdAt || null,
      },
      categoryBreakdown,
      expenseLedger: expenses,
      budgetSummary: overview.budgetOverview,
    };
  },

  /**
   * Record a budget allocation (new project) or reallocation (existing budget).
   * Saving always appends a new consolidated row; earlier rows remain as history.
   */
  async saveAllocation(managerId, payload = {}) {
    if (!managerId) {
      const error = new Error("Project Manager ID is required");
      error.statusCode = 401;
      throw error;
    }

    const { projectId, categories = {}, note } = payload;
    if (!projectId) {
      const error = new Error("Select a project to allocate a budget");
      error.statusCode = 400;
      throw error;
    }

    const project = await pmBudgetRepository.findManagedProject(managerId, projectId);
    if (!project) {
      const error = new Error("Project not found or not assigned to your account");
      error.statusCode = 404;
      throw error;
    }

    const normalized = {};
    for (const key of CATEGORY_ORDER) {
      normalized[key] = round2(Math.max(0, Number(categories[key]) || 0));
    }
    const total = round2(Object.values(normalized).reduce((sum, value) => sum + value, 0));
    if (total <= 0) {
      const error = new Error("Enter an amount greater than zero for at least one category");
      error.statusCode = 400;
      throw error;
    }

    const existingRows = await pmBudgetRepository.findApprovedBudgetRows(managerId, projectId);
    const isReallocation = existingRows.length > 0;

    await pmBudgetRepository.insertBudgetAllocation({
      projectId,
      managerId,
      categoryAmounts: normalized,
      note,
    });

    try {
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
        title: isReallocation ? "Project Budget Reallocated" : "Project Budget Allocated",
        message: `${isReallocation ? "Reallocated" : "Allocated"} ${total} ${project.currency || "ETB"} across categories for "${project.projectName}"`,
        type: "INFO",
        category: "BUDGET",
      });
    } catch (warning) {
      console.warn("PM budget audit/notification warning:", warning.message);
    }

    return {
      projectId,
      isReallocation,
      totalAllocated: total,
      currency: project.currency || "ETB",
      categories: normalized,
    };
  },
};
