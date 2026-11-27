import prisma from "../../config/prisma.js";
import { verifyPMProjectAccess } from "../../utils/projectAuth.js";

const RESOURCE_CATEGORIES = ["LABOR", "MATERIAL", "EQUIPMENT", "OTHER"];

export const pmPlanningService = {
  /**
   * Tab A: Project Information & Documents
   */
  async getProjectOverview(projectId, userId, userRole) {
    const project = await verifyPMProjectAccess(projectId, userId, userRole);
    const documents = await prisma.projectDocument.findMany({
      where: { projectId, archivedAt: null },
      include: {
        uploadedBy: { select: { id: true, fullName: true, email: true } },
        reviewedBy: { select: { id: true, fullName: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    // Collect assigned SEs from both legacy field and ProjectStaffAssignment
    const seMap = new Map();
    if (project.siteEngineer) {
      seMap.set(project.siteEngineer.id, project.siteEngineer);
    }
    for (const sa of project.staffAssignments || []) {
      if (sa.user && (sa.role === "SITE_ENGINEER" || sa.user.role?.name === "SITE_ENGINEER")) {
        seMap.set(sa.user.id, sa.user);
      }
    }

    return {
      project: {
        id: project.id,
        projectName: project.projectName,
        projectCode: project.projectCode,
        clientName: project.clientName || "",
        location: project.location,
        description: project.description || "",
        scopeSummary: project.scopeSummary || "",
        contractValue: project.contractValue ? Number(project.contractValue) : null,
        budget: Number(project.budget || 0),
        currency: project.currency || "ETB",
        startDate: project.startDate,
        endDate: project.endDate,
        status: project.status,
        closedAt: project.closedAt,
        projectManager: project.projectManager,
        assignedSiteEngineers: Array.from(seMap.values()),
      },
      documents,
    };
  },

  async updateProjectInfo(projectId, userId, userRole, data) {
    await verifyPMProjectAccess(projectId, userId, userRole, { requireWritable: true });
    const updateData = {};
    if (data.clientName !== undefined) updateData.clientName = data.clientName?.trim() || null;
    if (data.scopeSummary !== undefined) updateData.scopeSummary = data.scopeSummary?.trim() || null;
    if (data.description !== undefined) updateData.description = data.description?.trim() || null;
    if (data.contractValue !== undefined) {
      const val = data.contractValue === "" || data.contractValue === null ? null : Number(data.contractValue);
      if (val !== null && (Number.isNaN(val) || val < 0)) {
        const err = new Error("Contract value must be a non-negative number.");
        err.statusCode = 400;
        throw err;
      }
      updateData.contractValue = val;
    }

    const updated = await prisma.project.update({
      where: { id: projectId },
      data: updateData,
    });

    await prisma.auditLog.create({
      data: {
        actorUserId: userId,
        action: "UPDATE_PROJECT_INFO",
        entityType: "Project",
        entityId: projectId,
        details: updateData,
      },
    });

    return updated;
  },

  async getDocuments(projectId, userId, userRole, { phase, category, search } = {}) {
    await verifyPMProjectAccess(projectId, userId, userRole);
    const where = { projectId, archivedAt: null };
    if (phase && phase !== "ALL") where.phase = phase;
    if (category && category !== "ALL") where.category = category;
    if (search && search.trim()) {
      where.OR = [
        { title: { contains: search.trim(), mode: "insensitive" } },
        { description: { contains: search.trim(), mode: "insensitive" } },
      ];
    }
    return prisma.projectDocument.findMany({
      where,
      include: {
        uploadedBy: { select: { id: true, fullName: true } },
        reviewedBy: { select: { id: true, fullName: true } },
      },
      orderBy: { createdAt: "desc" },
    });
  },

  async addDocument(projectId, userId, userRole, data) {
    await verifyPMProjectAccess(projectId, userId, userRole, { requireWritable: true });
    if (!data.title?.trim() || !data.fileUrl?.trim()) {
      const err = new Error("Document title and file URL/reference are required.");
      err.statusCode = 400;
      throw err;
    }
    return prisma.projectDocument.create({
      data: {
        projectId,
        title: data.title.trim(),
        category: data.category || "SUPPORTING",
        phase: data.phase || "PLANNING",
        fileUrl: data.fileUrl.trim(),
        fileType: data.fileType || null,
        fileSize: data.fileSize || null,
        version: data.version || "1.0",
        description: data.description?.trim() || null,
        uploadedById: userId,
        reviewStatus: "APPROVED",
      },
      include: { uploadedBy: { select: { id: true, fullName: true } } },
    });
  },

  async archiveDocument(projectId, docId, userId, userRole) {
    await verifyPMProjectAccess(projectId, userId, userRole, { requireWritable: true });
    const doc = await prisma.projectDocument.findFirst({ where: { id: docId, projectId } });
    if (!doc) {
      const err = new Error("Document not found.");
      err.statusCode = 404;
      throw err;
    }
    return prisma.projectDocument.update({
      where: { id: docId },
      data: { archivedAt: new Date() },
    });
  },

  /**
   * Tab B: Resource Plan (Labor, Materials, Equipment, Other Costs)
   * Planning does NOT automatically create requests, purchases, or allocations.
   */
  async getResourcePlan(projectId, userId, userRole, { category, status = "ACTIVE", search } = {}) {
    await verifyPMProjectAccess(projectId, userId, userRole);
    const where = { projectId };
    if (status && status !== "ALL") where.status = status;
    if (category && category !== "ALL") where.category = category;
    if (search && search.trim()) {
      where.OR = [
        { name: { contains: search.trim(), mode: "insensitive" } },
        { specification: { contains: search.trim(), mode: "insensitive" } },
        { subCategory: { contains: search.trim(), mode: "insensitive" } },
      ];
    }

    const items = await prisma.resourcePlanItem.findMany({
      where,
      include: { createdBy: { select: { id: true, fullName: true } } },
      orderBy: [{ category: "asc" }, { createdAt: "desc" }],
    });

    // Compute active totals by category across the whole project
    const activeItems = await prisma.resourcePlanItem.findMany({
      where: { projectId, status: "ACTIVE" },
      select: { category: true, estimatedTotalCost: true },
    });

    const totals = { LABOR: 0, MATERIAL: 0, EQUIPMENT: 0, OTHER: 0, GRAND_TOTAL: 0 };
    for (const item of activeItems) {
      const cost = Number(item.estimatedTotalCost || 0);
      if (totals[item.category] !== undefined) totals[item.category] += cost;
      totals.GRAND_TOTAL += cost;
    }

    return { items, totals };
  },

  async createResourcePlanItem(projectId, userId, userRole, data) {
    await verifyPMProjectAccess(projectId, userId, userRole, { requireWritable: true });
    const category = (data.category || "").toUpperCase();
    if (!RESOURCE_CATEGORIES.includes(category)) {
      const err = new Error("Valid category (LABOR, MATERIAL, EQUIPMENT, OTHER) is required.");
      err.statusCode = 400;
      throw err;
    }
    if (!data.name?.trim() || !data.unit?.trim()) {
      const err = new Error("Resource name and unit are required.");
      err.statusCode = 400;
      throw err;
    }
    const qty = Number(data.plannedQuantity);
    const rate = Number(data.estimatedUnitRate);
    const duration = data.expectedDuration !== undefined && data.expectedDuration !== "" && data.expectedDuration !== null
      ? Number(data.expectedDuration)
      : null;

    if (Number.isNaN(qty) || qty <= 0) {
      const err = new Error("Planned quantity must be greater than zero.");
      err.statusCode = 400;
      throw err;
    }
    if (Number.isNaN(rate) || rate < 0) {
      const err = new Error("Estimated unit rate must be zero or positive.");
      err.statusCode = 400;
      throw err;
    }

    const multiplier = (category === "LABOR" || category === "EQUIPMENT") && duration && duration > 0 ? duration : 1;
    const computedTotal = data.estimatedTotalCost !== undefined && data.estimatedTotalCost !== ""
      ? Number(data.estimatedTotalCost)
      : qty * multiplier * rate;

    const item = await prisma.resourcePlanItem.create({
      data: {
        projectId,
        category,
        subCategory: data.subCategory?.trim() || null,
        name: data.name.trim(),
        specification: data.specification?.trim() || null,
        unit: data.unit.trim(),
        plannedQuantity: qty,
        expectedDuration: duration,
        durationUnit: data.durationUnit || "DAYS",
        ownershipType: data.ownershipType || null,
        estimatedUnitRate: rate,
        estimatedTotalCost: computedTotal,
        requiredDate: data.requiredDate ? new Date(data.requiredDate) : null,
        activityId: data.activityId || null,
        milestoneId: data.milestoneId || null,
        notes: data.notes?.trim() || null,
        status: "ACTIVE",
        version: 1,
        revisionHistory: [
          {
            version: 1,
            action: "CREATED",
            plannedQuantity: qty,
            estimatedUnitRate: rate,
            estimatedTotalCost: computedTotal,
            changedById: userId,
            changedAt: new Date().toISOString(),
            reason: "Initial resource baseline",
          },
        ],
        createdById: userId,
      },
      include: { createdBy: { select: { id: true, fullName: true } } },
    });

    await prisma.auditLog.create({
      data: {
        actorUserId: userId,
        action: "CREATE_RESOURCE_PLAN_ITEM",
        entityType: "ResourcePlanItem",
        entityId: item.id,
        details: { projectId, category, name: item.name, estimatedTotalCost: computedTotal },
      },
    });

    return item;
  },

  async updateResourcePlanItem(projectId, itemId, userId, userRole, data) {
    await verifyPMProjectAccess(projectId, userId, userRole, { requireWritable: true });
    const existing = await prisma.resourcePlanItem.findFirst({ where: { id: itemId, projectId } });
    if (!existing) {
      const err = new Error("Resource plan item not found.");
      err.statusCode = 404;
      throw err;
    }

    const qty = data.plannedQuantity !== undefined ? Number(data.plannedQuantity) : Number(existing.plannedQuantity);
    const rate = data.estimatedUnitRate !== undefined ? Number(data.estimatedUnitRate) : Number(existing.estimatedUnitRate);
    const duration = data.expectedDuration !== undefined
      ? (data.expectedDuration === "" || data.expectedDuration === null ? null : Number(data.expectedDuration))
      : (existing.expectedDuration ? Number(existing.expectedDuration) : null);

    if (Number.isNaN(qty) || qty <= 0 || Number.isNaN(rate) || rate < 0) {
      const err = new Error("Invalid quantity or unit rate.");
      err.statusCode = 400;
      throw err;
    }

    const cat = existing.category;
    const multiplier = (cat === "LABOR" || cat === "EQUIPMENT") && duration && duration > 0 ? duration : 1;
    const computedTotal = data.estimatedTotalCost !== undefined && data.estimatedTotalCost !== ""
      ? Number(data.estimatedTotalCost)
      : qty * multiplier * rate;

    const nextVersion = (existing.version || 1) + 1;
    const prevHistory = Array.isArray(existing.revisionHistory) ? existing.revisionHistory : [];
    const newEntry = {
      version: nextVersion,
      action: "REVISED",
      previousQuantity: Number(existing.plannedQuantity),
      plannedQuantity: qty,
      previousRate: Number(existing.estimatedUnitRate),
      estimatedUnitRate: rate,
      previousTotalCost: Number(existing.estimatedTotalCost),
      estimatedTotalCost: computedTotal,
      changedById: userId,
      changedAt: new Date().toISOString(),
      reason: data.revisionReason?.trim() || "Estimate updated",
    };

    const updated = await prisma.resourcePlanItem.update({
      where: { id: itemId },
      data: {
        subCategory: data.subCategory !== undefined ? data.subCategory?.trim() || null : existing.subCategory,
        name: data.name !== undefined ? data.name.trim() : existing.name,
        specification: data.specification !== undefined ? data.specification?.trim() || null : existing.specification,
        unit: data.unit !== undefined ? data.unit.trim() : existing.unit,
        plannedQuantity: qty,
        expectedDuration: duration,
        durationUnit: data.durationUnit !== undefined ? data.durationUnit : existing.durationUnit,
        ownershipType: data.ownershipType !== undefined ? data.ownershipType : existing.ownershipType,
        estimatedUnitRate: rate,
        estimatedTotalCost: computedTotal,
        requiredDate: data.requiredDate !== undefined ? (data.requiredDate ? new Date(data.requiredDate) : null) : existing.requiredDate,
        activityId: data.activityId !== undefined ? (data.activityId || null) : existing.activityId,
        milestoneId: data.milestoneId !== undefined ? (data.milestoneId || null) : existing.milestoneId,
        notes: data.notes !== undefined ? data.notes?.trim() || null : existing.notes,
        version: nextVersion,
        revisionHistory: [...prevHistory, newEntry],
      },
      include: { createdBy: { select: { id: true, fullName: true } } },
    });

    await prisma.auditLog.create({
      data: {
        actorUserId: userId,
        action: "REVISE_RESOURCE_PLAN_ITEM",
        entityType: "ResourcePlanItem",
        entityId: itemId,
        details: newEntry,
      },
    });

    return updated;
  },

  async toggleArchiveResourcePlanItem(projectId, itemId, userId, userRole) {
    await verifyPMProjectAccess(projectId, userId, userRole, { requireWritable: true });
    const existing = await prisma.resourcePlanItem.findFirst({ where: { id: itemId, projectId } });
    if (!existing) {
      const err = new Error("Resource plan item not found.");
      err.statusCode = 404;
      throw err;
    }
    const isArchived = existing.status === "ARCHIVED";
    return prisma.resourcePlanItem.update({
      where: { id: itemId },
      data: {
        status: isArchived ? "ACTIVE" : "ARCHIVED",
        archivedAt: isArchived ? null : new Date(),
      },
    });
  },

  /**
   * Tab C: Cost Estimation & Budget Allocation (with version preservation)
   */
  async getBudgetSummary(projectId, userId, userRole) {
    const project = await verifyPMProjectAccess(projectId, userId, userRole);

    const [resourceItems, budgetRecord, revisions, expenses, materialRequests] = await Promise.all([
      prisma.resourcePlanItem.findMany({
        where: { projectId, status: "ACTIVE" },
        select: { category: true, subCategory: true, estimatedTotalCost: true },
      }),
      prisma.projectBudget.findFirst({
        where: { projectId },
        orderBy: [{ version: "desc" }, { updatedAt: "desc" }],
      }),
      prisma.budgetRevision.findMany({
        where: { projectId },
        orderBy: { revisionDate: "desc" },
      }),
      prisma.projectExpense.findMany({
        where: { projectId, status: { not: "REJECTED" } },
        select: { category: true, amount: true, status: true, approvalStatus: true },
      }),
      prisma.materialRequest.findMany({
        where: {
          projectId,
          status: { in: ["APPROVED", "PARTIALLY_APPROVED", "SENT_TO_PROCUREMENT", "PROCESSING"] },
        },
        select: { totalEstimatedCost: true, procurementStatus: true },
      }),
    ]);

    // Calculate estimated costs from Resource Plan
    const estimated = {
      laborCost: 0,
      materialCost: 0,
      equipmentCost: 0,
      otherDirectCost: 0,
      totalEstimatedDirect: 0,
    };
    for (const item of resourceItems) {
      const c = Number(item.estimatedTotalCost || 0);
      if (item.category === "LABOR") estimated.laborCost += c;
      else if (item.category === "MATERIAL") estimated.materialCost += c;
      else if (item.category === "EQUIPMENT") estimated.equipmentCost += c;
      else estimated.otherDirectCost += c;
      estimated.totalEstimatedDirect += c;
    }

    const approvedProjectBudget = Number(project.budget || 0);
    const allocations = {
      laborBudget: Number(budgetRecord?.laborBudget || 0),
      materialsBudget: Number(budgetRecord?.materialsBudget || 0),
      equipmentBudget: Number(budgetRecord?.equipmentBudget || 0),
      transportationBudget: Number(budgetRecord?.transportationBudget || 0),
      subcontractorBudget: Number(budgetRecord?.subcontractorBudget || 0),
      overheadBudget: Number(budgetRecord?.overheadBudget || 0), // Indirect costs
      otherBudget: Number(budgetRecord?.otherBudget || 0),
      contingencyReserve: Number(budgetRecord?.contingencyReserve || 0),
    };

    const totalAllocated = Object.values(allocations).reduce((acc, v) => acc + v, 0);
    const totalEstimatedWithIndirectAndContingency =
      estimated.totalEstimatedDirect + allocations.overheadBudget + allocations.contingencyReserve;

    const actualExpenses = expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
    const committedCosts = materialRequests.reduce((sum, mr) => sum + Number(mr.totalEstimatedCost || 0), 0);
    const remainingBudget = approvedProjectBudget - actualExpenses;
    const variance = approvedProjectBudget - actualExpenses;

    return {
      project: {
        id: project.id,
        projectName: project.projectName,
        projectCode: project.projectCode,
        currency: project.currency || "ETB",
        approvedProjectBudget,
        status: project.status,
      },
      estimatedCosts: {
        ...estimated,
        indirectCosts: allocations.overheadBudget,
        contingency: allocations.contingencyReserve,
        totalEstimatedCost: totalEstimatedWithIndirectAndContingency,
      },
      budgetRecord: budgetRecord || null,
      allocations,
      totalAllocated,
      unallocatedBudget: approvedProjectBudget - totalAllocated,
      financials: {
        approvedBudget: approvedProjectBudget,
        actualExpenses,
        committedCosts,
        remainingBudget,
        variance,
      },
      revisions,
    };
  },

  async saveBudgetAllocations(projectId, userId, userRole, data) {
    const project = await verifyPMProjectAccess(projectId, userId, userRole, { requireWritable: true });
    const approvedProjectBudget = Number(project.budget || 0);

    const laborBudget = Math.max(0, Number(data.laborBudget || 0));
    const materialsBudget = Math.max(0, Number(data.materialsBudget || 0));
    const equipmentBudget = Math.max(0, Number(data.equipmentBudget || 0));
    const transportationBudget = Math.max(0, Number(data.transportationBudget || 0));
    const subcontractorBudget = Math.max(0, Number(data.subcontractorBudget || 0));
    const overheadBudget = Math.max(0, Number(data.overheadBudget || 0));
    const otherBudget = Math.max(0, Number(data.otherBudget || 0));
    const contingencyReserve = Math.max(0, Number(data.contingencyReserve || 0));

    const totalAllocated =
      laborBudget +
      materialsBudget +
      equipmentBudget +
      transportationBudget +
      subcontractorBudget +
      overheadBudget +
      otherBudget +
      contingencyReserve;

    if (totalAllocated > approvedProjectBudget + 0.01) {
      const err = new Error(
        `Total allocated budget (${totalAllocated.toLocaleString()}) exceeds the approved project budget (${approvedProjectBudget.toLocaleString()}). Submit a Budget Adjustment Request to increase the approved budget.`
      );
      err.statusCode = 400;
      throw err;
    }

    return prisma.$transaction(async (tx) => {
      const existing = await tx.projectBudget.findFirst({
        where: { projectId },
        orderBy: [{ version: "desc" }, { updatedAt: "desc" }],
      });

      const nextVersion = existing ? (existing.version || 1) + 1 : 1;
      const prevTotal = existing ? Number(existing.allocatedAmount || 0) : 0;

      // Mark previous baseline inactive if needed, and create a new preserved version or update + log revision
      if (existing) {
        await tx.projectBudget.update({
          where: { id: existing.id },
          data: { isBaseline: false },
        });
      }

      const newBudget = await tx.projectBudget.create({
        data: {
          projectId,
          category: "PROJECT_BASELINE",
          allocatedAmount: totalAllocated,
          revisedAmount: totalAllocated,
          revisionReason: data.reason?.trim() || `Budget allocation v${nextVersion}`,
          fiscalYear: new Date().getFullYear(),
          status: data.status || "APPROVED",
          createdById: userId,
          approvedById: userId,
          laborBudget,
          materialsBudget,
          equipmentBudget,
          transportationBudget,
          subcontractorBudget,
          overheadBudget,
          otherBudget,
          contingencyReserve,
          version: nextVersion,
          isBaseline: true,
        },
      });

      await tx.budgetRevision.create({
        data: {
          projectId,
          previousBudget: prevTotal,
          revisedBudget: totalAllocated,
          changeAmount: totalAllocated - prevTotal,
          reason: data.reason?.trim() || `Category budget allocation v${nextVersion}`,
          approvedById: userId,
          version: nextVersion,
          categoryAllocations: {
            laborBudget,
            materialsBudget,
            equipmentBudget,
            transportationBudget,
            subcontractorBudget,
            overheadBudget,
            otherBudget,
            contingencyReserve,
          },
        },
      });

      return newBudget;
    });
  },

  /**
   * Tab D: Expense Monitoring (with reconciliation & no duplicate expenses)
   */
  async getProjectExpenses(projectId, userId, userRole, { category, status, search } = {}) {
    const project = await verifyPMProjectAccess(projectId, userId, userRole);

    const where = { projectId };
    if (category && category !== "ALL") where.category = category;
    if (status && status !== "ALL") where.approvalStatus = status;
    if (search && search.trim()) {
      where.OR = [
        { description: { contains: search.trim(), mode: "insensitive" } },
        { referenceNumber: { contains: search.trim(), mode: "insensitive" } },
        { vendor: { contains: search.trim(), mode: "insensitive" } },
      ];
    }

    const [expenses, allProjectExpenses, materialRequests, budgetRecord] = await Promise.all([
      prisma.projectExpense.findMany({
        where,
        include: { recordedBy: { select: { id: true, fullName: true, email: true } } },
        orderBy: { expenseDate: "desc" },
      }),
      prisma.projectExpense.findMany({
        where: { projectId, status: { not: "REJECTED" } },
        select: { category: true, amount: true, sourceType: true },
      }),
      prisma.materialRequest.findMany({
        where: {
          projectId,
          status: { in: ["APPROVED", "PARTIALLY_APPROVED", "SENT_TO_PROCUREMENT", "PROCESSING"] },
        },
        select: { totalEstimatedCost: true },
      }),
      prisma.projectBudget.findFirst({
        where: { projectId },
        orderBy: [{ version: "desc" }, { updatedAt: "desc" }],
      }),
    ]);

    const approvedBudget = Number(project.budget || 0);
    const actualExpenses = allProjectExpenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
    const committedCosts = materialRequests.reduce((sum, r) => sum + Number(r.totalEstimatedCost || 0), 0);
    const remainingBudget = approvedBudget - actualExpenses;
    const variance = approvedBudget - actualExpenses;

    // Category breakdown
    const breakdownMap = {};
    for (const e of allProjectExpenses) {
      const cat = (e.category || "OTHER").toUpperCase();
      breakdownMap[cat] = (breakdownMap[cat] || 0) + Number(e.amount || 0);
    }

    const categoryBreakdown = [
      { category: "LABOR", allocated: Number(budgetRecord?.laborBudget || 0), actual: breakdownMap.LABOR || 0 },
      { category: "MATERIALS", allocated: Number(budgetRecord?.materialsBudget || 0), actual: breakdownMap.MATERIALS || 0 },
      { category: "EQUIPMENT", allocated: Number(budgetRecord?.equipmentBudget || 0), actual: breakdownMap.EQUIPMENT || 0 },
      { category: "TRANSPORTATION", allocated: Number(budgetRecord?.transportationBudget || 0), actual: breakdownMap.TRANSPORTATION || 0 },
      { category: "SUBCONTRACTOR", allocated: Number(budgetRecord?.subcontractorBudget || 0), actual: breakdownMap.SUBCONTRACTOR || 0 },
      { category: "OVERHEAD", allocated: Number(budgetRecord?.overheadBudget || 0), actual: breakdownMap.OVERHEAD || 0 },
      { category: "OTHER", allocated: Number(budgetRecord?.otherBudget || 0), actual: breakdownMap.OTHER || 0 },
    ];

    return {
      expenses,
      summary: {
        approvedBudget,
        actualExpenses,
        committedCosts,
        remainingBudget,
        variance,
        currency: project.currency || "ETB",
      },
      categoryBreakdown,
    };
  },

  async createProjectExpense(projectId, userId, userRole, data) {
    await verifyPMProjectAccess(projectId, userId, userRole, { requireWritable: true });
    const amount = Number(data.amount);
    if (Number.isNaN(amount) || amount <= 0) {
      const err = new Error("Expense amount must be greater than zero.");
      err.statusCode = 400;
      throw err;
    }
    if (!data.description?.trim() || !data.category?.trim()) {
      const err = new Error("Expense category and description are required.");
      err.statusCode = 400;
      throw err;
    }

    const ref = data.referenceNumber?.trim() || `EXP-${Date.now().toString().slice(-6)}`;
    // Prevent duplicate reference in same project
    if (data.referenceNumber?.trim()) {
      const dup = await prisma.projectExpense.findFirst({
        where: { projectId, referenceNumber: data.referenceNumber.trim() },
      });
      if (dup) {
        const err = new Error(`An expense with reference ${data.referenceNumber.trim()} already exists in this project.`);
        err.statusCode = 409;
        throw err;
      }
    }

    const expense = await prisma.projectExpense.create({
      data: {
        projectId,
        recordedById: userId,
        activityId: data.activityId || null,
        milestoneId: data.milestoneId || null,
        category: data.category.toUpperCase(),
        description: data.description.trim(),
        amount,
        expenseDate: data.expenseDate ? new Date(data.expenseDate) : new Date(),
        receiptUrl: data.receiptUrl?.trim() || null,
        vendor: data.vendor?.trim() || null,
        referenceNumber: ref,
        approvalStatus: "APPROVED",
        approvedById: userId,
        approvedAt: new Date(),
        status: "RECORDED",
        notes: data.notes?.trim() || null,
      },
      include: { recordedBy: { select: { id: true, fullName: true, email: true } } },
    });

    return expense;
  },
};
