import prisma from "../../config/prisma.js";
import { seActivityRepository } from "../../repositories/site-engineer/index.js";
import { seNotificationRepository } from "../../repositories/site-engineer/notificationRepository.js";
import { seProjectService } from "./projectService.js";

export const seActivityService = {
  /**
   * Get paginated daily site activities
   */
  async getActivities(engineerId, query) {
    return seActivityRepository.findActivities(engineerId, query);
  },

  /**
   * Get single activity by ID
   */
  async getActivityById(activityId, engineerId) {
    const activity = await seActivityRepository.findById(activityId);
    if (!activity) {
      const error = new Error("Daily site activity record not found.");
      error.statusCode = 404;
      throw error;
    }
    // Verify engineer has access to the project
    await seProjectService.ensureProjectAssigned(activity.projectId, engineerId);
    return activity;
  },

  /**
   * Record new daily site activity report
   */
  async createActivity(engineerId, data) {
    // 1. Verify project assignment
    await seProjectService.ensureProjectAssigned(data.projectId, engineerId);

    // 2. If activity linked, verify it belongs to this project and is assigned to this SE
    let linkedTask = null;
    if (data.taskId) {
      linkedTask = await prisma.task.findUnique({
        where: { id: data.taskId },
        include: { project: true },
      });

      if (!linkedTask) {
        const error = new Error("Selected activity not found.");
        error.statusCode = 404;
        throw error;
      }

      if (linkedTask.projectId !== data.projectId) {
        const error = new Error("Selected activity does not belong to the chosen project.");
        error.statusCode = 400;
        throw error;
      }

      if (linkedTask.assignedToId !== engineerId) {
        const error = new Error("You cannot submit reports for an activity assigned to another Site Engineer.");
        error.statusCode = 403;
        throw error;
      }
    }

    const isDraft = data.status === "DRAFT";
    const reportStatus = isDraft ? "DRAFT" : "SUBMITTED";
    const cumulativeProgress = data.progressAchieved !== undefined
      ? Math.max(0, Math.min(100, parseInt(data.progressAchieved, 10) || 0))
      : (linkedTask ? linkedTask.progressPercent : 0);

    const payload = {
      projectId: data.projectId,
      siteEngineerId: engineerId,
      taskId: data.taskId || null,
      scheduleActivityId: data.scheduleActivityId || null,
      activityDate: new Date(data.activityDate),
      activityDescription: data.activityDescription.trim(),
      workCompleted: data.workCompleted.trim(),
      progressAchieved: cumulativeProgress,
      laborCount: data.laborCount ? parseInt(data.laborCount, 10) : 0,
      equipmentUsed: data.equipmentUsed ? data.equipmentUsed.trim() : null,
      materialsUsed: data.materialsUsed ? data.materialsUsed.trim() : null,
      issues: data.issues ? data.issues.trim() : null,
      delayReason: data.delayReason ? data.delayReason.trim() : null,
      weatherConditions: data.weatherConditions ? data.weatherConditions.trim() : "Clear",
      safetyObservations: data.safetyObservations ? data.safetyObservations.trim() : "Normal operations, PPE observed",
      notes: data.notes ? data.notes.trim() : null,
      photos: Array.isArray(data.photos) ? data.photos : [],
      documents: Array.isArray(data.documents) ? data.documents : [],
      status: reportStatus,
    };

    return prisma.$transaction(async (tx) => {
      // 1. Create Daily Site Activity
      const created = await tx.dailySiteActivity.create({
        data: payload,
        include: {
          project: { select: { id: true, projectName: true, projectCode: true, projectManagerId: true } },
          siteEngineer: { select: { id: true, fullName: true, email: true } },
          task: { select: { id: true, taskName: true, status: true, progressPercent: true } },
        },
      });

      // 2. If submitted and linked to an activity, update cumulative progress
      if (!isDraft && data.taskId && linkedTask) {
        const taskUpdateData = {
          progressPercent: cumulativeProgress,
        };

        if (linkedTask.status === "PENDING") {
          taskUpdateData.status = "IN_PROGRESS";
          taskUpdateData.reviewDecision = "ACCEPTED";
          if (!linkedTask.actualStartDate) {
            taskUpdateData.actualStartDate = new Date();
          }
        }

        // Note: Do not automatically mark COMPLETED even if progress reaches 100%.
        // The SE must submit it for review and PM must approve completion.
        await tx.task.update({
          where: { id: data.taskId },
          data: taskUpdateData,
        });

        // 3. Create historical snapshot in task_progress_updates
        await tx.taskProgressUpdate.create({
          data: {
            taskId: data.taskId,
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

      // 4. Notify PM
      if (!isDraft) {
        const pmId = created.project?.projectManagerId;
        if (pmId) {
          try {
            const hasIssues = Boolean(payload.issues || payload.delayReason);
            await seNotificationRepository.createNotification({
              recipientUserId: pmId,
              recipientRole: "PROJECT_MANAGER",
              title: hasIssues ? "Site Issue / Delay in Daily Report" : "New Daily Site Activity Logged",
              message: `Site Engineer submitted daily report for "${created.project.projectName}": ${payload.activityDescription}`,
              type: hasIssues ? "WARNING" : "INFO",
              category: "DAILY_REPORT",
              link: `/project-manager/reports`,
            });
          } catch (notifErr) {
            console.warn("Daily report notification error:", notifErr.message);
          }
        }
      }

      return created;
    });
  },

  /**
   * Update daily site activity
   */
  async updateActivity(activityId, engineerId, data) {
    const existing = await seActivityRepository.findById(activityId);
    if (!existing) {
      const error = new Error("Daily site activity record not found.");
      error.statusCode = 404;
      throw error;
    }

    if (existing.siteEngineerId !== engineerId) {
      const error = new Error("You are not authorized to modify another engineer's activity record.");
      error.statusCode = 403;
      throw error;
    }

    const payload = {};
    if (data.activityDate !== undefined) payload.activityDate = new Date(data.activityDate);
    if (data.activityDescription !== undefined) payload.activityDescription = data.activityDescription.trim();
    if (data.workCompleted !== undefined) payload.workCompleted = data.workCompleted.trim();
    if (data.progressAchieved !== undefined) payload.progressAchieved = Math.max(0, Math.min(100, parseInt(data.progressAchieved, 10) || 0));
    if (data.laborCount !== undefined) payload.laborCount = parseInt(data.laborCount, 10) || 0;
    if (data.equipmentUsed !== undefined) payload.equipmentUsed = data.equipmentUsed;
    if (data.materialsUsed !== undefined) payload.materialsUsed = data.materialsUsed;
    if (data.issues !== undefined) payload.issues = data.issues;
    if (data.delayReason !== undefined) payload.delayReason = data.delayReason;
    if (data.weatherConditions !== undefined) payload.weatherConditions = data.weatherConditions;
    if (data.safetyObservations !== undefined) payload.safetyObservations = data.safetyObservations;
    if (data.notes !== undefined) payload.notes = data.notes;
    if (data.photos !== undefined) payload.photos = data.photos;
    if (data.documents !== undefined) payload.documents = data.documents;
    if (data.taskId !== undefined) payload.taskId = data.taskId || null;
    if (data.scheduleActivityId !== undefined) payload.scheduleActivityId = data.scheduleActivityId || null;
    if (data.status !== undefined) payload.status = data.status;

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
            data: {
              progressPercent: payload.progressAchieved,
            },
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

  /**
   * Get project schedule activities for SE form dropdown
   */
  async getScheduleActivities(projectId, engineerId) {
    await seProjectService.ensureProjectAssigned(projectId, engineerId);
    return seActivityRepository.findScheduleActivities(projectId);
  },

  /**
   * Get project assigned tasks for SE form dropdown
   */
  async getProjectTasks(projectId, engineerId) {
    await seProjectService.ensureProjectAssigned(projectId, engineerId);
    return seActivityRepository.findAssignedTasksForProject(projectId, engineerId);
  },
};
