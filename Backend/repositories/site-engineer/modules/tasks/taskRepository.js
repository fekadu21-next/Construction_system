import prisma from "../../../../config/prisma.js";
import { seNotificationRepository } from "../notifications/notificationRepository.js";

export const seTaskRepository = {
  /**
   * Find paginated tasks assigned to the Site Engineer
   */
  async findAssignedTasks(engineerId, { projectId, status, priority, search, page = 1, limit = 50 }) {
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 50));
    const skip = (pageNum - 1) * limitNum;

    const where = {
      assignedToId: engineerId,
      project: { archivedAt: null },
    };

    if (projectId && projectId !== "ALL") {
      where.projectId = projectId;
    }

    if (status && status !== "ALL") {
      where.status = status;
    }

    if (priority && priority !== "ALL") {
      where.priority = priority;
    }

    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { taskName: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
      ];
    }

    const [tasks, total] = await Promise.all([
      prisma.task.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
        include: {
          project: {
            select: {
              id: true,
              projectName: true,
              projectCode: true,
              location: true,
              projectManagerId: true,
            },
          },
          milestone: {
            select: {
              id: true,
              milestoneName: true,
              dueDate: true,
              status: true,
              progressPercent: true,
            },
          },
          parentTask: {
            select: {
              id: true,
              taskName: true,
              wbsCode: true,
              status: true,
              progressPercent: true,
              dueDate: true,
            },
          },
          reviewedBy: {
            select: {
              id: true,
              fullName: true,
              email: true,
            },
          },
          progressUpdates: {
            orderBy: { createdAt: "desc" },
            take: 5,
            include: {
              submittedBy: {
                select: { id: true, fullName: true, email: true },
              },
            },
          },
        },
      }),
      prisma.task.count({ where }),
    ]);

    return {
      tasks,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    };
  },

  /**
   * Find single task by ID ensuring it is assigned to this Site Engineer
   */
  async findById(taskId, engineerId) {
    return prisma.task.findFirst({
      where: {
        id: taskId,
        ...(engineerId ? { assignedToId: engineerId } : {}),
      },
      include: {
        project: {
          select: {
            id: true,
            projectName: true,
            projectCode: true,
            location: true,
            projectManagerId: true,
          },
        },
        milestone: {
          select: {
            id: true,
            milestoneName: true,
            dueDate: true,
            status: true,
            progressPercent: true,
          },
        },
        parentTask: {
          select: {
            id: true,
            taskName: true,
            wbsCode: true,
            status: true,
            progressPercent: true,
            dueDate: true,
          },
        },
        reviewedBy: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
        progressUpdates: {
          orderBy: { createdAt: "desc" },
          include: {
            submittedBy: {
              select: { id: true, fullName: true, email: true },
            },
          },
        },
      },
    });
  },

  /**
   * Update task progress, work descriptions, attachments, and status flow
   * Pending -> In Progress -> Under Review -> Completed (PM only)
   */
  async updateProgress(taskId, engineerId, data) {
    const task = await this.findById(taskId, engineerId);
    if (!task) {
      const err = new Error("Task not found or not assigned to you.");
      err.statusCode = 404;
      throw err;
    }

    let rawPercent = data.progressPercent !== undefined ? parseInt(data.progressPercent, 10) : task.progressPercent;
    let newProgress = Math.max(0, Math.min(100, isNaN(rawPercent) ? task.progressPercent : rawPercent));

    // Determine status according to flow rules
    let newStatus = task.status;

    if (data.submitForReview === true || data.status === "UNDER_REVIEW" || (data.status === "COMPLETED" && task.status !== "COMPLETED")) {
      // Site Engineer cannot directly mark task COMPLETED; submit for PM review
      newStatus = "UNDER_REVIEW";
      if (newProgress < 100) {
        newProgress = 100;
      }
    } else if (data.status === "BLOCKED") {
      newStatus = "BLOCKED";
    } else if (data.status === "IN_PROGRESS" || (newProgress > 0 && task.status === "PENDING")) {
      newStatus = "IN_PROGRESS";
    } else if (data.status && data.status !== "COMPLETED") {
      newStatus = data.status;
    }

    // Merge attachments if provided
    let updatedAttachments = Array.isArray(task.attachments) ? [...task.attachments] : [];
    if (Array.isArray(data.attachments) && data.attachments.length > 0) {
      updatedAttachments = [...updatedAttachments, ...data.attachments];
    } else if (data.attachment) {
      updatedAttachments.push(data.attachment);
    }

    return prisma.$transaction(async (tx) => {
      // 1. Create audit trail in task_progress_updates
      const updateEntry = await tx.taskProgressUpdate.create({
        data: {
          taskId,
          submittedById: engineerId,
          progressPercent: newProgress,
          previousPercent: task.progressPercent,
          status: newStatus,
          notes: data.completionNotes || data.notes || (newStatus === "UNDER_REVIEW" ? "Submitted for PM completion approval" : "Progress recorded on site"),
          delayReason: data.delayReason || null,
          issues: data.issues || null,
          photosAttached: Array.isArray(data.attachments) ? data.attachments.length : 0,
          attachments: data.attachments || [],
        },
      });

      // 2. Update task record
      const updateFields = {
        progressPercent: newProgress,
        status: newStatus,
        completionNotes: data.completionNotes !== undefined ? data.completionNotes : task.completionNotes,
        issues: data.issues !== undefined ? data.issues : task.issues,
        attachments: updatedAttachments,
      };

      if (newStatus === "UNDER_REVIEW") {
        updateFields.submittedForReviewAt = new Date();
      }

      if (newStatus === "IN_PROGRESS" && !task.actualStartDate) {
        updateFields.actualStartDate = new Date();
      }

      const updatedTask = await tx.task.update({
        where: { id: taskId },
        data: updateFields,
        include: {
          project: {
            select: {
              id: true,
              projectName: true,
              projectCode: true,
              projectManagerId: true,
            },
          },
          milestone: {
            select: { id: true, milestoneName: true },
          },
          parentTask: {
            select: { id: true, taskName: true },
          },
          reviewedBy: {
            select: { id: true, fullName: true },
          },
        },
      });

      // 3. Notify Project Manager if submitted for review, blocked, or issue reported
      const pmId = task.project?.projectManagerId;
      if (pmId) {
        try {
          if (newStatus === "UNDER_REVIEW") {
            await seNotificationRepository.createNotification({
              recipientUserId: pmId,
              recipientRole: "PROJECT_MANAGER",
              title: "Task Submitted for Approval",
              message: `Site Engineer submitted task "${task.taskName}" for Project "${task.project.projectName}" for completion review.`,
              type: "INFO",
              category: "TASK_REVIEW",
              link: `/project-manager/tasks`,
            });
          } else if (newStatus === "BLOCKED" || data.issues || data.delayReason) {
            await seNotificationRepository.createNotification({
              recipientUserId: pmId,
              recipientRole: "PROJECT_MANAGER",
              title: "Site Task Blocked / Issue Reported",
              message: `Task "${task.taskName}" on "${task.project.projectName}" was reported with issues: ${data.issues || data.delayReason || "Site roadblock"}`,
              type: "WARNING",
              category: "TASK_BLOCKED",
              link: `/project-manager/tasks`,
            });
          }
        } catch (notifErr) {
          console.warn("Notification error:", notifErr.message);
        }
      }

      return {
        updateEntry,
        task: updatedTask,
      };
    });
  },

  /**
   * Get progress update history for task
   */
  async getProgressHistory(taskId) {
    return prisma.taskProgressUpdate.findMany({
      where: { taskId },
      orderBy: { createdAt: "desc" },
      include: {
        submittedBy: {
          select: { id: true, fullName: true, email: true },
        },
      },
    });
  },

  /**
   * SE accepts an assigned activity
   */
  async acceptTask(taskId, engineerId) {
    const task = await this.findById(taskId, engineerId);
    if (!task) {
      const err = new Error("Activity not found or not assigned to you.");
      err.statusCode = 404;
      throw err;
    }

    return prisma.$transaction(async (tx) => {
      const updated = await tx.task.update({
        where: { id: taskId },
        data: {
          reviewDecision: "ACCEPTED",
        },
        include: {
          project: { select: { id: true, projectName: true, projectCode: true, projectManagerId: true } },
          milestone: { select: { id: true, milestoneName: true } },
        },
      });

      await tx.taskProgressUpdate.create({
        data: {
          taskId,
          submittedById: engineerId,
          progressPercent: task.progressPercent,
          previousPercent: task.progressPercent,
          status: task.status,
          notes: "Activity accepted by Site Engineer",
        },
      });

      return updated;
    });
  },

  /**
   * SE rejects an assigned activity with reason
   */
  async rejectTask(taskId, engineerId, { reason }) {
    if (!reason || !reason.trim()) {
      const err = new Error("A reason is required when rejecting an assigned activity.");
      err.statusCode = 400;
      throw err;
    }

    const task = await this.findById(taskId, engineerId);
    if (!task) {
      const err = new Error("Activity not found or not assigned to you.");
      err.statusCode = 404;
      throw err;
    }

    return prisma.$transaction(async (tx) => {
      const updated = await tx.task.update({
        where: { id: taskId },
        data: {
          reviewDecision: "REJECTED",
          reviewNotes: reason.trim(),
        },
        include: {
          project: { select: { id: true, projectName: true, projectCode: true, projectManagerId: true } },
          milestone: { select: { id: true, milestoneName: true } },
        },
      });

      await tx.taskProgressUpdate.create({
        data: {
          taskId,
          submittedById: engineerId,
          progressPercent: task.progressPercent,
          previousPercent: task.progressPercent,
          status: task.status,
          notes: `Activity rejected by Site Engineer. Reason: ${reason.trim()}`,
          delayReason: reason.trim(),
        },
      });

      const pmId = task.project?.projectManagerId;
      if (pmId) {
        try {
          await seNotificationRepository.createNotification({
            recipientUserId: pmId,
            recipientRole: "PROJECT_MANAGER",
            title: "Activity Assignment Rejected",
            message: `Site Engineer rejected activity "${task.taskName}" on "${task.project.projectName}". Reason: ${reason.trim()}`,
            type: "WARNING",
            category: "TASK_REJECTED",
            link: "/project-manager/schedule?tab=activities",
          });
        } catch (notifErr) {
          console.warn("Failed to notify PM of activity rejection:", notifErr.message);
        }
      }

      return updated;
    });
  },

  /**
   * SE starts an activity (records actual start date)
   */
  async startTask(taskId, engineerId) {
    const task = await this.findById(taskId, engineerId);
    if (!task) {
      const err = new Error("Activity not found or not assigned to you.");
      err.statusCode = 404;
      throw err;
    }

    return prisma.$transaction(async (tx) => {
      const now = new Date();
      const updated = await tx.task.update({
        where: { id: taskId },
        data: {
          status: "IN_PROGRESS",
          reviewDecision: "ACCEPTED",
          actualStartDate: task.actualStartDate || now,
        },
        include: {
          project: { select: { id: true, projectName: true, projectCode: true, projectManagerId: true } },
          milestone: { select: { id: true, milestoneName: true } },
        },
      });

      await tx.taskProgressUpdate.create({
        data: {
          taskId,
          submittedById: engineerId,
          progressPercent: task.progressPercent,
          previousPercent: task.progressPercent,
          status: "IN_PROGRESS",
          notes: "Activity started on site by Site Engineer",
        },
      });

      return updated;
    });
  },

  /**
   * SE resumes work on revision requested activity
   */
  async continueTask(taskId, engineerId) {
    const task = await this.findById(taskId, engineerId);
    if (!task) {
      const err = new Error("Activity not found or not assigned to you.");
      err.statusCode = 404;
      throw err;
    }

    return prisma.$transaction(async (tx) => {
      const updated = await tx.task.update({
        where: { id: taskId },
        data: {
          status: "IN_PROGRESS",
          reviewDecision: "ACCEPTED",
        },
        include: {
          project: { select: { id: true, projectName: true, projectCode: true, projectManagerId: true } },
          milestone: { select: { id: true, milestoneName: true } },
        },
      });

      await tx.taskProgressUpdate.create({
        data: {
          taskId,
          submittedById: engineerId,
          progressPercent: task.progressPercent,
          previousPercent: task.progressPercent,
          status: "IN_PROGRESS",
          notes: "Site Engineer acknowledged revision request and resumed activity work",
        },
      });

      return updated;
    });
  },
};
