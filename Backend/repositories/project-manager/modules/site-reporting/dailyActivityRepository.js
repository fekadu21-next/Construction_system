import prisma from "../../../../config/prisma.js";
import { seNotificationRepository } from "../../../site-engineer/modules/notifications/notificationRepository.js";

export const pmDailyActivityRepository = {
  /**
   * Find paginated daily activities for projects managed by this PM
   */
  async findDailyActivities(managerId, { projectId, status, siteEngineerId, dateFrom, dateTo, search, page = 1, limit = 50 }) {
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 50));
    const skip = (pageNum - 1) * limitNum;

    // PM project scope
    const where = {
      project: {
        archivedAt: null,
        ...(managerId ? { projectManagerId: managerId } : {}),
      },
    };

    if (projectId && projectId !== "ALL") {
      where.projectId = projectId;
    }

    if (status && status !== "ALL") {
      where.status = status;
    }

    if (siteEngineerId && siteEngineerId !== "ALL") {
      where.siteEngineerId = siteEngineerId;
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
   * Find single daily activity by ID
   */
  async findById(activityId, managerId) {
    const activity = await prisma.dailySiteActivity.findUnique({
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

    if (!activity) {
      const err = new Error("Daily site activity not found.");
      err.statusCode = 404;
      throw err;
    }

    if (managerId && activity.project.projectManagerId && activity.project.projectManagerId !== managerId) {
      const err = new Error("Unauthorized to access reports for this project.");
      err.statusCode = 403;
      throw err;
    }

    return activity;
  },

  /**
   * PM review of daily site activity report
   */
  async reviewDailyActivity(activityId, managerId, { decision, reviewerNotes }) {
    if (!decision || !["APPROVED", "FLAGGED", "REVISION_REQUESTED"].includes(decision)) {
      const err = new Error("Review decision must be 'APPROVED', 'FLAGGED', or 'REVISION_REQUESTED'.");
      err.statusCode = 400;
      throw err;
    }

    const activity = await this.findById(activityId, managerId);
    const now = new Date();
    const newStatus = decision;

    return prisma.$transaction(async (tx) => {
      // 1. Update daily activity review status
      const updatedActivity = await tx.dailySiteActivity.update({
        where: { id: activityId },
        data: {
          status: newStatus,
          reviewedById: managerId,
          reviewedAt: now,
          reviewerNotes: reviewerNotes ? reviewerNotes.trim() : null,
        },
        include: {
          project: {
            select: { id: true, projectName: true, projectCode: true },
          },
          siteEngineer: {
            select: { id: true, fullName: true, email: true },
          },
          task: {
            select: { id: true, taskName: true, status: true, progressPercent: true, milestoneId: true },
          },
          scheduleActivity: {
            select: { id: true, taskName: true, status: true, progressPercent: true },
          },
          reviewedBy: {
            select: { id: true, fullName: true, email: true },
          },
        },
      });

      // 2. If approved and linked to a task with progress achieved, update verified task progress
      if (decision === "APPROVED" && activity.taskId && activity.progressAchieved > 0) {
        const targetTask = await tx.task.findUnique({ where: { id: activity.taskId } });
        if (targetTask) {
          const verifiedProgress = Math.min(100, Math.max(targetTask.progressPercent, activity.progressAchieved));
          const isComplete = verifiedProgress >= 100;

          await tx.task.update({
            where: { id: activity.taskId },
            data: {
              progressPercent: verifiedProgress,
              status: isComplete ? "COMPLETED" : "IN_PROGRESS",
              completedAt: isComplete ? (targetTask.completedAt || now) : null,
              actualEndDate: isComplete ? now : null,
              reviewedById: managerId,
              reviewedAt: now,
              reviewDecision: "APPROVED",
              reviewNotes: reviewerNotes || "Progress validated via approved Daily Site Activity report",
            },
          });

          // Also record progress update audit entry
          await tx.taskProgressUpdate.create({
            data: {
              taskId: activity.taskId,
              submittedById: managerId,
              progressPercent: verifiedProgress,
              previousPercent: targetTask.progressPercent,
              status: isComplete ? "COMPLETED" : "IN_PROGRESS",
              notes: `[PM Approved Daily Log] ${reviewerNotes || "Execution progress validated and recorded"}`,
              photosAttached: Array.isArray(activity.photos) ? activity.photos.length : 0,
            },
          });

          // Recalculate milestone progress if task belongs to a milestone
          if (targetTask.milestoneId) {
            const milestoneTasks = await tx.task.findMany({
              where: { milestoneId: targetTask.milestoneId },
            });
            if (milestoneTasks.length > 0) {
              const totalProgress = milestoneTasks.reduce(
                (sum, t) => sum + (t.id === targetTask.id ? verifiedProgress : (t.progressPercent || 0)),
                0
              );
              const avg = Math.round(totalProgress / milestoneTasks.length);
              await tx.milestone.update({
                where: { id: targetTask.milestoneId },
                data: {
                  progressPercent: avg,
                  status: avg >= 100 ? "COMPLETED" : avg > 0 ? "IN_PROGRESS" : "UPCOMING",
                  actualCompletionDate: avg >= 100 ? now : null,
                },
              });
            }
          }
        }
      }

      // 3. Notify Site Engineer with feedback
      if (activity.siteEngineerId) {
        try {
          const isAppr = decision === "APPROVED";
          await seNotificationRepository.createNotification({
            recipientUserId: activity.siteEngineerId,
            recipientRole: "SITE_ENGINEER",
            title: isAppr ? "Daily Report Approved" : "Daily Report Feedback / Revision Requested",
            message: `Project Manager ${isAppr ? "approved" : "reviewed"} your daily report on "${activity.project.projectName}": ${
              reviewerNotes || (isAppr ? "Site execution verified." : "Please check PM feedback.")
            }`,
            type: isAppr ? "SUCCESS" : "WARNING",
            category: "DAILY_REPORT",
            link: `/site-engineer/activities`,
          });
        } catch (notifErr) {
          console.warn("Review notification error:", notifErr.message);
        }
      }

      return updatedActivity;
    });
  },
};
