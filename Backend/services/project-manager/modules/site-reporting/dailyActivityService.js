import { pmDailyActivityRepository } from "../../../../repositories/project-manager/modules/site-reporting/dailyActivityRepository.js";

export const pmDailyActivityService = {
  async getDailyActivities(managerId, query) {
    return pmDailyActivityRepository.findDailyActivities(managerId, query);
  },

  async getDailyActivityById(activityId, managerId) {
    return pmDailyActivityRepository.findById(activityId, managerId);
  },

  async reviewDailyActivity(activityId, managerId, reviewData) {
    return pmDailyActivityRepository.reviewDailyActivity(activityId, managerId, reviewData);
  },
};
