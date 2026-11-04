import { pmScheduleRepository } from "../../repositories/project-manager/index.js";

export const pmScheduleService = {
  async getProjectSchedule(projectId, managerId) {
    if (!projectId) {
      const error = new Error("Project ID is required.");
      error.statusCode = 400;
      throw error;
    }
    return pmScheduleRepository.getProjectSchedule(projectId, managerId);
  },

  async getActivities(projectId, managerId, query) {
    if (!projectId) {
      const error = new Error("Project ID is required.");
      error.statusCode = 400;
      throw error;
    }
    return pmScheduleRepository.getActivities(projectId, managerId, query);
  },

  async findActivityById(activityId) {
    if (!activityId) {
      const error = new Error("Activity ID is required.");
      error.statusCode = 400;
      throw error;
    }
    return pmScheduleRepository.findActivityById(activityId);
  },

  async createActivity(projectId, data, creatorId) {
    if (!projectId) {
      const error = new Error("Project ID is required.");
      error.statusCode = 400;
      throw error;
    }
    const name = data.taskName || data.name || data.title;
    if (!name || !name.trim()) {
      const error = new Error("Activity title/name is required.");
      error.statusCode = 400;
      throw error;
    }
    return pmScheduleRepository.createActivity(
      projectId,
      { ...data, taskName: name.trim() },
      creatorId
    );
  },

  async updateActivity(activityId, data) {
    if (!activityId) {
      const error = new Error("Activity ID is required.");
      error.statusCode = 400;
      throw error;
    }
    return pmScheduleRepository.updateActivity(activityId, data);
  },

  async deleteActivity(activityId) {
    if (!activityId) {
      const error = new Error("Activity ID is required.");
      error.statusCode = 400;
      throw error;
    }
    return pmScheduleRepository.deleteActivity(activityId);
  },

  async addDependency(predecessorId, successorId, dependencyType, lagDays) {
    if (!predecessorId || !successorId) {
      const error = new Error("Both predecessor and successor activity IDs are required.");
      error.statusCode = 400;
      throw error;
    }
    return pmScheduleRepository.addDependency(predecessorId, successorId, dependencyType, lagDays);
  },

  async removeDependency(dependencyId) {
    if (!dependencyId) {
      const error = new Error("Dependency ID is required.");
      error.statusCode = 400;
      throw error;
    }
    return pmScheduleRepository.removeDependency(dependencyId);
  },

  async recordProgressUpdate(activityId, data, submittedById) {
    if (!activityId) {
      const error = new Error("Activity ID is required.");
      error.statusCode = 400;
      throw error;
    }
    if (data.progressPercent === undefined && !data.status && !data.notes) {
      const error = new Error("Progress percentage, status, or notes are required.");
      error.statusCode = 400;
      throw error;
    }
    return pmScheduleRepository.recordProgressUpdate(activityId, data, submittedById);
  },

  async getProgressHistory(activityId) {
    if (!activityId) {
      const error = new Error("Activity ID is required.");
      error.statusCode = 400;
      throw error;
    }
    return pmScheduleRepository.getProgressHistory(activityId);
  },

  async getMilestones(projectId, managerId, query) {
    if (!projectId) {
      const error = new Error("Project ID is required.");
      error.statusCode = 400;
      throw error;
    }
    return pmScheduleRepository.getMilestones(projectId, managerId, query);
  },

  async createMilestone(projectId, data, creatorId) {
    if (!projectId) {
      const error = new Error("Project ID is required.");
      error.statusCode = 400;
      throw error;
    }
    const name = data.milestoneName || data.name || data.title;
    if (!name || !name.trim()) {
      const error = new Error("Milestone title/name is required.");
      error.statusCode = 400;
      throw error;
    }
    const targetDate = data.dueDate || data.targetDate;
    if (!targetDate) {
      const error = new Error("Target date is required for milestones.");
      error.statusCode = 400;
      throw error;
    }
    return pmScheduleRepository.createMilestone(
      projectId,
      {
        ...data,
        milestoneName: name.trim(),
        name: name.trim(),
        dueDate: targetDate,
        targetDate: targetDate,
      },
      creatorId
    );
  },

  async updateMilestone(milestoneId, data) {
    if (!milestoneId) {
      const error = new Error("Milestone ID is required.");
      error.statusCode = 400;
      throw error;
    }
    return pmScheduleRepository.updateMilestone(milestoneId, data);
  },

  async deleteMilestone(milestoneId) {
    if (!milestoneId) {
      const error = new Error("Milestone ID is required.");
      error.statusCode = 400;
      throw error;
    }
    return pmScheduleRepository.deleteMilestone(milestoneId);
  },

  async reportMilestoneCompletion(milestoneId, data, reporterId) {
    if (!milestoneId) {
      const error = new Error("Milestone ID is required.");
      error.statusCode = 400;
      throw error;
    }
    return pmScheduleRepository.reportMilestoneCompletion(milestoneId, data, reporterId);
  },

  async verifyMilestone(milestoneId, data, verifierId) {
    if (!milestoneId) {
      const error = new Error("Milestone ID is required.");
      error.statusCode = 400;
      throw error;
    }
    if (!data.decision || !["VERIFIED", "REJECTED"].includes(data.decision)) {
      const error = new Error("Verification decision must be 'VERIFIED' or 'REJECTED'.");
      error.statusCode = 400;
      throw error;
    }
    return pmScheduleRepository.verifyMilestone(milestoneId, data, verifierId);
  },

  async getCalendarEvents(projectId, managerId, query) {
    if (!projectId) {
      const error = new Error("Project ID is required.");
      error.statusCode = 400;
      throw error;
    }
    return pmScheduleRepository.getCalendarEvents(projectId, managerId, query);
  },

  async getScheduleMonitoring(projectId, managerId) {
    if (!projectId) {
      const error = new Error("Project ID is required.");
      error.statusCode = 400;
      throw error;
    }
    return pmScheduleRepository.getScheduleMonitoring(projectId, managerId);
  },
};

