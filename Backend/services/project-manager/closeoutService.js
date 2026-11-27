import prisma from "../../config/prisma.js";
import { verifyPMProjectAccess, verifySEProjectAccess } from "../../utils/projectAuth.js";

export const closeoutService = {
  /**
   * SE: Project Handover view
   */
  async getSEHandoverOverview(projectId, userId) {
    const project = await verifySEProjectAccess(projectId, userId);

    const [activities, inspections, defects, handoverDocs] = await Promise.all([
      prisma.task.findMany({
        where: { projectId, assignedToId: userId },
        include: { milestone: { select: { id: true, milestoneName: true } } },
        orderBy: { dueDate: "asc" },
      }),
      prisma.qualityInspection.findMany({
        where: { projectId },
        orderBy: { createdAt: "desc" },
      }),
      prisma.siteIncident.findMany({
        where: { projectId, category: { in: ["QUALITY", "OTHER"] } },
        orderBy: { incidentDate: "desc" },
      }),
      prisma.projectDocument.findMany({
        where: { projectId, phase: "CLOSEOUT", archivedAt: null },
        include: { uploadedBy: { select: { id: true, fullName: true } } },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    return {
      project: {
        id: project.id,
        projectName: project.projectName,
        projectCode: project.projectCode,
        status: project.status,
        closedAt: project.closedAt,
      },
      activities,
      inspections,
      defects,
      handoverDocs,
    };
  },

  async uploadSEHandoverDocument(projectId, userId, data) {
    await verifySEProjectAccess(projectId, userId, { requireWritable: true });
    if (!data.title?.trim() || !data.fileUrl?.trim()) {
      const err = new Error("Document title and file URL are required.");
      err.statusCode = 400;
      throw err;
    }
    return prisma.projectDocument.create({
      data: {
        projectId,
        title: data.title.trim(),
        category: data.category || "HANDOVER_REPORT",
        phase: "CLOSEOUT",
        fileUrl: data.fileUrl.trim(),
        description: data.description?.trim() || null,
        uploadedById: userId,
        reviewStatus: "PENDING",
      },
      include: { uploadedBy: { select: { id: true, fullName: true } } },
    });
  },

  /**
   * PM: Complete 6-Tab Project Closeout View
   */
  async getPMCloseoutOverview(projectId, userId, userRole) {
    const project = await verifyPMProjectAccess(projectId, userId, userRole);

    const [
      milestones,
      tasks,
      inspections,
      openDefects,
      deliveries,
      consumptions,
      equipments,
      expenses,
      materialRequests,
      handoverDocs,
      closeoutRecord,
    ] = await Promise.all([
      prisma.milestone.findMany({ where: { projectId, archivedAt: null }, orderBy: { dueDate: "asc" } }),
      prisma.task.findMany({
        where: { projectId },
        include: { assignedTo: { select: { id: true, fullName: true } } },
      }),
      prisma.qualityInspection.findMany({ where: { projectId }, orderBy: { createdAt: "desc" } }),
      prisma.siteIncident.findMany({ where: { projectId }, orderBy: { incidentDate: "desc" } }),
      prisma.materialDelivery.findMany({ where: { projectId, deliveryStatus: { in: ["DELIVERED", "PARTIALLY_DELIVERED"] } } }),
      prisma.materialConsumption.findMany({ where: { projectId } }),
      prisma.equipment.findMany({ where: { projectId } }),
      prisma.projectExpense.findMany({ where: { projectId, status: { not: "REJECTED" } } }),
      prisma.materialRequest.findMany({
        where: { projectId, status: { in: ["APPROVED", "PARTIALLY_APPROVED", "SENT_TO_PROCUREMENT", "PROCESSING"] } },
        select: { totalEstimatedCost: true },
      }),
      prisma.projectDocument.findMany({
        where: { projectId, phase: "CLOSEOUT", archivedAt: null },
        include: { uploadedBy: { select: { id: true, fullName: true } } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.projectCloseout.findUnique({
        where: { projectId },
        include: { closedBy: { select: { id: true, fullName: true } } },
      }),
    ]);

    const incompleteActivities = tasks.filter((t) => t.status !== "COMPLETED" && t.status !== "CANCELLED");
    const unresolvedIssues = openDefects.filter((d) => d.status === "OPEN" || d.status === "IN_PROGRESS");
    const unreturnedEquipment = equipments.filter((e) => e.status === "ON_SITE" || e.status === "ASSIGNED");

    const totalDelivered = deliveries.reduce((s, d) => s + Number(d.acceptedQuantity ?? d.receivedQuantity ?? 0), 0);
    const totalDamaged = deliveries.reduce((s, d) => s + Number(d.damagedQuantity || 0), 0);
    const totalConsumed = consumptions.reduce((s, c) => s + Number(c.quantity || 0), 0);
    const totalReturned = consumptions.reduce((s, c) => s + Number(c.returnedQuantity || 0), 0);

    const approvedBudget = Number(project.budget || 0);
    const actualExpenses = expenses.reduce((s, e) => s + Number(e.amount || 0), 0);
    const committedCosts = materialRequests.reduce((s, r) => s + Number(r.totalEstimatedCost || 0), 0);

    const closeout = closeoutRecord || {
      projectId,
      status: "NOT_STARTED",
      completionVerified: false,
      qualityVerified: false,
      resourcesReconciled: false,
      financialsReconciled: false,
      documentsVerified: false,
    };

    const blockers = [];
    if (incompleteActivities.length > 0) blockers.push(`${incompleteActivities.length} incomplete activit(y/ies)`);
    if (unresolvedIssues.length > 0) blockers.push(`${unresolvedIssues.length} unresolved issue(s)/defect(s)`);
    if (unreturnedEquipment.length > 0) blockers.push(`${unreturnedEquipment.length} equipment item(s) still on site`);
    if (
      !closeout.completionVerified ||
      !closeout.qualityVerified ||
      !closeout.resourcesReconciled ||
      !closeout.financialsReconciled ||
      !closeout.documentsVerified
    ) {
      blockers.push("All 5 closeout verification checklists must be confirmed");
    }

    return {
      project: {
        id: project.id,
        projectName: project.projectName,
        projectCode: project.projectCode,
        status: project.status,
        currency: project.currency || "ETB",
        closedAt: project.closedAt,
        closureNotes: project.closureNotes,
      },
      completionReview: {
        milestones,
        totalActivities: tasks.length,
        completedActivities: tasks.filter((t) => t.status === "COMPLETED").length,
        incompleteActivities,
      },
      qualityAndDefects: {
        inspections,
        issues: openDefects,
        unresolvedCount: unresolvedIssues.length,
      },
      resourceReconciliation: {
        totalDeliveredMaterials: totalDelivered,
        totalConsumedMaterials: totalConsumed,
        totalReturnedMaterials: totalReturned,
        totalDamagedMaterials: totalDamaged,
        remainingStockEstimate: Math.max(0, totalDelivered - totalConsumed - totalDamaged),
        equipments,
        unreturnedEquipmentCount: unreturnedEquipment.length,
      },
      financialCloseout: {
        approvedBudget,
        actualExpenses,
        committedCosts,
        remainingBudget: approvedBudget - actualExpenses,
        variance: approvedBudget - actualExpenses,
      },
      handoverDocuments: handoverDocs,
      closeout,
      canClose: blockers.length === 0 && !project.closedAt,
      blockers,
    };
  },

  async updateChecklist(projectId, userId, userRole, data) {
    await verifyPMProjectAccess(projectId, userId, userRole, { requireWritable: true });
    return prisma.projectCloseout.upsert({
      where: { projectId },
      create: {
        projectId,
        status: "IN_PROGRESS",
        completionVerified: Boolean(data.completionVerified),
        qualityVerified: Boolean(data.qualityVerified),
        resourcesReconciled: Boolean(data.resourcesReconciled),
        financialsReconciled: Boolean(data.financialsReconciled),
        documentsVerified: Boolean(data.documentsVerified),
        closureNotes: data.closureNotes?.trim() || null,
      },
      update: {
        status: "IN_PROGRESS",
        completionVerified: data.completionVerified !== undefined ? Boolean(data.completionVerified) : undefined,
        qualityVerified: data.qualityVerified !== undefined ? Boolean(data.qualityVerified) : undefined,
        resourcesReconciled: data.resourcesReconciled !== undefined ? Boolean(data.resourcesReconciled) : undefined,
        financialsReconciled: data.financialsReconciled !== undefined ? Boolean(data.financialsReconciled) : undefined,
        documentsVerified: data.documentsVerified !== undefined ? Boolean(data.documentsVerified) : undefined,
        closureNotes: data.closureNotes !== undefined ? data.closureNotes?.trim() || null : undefined,
      },
    });
  },

  async closeProject(projectId, userId, userRole, { closureNotes }) {
    const overview = await this.getPMCloseoutOverview(projectId, userId, userRole);
    if (overview.project.closedAt) {
      const err = new Error("Project is already closed.");
      err.statusCode = 400;
      throw err;
    }
    if (!overview.canClose) {
      const err = new Error(`Cannot close project while mandatory requirements remain incomplete: ${overview.blockers.join("; ")}`);
      err.statusCode = 400;
      throw err;
    }

    return prisma.$transaction(async (tx) => {
      const now = new Date();
      const closeout = await tx.projectCloseout.update({
        where: { projectId },
        data: {
          status: "CLOSED",
          closedById: userId,
          closedAt: now,
          closureNotes: closureNotes?.trim() || overview.closeout.closureNotes || "Formally closed by Project Manager",
          reconciliationSnapshot: {
            financialCloseout: overview.financialCloseout,
            resourceReconciliation: {
              totalDeliveredMaterials: overview.resourceReconciliation.totalDeliveredMaterials,
              totalConsumedMaterials: overview.resourceReconciliation.totalConsumedMaterials,
              remainingStockEstimate: overview.resourceReconciliation.remainingStockEstimate,
            },
          },
        },
      });

      const updatedProject = await tx.project.update({
        where: { id: projectId },
        data: {
          status: "COMPLETED",
          closedAt: now,
          closedById: userId,
          closureNotes: closureNotes?.trim() || null,
        },
      });

      await tx.auditLog.create({
        data: {
          actorUserId: userId,
          action: "PROJECT_FORMAL_CLOSURE",
          entityType: "Project",
          entityId: projectId,
          details: { closedAt: now.toISOString(), closureNotes },
        },
      });

      return { closeout, project: updatedProject };
    });
  },
};
