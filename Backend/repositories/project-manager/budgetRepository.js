import { randomUUID } from "crypto";
import prisma from "../../config/prisma.js";

// Consolidated allocation rows store six category columns (see live table shape).
const CONSOLIDATED_COLUMNS = {
  LABOR: "laborBudget",
  MATERIALS: "materialsBudget",
  EQUIPMENT: "equipmentBudget",
  TRANSPORTATION: "transportationBudget",
  UTILITIES: "overheadBudget",
  OTHER: "otherBudget",
};

const LEGACY_ONLY_CATEGORIES = ["FUEL", "MAINTENANCE"];

function toAmount(value) {
  const amount = Number(value);
  return Number.isFinite(amount) && amount > 0 ? Math.round(amount * 100) / 100 : 0;
}

function buildExpenseWhere(managerId, { projectId, category, startDate, endDate }) {
  const where = {
    project: {
      projectManagerId: managerId,
      archivedAt: null,
    },
  };

  if (projectId) {
    where.projectId = projectId;
  }

  if (category && category !== "ALL") {
    where.category = category;
  }

  if (startDate || endDate) {
    where.expenseDate = {};
    if (startDate) where.expenseDate.gte = new Date(startDate);
    if (endDate) where.expenseDate.lte = new Date(endDate);
  }

  return where;
}

export const pmBudgetRepository = {
  /**
   * Retrieve project expenses for budget overview & filtering
   */
  async findExpenses(managerId, { projectId, category, startDate, endDate, page = 1, limit = 20 }) {
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    const where = buildExpenseWhere(managerId, { projectId, category, startDate, endDate });

    const [expenses, total] = await Promise.all([
      prisma.projectExpense.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { expenseDate: "desc" },
        include: {
          project: { select: { id: true, projectName: true, projectCode: true } },
          recordedBy: { select: { id: true, fullName: true } },
        },
      }),
      prisma.projectExpense.count({ where }),
    ]);

    return {
      expenses,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    };
  },

  /**
   * Sum approved expenses grouped by category (rejected/draft costs excluded)
   */
  async sumApprovedExpensesByCategory(managerId, filters = {}) {
    const where = {
      ...buildExpenseWhere(managerId, filters),
      approvalStatus: "APPROVED",
    };

    const groups = await prisma.projectExpense.groupBy({
      by: ["category"],
      where,
      _sum: { amount: true },
    });

    return groups.map((group) => ({
      category: group.category,
      amount: Number(group._sum?.amount || 0),
    }));
  },

  /**
   * Latest approved budget rows for the manager's projects.
   * The live table stores two shapes: legacy per-category rows and newer
   * consolidated rows with per-category budget columns, so both are returned.
   */
  async findApprovedBudgetRows(managerId, projectId) {
    const scope = projectId || null;
    try {
      return await prisma.$queryRaw`
        SELECT
          pb."projectId",
          pb.category,
          pb."allocatedAmount",
          pb."revisedAmount",
          pb."materialsBudget",
          pb."laborBudget",
          pb."equipmentBudget",
          pb."transportationBudget",
          pb."otherBudget",
          pb."overheadBudget",
          pb."subcontractorBudget",
          pb."createdAt"
        FROM project_budgets pb
        JOIN projects p ON p.id = pb."projectId"
        WHERE p."projectManagerId" = ${managerId}
          AND p."archivedAt" IS NULL
          AND pb.status = 'APPROVED'
          AND (${scope}::text IS NULL OR pb."projectId" = ${scope}::text)
        ORDER BY pb."createdAt" DESC
      `;
    } catch (error) {
      // Budget allocations are optional; charts still work from actual spend.
      console.warn("PM budget allocations unavailable:", error.message);
      return [];
    }
  },

  /**
   * Confirm the project exists, is active, and belongs to this manager.
   */
  async findManagedProject(managerId, projectId) {
    return prisma.project.findFirst({
      where: { id: projectId, projectManagerId: managerId, archivedAt: null },
      select: { id: true, projectName: true, projectCode: true, currency: true },
    });
  },

  /**
   * Persist an allocation as a new consolidated row. A fresh row is inserted
   * each time, so prior allocations remain as revision history and the newest
   * consolidated row wins when the allocation set is rebuilt.
   * Fuel and maintenance have no consolidated columns, so they are stored as
   * legacy per-category rows alongside the consolidated row.
   */
  async insertBudgetAllocation({ projectId, managerId, categoryAmounts = {}, note }) {
    const amounts = {};
    for (const key of Object.keys(CONSOLIDATED_COLUMNS)) {
      amounts[key] = toAmount(categoryAmounts[key]);
    }
    const legacyAmounts = LEGACY_ONLY_CATEGORIES.map((key) => [key, toAmount(categoryAmounts[key])]);
    const total =
      Object.values(amounts).reduce((sum, value) => sum + value, 0) +
      legacyAmounts.reduce((sum, [, value]) => sum + value, 0);

    const fiscalYear = new Date().getFullYear();
    const reason = String(note || "").trim() || "Allocation recorded by project manager";
    const operations = [
      prisma.$executeRaw`
        INSERT INTO project_budgets (
          id, "projectId", category, "allocatedAmount", "revisedAmount", "revisionReason",
          "fiscalPeriod", status, "approvedById", "createdById", "createdAt", "updatedAt",
          "spentAmount", "contingencyReserve", "materialsBudget", "laborBudget", "equipmentBudget",
          "transportationBudget", "overheadBudget", "subcontractorBudget", "fiscalYear", "otherBudget",
          "isBaseline", version
        ) VALUES (
          ${randomUUID()}, ${projectId}, NULL, ${total}, ${total}, ${reason},
          ${String(fiscalYear)}, 'APPROVED', ${managerId}, ${managerId}, NOW(), NOW(),
          0, 0, ${amounts.MATERIALS}, ${amounts.LABOR}, ${amounts.EQUIPMENT},
          ${amounts.TRANSPORTATION}, ${amounts.UTILITIES}, 0, ${fiscalYear}, ${amounts.OTHER},
          false, 1
        )
      `,
    ];

    for (const [category, amount] of legacyAmounts) {
      if (amount <= 0) continue;
      operations.push(
        prisma.$executeRaw`
          INSERT INTO project_budgets (
            id, "projectId", category, "allocatedAmount", "revisedAmount", "revisionReason",
            "fiscalPeriod", status, "approvedById", "createdById", "createdAt", "updatedAt",
            "spentAmount", "contingencyReserve", "fiscalYear", "isBaseline", version
          ) VALUES (
            ${randomUUID()}, ${projectId}, ${category}, ${amount}, ${amount}, ${reason},
            ${String(fiscalYear)}, 'APPROVED', ${managerId}, ${managerId}, NOW(), NOW(),
            0, 0, ${fiscalYear}, false, 1
          )
        `
      );
    }

    await prisma.$transaction(operations);
    return { total };
  },
};
