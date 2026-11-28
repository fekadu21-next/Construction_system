import { verifyPMProjectAccess } from "../../../../utils/projectAuth.js";
import { pmPlanningRepository } from "../../../../repositories/project-manager/modules/finance/planningRepository.js";

const RESOURCE_CATEGORIES = ["LABOR", "MATERIAL", "EQUIPMENT", "OTHER"];

export const pmPlanningService = {
  /**
   * Tab A: Project Information & Documents
   */
  async getProjectOverview(projectId, userId, userRole) {
    const project = await verifyPMProjectAccess(projectId, userId, userRole);
    const documents = await pmPlanningRepository.findProjectOverviewDocuments(projectId);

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

    const updated = await pmPlanningRepository.updateProjectInfo(projectId, updateData);

    await pmPlanningRepository.createAuditLog({
      actorUserId: userId,
      action: "UPDATE_PROJECT_INFO",
      entityType: "Project",
      entityId: projectId,
      details: updateData,
    });

    return updated;
  },

  async getDocuments(projectId, userId, userRole, filters = {}) {
    await verifyPMProjectAccess(projectId, userId, userRole);
    return pmPlanningRepository.findDocuments(projectId, filters);
  },

  async addDocument(projectId, userId, userRole, data) {
    await verifyPMProjectAccess(projectId, userId, userRole, { requireWritable: true });
    if (!data.title?.trim() || !data.fileUrl?.trim()) {
      const err = new Error("Document title and file URL/reference are required.");
      err.statusCode = 400;
      throw err;
    }
    return pmPlanningRepository.createDocument({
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
    });
  },

  async archiveDocument(projectId, docId, userId, userRole) {
    await verifyPMProjectAccess(projectId, userId, userRole, { requireWritable: true });
    const doc = await pmPlanningRepository.findDocument(projectId, docId);
    if (!doc) {
      const err = new Error("Document not found.");
      err.statusCode = 404;
      throw err;
    }
    return pmPlanningRepository.archiveDocument(docId);
  },

  /**
   * Tab B: Resource Plan (Labor, Materials, Equipment, Other Costs)
   * Planning does NOT automatically create requests, purchases, or allocations.
   */
  async getResourcePlan(projectId, userId, userRole, filters = {}) {
    await verifyPMProjectAccess(projectId, userId, userRole);
    const items = await pmPlanningRepository.findResourcePlanItems(projectId, filters);
    const activeItems = await pmPlanningRepository.findActiveResourceCosts(projectId);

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

    const item = await pmPlanningRepository.createResourcePlanItem({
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
    });

    await pmPlanningRepository.createAuditLog({
      actorUserId: userId,
      action: "CREATE_RESOURCE_PLAN_ITEM",
      entityType: "ResourcePlanItem",
      entityId: item.id,
      details: { projectId, category, name: item.name, estimatedTotalCost: computedTotal },
    });

    return item;
  },

  async updateResourcePlanItem(projectId, itemId, userId, userRole, data) {
    await verifyPMProjectAccess(projectId, userId, userRole, { requireWritable: true });
    const existing = await pmPlanningRepository.findResourcePlanItem(projectId, itemId);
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

    const updated = await pmPlanningRepository.updateResourcePlanItem(itemId, {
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
    });

    await pmPlanningRepository.createAuditLog({
      actorUserId: userId,
      action: "REVISE_RESOURCE_PLAN_ITEM",
      entityType: "ResourcePlanItem",
      entityId: itemId,
      details: newEntry,
    });

    return updated;
  },

  async toggleArchiveResourcePlanItem(projectId, itemId, userId, userRole) {
    await verifyPMProjectAccess(projectId, userId, userRole, { requireWritable: true });
    const existing = await pmPlanningRepository.findResourcePlanItem(projectId, itemId);
    if (!existing) {
      const err = new Error("Resource plan item not found.");
      err.statusCode = 404;
      throw err;
    }
    const isArchived = existing.status === "ARCHIVED";
    return pmPlanningRepository.updateResourcePlanItem(itemId, {
      status: isArchived ? "ACTIVE" : "ARCHIVED",
      archivedAt: isArchived ? null : new Date(),
    });
  },

  /**
   * Tab C: Cost Estimation & Budget Allocation (with version preservation)
   */
  async getBudgetSummary(projectId, userId, userRole) {
    const project = await verifyPMProjectAccess(projectId, userId, userRole);

    const [resourceItems, budgetRecord, revisions, expenses, materialRequests] = await Promise.all([
      pmPlanningRepository.findActiveResourceCategories(projectId),
      pmPlanningRepository.findLatestBudget(projectId),
      pmPlanningRepository.findBudgetRevisions(projectId),
      pmPlanningRepository.findBudgetExpenses(projectId),
      pmPlanningRepository.findCommittedMaterialRequests(projectId),
    ]);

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
      overheadBudget: Number(budgetRecord?.overheadBudget || 0),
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

    const totals = {
      laborBudget: Math.max(0, Number(data.laborBudget || 0)),
      materialsBudget: Math.max(0, Number(data.materialsBudget || 0)),
      equipmentBudget: Math.max(0, Number(data.equipmentBudget || 0)),
      transportationBudget: Math.max(0, Number(data.transportationBudget || 0)),
      subcontractorBudget: Math.max(0, Number(data.subcontractorBudget || 0)),
      overheadBudget: Math.max(0, Number(data.overheadBudget || 0)),
      otherBudget: Math.max(0, Number(data.otherBudget || 0)),
      contingencyReserve: Math.max(0, Number(data.contingencyReserve || 0)),
    };
    totals.totalAllocated = Object.values(totals).reduce((acc, v) => acc + v, 0);

    if (totals.totalAllocated > approvedProjectBudget + 0.01) {
      const err = new Error(
        `Total allocated budget (${totals.totalAllocated.toLocaleString()}) exceeds the approved project budget (${approvedProjectBudget.toLocaleString()}). Submit a Budget Adjustment Request to increase the approved budget.`
      );
      err.statusCode = 400;
      throw err;
    }

    return pmPlanningRepository.saveBudgetAllocations(projectId, userId, totals, data);
  },

  /**
   * Tab D: Expense Monitoring (with reconciliation & no duplicate expenses)
   */
  async getProjectExpenses(projectId, userId, userRole, filters = {}) {
    const project = await verifyPMProjectAccess(projectId, userId, userRole);

    const [expenses, allProjectExpenses, materialRequests, budgetRecord] = await Promise.all([
      pmPlanningRepository.findProjectExpenses(projectId, filters),
      pmPlanningRepository.findExpenseSummaryCosts(projectId),
      pmPlanningRepository.findCommittedMaterialRequests(projectId, { totalEstimatedCost: true }),
      pmPlanningRepository.findLatestBudget(projectId),
    ]);

    const approvedBudget = Number(project.budget || 0);
    const actualExpenses = allProjectExpenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
    const committedCosts = materialRequests.reduce((sum, r) => sum + Number(r.totalEstimatedCost || 0), 0);
    const remainingBudget = approvedBudget - actualExpenses;
    const variance = approvedBudget - actualExpenses;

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
    if (data.referenceNumber?.trim()) {
      const dup = await pmPlanningRepository.findExpenseByReference(projectId, data.referenceNumber.trim());
      if (dup) {
        const err = new Error(`An expense with reference ${data.referenceNumber.trim()} already exists in this project.`);
        err.statusCode = 409;
        throw err;
      }
    }

    return pmPlanningRepository.createProjectExpense({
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
    });
  },
};