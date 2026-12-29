import { notificationService } from "../../services/notificationService.js";

const SE_ROLE = "SITE_ENGINEER";

export const seNotificationController = {
  async getNotifications(req, res, next) {
    try {
      const { limit, page, isRead, category, type, search, projectId, location, ownership, section, unreadOnly } =
        req.query;
      const result = await notificationService.getNotifications({
        role: SE_ROLE,
        userId: req.userId,
        limit,
        page,
        isRead: unreadOnly === "true" && (isRead === undefined || isRead === "") ? "false" : isRead,
        category,
        type,
        search,
        projectId,
        location,
        ownership,
        section,
      });
      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  },

  async markAsRead(req, res, next) {
    try {
      await notificationService.markAsRead(req.params.notificationId, {
        role: SE_ROLE,
        userId: req.userId,
      });
      res.json({
        success: true,
        message: "Notification marked as read.",
      });
    } catch (error) {
      next(error);
    }
  },

  async markAllAsRead(req, res, next) {
    try {
      await notificationService.markAllAsRead({ role: SE_ROLE, userId: req.userId });
      res.json({
        success: true,
        message: "All notifications marked as read.",
      });
    } catch (error) {
      next(error);
    }
  },
};
