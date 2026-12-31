import prisma from "../../config/prisma.js";
import { normalizeProjectSiteEngineers } from "../../utils/siteEngineersHelper.js";

export const pmProjectRepository = {
  /**
   * Find paginated projects assigned to the project manager
   */
  async findAssignedProjects({
    managerId,
    page = 1,
    limit = 10,
    search = "",
    status = "",
    sortBy = "createdAt",
    sortOrder = "desc",
  }) {
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 10));
    const skip = (pageNum - 1) * limitNum;

    const now = new Date();
    const baseWhere = {
      projectManagerId: managerId,
      archivedAt: null,
    };

    const where = { ...baseWhere };

    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { projectName: { contains: q, mode: "insensitive" } },
        { projectCode: { contains: q, mode: "insensitive" } },
        { location: { contains: q, mode: "insensitive" } },
      ];
    }

    if (status && status.trim() && status !== "ALL") {
      const normalizedStatus = status.trim().toUpperCase();
      if (normalizedStatus === "DELAYED") {
        const delayedConditions = {
          OR: [
            { status: "ON_HOLD" },
            { endDate: { lt: now }, status: { not: "COMPLETED" } },
            { milestones: { some: { status: "BEHIND_SCHEDULE" } } },
          ],
        };
        where.AND = [...(where.AND || []), delayedConditions];
      } else {
        where.status = normalizedStatus;
      }
    }

    const allowedSort = ["projectName", "projectCode", "startDate", "endDate", "budget", "status", "createdAt"];
    const sortField = allowedSort.includes(sortBy) ? sortBy : "createdAt";
    const orderDirection = sortOrder.toLowerCase() === "asc" ? "asc" : "desc";

    const [projects, total, statusGroups, delayedCount] = await Promise.all([
      prisma.project.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { [sortField]: orderDirection },
        include: {
          projectManager: {
            select: { id: true, fullName: true, email: true, profilePhotoUrl: true, phone: true },
          },
          siteEngineer: {
            select: { id: true, fullName: true, email: true, profilePhotoUrl: true, phone: true },
          },
          projectSiteEngineers: {
            orderBy: [{ isLead: "desc" }, { assignedAt: "asc" }],
            include: {
              siteEngineer: {
                select: { id: true, fullName: true, email: true, profilePhotoUrl: true, phone: true },
              },
            },
          },
          milestones: {
            select: { id: true, milestoneName: true, dueDate: true, status: true, progressPercent: true },
          },
          activities: {
            select: {
              assignees: {
                where: { isActive: true },
                select: {
                  isLead: true,
                  siteEngineer: {
                    select: { id: true, fullName: true, email: true, profilePhotoUrl: true, phone: true },
                  },
                },
              },
            },
          },
          expenses: {
            select: { amount: true },
          },
          _count: {
            select: { milestones: true, progressReports: true, materialRequests: true, siteEngineerRequests: true },
          },
        },
      }),
      prisma.project.count({ where }),
      prisma.project.groupBy({
        by: ["status"],
        where: baseWhere,
        _count: { id: true },
      }),
      prisma.project.count({
        where: {
          ...baseWhere,
          OR: [
            { status: "ON_HOLD" },
            { endDate: { lt: now }, status: { not: "COMPLETED" } },
            { milestones: { some: { status: "BEHIND_SCHEDULE" } } },
          ],
        },
      }),
    ]);

    const statusCounts = {
      PLANNED: 0,
      IN_PROGRESS: 0,
      ON_HOLD: 0,
      COMPLETED: 0,
      CANCELLED: 0,
      DELAYED: delayedCount,
    };
    for (const group of statusGroups) {
      if (group.status && statusCounts[group.status] !== undefined) {
        statusCounts[group.status] = group._count.id;
      }
    }

    const normalizedProjects = projects.map((p) => {
      const siteEngineers = normalizeProjectSiteEngineers(p);
      const plannedBudget = Number(p.budget || 0);
      const actualExpenditure = (p.expenses || []).reduce((sum, e) => sum + Number(e.amount || 0), 0);
      const projectMilestones = p.milestones || [];
      const completionPercent = projectMilestones.length
        ? Math.round(
            projectMilestones.reduce((sum, m) => sum + Number(m.progressPercent || 0), 0) /
              projectMilestones.length
          )
        : p.status === "COMPLETED"
        ? 100
        : 0;
      const hasBehindMilestone = projectMilestones.some((m) => m.status === "BEHIND_SCHEDULE");
      const isPastDue = p.endDate && new Date(p.endDate) < now && p.status !== "COMPLETED";
      const isDelayed = p.status === "ON_HOLD" || hasBehindMilestone || isPastDue;
      const scheduleStatus = isDelayed ? "Delayed" : completionPercent >= 80 ? "Ahead" : "On Track";

      return {
        ...p,
        siteEngineers,
        siteEngineer: siteEngineers.find((e) => e.isLead) || siteEngineers[0] || p.siteEngineer || null,
        plannedBudget,
        actualExpenditure,
        expectedEndDate: p.endDate,
        completionPercent,
        completionPercentage: completionPercent,
        scheduleStatus,
        scope: p.description,
        expenses: undefined,
      };
    });

    return {
      projects: normalizedProjects,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum) || 1,
      statusCounts,
    };
  },

  /**
   * Find a specific project ensuring it belongs to the manager
   */
  async findProjectById(projectId, managerId) {
    const where = {
      id: projectId,
      archivedAt: null,
    };

    if (managerId) {
      where.projectManagerId = managerId;
    }

    const project = await prisma.project.findFirst({
      where,
      include: {
        projectManager: {
          select: { id: true, fullName: true, email: true, profilePhotoUrl: true, phone: true },
        },
        siteEngineer: {
          select: { id: true, fullName: true, email: true, profilePhotoUrl: true, phone: true },
        },
        projectSiteEngineers: {
          orderBy: [{ isLead: "desc" }, { assignedAt: "asc" }],
          include: {
            siteEngineer: {
              select: { id: true, fullName: true, email: true, profilePhotoUrl: true, phone: true },
            },
          },
        },
        siteEngineerRequests: {
          orderBy: { createdAt: "desc" },
          include: {
            reviewedBy: { select: { id: true, fullName: true, email: true } },
          },
        },
        milestones: {
          orderBy: { dueDate: "asc" },
          include: {
            assignedEngineer: { select: { id: true, fullName: true, email: true } },
          },
        },
        activities: {
          select: {
            id: true,
            assignees: {
              where: { isActive: true },
              select: {
                isLead: true,
                siteEngineer: {
                  select: { id: true, fullName: true, email: true, profilePhotoUrl: true, phone: true },
                },
              },
            },
          },
        },
        progressReports: {
          orderBy: { createdAt: "desc" },
          take: 5,
          include: {
            siteEngineer: { select: { id: true, fullName: true, email: true } },
          },
        },
        materialRequests: {
          orderBy: { createdAt: "desc" },
          take: 5,
          include: {
            requestedBy: { select: { id: true, fullName: true, email: true } },
            items: true,
          },
        },
        expenses: {
          orderBy: { expenseDate: "desc" },
        },
      },
    });
    if (!project) return null;
    const siteEngineers = normalizeProjectSiteEngineers(project);
    return {
      ...project,
      siteEngineers,
      siteEngineer: siteEngineers.find((e) => e.isLead) || siteEngineers[0] || project.siteEngineer || null,
    };
  },
};
