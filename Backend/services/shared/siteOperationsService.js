import prisma from "../../config/prisma.js";
import { verifyPMProjectAccess, verifySEProjectAccess } from "../../utils/projectAuth.js";

export const siteOperationsService = {
  /**
   * PHASE 4: Generate Weekly or Monthly Report from Daily Site Activities & History
   */
  async generateAggregatedReport(projectId, userId, { reportType = "WEEKLY", periodStart, periodEnd, recommendations, majorAccomplishments, budgetObservations, reportTitle }) {
    await verifySEProjectAccess(projectId, userId, { requireWritable: true });

    const start = periodStart ? new Date(periodStart) : new Date(Date.now() - (reportType === "MONTHLY" ? 30 : 7) * 86400000);
    const end = periodEnd ? new Date(periodEnd) : new Date();

    const [project, dailyActivities, attendances, consumptions, equipmentLogs, incidents, milestones, tasks] = await Promise.all([
      prisma.project.findUnique({ where: { id: projectId }, select: { projectName: true, projectCode: true } }),
      prisma.dailySiteActivity.findMany({
        where: { projectId, activityDate: { gte: start, lte: end } },
        orderBy: { activityDate: "asc" },
      }),
      prisma.attendance.findMany({
        where: { projectId, date: { gte: start, lte: end }, status: "PRESENT" },
        select: { workHours: true, date: true },
      }),
      prisma.materialConsumption.findMany({
        where: { projectId, consumptionDate: { gte: start, lte: end } },
        select: { materialName: true, quantity: true, unit: true, wastedQuantity: true },
      }),
      prisma.equipmentUsageLog.findMany({
        where: { projectId, activityDate: { gte: start, lte: end } },
        select: { operatingHours: true, equipment: { select: { name: true } } },
      }),
      prisma.siteIncident.findMany({
        where: { projectId, incidentDate: { gte: start, lte: end } },
        select: { title: true, category: true, severity: true, status: true },
      }),
      prisma.milestone.findMany({
        where: { projectId, archivedAt: null },
        select: { milestoneName: true, status: true, progressPercent: true },
      }),
      prisma.task.findMany({
        where: { projectId },
        select: { taskName: true, status: true, progressPercent: true },
      }),
    ]);

    const totalLaborHours = attendances.reduce((s, a) => s + Number(a.workHours || 0), 0);
    const totalEquipHours = equipmentLogs.reduce((s, e) => s + Number(e.operatingHours || 0), 0);
    const avgProgress = tasks.length > 0 ? Math.round(tasks.reduce((s, t) => s + (t.progressPercent || 0), 0) / tasks.length) : 0;
    const totalPhotos = dailyActivities.reduce((s, d) => s + (Array.isArray(d.photos) ? d.photos.length : 0), 0);

    const summaryData = {
      dailyRecordsCount: dailyActivities.length,
      totalLaborEntries: attendances.length,
      totalLaborHours,
      totalEquipmentHours: totalEquipHours,
      materialsConsumedCount: consumptions.length,
      incidentsCount: incidents.length,
      averageActivityProgress: avgProgress,
      milestonesSummary: milestones,
      incidentsSummary: incidents,
      materialsSummary: consumptions,
    };

    const workCompletedText =
      dailyActivities.length > 0
        ? dailyActivities.map((d) => `[${new Date(d.activityDate).toLocaleDateString()}] ${d.workCompleted}`).join("\n")
        : "No daily site activities recorded in this period.";

    const issuesText =
      incidents.length > 0
        ? incidents.map((i) => `${i.category} (${i.severity}): ${i.title} [${i.status}]`).join("\n")
        : dailyActivities.map((d) => d.issues).filter(Boolean).join("\n") || "None reported";

    const title =
      reportTitle?.trim() ||
      `${reportType === "MONTHLY" ? "Monthly" : "Weekly"} Progress Report — ${project?.projectCode || ""} (${start.toLocaleDateString()} to ${end.toLocaleDateString()})`;

    const report = await prisma.progressReport.create({
      data: {
        projectId,
        siteEngineerId: userId,
        reportType: reportType === "MONTHLY" ? "MONTHLY" : "WEEKLY",
        periodStart: start,
        periodEnd: end,
        reportTitle: title,
        workCompleted: workCompletedText,
        reportedProgress: `${avgProgress}% overall activity progress across ${tasks.length} activities`,
        issuesOrDelays: issuesText,
        laborCount: attendances.length,
        equipmentActive: `${equipmentLogs.length} usage logs (${totalEquipHours.toFixed(1)} hrs)`,
        photosAttached: totalPhotos,
        summaryData,
        recommendations: recommendations?.trim() || null,
        majorAccomplishments: majorAccomplishments?.trim() || null,
        budgetObservations: budgetObservations?.trim() || null,
        reviewStatus: "PENDING_REVIEW",
      },
      include: {
        project: { select: { id: true, projectName: true, projectCode: true, projectManagerId: true } },
        siteEngineer: { select: { id: true, fullName: true } },
      },
    });

    if (report.project?.projectManagerId) {
      await prisma.notification.create({
        data: {
          recipientUserId: report.project.projectManagerId,
          recipientRole: "PROJECT_MANAGER",
          title: `${report.reportType} Report Submitted`,
          message: `Site Engineer submitted "${title}" for ${report.project.projectName}.`,
          type: "INFO",
          category: "REPORT_SUBMITTED",
          link: "/project-manager/site-monitoring",
        },
      }).catch(() => {});
    }

    return report;
  },

  /**
   * PHASE 4 & 6: Quality & Safety (SE) + Issues & Corrective Actions (PM)
   */
  async getQualityAndIssues(projectId, userId, userRole, isSE = false) {
    if (isSE) {
      await verifySEProjectAccess(projectId, userId);
    } else {
      await verifyPMProjectAccess(projectId, userId, userRole);
    }

    const [inspections, issues] = await Promise.all([
      prisma.qualityInspection.findMany({
        where: { projectId },
        include: {
          inspector: { select: { id: true, fullName: true } },
          createdBy: { select: { id: true, fullName: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.siteIncident.findMany({
        where: { projectId },
        include: {
          reportedBy: { select: { id: true, fullName: true } },
          resolvedBy: { select: { id: true, fullName: true } },
        },
        orderBy: { incidentDate: "desc" },
      }),
    ]);

    return { inspections, issues };
  },

  async createQualityInspection(projectId, userId, data) {
    await verifySEProjectAccess(projectId, userId, { requireWritable: true });
    if (!data.title?.trim()) {
      const err = new Error("Inspection title is required.");
      err.statusCode = 400;
      throw err;
    }
    const inspectionNumber = `INSP-${Date.now().toString().slice(-6)}`;
    return prisma.qualityInspection.create({
      data: {
        projectId,
        inspectionNumber,
        title: data.title.trim(),
        inspectionType: data.inspectionType || "ROUTINE",
        activityId: data.activityId || null,
        milestoneId: data.milestoneId || null,
        scheduledDate: data.scheduledDate ? new Date(data.scheduledDate) : new Date(),
        inspectedDate: new Date(),
        inspectorId: userId,
        status: data.status || "PENDING",
        findings: data.findings?.trim() || null,
        defectsFound: Array.isArray(data.defectsFound) ? data.defectsFound : [],
        correctiveActionRequired: Boolean(data.correctiveActionRequired),
        attachments: Array.isArray(data.attachments) ? data.attachments : [],
        createdById: userId,
      },
    });
  },

  async reportSiteIssue(projectId, userId, data) {
    const project = await verifySEProjectAccess(projectId, userId, { requireWritable: true });
    if (!data.title?.trim() || !data.description?.trim()) {
      const err = new Error("Issue title and description are required.");
      err.statusCode = 400;
      throw err;
    }

    const issue = await prisma.siteIncident.create({
      data: {
        projectId,
        incidentDate: data.incidentDate ? new Date(data.incidentDate) : new Date(),
        title: data.title.trim(),
        description: data.description.trim(),
        category: data.category || "OTHER",
        incidentType: data.category === "SAFETY" ? "SAFETY" : data.category === "QUALITY" ? "QUALITY" : "ISSUE",
        severity: data.severity || "MEDIUM",
        status: "OPEN",
        reportedById: userId,
        activityId: data.activityId || null,
        location: data.location?.trim() || null,
        photos: Array.isArray(data.photos) ? data.photos : [],
      },
      include: { reportedBy: { select: { id: true, fullName: true } } },
    });

    if (project.projectManagerId) {
      await prisma.notification.create({
        data: {
          recipientUserId: project.projectManagerId,
          recipientRole: "PROJECT_MANAGER",
          title: `New Site Issue (${issue.category})`,
          message: `${issue.title} reported on ${project.projectName} (${issue.severity} severity).`,
          type: issue.severity === "HIGH" || issue.severity === "CRITICAL" ? "WARNING" : "INFO",
          category: "SITE_ISSUE",
          link: "/project-manager/site-monitoring",
        },
      }).catch(() => {});
    }

    return issue;
  },

  async updateIssueAction(projectId, issueId, userId, userRole, data) {
    await verifyPMProjectAccess(projectId, userId, userRole, { requireWritable: true });
    const existing = await prisma.siteIncident.findFirst({ where: { id: issueId, projectId } });
    if (!existing) {
      const err = new Error("Issue record not found.");
      err.statusCode = 404;
      throw err;
    }

    const isResolved = data.status === "RESOLVED" || data.status === "CLOSED";
    return prisma.siteIncident.update({
      where: { id: issueId },
      data: {
        assignedToId: data.assignedToId !== undefined ? data.assignedToId : existing.assignedToId,
        severity: data.severity || existing.severity,
        targetDate: data.targetDate ? new Date(data.targetDate) : existing.targetDate,
        pmDecision: data.pmDecision !== undefined ? data.pmDecision : existing.pmDecision,
        correctiveAction: data.correctiveAction !== undefined ? data.correctiveAction : existing.correctiveAction,
        resolution: data.resolution !== undefined ? data.resolution : existing.resolution,
        status: data.status || existing.status,
        resolvedById: isResolved ? userId : existing.resolvedById,
        resolvedAt: isResolved ? new Date() : existing.resolvedAt,
      },
      include: {
        reportedBy: { select: { id: true, fullName: true } },
        resolvedBy: { select: { id: true, fullName: true } },
      },
    });
  },

  /**
   * PHASE 5: Change Management Revisions & Monitoring Rules Alerts
   */
  async getChangeRevisions(projectId, userId, userRole) {
    await verifyPMProjectAccess(projectId, userId, userRole);
    return prisma.changeRevision.findMany({
      where: { projectId },
      include: {
        submittedBy: { select: { id: true, fullName: true } },
        reviewedBy: { select: { id: true, fullName: true } },
      },
      orderBy: { createdAt: "desc" },
    });
  },

  async createChangeRevision(projectId, userId, userRole, data) {
    await verifyPMProjectAccess(projectId, userId, userRole, { requireWritable: true });
    if (!data.title?.trim() || !data.reason?.trim() || !data.revisionType) {
      const err = new Error("Revision type, title, and reason are required.");
      err.statusCode = 400;
      throw err;
    }
    const revisionNumber = `REV-${Date.now().toString().slice(-6)}`;
    return prisma.changeRevision.create({
      data: {
        projectId,
        revisionNumber,
        revisionType: data.revisionType,
        entityType: data.entityType || null,
        entityId: data.entityId || null,
        title: data.title.trim(),
        originalValue: data.originalValue ?? {},
        proposedValue: data.proposedValue ?? {},
        reason: data.reason.trim(),
        submittedById: userId,
        status: "PENDING",
      },
      include: { submittedBy: { select: { id: true, fullName: true } } },
    });
  },

  async decideChangeRevision(projectId, revisionId, userId, userRole, { decision, decisionNotes }) {
    await verifyPMProjectAccess(projectId, userId, userRole, { requireWritable: true });
    const rev = await prisma.changeRevision.findFirst({ where: { id: revisionId, projectId } });
    if (!rev) {
      const err = new Error("Change revision not found.");
      err.statusCode = 404;
      throw err;
    }
    if (rev.status !== "PENDING") {
      const err = new Error("This revision has already been decided.");
      err.statusCode = 400;
      throw err;
    }
    const status = decision === "APPROVE" ? "APPROVED" : "REJECTED";
    return prisma.changeRevision.update({
      where: { id: revisionId },
      data: {
        status,
        reviewedById: userId,
        reviewedAt: new Date(),
        decisionNotes: decisionNotes?.trim() || null,
      },
      include: {
        submittedBy: { select: { id: true, fullName: true } },
        reviewedBy: { select: { id: true, fullName: true } },
      },
    });
  },

  async getMonitoringAlerts(projectId, userId, userRole) {
    const project = await verifyPMProjectAccess(projectId, userId, userRole);
    const now = new Date();
    const [expenses, tasks, milestones, incidents, maintenances, materialPlans, consumptions] = await Promise.all([
      prisma.projectExpense.aggregate({
        where: { projectId, status: { not: "REJECTED" } },
        _sum: { amount: true },
      }),
      prisma.task.findMany({
        where: { projectId, status: { not: "COMPLETED" } },
        select: { id: true, taskName: true, dueDate: true, status: true },
      }),
      prisma.milestone.findMany({
        where: { projectId, archivedAt: null, status: { not: "COMPLETED" } },
        select: { id: true, milestoneName: true, dueDate: true, status: true },
      }),
      prisma.siteIncident.findMany({
        where: { projectId, status: { in: ["OPEN", "IN_PROGRESS"] } },
        select: { id: true, title: true, category: true, severity: true },
      }),
      prisma.equipmentMaintenance.findMany({
        where: { projectId, status: { in: ["REPORTED", "IN_PROGRESS"] } },
        select: { id: true, description: true, severity: true },
      }),
      prisma.resourcePlanItem.findMany({
        where: { projectId, category: "MATERIAL", status: "ACTIVE" },
        select: { name: true, plannedQuantity: true },
      }),
      prisma.materialConsumption.findMany({
        where: { projectId },
        select: { materialName: true, quantity: true },
      }),
    ]);

    const alerts = [];
    const spent = Number(expenses._sum?.amount || 0);
    const budget = Number(project.budget || 0);
    if (budget > 0 && spent > budget) {
      alerts.push({
        type: "BUDGET_OVERRUN",
        severity: "HIGH",
        message: `Actual spending (${spent.toLocaleString()}) exceeds approved project budget (${budget.toLocaleString()}).`,
      });
    }

    const overdueTasks = tasks.filter((t) => t.dueDate && new Date(t.dueDate) < now);
    if (overdueTasks.length > 0) {
      alerts.push({
        type: "OVERDUE_ACTIVITIES",
        severity: "MEDIUM",
        message: `${overdueTasks.length} scheduled activit${overdueTasks.length === 1 ? "y is" : "ies are"} behind schedule.`,
      });
    }

    const atRiskMilestones = milestones.filter((m) => m.dueDate && new Date(m.dueDate) < now);
    if (atRiskMilestones.length > 0) {
      alerts.push({
        type: "AT_RISK_MILESTONES",
        severity: "HIGH",
        message: `${atRiskMilestones.length} milestone(s) past due date.`,
      });
    }

    const safetyOpen = incidents.filter((i) => i.category === "SAFETY");
    if (safetyOpen.length > 0) {
      alerts.push({
        type: "UNRESOLVED_SAFETY",
        severity: "HIGH",
        message: `${safetyOpen.length} unresolved safety incident(s) require attention.`,
      });
    }

    if (maintenances.length > 0) {
      alerts.push({
        type: "EQUIPMENT_BREAKDOWN",
        severity: "MEDIUM",
        message: `${maintenances.length} equipment breakdown/maintenance record(s) open.`,
      });
    }

    // Check material consumption vs plan
    const consumedByName = {};
    for (const c of consumptions) {
      const k = c.materialName.toLowerCase();
      consumedByName[k] = (consumedByName[k] || 0) + Number(c.quantity || 0);
    }
    for (const mp of materialPlans) {
      const used = consumedByName[mp.name.toLowerCase()] || 0;
      if (used > Number(mp.plannedQuantity || 0)) {
        alerts.push({
          type: "MATERIAL_OVERRUN",
          severity: "MEDIUM",
          message: `Material "${mp.name}" consumption (${used}) exceeds planned quantity (${mp.plannedQuantity}).`,
        });
      }
    }

    return alerts;
  },
};
