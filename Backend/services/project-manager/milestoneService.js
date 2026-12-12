import { pmActivityService } from "./activityService.js";

export const pmMilestoneService = {
  async getProjectMilestones(projectId, managerId) {
    return pmActivityService.getScheduleMilestones(managerId, { projectId });
  },

  async getScheduleMilestones(managerId, query) {
    return pmActivityService.getScheduleMilestones(managerId, query);
  },

  async createMilestone(managerId, payload) {
    return pmActivityService.createMilestone(managerId, payload);
  },

  async updateMilestone(milestoneId, data, managerId) {
    return pmActivityService.updateMilestone(managerId, milestoneId, data);
  },

  async deleteMilestone(milestoneId, managerId) {
    return pmActivityService.deleteMilestone(managerId, milestoneId);
  },
};
