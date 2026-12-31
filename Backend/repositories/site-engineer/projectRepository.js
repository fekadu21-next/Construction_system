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

    const [projects, total, statusGroups] = await Promise.all([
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
