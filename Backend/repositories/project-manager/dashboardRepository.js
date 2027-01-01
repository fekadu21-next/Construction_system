import prisma from "../../config/prisma.js";
import { withDbRetry } from "../../config/prisma.js";
import { normalizeProjectSiteEngineers } from "../../utils/siteEngineersHelper.js";
import { isDelayedProject, resolveProjectStatus } from "../../utils/projectStatus.js";

export const pmDashboardRepository = {
  /**
   * Aggregate dashboard overview metrics for manager's assigned projects
   */
  async getMetrics(managerId) {
    const where = {
      projectManagerId: managerId,
      archivedAt: null,
    };

    const now = new Date();

    // Load independent datasets in parallel — the previous sequential chain made
    // the overview wait on five separate remote database round-trips.
    // Wrapped with retry to handle transient deadlocks from the remote pooler.
    const [
      projectsDb,
      expenseGroups,
      milestonesDb,
      reportsDb,
      requestsDb,
      equipmentRequestsDb,
      workforceRequestsDb,
    ] =
      await withDbRetry(async () => Promise.all([
        prisma.project.findMany({
          where,
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            projectName: true,
            projectCode: true,
            description: true,
            location: true,
            status: true,
            budget: true,
            currency: true,
            startDate: true,
            endDate: true,
            createdAt: true,
            siteEngineer: {
              select: { id: true, fullName: true, email: true, phone: true, profilePhotoUrl: true },
            },
            projectSiteEngineers: {
              orderBy: [{ isLead: "desc" }, { assignedAt: "asc" }],
              select: {
                isLead: true,
                specialty: true,
                siteEngineer: {
                  select: { id: true, fullName: true, email: true, phone: true, profilePhotoUrl: true },
                },
              },
            },
            milestones: {
              select: { status: true, progressPercent: true, archivedAt: true },
            },
            activities: {
              select: {
                status: true,
                progressPercent: true,
                assignees: {
                  where: { isActive: true },
                  select: {
                    isLead: true,
                    siteEngineer: {
                      select: { id: true, fullName: true, email: true, phone: true, profilePhotoUrl: true },
                    },
                  },
                },
              },
            },
            progressReports: {
              orderBy: { createdAt: "desc" },
              take: 1,
              select: { createdAt: true },
            },
          },
        }),

        prisma.projectExpense.groupBy({
          by: ["projectId"],
          where: { project: where },
          _sum: { amount: true },
        }),

        prisma.milestone.findMany({
          where: {
            project: { projectManagerId: managerId, archivedAt: null },
            status: "UPCOMING",
          },
          orderBy: { dueDate: "asc" },
          take: 50,
          select: {
            id: true,
            milestoneName: true,
            projectId: true,
            dueDate: true,
            status: true,
            progressPercent: true,
            project: { select: { id: true, projectName: true, projectCode: true } },
            assignedEngineer: { select: { id: true, fullName: true } },
          },
        }),

        prisma.progressReport.findMany({
          where: {
            project: { projectManagerId: managerId, archivedAt: null },
            reviewStatus: { in: ["PENDING_REVIEW", "SUBMITTED"] },
          },
          orderBy: { createdAt: "desc" },
          take: 10,
          select: {
            id: true,
            reportTitle: true,
            projectId: true,
            createdAt: true,
            reviewStatus: true,
            reportedProgress: true,
            workCompleted: true,
            issuesOrDelays: true,
            weatherConditions: true,
            laborCount: true,
            equipmentActive: true,
            photosAttached: true,
            project: { select: { id: true, projectName: true, projectCode: true } },
            siteEngineer: { select: { id: true, fullName: true, email: true } },
          },
        }),

        prisma.materialRequest.findMany({
          where: {
            project: { projectManagerId: managerId, archivedAt: null },
            status: "PENDING",
          },
          orderBy: { createdAt: "desc" },
          take: 50,
          select: {
            id: true,
            requestNumber: true,
            activityId: true,
            projectId: true,
            requestedMaterials: true,
            totalEstimatedCost: true,
            urgency: true,
            status: true,
            justification: true,
            reviewNotes: true,
            createdAt: true,
            requiredDate: true,
            project: { select: { id: true, projectName: true, projectCode: true } },
            requestedBy: { select: { id: true, fullName: true, email: true } },
            items: {
              select: {
                id: true,
                itemName: true,
                quantity: true,
                unit: true,
                estimatedUnitCost: true,
              },
            },
          },
        }),

        prisma.equipmentRequest.findMany({
          where: {
            project: { projectManagerId: managerId, archivedAt: null },
            status: { in: ["PENDING", "PENDING_PM"] },
          },
          orderBy: { createdAt: "desc" },
          take: 50,
          select: {
            id: true,
            requestNumber: true,
            projectId: true,
            equipmentType: true,
            equipmentName: true,
            quantity: true,
            startDate: true,
            endDate: true,
            priority: true,
            status: true,
            justification: true,
            relatedActivityId: true,
            relatedActivityName: true,
            createdAt: true,
            project: { select: { id: true, projectName: true, projectCode: true } },
            requestedBy: { select: { id: true, fullName: true, email: true } },
          },
        }),

        prisma.$queryRaw`
          SELECT r.id, r."requestNumber", r."projectId", r."activityId", r."requestedById",
                 r.reason, r.status, r."startDate", r."endDate", r.priority,
                 r."createdAt",
                 u."fullName" AS "requestedByName",
                 u.email AS "requestedByEmail",
                 p."projectName", p."projectCode",
                 act.title AS "activityTitle",
                 (
                   SELECT STRING_AGG(
                     CONCAT(ri."requestedQuantity", ' ', COALESCE(ri.unit, ''), ' ', ri."resourceName"),
                     ', '
                   )
                   FROM resource_request_items ri
                   WHERE ri."resourceRequestId" = r.id
                     AND UPPER(ri.type) = 'WORKFORCE'
                 ) AS "workforceSummary"
          FROM resource_requests r
          JOIN projects p ON p.id = r."projectId"
          LEFT JOIN users u ON u.id = r."requestedById"
          LEFT JOIN activities act ON act.id = r."activityId"
          WHERE p."projectManagerId" = ${managerId}
            AND p."archivedAt" IS NULL
            AND r.status = 'PENDING'
            AND EXISTS (
              SELECT 1 FROM resource_request_items ri
              WHERE ri."resourceRequestId" = r.id
                AND UPPER(ri.type) = 'WORKFORCE'
            )
          ORDER BY r."createdAt" DESC
          LIMIT 50
        `,
      ]));

    const statusCounts = {
      PLANNED: 0,
      IN_PROGRESS: 0,
      ON_HOLD: 0,
      COMPLETED: 0,
      CANCELLED: 0,
      DELAYED: 0,
    };

    const expenseByProject = new Map(
      expenseGroups.map((group) => [group.projectId, Number(group._sum?.amount || 0)])
    );

    let totalPlannedBudget = 0;
    let actualExpenditure = 0;
    const projectComparisons = [];
    let delayedCount = 0;

    const projects = projectsDb.map((p) => {
      const effectiveStatus = resolveProjectStatus(p);
      if (statusCounts[effectiveStatus] !== undefined) {
        statusCounts[effectiveStatus] += 1;
      }

      const planned = Number(p.budget || 0);
      const spent = expenseByProject.get(p.id) || 0;
      totalPlannedBudget += planned;
      actualExpenditure += spent;

      // Completion percentage (ignores archived milestones)
      const activeMilestones = (p.milestones || []).filter((m) => !m.archivedAt);
      let completionPercent = 0;
      if (activeMilestones.length > 0) {
        const sum = activeMilestones.reduce((acc, m) => acc + (m.progressPercent || 0), 0);
        completionPercent = Math.round(sum / activeMilestones.length);
      } else if (effectiveStatus === "COMPLETED") {
        completionPercent = 100;
      }

      // Schedule status calculation
      const isDelayed = isDelayedProject({ ...p, status: effectiveStatus }, now);
      let scheduleStatus = "On Track";

      if (isDelayed) {
        scheduleStatus = "Delayed";
        delayedCount++;
      } else if (completionPercent >= 80) {
        scheduleStatus = "Ahead";
      }

      // Assigned Site Engineers (supports multiple engineers with one Lead Site Engineer)
      const siteEngineers = normalizeProjectSiteEngineers(p);
      const leadEngineer = siteEngineers.find((e) => e.isLead) || siteEngineers[0] || null;
      const siteEngineer = leadEngineer || {
        id: "unassigned",
        fullName: "Unassigned",
        role: "No Site Engineer Assigned",
        email: "",
        phone: "—",
        avatar: "NA",
        isLead: true,
      };

      projectComparisons.push({
        id: p.id,
        code: p.projectCode,
        name: p.projectName,
        shortName: p.projectName.split(" ").slice(0, 2).join(" "),
        plannedBudget: planned,
        actualExpenditure: spent,
        remaining: Math.max(0, planned - spent),
        utilization: planned > 0 ? parseFloat(((spent / planned) * 100).toFixed(1)) : 0,
      });

      return {
        id: p.id,
        projectName: p.projectName,
        name: p.projectName,
        projectCode: p.projectCode,
        code: p.projectCode,
        description: p.description,
        scope: p.description,
        location: p.location,
        client: "Client Organization",
        siteEngineer,
        siteEngineers,
        completionPercent,
        completionPercentage: completionPercent,
        startDate: p.startDate ? p.startDate.toISOString().split("T")[0] : null,
        endDate: p.endDate ? p.endDate.toISOString().split("T")[0] : null,
        expectedEndDate: p.endDate ? p.endDate.toISOString().split("T")[0] : null,
        scheduleStatus,
        status: effectiveStatus,
        plannedBudget: planned,
        actualExpenditure: spent,
        currency: p.currency || "ETB",
        priority: "High",
        health: effectiveStatus === "COMPLETED" ? "Completed" : scheduleStatus === "Delayed" ? "Needs Attention" : "Good",
        lastReportDate: p.progressReports[0]?.createdAt
          ? p.progressReports[0].createdAt.toISOString().split("T")[0]
          : null,
      };
    });

    statusCounts.DELAYED = delayedCount;

    const upcomingMilestones = milestonesDb.map((m) => {
      const isOverdue = Boolean(m.dueDate && new Date(m.dueDate) < now && m.status !== "COMPLETED");
      let completionStatus = "Upcoming";
      if (m.status === "COMPLETED") completionStatus = "Completed";
      else if (m.status === "BEHIND_SCHEDULE" || isOverdue) completionStatus = "Behind Schedule";
      else if (m.status === "IN_PROGRESS") completionStatus = "In Progress";

      return {
        id: m.id,
        milestoneName: m.milestoneName,
        name: m.milestoneName,
        projectId: m.projectId,
        projectName: m.project?.projectName || "Construction Project",
        dueDate: m.dueDate ? m.dueDate.toISOString().split("T")[0] : null,
        completionStatus,
        status: m.status,
        isOverdue,
        progressPercent: m.progressPercent,
        progressPercentage: m.progressPercent,
        assignedEngineer: m.assignedEngineer?.fullName || "Eng. Yared Abebe",
        assignedEngineerObj: m.assignedEngineer,
        project: m.project,
      };
    });

    const recentProgressReports = reportsDb.map((r) => {
      let reviewStatus = "Pending Review";
      if (r.reviewStatus === "REVIEWED") reviewStatus = "Reviewed";
      else if (r.reviewStatus === "FLAGGED") reviewStatus = "Flagged";

      return {
        id: r.id,
        reportTitle: r.reportTitle,
        projectId: r.projectId,
        projectName: r.project?.projectName || "Construction Project",
        siteEngineer: r.siteEngineer?.fullName || "Site Engineer",
        siteEngineerObj: r.siteEngineer,
        submissionDate: r.createdAt ? r.createdAt.toISOString().split("T")[0] : null,
        reportedProgress:
          r.reportedProgress ||
          (r.progressPercentage !== undefined ? `+${r.progressPercentage}% progress recorded` : "Progress updated"),
        progressPercentage: r.progressPercentage ?? null,
        completedWork: r.workCompleted || r.completedWork || "",
        issuesOrDelays: r.issuesOrDelays || "None reported",
        reviewStatus,
        status: r.reviewStatus,
        weatherConditions: r.weatherConditions || "Clear (22°C)",
        laborCount: r.laborCount ?? 0,
        equipmentActive: r.equipmentActive || "Standard Site Equipment",
        photosAttached: r.photosAttached ?? 0,
        project: r.project,
      };
    });

    const pendingMaterialRequests = requestsDb.map((req) => {
      const quantityDetails = req.items.map((it) => {
        const name = it.itemName || it.materialName || "Material Item";
        const qty = Number(it.quantity || 0);
        const unitCost = Number(it.estimatedUnitCost ?? 0);
        const lineCost =
          it.estimatedCost !== undefined ? Number(it.estimatedCost || 0) : unitCost * qty;
        return {
          id: it.id,
          item: name,
          materialName: name,
          quantity: it.quantity.toString(),
          unit: it.unit,
          costPerUnit: unitCost || (qty > 0 ? Math.round(lineCost / qty) : 0),
          estimatedCost: lineCost,
        };
      });

      const itemsTotal = quantityDetails.reduce((s, it) => s + (it.estimatedCost || 0), 0);
      const totalEstimatedCost = Number(req.totalEstimatedCost ?? itemsTotal ?? 0);
      const requestedMaterials =
        req.requestedMaterials ||
        req.items.map((it) => `${it.quantity} ${it.unit} ${it.itemName || it.materialName}`).join(" & ");

      let urgencyFormatted = "Medium";
      if (req.urgency === "CRITICAL" || req.urgency === "EMERGENCY") urgencyFormatted = "Critical";
      else if (req.urgency === "HIGH") urgencyFormatted = "High";
      else if (req.urgency === "LOW") urgencyFormatted = "Low";

      const requesterName = req.requestedBy?.fullName || "Site Engineer";
      const createdAtIso = req.createdAt ? req.createdAt.toISOString() : null;

      return {
        id: req.id,
        type: "MATERIAL",
        typeLabel: "Material",
        requestNumber: req.requestNumber,
        activityId: req.activityId || null,
        projectId: req.projectId,
        projectName: req.project?.projectName || "Construction Project",
        projectCode: req.project?.projectCode || null,
        project: req.project,
        requestedMaterials,
        summary: requestedMaterials,
        detail: req.justification || "Required for scheduled construction activity",
        quantityDetails,
        items: req.items,
        totalEstimatedCost,
        siteEngineer: requesterName,
        requestingEngineer: requesterName,
        requestingSiteEngineer: requesterName,
        requesterName,
        requestedBy: req.requestedBy,
        requestDate: req.createdAt ? req.createdAt.toISOString().split("T")[0] : null,
        requiredByDate: req.requiredDate ? req.requiredDate.toISOString().split("T")[0] : null,
        createdAt: createdAtIso,
        urgency: urgencyFormatted,
        status: req.status,
        statusLabel: "Pending",
        justification: req.justification || "Required for scheduled construction activity",
        reviewNotes: req.reviewNotes,
        reviewPath: `/project-manager/materials?tab=requests&projectId=${req.projectId}`,
      };
    });

    const formatUrgency = (value) => {
      const raw = String(value || "").toUpperCase();
      if (raw === "CRITICAL" || raw === "EMERGENCY" || raw === "URGENT") return "Critical";
      if (raw === "HIGH") return "High";
      if (raw === "LOW") return "Low";
      return "Medium";
    };

    const pendingEquipmentRequests = equipmentRequestsDb.map((req) => {
      const requesterName = req.requestedBy?.fullName || "Site Engineer";
      const summary = `${req.quantity} × ${req.equipmentName || req.equipmentType}`;
      return {
        id: req.id,
        type: "EQUIPMENT",
        typeLabel: "Equipment",
        requestNumber: req.requestNumber,
        activityId: req.relatedActivityId || null,
        projectId: req.projectId,
        projectName: req.project?.projectName || "Construction Project",
        projectCode: req.project?.projectCode || null,
        project: req.project,
        equipmentType: req.equipmentType,
        equipmentName: req.equipmentName,
        quantity: req.quantity,
        summary,
        detail:
          req.justification ||
          `${req.equipmentType || "Equipment"} required${req.relatedActivityName ? ` for ${req.relatedActivityName}` : ""}`,
        requesterName,
        requestedBy: req.requestedBy,
        requestDate: req.createdAt ? req.createdAt.toISOString().split("T")[0] : null,
        requiredByDate: req.startDate ? req.startDate.toISOString().split("T")[0] : null,
        createdAt: req.createdAt ? req.createdAt.toISOString() : null,
        urgency: formatUrgency(req.priority),
        status: req.status,
        statusLabel: req.status === "PENDING_PM" ? "Pending PM Review" : "Pending",
        reviewPath: `/project-manager/equipment?tab=requests&projectId=${req.projectId}`,
      };
    });

    const pendingWorkforceRequests = (Array.isArray(workforceRequestsDb) ? workforceRequestsDb : []).map(
      (req) => {
        const summary = req.workforceSummary || "Workforce request";
        return {
          id: req.id,
          type: "WORKFORCE",
          typeLabel: "Workforce",
          requestNumber: req.requestNumber,
          activityId: req.activityId || null,
          activityTitle: req.activityTitle || null,
          projectId: req.projectId,
          projectName: req.projectName || "Construction Project",
          projectCode: req.projectCode || null,
          summary,
          detail: req.reason || "Workforce required for scheduled construction activity",
          requesterName: req.requestedByName || "Site Engineer",
          requestedBy: req.requestedById
            ? {
                id: req.requestedById,
                fullName: req.requestedByName || "Site Engineer",
                email: req.requestedByEmail || "",
              }
            : null,
          requestDate: req.createdAt ? new Date(req.createdAt).toISOString().split("T")[0] : null,
          requiredByDate: req.startDate ? new Date(req.startDate).toISOString().split("T")[0] : null,
          createdAt: req.createdAt ? new Date(req.createdAt).toISOString() : null,
          urgency: formatUrgency(req.priority),
          status: req.status,
          statusLabel: "Pending",
          reviewPath: `/project-manager/workforce?tab=requests&projectId=${req.projectId}`,
        };
      }
    );

    const pendingRequests = [
      ...pendingMaterialRequests,
      ...pendingEquipmentRequests,
      ...pendingWorkforceRequests,
    ].sort((a, b) => {
      const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return bTime - aTime;
    });

    const pendingApprovals = pendingRequests.length;

    const newProjects = projectsDb.map((p) => {
      const siteEngineers = normalizeProjectSiteEngineers(p);
      const leadSiteEngineer = siteEngineers.find((e) => e.isLead) || siteEngineers[0] || null;
      const projectMilestones = p.milestones || [];
      let completionPercent = 0;
      if (projectMilestones.length > 0) {
        completionPercent = Math.round(
          projectMilestones.reduce((acc, m) => acc + (m.progressPercent || 0), 0) / projectMilestones.length
        );
      } else if (p.status === "COMPLETED") {
        completionPercent = 100;
      }
      return {
        id: p.id,
        projectCode: p.projectCode,
        projectName: p.projectName,
        description: p.description,
        location: p.location,
        status: p.status,
        createdAt: p.createdAt ? p.createdAt.toISOString() : null,
        startDate: p.startDate ? p.startDate.toISOString().split("T")[0] : null,
        endDate: p.endDate ? p.endDate.toISOString().split("T")[0] : null,
        completionPercent,
        plannedBudget: Number(p.budget || 0),
        currency: p.currency || "ETB",
        leadSiteEngineer: leadSiteEngineer
          ? {
              id: leadSiteEngineer.id,
              fullName: leadSiteEngineer.fullName,
              email: leadSiteEngineer.email || "",
            }
          : null,
      };
    });

    const remainingBudget = Math.max(0, totalPlannedBudget - actualExpenditure);
    const utilizationPercentage =
      totalPlannedBudget > 0 ? parseFloat(((actualExpenditure / totalPlannedBudget) * 100).toFixed(1)) : 0;

    return {
      summaryMetrics: {
        assignedProjects: projects.length,
        projectsInProgress: statusCounts.IN_PROGRESS || 0,
        delayedProjects: delayedCount,
        pendingApprovals,
        pendingMaterialRequests: pendingMaterialRequests.length,
        pendingEquipmentRequests: pendingEquipmentRequests.length,
        pendingWorkforceRequests: pendingWorkforceRequests.length,
      },
      statusCounts,
      projects,
      newProjects,
      upcomingMilestones,
      recentProgressReports,
      pendingMaterialRequests,
      pendingRequests,
      budgetOverview: {
        totalPlannedBudget,
        actualExpenditure,
        remainingBudget,
        utilizationPercentage,
        currency: "ETB",
        projectComparisons,
      },
    };
  },

  /**
   * Lightweight project + budget summary for Budget and Performance Report endpoints
   * (avoids loading site engineers, activities, progress reports, and material requests).
   */
  async getBudgetOverview(managerId) {
    const where = {
      projectManagerId: managerId,
      archivedAt: null,
    };
    const now = new Date();

    const [projectsDb, expenseGroups] = await withDbRetry(async () =>
      Promise.all([
        prisma.project.findMany({
          where,
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            projectName: true,
            projectCode: true,
            status: true,
            budget: true,
            currency: true,
            startDate: true,
            endDate: true,
            milestones: { select: { status: true, progressPercent: true, archivedAt: true } },
            activities: { select: { status: true, progressPercent: true } },
          },
        }),
        prisma.projectExpense.groupBy({
          by: ["projectId"],
          where: { project: where },
          _sum: { amount: true },
        }),
      ])
    );

    const statusCounts = {
      PLANNED: 0,
      IN_PROGRESS: 0,
      ON_HOLD: 0,
      COMPLETED: 0,
      CANCELLED: 0,
      DELAYED: 0,
    };
    const expenseByProject = new Map(
      expenseGroups.map((group) => [group.projectId, Number(group._sum?.amount || 0)])
    );

    let totalPlannedBudget = 0;
    let actualExpenditure = 0;
    let delayedCount = 0;
    const projectComparisons = [];

    const projects = projectsDb.map((p) => {
      const effectiveStatus = resolveProjectStatus(p);
      if (statusCounts[effectiveStatus] !== undefined) {
        statusCounts[effectiveStatus] += 1;
      }
      const planned = Number(p.budget || 0);
      const spent = expenseByProject.get(p.id) || 0;
      totalPlannedBudget += planned;
      actualExpenditure += spent;

      const isDelayed = isDelayedProject({ ...p, status: effectiveStatus }, now);
      if (isDelayed) delayedCount += 1;

      projectComparisons.push({
        id: p.id,
        code: p.projectCode,
        name: p.projectName,
        shortName: p.projectName.split(" ").slice(0, 2).join(" "),
        plannedBudget: planned,
        actualExpenditure: spent,
        remaining: Math.max(0, planned - spent),
        utilization: planned > 0 ? parseFloat(((spent / planned) * 100).toFixed(1)) : 0,
      });

      return {
        id: p.id,
        projectName: p.projectName,
        projectCode: p.projectCode,
        status: effectiveStatus,
        plannedBudget: planned,
        actualExpenditure: spent,
        currency: p.currency || "ETB",
        startDate: p.startDate ? p.startDate.toISOString().split("T")[0] : null,
        endDate: p.endDate ? p.endDate.toISOString().split("T")[0] : null,
      };
    });

    statusCounts.DELAYED = delayedCount;
    const remainingBudget = Math.max(0, totalPlannedBudget - actualExpenditure);
    const utilizationPercentage =
      totalPlannedBudget > 0 ? parseFloat(((actualExpenditure / totalPlannedBudget) * 100).toFixed(1)) : 0;

    return {
      summaryMetrics: {
        assignedProjects: projects.length,
        projectsInProgress: statusCounts.IN_PROGRESS || 0,
        delayedProjects: delayedCount,
      },
      statusCounts,
      projects,
      budgetOverview: {
        totalPlannedBudget,
        actualExpenditure,
        remainingBudget,
        utilizationPercentage,
        currency: "ETB",
        projectComparisons,
      },
    };
  },
};
