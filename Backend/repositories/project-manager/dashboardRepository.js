import prisma from "../../config/prisma.js";
import { withDbRetry } from "../../config/prisma.js";
import { normalizeProjectSiteEngineers } from "../../utils/siteEngineersHelper.js";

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
    const [statusGroups, projectsDb, expenseGroups, milestonesDb, reportsDb, requestsDb] =
      await withDbRetry(async () => Promise.all([
        prisma.project.groupBy({
          by: ["status"],
          where,
          _count: { id: true },
        }),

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
              select: { status: true, progressPercent: true },
            },
            activities: {
              select: {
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
      ]));

    const statusCounts = {
      PLANNED: 0,
      IN_PROGRESS: 0,
      ON_HOLD: 0,
      COMPLETED: 0,
      CANCELLED: 0,
      DELAYED: 0,
    };

    for (const g of statusGroups) {
      if (g.status && statusCounts[g.status] !== undefined) {
        statusCounts[g.status] = g._count.id;
      }
    }

    const expenseByProject = new Map(
      expenseGroups.map((group) => [group.projectId, Number(group._sum?.amount || 0)])
    );

    let totalPlannedBudget = 0;
    let actualExpenditure = 0;
    const projectComparisons = [];
    let delayedCount = 0;

    const projects = projectsDb.map((p) => {
      const planned = Number(p.budget || 0);
      const spent = expenseByProject.get(p.id) || 0;
      totalPlannedBudget += planned;
      actualExpenditure += spent;

      // Completion percentage
      let completionPercent = 0;
      if (p.milestones && p.milestones.length > 0) {
        const sum = p.milestones.reduce((acc, m) => acc + (m.progressPercent || 0), 0);
        completionPercent = Math.round(sum / p.milestones.length);
      } else if (p.status === "COMPLETED") {
        completionPercent = 100;
      }

      // Schedule status calculation
      const hasBehindMilestone = p.milestones.some((m) => m.status === "BEHIND_SCHEDULE");
      const isPastDue = p.endDate && new Date(p.endDate) < now && p.status !== "COMPLETED";
      let scheduleStatus = "On Track";

      if (p.status === "ON_HOLD" || p.status === "DELAYED" || hasBehindMilestone || isPastDue) {
        scheduleStatus = "Delayed";
        delayedCount++;
      } else if (completionPercent >= 80 && !isPastDue) {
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
        status: scheduleStatus === "Delayed" && p.status === "IN_PROGRESS" ? "DELAYED" : p.status,
        plannedBudget: planned,
        actualExpenditure: spent,
        currency: p.currency || "ETB",
        priority: "High",
        health: p.status === "COMPLETED" ? "Completed" : scheduleStatus === "Delayed" ? "Needs Attention" : "Good",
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

      return {
        id: req.id,
        requestNumber: req.requestNumber,
        activityId: req.activityId || null,
        projectId: req.projectId,
        projectName: req.project?.projectName || "Construction Project",
        project: req.project,
        requestedMaterials,
        quantityDetails,
        items: req.items,
        totalEstimatedCost,
        siteEngineer: requesterName,
        requestingEngineer: requesterName,
        requestingSiteEngineer: requesterName,
        requestedBy: req.requestedBy,
        requestDate: req.createdAt ? req.createdAt.toISOString().split("T")[0] : null,
        requiredByDate: req.requiredDate ? req.requiredDate.toISOString().split("T")[0] : null,
        urgency: urgencyFormatted,
        status: req.status,
        justification: req.justification || "Required for scheduled construction activity",
        reviewNotes: req.reviewNotes,
      };
    });

    const pendingApprovals = pendingMaterialRequests.filter((r) => r.status === "PENDING").length;

    const remainingBudget = Math.max(0, totalPlannedBudget - actualExpenditure);
    const utilizationPercentage =
      totalPlannedBudget > 0 ? parseFloat(((actualExpenditure / totalPlannedBudget) * 100).toFixed(1)) : 0;

    return {
      summaryMetrics: {
        assignedProjects: projects.length,
        projectsInProgress: statusCounts.IN_PROGRESS || 0,
        delayedProjects: delayedCount,
        pendingApprovals,
      },
      statusCounts,
      projects,
      upcomingMilestones,
      recentProgressReports,
      pendingMaterialRequests,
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
            milestones: { select: { status: true } },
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
      if (p.status && statusCounts[p.status] !== undefined) {
        statusCounts[p.status] += 1;
      }
      const planned = Number(p.budget || 0);
      const spent = expenseByProject.get(p.id) || 0;
      totalPlannedBudget += planned;
      actualExpenditure += spent;

      const hasBehindMilestone = p.milestones.some((m) => m.status === "BEHIND_SCHEDULE");
      const isPastDue = p.endDate && new Date(p.endDate) < now && p.status !== "COMPLETED";
      const isDelayed = p.status === "ON_HOLD" || p.status === "DELAYED" || hasBehindMilestone || isPastDue;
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
        status: isDelayed && p.status === "IN_PROGRESS" ? "DELAYED" : p.status,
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
