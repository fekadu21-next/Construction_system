import { pmDailyActivityService } from "../../../../services/project-manager/modules/site-reporting/dailyActivityService.js";

export const pmDailyActivityController = {
  async getDailyActivities(req, res, next) {
    try {
      const result = await pmDailyActivityService.getDailyActivities(req.userId, req.query);
      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  },

  async getDailyActivityById(req, res, next) {
    try {
      const activity = await pmDailyActivityService.getDailyActivityById(req.params.activityId, req.userId);
      res.json({
        success: true,
        data: activity,
      });
    } catch (error) {
      next(error);
    }
  },

  async reviewDailyActivity(req, res, next) {
    try {
      const updated = await pmDailyActivityService.reviewDailyActivity(
        req.params.activityId,
        req.userId,
        req.body
      );
      res.json({
        success: true,
        message: "Daily site activity reviewed successfully.",
        data: updated,
      });
    } catch (error) {
      next(error);
    }
  },
};
