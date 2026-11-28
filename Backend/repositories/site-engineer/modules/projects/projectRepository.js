import prisma from "../../../../config/prisma.js";

export const seProjectRepository = {
  /**
   * Filter condition to find projects assigned to this Site Engineer
   */
  getAssignmentFilter(engineerId) {
    return {
      archivedAt: null,
      OR: [
        { siteEngineerId: engineerId },
        { staffAssignments: { some: { userId: engineerId, status: "ACTIVE" } } },
        { milestones: { some: { assignedEngineerId: engineerId } } },
        { tasks: { some: { assignedToId: engineerId } } },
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
   * Find paginated projects assigned to the Site Engineer
   */
  async findAssignedProjects({
    engineerId,
    page = 1,
    limit = 50,
    search = "",
    status = "",
    sortBy = "createdAt",
    sortOrder = "desc",
  }) {
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 10));
    const skip = (pageNum - 1) * limitNum;

    const now = new Date();

    const where = {
      ...this.getAssignmentFilter(engineerId),
    };

    if (status && status.trim() && status !== "ALL") {
      const st = status.trim().toUpperCase();
      if (st === "DELAYED") {
        where.AND = [
          ...(where.AND || []),
          {
            OR: [
              { status: "ON_HOLD" },
              { AND: [{ endDate: { lt: now } }, { status: { not: "COMPLETED" } }] },
              { milestones: { some: { status: "BEHIND_SCHEDULE" } } },
            ],
          },
        ];
      } else if (["PLANNED", "IN_PROGRESS", "ON_HOLD", "COMPLETED", "CANCELLED"].includes(st)) {
        where.status = st;
      }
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

    const [projects, total] = await Promise.all([
      prisma.project.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { [sortField]: orderDirection },
        include: {
          projectManager: {
            select: { id: true, fullName: true, email: true, phone: true, profilePhotoUrl: true },
          },
          milestones: {
            orderBy: { dueDate: "asc" },
            select: { id: true, milestoneName: true, dueDate: true, status: true, progressPercent: true },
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
    ]);

    return {
      projects,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    };
  },

  /**
   * Find single project by ID ensuring engineer is assigned
   */
  async findProjectById(projectId, engineerId) {
    const p = await prisma.project.findFirst({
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
        staffAssignments: {
          where: { status: "ACTIVE" },
          include: {
            user: {
              select: {
                id: true,
                fullName: true,
                email: true,
                phone: true,
                profilePhotoUrl: true,
                role: { select: { name: true } },
              },
            },
          },
        },
        milestones: {
          orderBy: { dueDate: "asc" },
          include: {
            assignedEngineer: { select: { id: true, fullName: true, email: true, phone: true, profilePhotoUrl: true } },
          },
        },
        tasks: {
          where: { project: { archivedAt: null } },
          orderBy: { dueDate: "asc" },
          select: { id: true, assignedToId: true, taskName: true, status: true, priority: true, dueDate: true, progressPercent: true },
        },
        employees: {
          where: { status: "ACTIVE" },
          select: { id: true, employeeCode: true, fullName: true, trade: true, employmentType: true, phone: true },
        },
        expenses: {
          select: { id: true, amount: true, category: true, expenseDate: true },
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

    if (!p) return null;

    const now = new Date();
    const plannedBudget = Number(p.budget || 0);
    const actualExpenditure = (p.expenses || []).reduce((s, e) => s + Number(e.amount || 0), 0);

    let completionPercent = 0;
    if (p.milestones && p.milestones.length > 0) {
      const sum = p.milestones.reduce((s, m) => s + (m.progressPercent || 0), 0);
      completionPercent = Math.round(sum / p.milestones.length);
    } else if (p.status === "COMPLETED") {
      completionPercent = 100;
    }

    const hasBehindMilestone = (p.milestones || []).some((m) => m.status === "BEHIND_SCHEDULE");
    const isPastDue = p.endDate && new Date(p.endDate) < now && p.status !== "COMPLETED";
    const scheduleStatus = (p.status === "ON_HOLD" || p.status === "DELAYED" || hasBehindMilestone || isPastDue) ? "Delayed" : "On Track";
    const budgetStatus = actualExpenditure > plannedBudget ? "Over Budget" : "Within Budget";

    // Deduplicate and gather ALL assigned Site Engineers
    const engineerMap = new Map();
    if (p.siteEngineer) {
      engineerMap.set(p.siteEngineer.id, {
        id: p.siteEngineer.id,
        fullName: p.siteEngineer.fullName,
        email: p.siteEngineer.email,
        phone: p.siteEngineer.phone || "—",
        profilePhotoUrl: p.siteEngineer.profilePhotoUrl || null,
        role: "Lead Site Engineer",
        isPrimary: true,
      });
    }

    (p.staffAssignments || []).forEach((sa) => {
      const u = sa.user;
      if (!u) return;
      const isEngineer = sa.role === "SITE_ENGINEER" || u.role?.name?.toLowerCase().includes("engineer");
      if (isEngineer && !engineerMap.has(u.id)) {
        engineerMap.set(u.id, {
          id: u.id,
          fullName: u.fullName,
          email: u.email,
          phone: u.phone || "—",
          profilePhotoUrl: u.profilePhotoUrl || null,
          role: sa.isPrimary ? "Lead Site Engineer" : "Site Engineer",
          isPrimary: Boolean(sa.isPrimary),
        });
      }
    });

    (p.milestones || []).forEach((m) => {
      const u = m.assignedEngineer;
      if (u && !engineerMap.has(u.id)) {
        engineerMap.set(u.id, {
          id: u.id,
          fullName: u.fullName,
          email: u.email,
          phone: u.phone || "—",
          profilePhotoUrl: u.profilePhotoUrl || null,
          role: "Site Engineer",
          isPrimary: false,
        });
      }
    });

    const siteEngineers = Array.from(engineerMap.values());
    const myTasks = (p.tasks || []).filter((t) => t.assignedToId === engineerId);
    const myTasksCount = myTasks.length;

    return {
      ...p,
      plannedBudget,
      actualExpenditure,
      completionPercent,
      completionPercentage: completionPercent,
      scheduleStatus,
      budgetStatus,
      siteEngineers,
      myTasks,
      myTasksCount,
      expectedEndDate: p.endDate,
    };
  },
};
