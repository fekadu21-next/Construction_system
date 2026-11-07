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

    const isDraft = data.status === "DRAFT";
    const reportStatus = isDraft ? "DRAFT" : "SUBMITTED";

    const payload = {
      projectId: data.projectId,
      siteEngineerId: engineerId,
      taskId: data.taskId || null,
      scheduleActivityId: data.scheduleActivityId || null,
      activityDate: new Date(data.activityDate),
      activityDescription: data.activityDescription.trim(),
      workCompleted: data.workCompleted.trim(),
      progressAchieved: data.progressAchieved !== undefined ? Math.max(0, Math.min(100, parseInt(data.progressAchieved, 10) || 0)) : 0,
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

    const created = await seActivityRepository.create(payload);

    // If submitted, integrate with task progress history and notify Project Manager
    if (!isDraft) {
      // Connect to task progress history if linked to task without blindly overwriting planned dates
      if (data.taskId) {
        try {
          const task = await prisma.task.findUnique({ where: { id: data.taskId } });
          if (task) {
            await prisma.taskProgressUpdate.create({
              data: {
                taskId: data.taskId,
                submittedById: engineerId,
                progressPercent: payload.progressAchieved > 0 ? payload.progressAchieved : task.progressPercent,
                previousPercent: task.progressPercent,
                status: task.status,
                notes: `[Daily Activity Log] ${payload.activityDescription}: ${payload.workCompleted}`,
                delayReason: payload.delayReason || null,
                issues: payload.issues || null,
                photosAttached: (payload.photos || []).length,
                attachments: [...(payload.photos || []), ...(payload.documents || [])],
              },
            });
          }
        } catch (linkErr) {
          console.warn("Task progress update link from daily activity error:", linkErr.message);
        }
      }

      // Notify PM
      try {
        const project = await prisma.project.findUnique({
          where: { id: data.projectId },
          select: { projectName: true, projectManagerId: true },
        });

        if (project?.projectManagerId) {
          const hasIssues = Boolean(payload.issues || payload.delayReason);
          await seNotificationRepository.createNotification({
            recipientUserId: project.projectManagerId,
            recipientRole: "PROJECT_MANAGER",
            title: hasIssues ? "Site Issue / Delay in Daily Report" : "New Daily Site Activity Logged",
            message: `Site Engineer submitted daily report for "${project.projectName}": ${payload.activityDescription}`,
            type: hasIssues ? "WARNING" : "INFO",
            category: "DAILY_REPORT",
            link: `/project-manager/reports`,
          });
        }
      } catch (notifErr) {
        console.warn("Daily report notification error:", notifErr.message);
      }
    }

    return created;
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

    return seActivityRepository.update(activityId, payload);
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
