import { pmCloseoutRepository } from "../../../../repositories/project-manager/modules/monitoring/closeoutRepository.js";
import { verifyPMProjectAccess, verifySEProjectAccess } from "../../../../utils/projectAuth.js";

export const closeoutService = {
  /**
   * SE: Project Handover view
   */
  async getSEHandoverOverview(projectId, userId) {
    const project = await verifySEProjectAccess(projectId, userId);

    const [activities, inspections, defects, handoverDocs] = await pmCloseoutRepository.findSEHandoverData(projectId, userId);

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
    return pmCloseoutRepository.createHandoverDocument({
      projectId,
      title: data.title.trim(),
      category: data.category || "HANDOVER_REPORT",
      phase: "CLOSEOUT",
      fileUrl: data.fileUrl.trim(),
      description: data.description?.trim() || null,
      uploadedById: userId,
      reviewStatus: "PENDING",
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
    ] = await pmCloseoutRepository.findPMCloseoutData(projectId);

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
    return pmCloseoutRepository.upsertChecklist(projectId, data);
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

    return pmCloseoutRepository.closeProject(projectId, userId, overview, closureNotes);
  },
};
