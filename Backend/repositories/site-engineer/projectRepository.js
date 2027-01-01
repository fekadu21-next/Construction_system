import prisma from "../../config/prisma.js";
import { normalizeProjectSiteEngineers } from "../../utils/siteEngineersHelper.js";

export const seProjectRepository = {
  /**
   * Filter condition to find projects assigned to this Site Engineer
   */
  getAssignmentFilter(engineerId) {
    return {
      archivedAt: null,
      OR: [
        { siteEngineerId: engineerId },
        { projectSiteEngineers: { some: { siteEngineerId: engineerId } } },
      ],
    };
  },

  /**
   * Check if a specific project is assigned to this Site Engineer
   */
  async isAssignedToEngineer(projectId, engineerId) {
    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        ...this.getAssignmentFilter(engineerId),
      },
      select: { id: true },
    });
    return Boolean(project);
  },

  /**
   * Lightweight project options for filters and selects
   */
  async findAssignedProjectOptions(engineerId) {
    return prisma.project.findMany({
      where: this.getAssignmentFilter(engineerId),
      orderBy: { projectName: "asc" },
      select: { id: true, projectName: true, projectCode: true },
    });
  },

  /**
   * Find paginated projects assigned to the Site Engineer
   */
  async findAssignedProjects({
    engineerId,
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

    const baseWhere = this.getAssignmentFilter(engineerId);
    const where = { ...baseWhere };

    if (status && status.trim() && status !== "ALL") {
      where.status = status.trim().toUpperCase();
    }

    if (search && search.trim()) {
      const q = search.trim();
      where.AND = [
        {
          OR: [
            { projectName: { contains: q, mode: "insensitive" } },
            { projectCode: { contains: q, mode: "insensitive" } },
            { location: { contains: q, mode: "insensitive" } },
          ],
        },
      ];
    }

    const allowedSort = ["projectName", "projectCode", "startDate", "endDate", "status", "createdAt"];
    const sortField = allowedSort.includes(sortBy) ? sortBy : "createdAt";
    const orderDirection = sortOrder.toLowerCase() === "asc" ? "asc" : "desc";

    const [projects, total, statusGroups, assignedMilestonesCount] = await Promise.all([
      prisma.project.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { [sortField]: orderDirection },
        include: {
          projectManager: {
            select: { id: true, fullName: true, email: true, phone: true, profilePhotoUrl: true },
          },
          siteEngineer: {
            select: { id: true, fullName: true, email: true, phone: true, profilePhotoUrl: true },
          },
          milestones: {
            orderBy: { dueDate: "asc" },
            select: { id: true, milestoneName: true, dueDate: true, status: true, progressPercent: true },
          },
          projectSiteEngineers: {
            orderBy: { isLead: "desc" },
            select: {
              id: true,
              isLead: true,
              specialty: true,
              siteEngineer: { select: { id: true, fullName: true, email: true, phone: true } },
            },
          },
          activities: {
            where: { assignees: { some: { siteEngineerId: engineerId, isActive: true } } },
            select: {
              id: true,
              title: true,
              status: true,
              progressPercent: true,
              plannedEndDate: true,
              priority: true,
            },
          },
          tasks: {
            where: { assignedToId: engineerId },
            select: { id: true, taskName: true, priority: true, status: true, progressPercent: true, dueDate: true },
          },
          _count: {
            select: {
              tasks: true,
              dailyActivities: true,
              progressReports: true,
              materialRequests: true,
              employees: true,
            },
          },
        },
      }),
      prisma.project.count({ where }),
      prisma.project.groupBy({
        by: ["status"],
        where: baseWhere,
        _count: { id: true },
      }),
      prisma.milestone.count({
        where: {
          archivedAt: null,
          assignedEngineerId: engineerId,
          project: this.getAssignmentFilter(engineerId),
        },
      }),
    ]);

    const statusCounts = {
      ALL: 0,
      PLANNED: 0,
      IN_PROGRESS: 0,
      ON_HOLD: 0,
      COMPLETED: 0,
      CANCELLED: 0,
    };
    for (const group of statusGroups) {
      if (group.status && statusCounts[group.status] !== undefined) {
        statusCounts[group.status] = group._count.id;
        statusCounts.ALL += group._count.id;
      }
    }

    const normalizedProjects = projects.map((project) => {
      const siteEngineers = normalizeProjectSiteEngineers(project);
      return {
        ...project,
        siteEngineers,
        siteEngineer:
          siteEngineers.find((engineer) => engineer.isLead) ||
          siteEngineers[0] ||
          project.siteEngineer ||
          null,
      };
    });

    return {
      projects: normalizedProjects,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum) || 1,
      statusCounts,
      assignedMilestonesCount,
    };
  },

  /**
   * Find milestones across projects assigned to the Site Engineer, optionally
   * filtered by whether they are assigned to this engineer or to others.
   */
  async findMilestones({
    engineerId,
    page = 1,
    limit = 10,
    assignment = "ALL",
    projectId = "",
    status = "",
    search = "",
  }) {
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 10));
    const skip = (pageNum - 1) * limitNum;

    const baseWhere = {
      archivedAt: null,
      project: this.getAssignmentFilter(engineerId),
    };

    const normalizedAssignment = String(assignment || "ALL").toUpperCase();
    let assignmentWhere = null;
    if (normalizedAssignment === "ME") {
      assignmentWhere = { assignedEngineerId: engineerId };
    } else if (normalizedAssignment === "OTHERS") {
      assignmentWhere = {
        OR: [{ assignedEngineerId: { not: engineerId } }, { assignedEngineerId: null }],
      };
    }

    const filterConditions = [];
    if (projectId && String(projectId).trim()) {
      filterConditions.push({ projectId: String(projectId).trim() });
    }
    if (status && String(status).trim() && String(status).toUpperCase() !== "ALL") {
      filterConditions.push({ status: String(status).trim().toUpperCase() });
    }
    if (search && String(search).trim()) {
      const q = String(search).trim();
      filterConditions.push({
        OR: [
          { milestoneName: { contains: q, mode: "insensitive" } },
          { description: { contains: q, mode: "insensitive" } },
          { project: { projectName: { contains: q, mode: "insensitive" } } },
          { project: { projectCode: { contains: q, mode: "insensitive" } } },
        ],
      });
    }

    const baseFilteredWhere = filterConditions.length
      ? { ...baseWhere, AND: filterConditions }
      : baseWhere;

    const where = assignmentWhere
      ? { ...baseFilteredWhere, AND: [...filterConditions, assignmentWhere] }
      : baseFilteredWhere;

    const [milestones, total, countAll, countMe, countOthers, projectOptions] = await Promise.all([
      prisma.milestone.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
        select: {
          id: true,
          projectId: true,
          milestoneName: true,
          description: true,
          plannedStartDate: true,
          dueDate: true,
          status: true,
          progressPercent: true,
          priority: true,
          completionCriteria: true,
          assignedEngineerId: true,
          project: {
            select: { id: true, projectName: true, projectCode: true, location: true, status: true },
          },
          assignedEngineer: {
            select: { id: true, fullName: true, email: true, phone: true },
          },
          activities: {
            select: { id: true, status: true },
          },
        },
      }),
      prisma.milestone.count({ where }),
      prisma.milestone.count({ where: baseFilteredWhere }),
      prisma.milestone.count({
        where: { ...baseFilteredWhere, AND: [...filterConditions, { assignedEngineerId: engineerId }] },
      }),
      prisma.milestone.count({
        where: {
          ...baseFilteredWhere,
          AND: [
            ...filterConditions,
            { OR: [{ assignedEngineerId: { not: engineerId } }, { assignedEngineerId: null }] },
          ],
        },
      }),
      this.findAssignedProjectOptions(engineerId),
    ]);

    const now = new Date();
    const nowMs = now.getTime();
    const normalizedMilestones = milestones.map((milestone) => {
      const activities = milestone.activities || [];
      const dueTime = milestone.dueDate ? new Date(milestone.dueDate).getTime() : null;
      const isOverdue =
        dueTime !== null &&
        !Number.isNaN(dueTime) &&
        dueTime < nowMs &&
        milestone.status !== "COMPLETED";
      const { activities: _activities, ...rest } = milestone;
      return {
        ...rest,
        activitiesCount: activities.length,
        completedActivitiesCount: activities.filter((activity) => activity.status === "COMPLETED").length,
        isOverdue,
        isAssignedToMe: Boolean(milestone.assignedEngineerId && milestone.assignedEngineerId === engineerId),
      };
    });

    return {
      milestones: normalizedMilestones,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum) || 1,
      counts: {
        ALL: countAll,
        ME: countMe,
        OTHERS: countOthers,
      },
      projects: projectOptions,
    };
  },

  /**
   * Find single project by ID ensuring engineer is assigned
   */
  async findProjectById(projectId, engineerId) {
    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        ...this.getAssignmentFilter(engineerId),
      },
      include: {
        projectManager: {
          select: { id: true, fullName: true, email: true, phone: true, profilePhotoUrl: true },
        },
        siteEngineer: {
          select: { id: true, fullName: true, email: true, phone: true, profilePhotoUrl: true },
        },
        milestones: {
          orderBy: { dueDate: "asc" },
          include: {
            assignedEngineer: { select: { id: true, fullName: true, email: true } },
          },
        },
        projectSiteEngineers: {
          orderBy: { isLead: "desc" },
          select: {
            id: true,
            isLead: true,
            specialty: true,
            siteEngineer: { select: { id: true, fullName: true, email: true, phone: true } },
          },
        },
        tasks: {
          where: { assignedToId: engineerId },
          orderBy: { dueDate: "asc" },
        },
        employees: {
          where: { status: "ACTIVE" },
          select: { id: true, employeeCode: true, fullName: true, trade: true, employmentType: true, phone: true },
        },
        _count: {
          select: {
            tasks: true,
            dailyActivities: true,
            progressReports: true,
            materialRequests: true,
            employees: true,
          },
        },
      },
    });
    if (!project) return null;

    const siteEngineers = normalizeProjectSiteEngineers(project);
    return {
      ...project,
      siteEngineers,
      siteEngineer:
        siteEngineers.find((engineer) => engineer.isLead) ||
        siteEngineers[0] ||
        project.siteEngineer ||
        null,
    };
  },
};
