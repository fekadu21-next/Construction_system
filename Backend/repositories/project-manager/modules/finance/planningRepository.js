import prisma from "../../../../config/prisma.js";

export const pmPlanningRepository = {
  findProjectOverviewDocuments(projectId) {
    return prisma.projectDocument.findMany({
      where: { projectId, archivedAt: null },
      include: {
        uploadedBy: { select: { id: true, fullName: true, email: true } },
        reviewedBy: { select: { id: true, fullName: true } },
      },
      orderBy: { createdAt: "desc" },
    });
  },

  updateProjectInfo(projectId, data) {
    return prisma.project.update({ where: { id: projectId }, data });
  },

  createAuditLog(entry) {
    return prisma.auditLog.create({ data: entry });
  },

  findDocuments(projectId, { phase, category, search } = {}) {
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

  createDocument(data) {
    return prisma.projectDocument.create({
      data,
      include: { uploadedBy: { select: { id: true, fullName: true } } },
    });
  },

  findDocument(projectId, docId) {
    return prisma.projectDocument.findFirst({ where: { id: docId, projectId } });
  },

  archiveDocument(docId) {
    return prisma.projectDocument.update({
      where: { id: docId },
      data: { archivedAt: new Date() },
    });
  },

  findResourcePlanItems(projectId, { category, status = "ACTIVE", search } = {}) {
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
    return prisma.resourcePlanItem.findMany({
      where,
      include: { createdBy: { select: { id: true, fullName: true } } },
      orderBy: [{ category: "asc" }, { createdAt: "desc" }],
    });
  },

  findActiveResourceCosts(projectId) {
    return prisma.resourcePlanItem.findMany({
      where: { projectId, status: "ACTIVE" },
      select: { category: true, estimatedTotalCost: true },
    });
  },

  createResourcePlanItem(data) {
    return prisma.resourcePlanItem.create({
      data,
      include: { createdBy: { select: { id: true, fullName: true } } },
    });
  },

  findResourcePlanItem(projectId, itemId) {
    return prisma.resourcePlanItem.findFirst({ where: { id: itemId, projectId } });
  },

  updateResourcePlanItem(itemId, data) {
    return prisma.resourcePlanItem.update({
      where: { id: itemId },
      data,
      include: { createdBy: { select: { id: true, fullName: true } } },
    });
  },

  findActiveResourceCategories(projectId) {
    return prisma.resourcePlanItem.findMany({
      where: { projectId, status: "ACTIVE" },
      select: { category: true, subCategory: true, estimatedTotalCost: true },
    });
  },

  findLatestBudget(projectId) {
    return prisma.projectBudget.findFirst({
      where: { projectId },
      orderBy: [{ version: "desc" }, { updatedAt: "desc" }],
    });
  },

  findBudgetRevisions(projectId) {
    return prisma.budgetRevision.findMany({
      where: { projectId },
      orderBy: { revisionDate: "desc" },
    });
  },

  findBudgetExpenses(projectId) {
    return prisma.projectExpense.findMany({
      where: { projectId, status: { not: "REJECTED" } },
      select: { category: true, amount: true, status: true, approvalStatus: true },
    });
  },

  findCommittedMaterialRequests(projectId, select = { totalEstimatedCost: true, procurementStatus: true }) {
    return prisma.materialRequest.findMany({
      where: {
        projectId,
        status: { in: ["APPROVED", "PARTIALLY_APPROVED", "SENT_TO_PROCUREMENT", "PROCESSING"] },
      },
      select,
    });
  },

  saveBudgetAllocations(projectId, userId, totals, { reason, status } = {}) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.projectBudget.findFirst({
        where: { projectId },
        orderBy: [{ version: "desc" }, { updatedAt: "desc" }],
      });

      const nextVersion = existing ? (existing.version || 1) + 1 : 1;
      const prevTotal = existing ? Number(existing.allocatedAmount || 0) : 0;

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
          allocatedAmount: totals.totalAllocated,
          revisedAmount: totals.totalAllocated,
          revisionReason: reason?.trim() || `Budget allocation v${nextVersion}`,
          fiscalYear: new Date().getFullYear(),
          status: status || "APPROVED",
          createdById: userId,
          approvedById: userId,
          laborBudget: totals.laborBudget,
          materialsBudget: totals.materialsBudget,
          equipmentBudget: totals.equipmentBudget,
          transportationBudget: totals.transportationBudget,
          subcontractorBudget: totals.subcontractorBudget,
          overheadBudget: totals.overheadBudget,
          otherBudget: totals.otherBudget,
          contingencyReserve: totals.contingencyReserve,
          version: nextVersion,
          isBaseline: true,
        },
      });

      await tx.budgetRevision.create({
        data: {
          projectId,
          previousBudget: prevTotal,
          revisedBudget: totals.totalAllocated,
          changeAmount: totals.totalAllocated - prevTotal,
          reason: reason?.trim() || `Category budget allocation v${nextVersion}`,
          approvedById: userId,
          version: nextVersion,
          categoryAllocations: {
            laborBudget: totals.laborBudget,
            materialsBudget: totals.materialsBudget,
            equipmentBudget: totals.equipmentBudget,
            transportationBudget: totals.transportationBudget,
            subcontractorBudget: totals.subcontractorBudget,
            overheadBudget: totals.overheadBudget,
            otherBudget: totals.otherBudget,
            contingencyReserve: totals.contingencyReserve,
          },
        },
      });

      return newBudget;
    });
  },

  findProjectExpenses(projectId, { category, status, search } = {}) {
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
    return prisma.projectExpense.findMany({
      where,
      include: { recordedBy: { select: { id: true, fullName: true, email: true } } },
      orderBy: { expenseDate: "desc" },
    });
  },

  findExpenseSummaryCosts(projectId) {
    return prisma.projectExpense.findMany({
      where: { projectId, status: { not: "REJECTED" } },
      select: { category: true, amount: true, sourceType: true },
    });
  },

  findExpenseByReference(projectId, referenceNumber) {
    return prisma.projectExpense.findFirst({ where: { projectId, referenceNumber } });
  },

  createProjectExpense(data) {
    return prisma.projectExpense.create({
      data,
      include: { recordedBy: { select: { id: true, fullName: true, email: true } } },
    });
  },
};