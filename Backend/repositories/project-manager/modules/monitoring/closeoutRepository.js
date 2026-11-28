import prisma from "../../../../config/prisma.js";

export const pmCloseoutRepository = {
  findSEHandoverData(projectId, userId) {
    return Promise.all([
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
  },

  createHandoverDocument(data) {
    return prisma.projectDocument.create({
      data,
      include: { uploadedBy: { select: { id: true, fullName: true } } },
    });
  },

  findPMCloseoutData(projectId) {
    return Promise.all([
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
  },

  upsertChecklist(projectId, data) {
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

  closeProject(projectId, userId, overview, closureNotes) {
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