import prisma from "../../config/prisma.js";

export const seActivityRepository = {
  /**
   * Find paginated daily activities recorded by or for assigned projects
   */
  async findActivities(engineerId, { projectId, status, taskId, dateFrom, dateTo, search, page = 1, limit = 50 }) {
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 50));
    const skip = (pageNum - 1) * limitNum;

    const where = {
      project: {
        archivedAt: null,
        OR: [
          { siteEngineerId: engineerId },
          { staffAssignments: { some: { userId: engineerId, status: "ACTIVE" } } },
          { milestones: { some: { assignedEngineerId: engineerId } } },
          { tasks: { some: { assignedToId: engineerId } } },
        ],
      },
    };

    if (projectId && projectId !== "ALL") {
      where.projectId = projectId;
    }

    if (status && status !== "ALL") {
      where.status = status;
    }

    if (taskId && taskId !== "ALL") {
      where.taskId = taskId;
    }

    if (dateFrom || dateTo) {
      where.activityDate = {};
      if (dateFrom) where.activityDate.gte = new Date(dateFrom);
      if (dateTo) where.activityDate.lte = new Date(dateTo);
    }

    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { activityDescription: { contains: q, mode: "insensitive" } },
        { workCompleted: { contains: q, mode: "insensitive" } },
        { materialsUsed: { contains: q, mode: "insensitive" } },
        { equipmentUsed: { contains: q, mode: "insensitive" } },
        { issues: { contains: q, mode: "insensitive" } },
      ];
    }

    const [activities, total] = await Promise.all([
      prisma.dailySiteActivity.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: [{ activityDate: "desc" }, { createdAt: "desc" }],
        include: {
          project: {
            select: {
              id: true,
              projectName: true,
              projectCode: true,
              projectManagerId: true,
            },
          },
          siteEngineer: {
            select: {
              id: true,
              fullName: true,
              email: true,
            },
          },
          task: {
            select: {
              id: true,
              taskName: true,
              status: true,
              progressPercent: true,
              priority: true,
            },
          },
          scheduleActivity: {
            select: {
              id: true,
              taskName: true,
              wbsCode: true,
              status: true,
              progressPercent: true,
            },
          },
          reviewedBy: {
            select: {
              id: true,
              fullName: true,
              email: true,
            },
          },
        },
      }),
      prisma.dailySiteActivity.count({ where }),
    ]);

    return {
      activities,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    };
  },

  /**
   * Find activity by ID
   */
  async findById(activityId) {
    return prisma.dailySiteActivity.findUnique({
      where: { id: activityId },
      include: {
        project: {
          select: {
            id: true,
            projectName: true,
            projectCode: true,
            projectManagerId: true,
          },
        },
        siteEngineer: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
        task: {
          select: {
            id: true,
            taskName: true,
            status: true,
            progressPercent: true,
            priority: true,
            milestoneId: true,
          },
        },
        scheduleActivity: {
          select: {
            id: true,
            taskName: true,
            wbsCode: true,
            status: true,
            progressPercent: true,
            milestoneId: true,
          },
        },
        reviewedBy: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
      },
    });
  },

  /**
   * Create daily site activity
   */
  async create(data) {
    return prisma.dailySiteActivity.create({
      data,
      include: {
        project: {
          select: {
            id: true,
            projectName: true,
            projectCode: true,
            projectManagerId: true,
          },
        },
        siteEngineer: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
        task: {
          select: {
            id: true,
            taskName: true,
            status: true,
            progressPercent: true,
          },
        },
        scheduleActivity: {
          select: {
            id: true,
            taskName: true,
            wbsCode: true,
            status: true,
            progressPercent: true,
          },
        },
      },
    });
  },

  /**
   * Update daily site activity
   */
  async update(activityId, data) {
    return prisma.dailySiteActivity.update({
      where: { id: activityId },
      data,
      include: {
        project: {
          select: {
            id: true,
            projectName: true,
            projectCode: true,
            projectManagerId: true,
          },
        },
        siteEngineer: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
        task: {
          select: {
            id: true,
            taskName: true,
            status: true,
            progressPercent: true,
          },
        },
        scheduleActivity: {
          select: {
            id: true,
            taskName: true,
            wbsCode: true,
            status: true,
            progressPercent: true,
          },
        },
        reviewedBy: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
      },
    });
  },

  /**
   * Find project schedule activities (for SE dropdown selection)
   */
  async findScheduleActivities(projectId) {
    return prisma.task.findMany({
      where: {
        projectId,
      },
      select: {
        id: true,
        taskName: true,
        wbsCode: true,
        status: true,
        progressPercent: true,
        priority: true,
        startDate: true,
        dueDate: true,
        milestoneId: true,
        milestone: {
          select: {
            id: true,
            milestoneName: true,
          },
        },
      },
      orderBy: [{ sortOrder: "asc" }, { startDate: "asc" }, { taskName: "asc" }],
    });
  },

  /**
   * Find assigned tasks for this engineer on this project that are accepted or in progress
   */
  async findAssignedTasksForProject(projectId, engineerId) {
    return prisma.task.findMany({
      where: {
        projectId,
        assignedToId: engineerId,
        status: { in: ["PENDING", "IN_PROGRESS"] },
        NOT: { reviewDecision: "REJECTED" },
      },
      select: {
        id: true,
        taskName: true,
        wbsCode: true,
        status: true,
        priority: true,
        progressPercent: true,
        dueDate: true,
        milestoneId: true,
        parentTaskId: true,
      },
      orderBy: [{ dueDate: "asc" }, { taskName: "asc" }],
    });
  },
};
