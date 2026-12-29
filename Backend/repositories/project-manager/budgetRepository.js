import { randomUUID } from "crypto";
import prisma from "../../config/prisma.js";

const toAmount = (value) => {
  const amount = Number(value);
  return Number.isFinite(amount) && amount > 0 ? Math.round(amount * 100) / 100 : 0;
};

const toFloat = (value) => {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
};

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
   * Retrieve project expenses for budget overview & filtering (legacy helper).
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
   * Sum approved expenses grouped by category (legacy helper).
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
   */
  async findApprovedBudgetRows(managerId, projectId) {
    const scope = projectId || null;
    try {
      return await prisma.$queryRaw`
        SELECT
          pb.id,
          pb."projectId",
          pb.category,
          pb."allocatedAmount",
          pb."revisedAmount",
          pb."revisionReason",
          pb."contingencyReserve",
          pb."materialsBudget",
          pb."laborBudget",
          pb."equipmentBudget",
          pb."transportationBudget",
          pb."otherBudget",
          pb."overheadBudget",
          pb."subcontractorBudget",
          pb."createdAt",
          pb."updatedAt",
          pb.version,
          pb."isBaseline"
        FROM project_budgets pb
        JOIN projects p ON p.id = pb."projectId"
        WHERE p."projectManagerId" = ${managerId}
          AND p."archivedAt" IS NULL
          AND pb.status = 'APPROVED'
          AND (${scope}::text IS NULL OR pb."projectId" = ${scope}::text)
        ORDER BY pb."createdAt" DESC, pb."updatedAt" DESC
      `;
    } catch (error) {
      console.warn("PM budget allocations unavailable:", error.message);
      return [];
    }
  },

  /**
   * All budget rows for a single project regardless of approval state (internal).
   */
  async findProjectBudgetRows(projectId) {
    try {
      return await prisma.$queryRaw`
        SELECT
          pb.id,
          pb."projectId",
          pb.category,
          pb."allocatedAmount",
          pb."revisedAmount",
          pb."revisionReason",
          pb."contingencyReserve",
          pb."materialsBudget",
          pb."laborBudget",
          pb."equipmentBudget",
          pb."transportationBudget",
          pb."otherBudget",
          pb."overheadBudget",
          pb."subcontractorBudget",
          pb."createdAt",
          pb."updatedAt",
          pb.version,
          pb."isBaseline"
        FROM project_budgets pb
        WHERE pb."projectId" = ${projectId}
          AND pb.status = 'APPROVED'
        ORDER BY pb."createdAt" DESC, pb."updatedAt" DESC
      `;
    } catch (error) {
      console.warn("PM project budget rows unavailable:", error.message);
      return [];
    }
  },

  async findManagedProject(managerId, projectId) {
    return prisma.project.findFirst({
      where: { id: projectId, projectManagerId: managerId, archivedAt: null },
      select: {
        id: true,
        projectName: true,
        projectCode: true,
        currency: true,
        budget: true,
        status: true,
        startDate: true,
        endDate: true,
      },
    });
  },

  async findManagedProjects(managerId) {
    return prisma.project.findMany({
      where: { projectManagerId: managerId, archivedAt: null },
      select: {
        id: true,
        projectName: true,
        projectCode: true,
        currency: true,
        budget: true,
        status: true,
        startDate: true,
        endDate: true,
      },
      orderBy: { projectName: "asc" },
    });
  },

  async findUserSummary(userId) {
    if (!userId) return null;
    return prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, fullName: true, email: true },
    });
  },

  async updateProjectBudgetField(projectId, totalBudget) {
    return prisma.project.update({
      where: { id: projectId },
      data: { budget: totalBudget },
    });
  },

  /**
   * Persist a complete five-category budget snapshot as a new row, plus a
   * BudgetRevision history entry. A new row is inserted for every change so
   * prior budget snapshots are preserved.
   */
  async insertBudgetSnapshot({
    projectId,
    managerId,
    managerName,
    allocations = {},
    totalBudget,
    reason,
    action,
    category,
    categoryLabel,
    previousAmount,
    newAmount,
    amountMoved,
    previousBudget,
    revisedBudget,
    changeAmount,
    toCategory,
    toCategoryLabel,
    version = 1,
  }) {
    const material = toAmount(allocations.MATERIAL);
    const equipment = toAmount(allocations.EQUIPMENT);
    const workforce = toAmount(allocations.WORKFORCE);
    const other = toAmount(allocations.OTHER);
    const contingency = toAmount(allocations.CONTINGENCY);
    const total = Math.round((Number(totalBudget) || 0) * 100) / 100;
    const fiscalYear = new Date().getFullYear();
    const budgetId = randomUUID();
    const revisionId = randomUUID();

    const meta = {
      action,
      category: category || "OVERALL",
      categoryLabel: categoryLabel || "Overall Budget",
      previousAmount: Number(previousAmount || 0),
      newAmount: Number(newAmount ?? totalBudget ?? 0),
      amountMoved: amountMoved === undefined ? null : Number(amountMoved || 0),
      toCategory: toCategory || null,
      toCategoryLabel: toCategoryLabel || null,
      allocations: { MATERIAL: material, EQUIPMENT: equipment, WORKFORCE: workforce, OTHER: other, CONTINGENCY: contingency },
      totalBudget: Number(totalBudget || 0),
    };

    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
        INSERT INTO project_budgets (
          id, "projectId", category, "allocatedAmount", "revisedAmount", "revisionReason",
          "fiscalPeriod", status, "approvedById", "createdById", "createdAt", "updatedAt",
          "spentAmount", "contingencyReserve", "materialsBudget", "laborBudget", "equipmentBudget",
          "transportationBudget", "overheadBudget", "subcontractorBudget", "fiscalYear", "otherBudget",
          "isBaseline", version
        ) VALUES (
          ${budgetId}, ${projectId}, 'FIVE_CATEGORY', ${Number(totalBudget || 0)}, ${Number(totalBudget || 0)}, ${reason || "Budget update"},
          ${String(fiscalYear)}, 'APPROVED', ${managerId}, ${managerId}, NOW(), NOW(),
          0, ${contingency}, ${material}, ${workforce}, ${equipment},
          0, 0, 0, ${fiscalYear}, ${other},
          false, ${Number(version || 1)}
        )
      `;

      await tx.$executeRaw`
        INSERT INTO budget_revisions (
          id, "projectId", "previousBudget", "revisedBudget", "changeAmount", reason,
          "approvedById", "approvedByName", "categoryAllocations", version, "revisionDate", "createdAt"
        ) VALUES (
          ${revisionId}, ${projectId}, ${Number(previousBudget || 0)}, ${Number(revisedBudget ?? totalBudget ?? 0)},
          ${Number(changeAmount || 0)}, ${reason || "Budget update"},
          ${managerId}, ${managerName || "Project Manager"}, ${JSON.stringify(meta)}::jsonb,
          ${Number(version || 1)}, NOW(), NOW()
        )
      `;
    });

    return { budgetId, revisionId, totalBudget: Number(totalBudget || 0), allocations: { MATERIAL: material, EQUIPMENT: equipment, WORKFORCE: workforce, OTHER: other, CONTINGENCY: contingency } };
  },

  /**
   * Legacy allocation writer retained for backwards compatibility.
   */
  async insertBudgetAllocation({ projectId, managerId, categoryAmounts = {}, note }) {
    const allocations = {
      MATERIAL: toAmount(categoryAmounts.MATERIALS ?? categoryAmounts.MATERIAL ?? categoryAmounts.materialsBudget),
      EQUIPMENT: toAmount(categoryAmounts.EQUIPMENT ?? categoryAmounts.equipmentBudget),
      WORKFORCE: toAmount(categoryAmounts.LABOR ?? categoryAmounts.WORKFORCE ?? categoryAmounts.laborBudget),
      OTHER:
        toAmount(categoryAmounts.OTHER ?? categoryAmounts.otherBudget) +
        toAmount(categoryAmounts.TRANSPORTATION ?? categoryAmounts.transportationBudget) +
        toAmount(categoryAmounts.UTILITIES ?? categoryAmounts.overheadBudget ?? categoryAmounts.OVERHEAD) +
        toAmount(categoryAmounts.FUEL) +
        toAmount(categoryAmounts.MAINTENANCE) +
        toAmount(categoryAmounts.SUBCONTRACTOR ?? categoryAmounts.subcontractorBudget),
      CONTINGENCY: toAmount(categoryAmounts.CONTINGENCY ?? categoryAmounts.contingencyReserve),
    };
    const total = Object.values(allocations).reduce((sum, value) => sum + value, 0);
    const manager = await this.findUserSummary(managerId);
    await this.insertBudgetSnapshot({
      projectId,
      managerId,
      managerName: manager?.fullName || "Project Manager",
      allocations,
      totalBudget: total,
      reason: String(note || "").trim() || "Allocation recorded by project manager",
      action: "LEGACY_ALLOCATION",
      category: "OVERALL",
      categoryLabel: "Overall Budget",
      previousAmount: 0,
      newAmount: total,
      previousBudget: 0,
      revisedBudget: total,
      changeAmount: total,
    });
    return { total };
  },

  async findBudgetRevisions(projectId, limit = 100) {
    try {
      return await prisma.$queryRaw`
        SELECT
          br.id,
          br."projectId",
          br."previousBudget",
          br."revisedBudget",
          br."changeAmount",
          br.reason,
          br."approvedById",
          br."approvedByName",
          br."categoryAllocations",
          br.version,
          br."revisionDate",
          br."createdAt",
          u."fullName" AS "currentApprovedByName"
        FROM budget_revisions br
        LEFT JOIN users u ON u.id = br."approvedById"
        WHERE br."projectId" = ${projectId}
        ORDER BY br."revisionDate" DESC, br."createdAt" DESC
        LIMIT ${Number(limit) || 100}
      `;
    } catch (error) {
      console.warn("PM budget revisions unavailable:", error.message);
      return [];
    }
  },

  // ------------------------------------------------------------
  // Automatic module cost sources
  // ------------------------------------------------------------

  async findMaterialPlanCost(projectId) {
    try {
      const rows = await prisma.$queryRaw`
        SELECT COALESCE(SUM(COALESCE(NULLIF("estimatedTotalCost", 0), "plannedQuantity" * COALESCE("estimatedUnitRate", 0))), 0)::float AS total
        FROM resource_plan_items
        WHERE "projectId" = ${projectId}
          AND UPPER(category) IN ('MATERIAL', 'MATERIALS', 'MATERIALS & SUPPLIES')
          AND COALESCE(UPPER(status), 'ACTIVE') <> 'ARCHIVED'
          AND "archivedAt" IS NULL
      `;
      return toFloat(rows[0]?.total);
    } catch {
      return 0;
    }
  },

  async findEquipmentPlanCost(projectId) {
    try {
      const rows = await prisma.$queryRaw`
        SELECT COALESCE(SUM(COALESCE(NULLIF("estimatedCost", 0), "plannedQuantity" * COALESCE("estimatedRate", 0))), 0)::float AS total
        FROM equipment_plan_items
        WHERE "projectId" = ${projectId}
          AND COALESCE(UPPER(status), 'ACTIVE') <> 'ARCHIVED'
      `;
      const total = toFloat(rows[0]?.total);
      if (total > 0) return total;
      const fallback = await prisma.$queryRaw`
        SELECT COALESCE(SUM(COALESCE(NULLIF("estimatedTotalCost", 0), "plannedQuantity" * COALESCE("estimatedUnitRate", 0))), 0)::float AS total
        FROM resource_plan_items
        WHERE "projectId" = ${projectId}
          AND UPPER(category) = 'EQUIPMENT'
          AND COALESCE(UPPER(status), 'ACTIVE') <> 'ARCHIVED'
          AND "archivedAt" IS NULL
      `;
      return toFloat(fallback[0]?.total);
    } catch {
      return 0;
    }
  },

  async findWorkforcePlanRows(projectId) {
    try {
      const rows = await prisma.$queryRaw`
        SELECT id, trade, "plannedWorkers", "estimatedDailyRate"::float AS "estimatedDailyRate", "startDate", "endDate", status
        FROM workforce_plan_items
        WHERE "projectId" = ${projectId}
          AND COALESCE(UPPER(status), 'ACTIVE') NOT IN ('ARCHIVED', 'CANCELLED')
      `;
      return rows.map((row) => ({
        id: row.id,
        trade: row.trade,
        plannedWorkers: Number(row.plannedWorkers || 0),
        dailyRate: toFloat(row.estimatedDailyRate),
        startDate: row.startDate,
        endDate: row.endDate,
      }));
    } catch {
      return [];
    }
  },

  async findWorkforceAssignmentRows(projectId) {
    try {
      const rows = await prisma.$queryRaw`
        SELECT a.id, a."activityId", a.trade,
               COALESCE(a."dailyRate", e."dailyRate")::float AS "dailyRate",
               a."startDate", a."endDate"
        FROM workforce_assignments a
        LEFT JOIN employees e ON e.id = a."employeeId"
        WHERE a."projectId" = ${projectId}
      `;
      return rows.map((row) => ({
        id: row.id,
        activityId: row.activityId,
        trade: row.trade,
        dailyRate: toFloat(row.dailyRate),
        startDate: row.startDate,
        endDate: row.endDate,
      }));
    } catch {
      return [];
    }
  },

  async findResourcePlanLaborCost(projectId) {
    try {
      const rows = await prisma.$queryRaw`
        SELECT COALESCE(SUM(COALESCE(NULLIF("estimatedTotalCost", 0), "plannedQuantity" * COALESCE("estimatedUnitRate", 0))), 0)::float AS total
        FROM resource_plan_items
        WHERE "projectId" = ${projectId}
          AND UPPER(category) IN ('LABOR', 'LABOUR', 'WORKFORCE')
          AND COALESCE(UPPER(status), 'ACTIVE') <> 'ARCHIVED'
          AND "archivedAt" IS NULL
      `;
      return toFloat(rows[0]?.total);
    } catch {
      return 0;
    }
  },

  async findConfirmedMaterialDeliveries(projectId) {
    try {
      const rows = await prisma.$queryRaw`
        SELECT d.id,
               d."deliveryNumber",
               d."materialName",
               COALESCE(m.name, d."materialName") AS "resolvedMaterialName",
               COALESCE(m.code, '') AS "materialCode",
               d."receivedQuantity"::float AS "receivedQuantity",
               d."deliveryStatus",
               d."actualDeliveryDate",
               d."expectedDeliveryDate",
               d."createdAt",
               d."supplierName",
               d."purchaseOrderId",
               d."materialRequestId",
               d."receivedByName",
               COALESCE(
                 (SELECT pol."unitRateETB"::float
                  FROM purchase_order_lines pol
                  WHERE pol."purchaseOrderId" = d."purchaseOrderId"
                    AND LOWER(TRIM(pol."itemName")) = LOWER(TRIM(COALESCE(d."materialName", m.name, '')))
                    AND COALESCE(pol."unitRateETB", 0) > 0
                  LIMIT 1),
                 (SELECT pol."unitRateETB"::float
                  FROM purchase_order_lines pol
                  WHERE pol."purchaseOrderId" = d."purchaseOrderId"
                    AND COALESCE(pol."unitRateETB", 0) > 0
                  ORDER BY pol."createdAt" ASC
                  LIMIT 1),
                 COALESCE(m."unitPrice", 0)::float
               ) AS "unitPrice"
        FROM material_deliveries d
        LEFT JOIN materials m ON m.id = d."materialId"
        WHERE d."projectId" = ${projectId}
          AND d."receivedQuantity" > 0
          AND UPPER(COALESCE(d."deliveryStatus", '')) NOT IN (
            'PENDING', 'CANCELLED', 'CANCELED', 'IN_TRANSIT', 'SCHEDULED', 'ORDERED', 'DRAFT'
          )
        ORDER BY COALESCE(d."actualDeliveryDate", d."expectedDeliveryDate", d."createdAt") DESC
      `;
      return rows.map((row) => ({
        id: row.id,
        deliveryNumber: row.deliveryNumber,
        materialName: row.resolvedMaterialName || row.materialName || "Material",
        materialCode: row.materialCode || "",
        receivedQuantity: toFloat(row.receivedQuantity),
        unitPrice: toFloat(row.unitPrice),
        amount: Math.round(toFloat(row.receivedQuantity) * toFloat(row.unitPrice) * 100) / 100,
        deliveryStatus: row.deliveryStatus,
        date: row.actualDeliveryDate || row.expectedDeliveryDate || row.createdAt,
        supplierName: row.supplierName || "",
        purchaseOrderId: row.purchaseOrderId || null,
        receivedByName: row.receivedByName || null,
      }));
    } catch (error) {
      console.warn("PM budget material deliveries query failed:", error.message);
      return [];
    }
  },

  async findEquipmentCostRows(projectId) {
    try {
      const [equipmentRows, maintenanceRows] = await Promise.all([
        prisma.$queryRaw`
          SELECT e.id, e.code, e.name, e.ownership, e.status,
                 COALESCE(e."rentalCostTotal", 0)::float AS "rentalCostTotal",
                 COALESCE(e."operatingCostTotal", 0)::float AS "operatingCostTotal",
                 COALESCE(e."rentalTransportationCost", 0)::float AS "rentalTransportationCost",
                 COALESCE(e."fuelPricePerLiter", 0)::float AS "fuelPricePerLiter",
                 e."rentalStartDate", e."rentalEndDate", e."createdAt", e."updatedAt",
                 COALESCE(ul.fuel_liters, 0)::float AS "fuelLiters",
                 e."assignedActivityName"
          FROM equipment e
          LEFT JOIN (
            SELECT "equipmentId", SUM(COALESCE("fuelConsumedLiters", 0)) AS fuel_liters
            FROM equipment_usage_logs
            WHERE "projectId" = ${projectId}
            GROUP BY "equipmentId"
          ) ul ON ul."equipmentId" = e.id
          WHERE e."projectId" = ${projectId}
        `,
        prisma.$queryRaw`
          SELECT m.id, m."maintenanceNumber", m.description, COALESCE(m."actualCost", 0)::float AS "actualCost",
                 COALESCE(m."repairDate", m."reportDate", m."createdAt") AS date, m.status,
                 e.name AS "equipmentName", e.code AS "equipmentCode"
          FROM equipment_maintenances m
          JOIN equipment e ON e.id = m."equipmentId"
          WHERE m."projectId" = ${projectId}
            AND COALESCE(m."actualCost", 0) > 0
            AND UPPER(COALESCE(m.status, '')) NOT IN ('CANCELLED', 'CANCELED', 'REJECTED')
        `,
      ]);

      const equipment = equipmentRows.map((row) => {
        const fuelCost = Math.round(toFloat(row.fuelLiters) * toFloat(row.fuelPricePerLiter) * 100) / 100;
        return {
          id: row.id,
          code: row.code,
          name: row.name,
          ownership: row.ownership,
          status: row.status,
          rentalCost: toFloat(row.rentalCostTotal),
          operatingCost: toFloat(row.operatingCostTotal),
          transportationCost: toFloat(row.rentalTransportationCost),
          fuelCost,
          date: row.rentalStartDate || row.createdAt || row.updatedAt,
          activityName: row.assignedActivityName || "",
        };
      });

      const maintenance = maintenanceRows.map((row) => ({
        id: row.id,
        maintenanceNumber: row.maintenanceNumber,
        description: row.description,
        amount: toFloat(row.actualCost),
        date: row.date,
        status: row.status,
        equipmentName: row.equipmentName || "Equipment",
        equipmentCode: row.equipmentCode || "",
      }));

      return { equipment, maintenance };
    } catch (error) {
      console.warn("PM budget equipment costs query failed:", error.message);
      return { equipment: [], maintenance: [] };
    }
  },

  async findApprovedWorkLogs(projectId) {
    try {
      const rows = await prisma.$queryRaw`
        SELECT wl.id,
               wl."activityId",
               wl."workDate",
               wl."workersCount",
               wl.description,
               wl."reviewedAt",
               wl."createdAt",
               COALESCE(a.title, 'Activity') AS "activityTitle",
               COALESCE((
                 SELECT AVG(wa."dailyRate")::float
                 FROM workforce_assignments wa
                 WHERE wa."projectId" = wl."projectId"
                   AND wa."activityId" = wl."activityId"
                   AND COALESCE(wa."dailyRate", 0) > 0
               ), (
                 SELECT AVG(COALESCE(wa."dailyRate", e."dailyRate"))::float
                 FROM workforce_assignments wa
                 LEFT JOIN employees e ON e.id = wa."employeeId"
                 WHERE wa."projectId" = wl."projectId"
                   AND COALESCE(wa."dailyRate", e."dailyRate", 0) > 0
               ), (
                 SELECT AVG(wp."estimatedDailyRate")::float
                 FROM workforce_plan_items wp
                 WHERE wp."projectId" = wl."projectId"
                   AND COALESCE(wp."estimatedDailyRate", 0) > 0
               ), 0) AS "dailyRate"
        FROM activity_work_logs wl
        LEFT JOIN activities a ON a.id = wl."activityId"
        WHERE wl."projectId" = ${projectId}
          AND wl.status = 'APPROVED'
          AND COALESCE(wl."workersCount", 0) > 0
        ORDER BY wl."workDate" DESC
      `;
      return rows.map((row) => {
        const workers = Number(row.workersCount || 0);
        const dailyRate = toFloat(row.dailyRate);
        return {
          id: row.id,
          activityId: row.activityId,
          activityTitle: row.activityTitle || "Activity",
          date: row.workDate || row.reviewedAt || row.createdAt,
          workersCount: workers,
          dailyRate,
          amount: Math.round(workers * dailyRate * 100) / 100,
          description: row.description || "Approved work log",
        };
      });
    } catch (error) {
      console.warn("PM budget worklogs query failed:", error.message);
      return [];
    }
  },

  /**
   * All project expenses with related activity/recorder names.
   */
  async findProjectExpensesDetailed(projectId) {
    try {
      const rows = await prisma.$queryRaw`
        SELECT e.id,
               e."projectId",
               e.category,
               e.amount::float AS amount,
               e.currency,
               e."expenseDate",
               e.description,
               e."referenceNumber",
               e."approvalStatus",
               e.status,
               e."sourceType",
               e."sourceId",
               e."expenseType",
               e."paymentStatus",
               e."receiptUrl",
               e."activityId",
               e."invoiceNumber",
               e."payee",
               e."vendor",
               e.notes,
               e."createdAt",
               e."updatedAt",
               e."recordedById",
               u."fullName" AS "recordedByName",
               a.title AS "activityTitle"
        FROM project_expenses e
        LEFT JOIN users u ON u.id = e."recordedById"
        LEFT JOIN activities a ON a.id = e."activityId"
        WHERE e."projectId" = ${projectId}
        ORDER BY e."expenseDate" DESC, e."createdAt" DESC
      `;
      return rows.map((row) => ({
        id: row.id,
        projectId: row.projectId,
        category: row.category,
        amount: toFloat(row.amount),
        currency: row.currency || "ETB",
        expenseDate: row.expenseDate,
        description: row.description,
        referenceNumber: row.referenceNumber,
        approvalStatus: row.approvalStatus,
        status: row.status,
        sourceType: row.sourceType,
        sourceId: row.sourceId,
        expenseType: row.expenseType,
        paymentStatus: row.paymentStatus,
        receiptUrl: row.receiptUrl,
        activityId: row.activityId,
        activityTitle: row.activityTitle || null,
        invoiceNumber: row.invoiceNumber || null,
        payee: row.payee || null,
        vendor: row.vendor || null,
        notes: row.notes || null,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        recordedById: row.recordedById,
        recordedByName: row.recordedByName || null,
      }));
    } catch (error) {
      console.warn("PM budget expenses query failed:", error.message);
      return [];
    }
  },

  async findProjectActivities(projectId) {
    try {
      return await prisma.$queryRaw`
        SELECT id, title FROM activities WHERE "projectId" = ${projectId} ORDER BY title ASC
      `;
    } catch {
      return [];
    }
  },

  async findManualOtherExpense(expenseId) {
    return prisma.projectExpense.findUnique({ where: { id: expenseId } });
  },

  async findDuplicateManualOtherExpense({
    projectId,
    excludeId = null,
    description,
    amount,
    expenseDate,
  }) {
    const date = new Date(expenseDate);
    const start = new Date(date);
    start.setUTCHours(0, 0, 0, 0);
    const end = new Date(date);
    end.setUTCHours(23, 59, 59, 999);
    return prisma.projectExpense.findFirst({
      where: {
        projectId,
        category: "OTHER",
        sourceType: "PM_MANUAL",
        amount: Number(amount),
        description: description,
        expenseDate: { gte: start, lte: end },
        ...(excludeId ? { id: { not: excludeId } } : {}),
        NOT: { status: "REVERSED" },
      },
      select: { id: true, referenceNumber: true },
    });
  },

  async createManualOtherExpense(data) {
    return prisma.projectExpense.create({
      data: {
        projectId: data.projectId,
        category: "OTHER",
        amount: data.amount,
        currency: data.currency || "ETB",
        description: data.description,
        expenseDate: data.expenseDate,
        referenceNumber: data.referenceNumber,
        payee: data.payee || null,
        vendor: data.vendor || null,
        paymentMethod: data.paymentMethod || "BANK_TRANSFER",
        receiptUrl: data.receiptUrl || null,
        approvalStatus: "APPROVED",
        approvedById: data.managerId,
        approvedAt: new Date(),
        paymentStatus: "UNPAID",
        status: "APPROVED",
        expenseType: data.expenseType || "OTHER_EXPENSE",
        sourceType: "PM_MANUAL",
        sourceId: null,
        activityId: data.activityId || null,
        recordedById: data.managerId,
        notes: data.notes || null,
      },
    });
  },

  async updateManualOtherExpense(expenseId, data) {
    return prisma.projectExpense.update({
      where: { id: expenseId },
      data,
    });
  },
};
