import prisma from "../../config/prisma.js";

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

    const where = {
      OR: [
        { projectManagerId: managerId },
        { staffAssignments: { some: { userId: managerId, role: "PROJECT_MANAGER", status: "ACTIVE" } } },
      ],
      archivedAt: null,
    };

    if (status && status.trim() && status !== "ALL") {
      where.status = status.trim();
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

    const allowedSort = ["projectName", "projectCode", "startDate", "endDate", "budget", "status", "createdAt"];
    const sortField = allowedSort.includes(sortBy) ? sortBy : "createdAt";
    const orderDirection = sortOrder.toLowerCase() === "asc" ? "asc" : "desc";

    const [projectsDb, total] = await Promise.all([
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
            select: { id: true, fullName: true, email: true, phone: true },
          },
          milestones: {
            select: { id: true, milestoneName: true, dueDate: true, status: true, progressPercent: true },
          },
          expenses: {
            select: { id: true, amount: true, category: true, expenseDate: true },
          },
          _count: {
            select: { milestones: true, progressReports: true, materialRequests: true },
          },
        },
      }),
      prisma.project.count({ where }),
    ]);

    const now = new Date();
    const projects = projectsDb.map((p) => {
      const plannedBudget = Number(p.budget || 0);
      const actualExpenditure = p.expenses.reduce((s, e) => s + Number(e.amount || 0), 0);

      let completionPercent = 0;
      if (p.milestones && p.milestones.length > 0) {
        const sum = p.milestones.reduce((s, m) => s + (m.progressPercent || 0), 0);
        completionPercent = Math.round(sum / p.milestones.length);
      } else if (p.status === "COMPLETED") {
        completionPercent = 100;
      }

      const hasBehindMilestone = p.milestones.some((m) => m.status === "BEHIND_SCHEDULE");
      const isPastDue = p.endDate && new Date(p.endDate) < now && p.status !== "COMPLETED";
      let scheduleStatus = "On Track";
      if (p.status === "ON_HOLD" || p.status === "DELAYED" || hasBehindMilestone || isPastDue) {
        scheduleStatus = "Delayed";
      } else if (p.status === "PLANNED") {
        scheduleStatus = "Planning";
      } else if (p.status === "COMPLETED") {
        scheduleStatus = "Completed";
      } else if (completionPercent >= 80 && !isPastDue) {
        scheduleStatus = "Ahead";
      }

      return {
        ...p,
        plannedBudget,
        actualExpenditure,
        completionPercent,
        completionPercentage: completionPercent,
        scheduleStatus,
        scope: p.description,
        expectedEndDate: p.endDate,
      };
    });

    return {
      projects,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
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
      where.OR = [
        { projectManagerId: managerId },
        { staffAssignments: { some: { userId: managerId, role: "PROJECT_MANAGER", status: "ACTIVE" } } },
      ];
    }

    return prisma.project.findFirst({
      where,
      include: {
        projectManager: {
          select: { id: true, fullName: true, email: true, profilePhotoUrl: true, phone: true },
        },
        siteEngineer: {
          select: { id: true, fullName: true, email: true, phone: true },
        },
        milestones: {
          orderBy: { dueDate: "asc" },
          include: {
            assignedEngineer: { select: { id: true, fullName: true, email: true } },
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
  },
};
