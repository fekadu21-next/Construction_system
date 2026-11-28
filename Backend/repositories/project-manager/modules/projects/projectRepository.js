import prisma from "../../../../config/prisma.js";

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

    const where = {
      OR: [
        { projectManagerId: managerId },
        { staffAssignments: { some: { userId: managerId, role: "PROJECT_MANAGER", status: "ACTIVE" } } },
      ],
      archivedAt: null,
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

    const p = await prisma.project.findFirst({
      where,
      include: {
        projectManager: {
          select: { id: true, fullName: true, email: true, profilePhotoUrl: true, phone: true },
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
          select: { id: true, amount: true, category: true, expenseDate: true },
          orderBy: { expenseDate: "desc" },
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

    return {
      ...p,
      plannedBudget,
      actualExpenditure,
      completionPercent,
      completionPercentage: completionPercent,
      scheduleStatus,
      budgetStatus,
      siteEngineers,
      expectedEndDate: p.endDate,
    };
  },

  async findManagedProject(projectId, managerId) {
    return prisma.project.findFirst({
      where: {
        id: projectId,
        OR: [
          { projectManagerId: managerId },
          { staffAssignments: { some: { userId: managerId, role: "PROJECT_MANAGER", status: "ACTIVE" } } },
        ],
      },
      select: { id: true, projectName: true, projectCode: true },
    });
  },

  async createStaffRequest(projectId, managerId, data) {
    return prisma.staffRequest.create({
      data: {
        projectId,
        requestedById: managerId,
        roleRequested: "SITE_ENGINEER",
        numberOfEngineers: data.numberOfEngineers,
        reason: data.reason,
        urgency: data.urgency,
        status: "PENDING",
      },
      include: {
        requestedBy: { select: { id: true, fullName: true, email: true } },
        project: { select: { id: true, projectName: true, projectCode: true } },
      },
    });
  },

  async findStaffRequests(projectId) {
    return prisma.staffRequest.findMany({
      where: { projectId },
      include: {
        requestedBy: { select: { id: true, fullName: true, email: true } },
        reviewedBy: { select: { id: true, fullName: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
    });
  },
};
