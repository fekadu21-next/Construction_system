import prisma from "../../../../config/prisma.js";

export const seProgressReportRepository = {
  /**
   * Find paginated progress reports submitted by or for assigned projects
   */
  async findReports(engineerId, { projectId, reviewStatus, page = 1, limit = 10 }) {
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 10));
    const skip = (pageNum - 1) * limitNum;

    const where = {
      siteEngineerId: engineerId,
      project: { archivedAt: null },
    };

    if (projectId && projectId !== "ALL") {
      where.projectId = projectId;
    }

    if (reviewStatus && reviewStatus !== "ALL") {
      where.reviewStatus = reviewStatus;
    }

    const [reports, total] = await Promise.all([
      prisma.progressReport.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { createdAt: "desc" },
        include: {
          project: {
            select: {
              id: true,
              projectName: true,
              projectCode: true,
              projectManager: { select: { id: true, fullName: true } },
            },
          },
          reviewedBy: { select: { id: true, fullName: true } },
        },
      }),
      prisma.progressReport.count({ where }),
    ]);

    return {
      reports,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    };
  },

  /**
   * Find single progress report by ID
   */
  async findById(reportId, engineerId) {
    return prisma.progressReport.findFirst({
      where: {
        id: reportId,
        ...(engineerId ? { siteEngineerId: engineerId } : {}),
      },
      include: {
        project: {
          select: {
            id: true,
            projectName: true,
            projectCode: true,
            projectManager: { select: { id: true, fullName: true, email: true } },
          },
        },
        siteEngineer: { select: { id: true, fullName: true, email: true } },
        reviewedBy: { select: { id: true, fullName: true } },
      },
    });
  },

  /**
   * Create progress report
   */
  async create(data) {
    return prisma.progressReport.create({
      data,
      include: {
        project: { select: { id: true, projectName: true, projectCode: true } },
        siteEngineer: { select: { id: true, fullName: true } },
      },
    });
  },

  /**
   * Aggregate daily activities, tasks, and site metrics for a period (week or month)
   */
  async generateSummary(engineerId, { projectId, startDate, endDate, reportType = "WEEKLY" }) {
    if (!projectId) {
      const err = new Error("Project ID is required.");
      err.statusCode = 400;
      throw err;
    }

    const start = startDate ? new Date(startDate) : new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(endDate) : new Date();
    end.setHours(23, 59, 59, 999);

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: {
        id: true,
        projectName: true,
        projectCode: true,
        location: true,
        projectManager: { select: { id: true, fullName: true, email: true } },
      },
    });

    if (!project) {
      const err = new Error("Project not found.");
      err.statusCode = 404;
      throw err;
    }

    // 1. Fetch daily activities in date range
    const activities = await prisma.dailySiteActivity.findMany({
      where: {
        projectId,
        activityDate: {
          gte: start,
          lte: end,
        },
      },
      orderBy: { activityDate: "asc" },
      include: {
        task: { select: { id: true, taskName: true, status: true, progressPercent: true } },
        scheduleActivity: { select: { id: true, taskName: true } },
      },
    });

    // 2. Fetch tasks for this project
    const tasks = await prisma.task.findMany({
      where: {
        projectId,
        OR: [
          { updatedAt: { gte: start, lte: end } },
          { status: "IN_PROGRESS" },
          { status: "UNDER_REVIEW" },
          { completedAt: { gte: start, lte: end } },
        ],
      },
      select: {
        id: true,
        taskName: true,
        status: true,
        progressPercent: true,
        dueDate: true,
        completedAt: true,
        completionNotes: true,
      },
    });

    // 3. Aggregate work completed
    const workItems = [];
    const equipmentSet = new Set();
    const materialSet = new Set();
    const weatherObservations = [];
    const issuesList = [];
    let totalLabor = 0;
    let laborEntriesCount = 0;

    for (const act of activities) {
      if (act.workCompleted && act.workCompleted.trim()) {
        workItems.push(act.workCompleted.trim());
      } else if (act.activityDescription) {
        workItems.push(act.activityDescription.trim());
      }

      if (act.equipmentUsed) {
        act.equipmentUsed.split(/[,;\n]/).forEach((e) => {
          const trimmed = e.trim();
          if (trimmed) equipmentSet.add(trimmed);
        });
      }

      if (act.materialsUsed) {
        act.materialsUsed.split(/[,;\n]/).forEach((m) => {
          const trimmed = m.trim();
          if (trimmed) materialSet.add(trimmed);
        });
      }

      if (act.weatherConditions) {
        weatherObservations.push(act.weatherConditions.trim());
      }

      if (act.issues) {
        issuesList.push(act.issues.trim());
      }
      if (act.delayReason) {
        issuesList.push(`Delay: ${act.delayReason.trim()}`);
      }

      if (act.laborCount && act.laborCount > 0) {
        totalLabor += act.laborCount;
        laborEntriesCount++;
      }
    }

    const avgLabor = laborEntriesCount > 0 ? Math.round(totalLabor / laborEntriesCount) : 0;
    const completedTasksCount = tasks.filter((t) => t.status === "COMPLETED").length;
    const inProgressTasksCount = tasks.filter((t) => t.status === "IN_PROGRESS" || t.status === "UNDER_REVIEW").length;

    // Build synthesized work summary
    const uniqueWork = Array.from(new Set(workItems));
    const workCompletedSummary =
      uniqueWork.length > 0
        ? uniqueWork.map((w) => `• ${w}`).join("\n")
        : "Execution on schedule according to planned activities.";

    const issuesSummary =
      issuesList.length > 0
        ? Array.from(new Set(issuesList)).map((i) => `• ${i}`).join("\n")
        : "No critical delays or safety incidents reported during this reporting period.";

    const weatherSummary =
      weatherObservations.length > 0
        ? Array.from(new Set(weatherObservations)).join("; ")
        : "Predominantly normal site conditions.";

    const equipmentActive = Array.from(equipmentSet).join(", ") || "Standard site equipment operational";
    const materialsUsedSummary = Array.from(materialSet).join(", ") || "Standard site consumables utilized";

    const avgProgress =
      tasks.length > 0
        ? Math.round(tasks.reduce((acc, t) => acc + (t.progressPercent || 0), 0) / tasks.length)
        : activities.length > 0
        ? Math.round(activities.reduce((acc, a) => acc + (a.progressAchieved || 0), 0) / activities.length)
        : 0;

    return {
      project,
      period: {
        startDate: start.toISOString().split("T")[0],
        endDate: end.toISOString().split("T")[0],
        reportType,
      },
      stats: {
        activitiesLogged: activities.length,
        averageLaborCount: avgLabor,
        completedTasksCount,
        inProgressTasksCount,
        calculatedProgress: `${avgProgress}%`,
      },
      workCompletedSummary,
      reportedProgress: `${avgProgress}%`,
      issuesOrDelays: issuesSummary,
      weatherConditions: weatherSummary,
      equipmentActive,
      materialsUsed: materialsUsedSummary,
      activities: activities.slice(0, 15),
      tasks: tasks.slice(0, 15),
    };
  },
};
