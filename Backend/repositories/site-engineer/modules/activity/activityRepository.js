import prisma from "../../../../config/prisma.js";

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

  async findTaskWithProject(taskId) {
    return prisma.task.findUnique({
      where: { id: taskId },
      include: { project: true },
    });
  },

  async createActivityWithProgress(payload, { taskId, linkedTask, isDraft, engineerId, cumulativeProgress }) {
    return prisma.$transaction(async (tx) => {
      const created = await tx.dailySiteActivity.create({
        data: payload,
        include: {
          project: { select: { id: true, projectName: true, projectCode: true, projectManagerId: true } },
          siteEngineer: { select: { id: true, fullName: true, email: true } },
          task: { select: { id: true, taskName: true, status: true, progressPercent: true } },
        },
      });

      if (!isDraft && taskId && linkedTask) {
        const taskUpdateData = { progressPercent: cumulativeProgress };

        if (linkedTask.status === "PENDING") {
          taskUpdateData.status = "IN_PROGRESS";
          taskUpdateData.reviewDecision = "ACCEPTED";
          if (!linkedTask.actualStartDate) {
            taskUpdateData.actualStartDate = new Date();
          }
        }

        await tx.task.update({ where: { id: taskId }, data: taskUpdateData });

        await tx.taskProgressUpdate.create({
          data: {
            taskId,
            submittedById: engineerId,
            progressPercent: cumulativeProgress,
            previousPercent: linkedTask.progressPercent,
            status: taskUpdateData.status || linkedTask.status,
            notes: `[Daily Site Activity] ${payload.activityDescription}: ${payload.workCompleted}`,
            delayReason: payload.delayReason || null,
            issues: payload.issues || null,
            photosAttached: (payload.photos || []).length,
            attachments: [...(payload.photos || []), ...(payload.documents || [])],
          },
        });
      }

      return created;
    });
  },

  async updateActivityWithProgress(activityId, payload, existing, engineerId) {
    return prisma.$transaction(async (tx) => {
      const updated = await tx.dailySiteActivity.update({
        where: { id: activityId },
        data: payload,
        include: {
          project: { select: { id: true, projectName: true, projectCode: true } },
          siteEngineer: { select: { id: true, fullName: true, email: true } },
          task: { select: { id: true, taskName: true, status: true, progressPercent: true } },
        },
      });

      const targetTaskId = payload.taskId !== undefined ? payload.taskId : existing.taskId;
      if (targetTaskId && payload.progressAchieved !== undefined) {
        const task = await tx.task.findUnique({ where: { id: targetTaskId } });
        if (task) {
          await tx.task.update({
            where: { id: targetTaskId },
            data: { progressPercent: payload.progressAchieved },
          });

          await tx.taskProgressUpdate.create({
            data: {
              taskId: targetTaskId,
              submittedById: engineerId,
              progressPercent: payload.progressAchieved,
              previousPercent: task.progressPercent,
              status: task.status,
              notes: `[Daily Site Activity Updated] ${payload.activityDescription || existing.activityDescription}`,
            },
          });
        }
      }

      return updated;
    });
  },
};
