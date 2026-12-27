import { notificationService } from "../services/notificationService.js";

function sendError(res, error, fallbackMessage) {
  const statusCode = error.statusCode || error.status || 500;
  if (statusCode >= 500) {
    console.error(fallbackMessage, error);
  }
  return res.status(statusCode).json({
    success: false,
    message: statusCode >= 500 ? fallbackMessage : error.message,
  });
}

export const notificationController = {
  async getNotifications(req, res, next) {
    try {
      const { limit, page, isRead, category, type, search, projectId, location, ownership, section } = req.query;
      const data = await notificationService.getNotifications({
        role: req.userRole,
        userId: req.userId,
        limit,
        page,
        isRead,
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
        data,
      });
    } catch (error) {
      return sendError(res, error, "Unable to fetch notifications");
    }
  },

  async markAsRead(req, res, next) {
    try {
      const { id } = req.params;
      const updated = await notificationService.markAsRead(id, {
        role: req.userRole,
        userId: req.userId,
      });

      res.json({
        success: true,
        data: updated,
      });
    } catch (error) {
      return sendError(res, error, "Unable to update notification status");
    }
  },

  async dismissNotification(req, res, next) {
    try {
      const { id } = req.params;
      const updated = await notificationService.dismissNotification(id, {
        role: req.userRole,
        userId: req.userId,
      });

      res.json({
        success: true,
        data: updated,
        message: "Notification dismissed",
      });
    } catch (error) {
      return sendError(res, error, "Unable to dismiss notification");
    }
  },

  async markAllAsRead(req, res, next) {
    try {
      const result = await notificationService.markAllAsRead({
        role: req.userRole,
        userId: req.userId,
      });

      res.json({
        success: true,
        data: result,
        message: "All notifications marked as read",
      });
    } catch (error) {
      return sendError(res, error, "Unable to mark all notifications as read");
    }
  },

  subscribeStream(req, res, next) {
    try {
      const userRole = req.userRole;
      const userId = req.userId;
      notificationService.handleSSE(req, res, userRole, userId);
    } catch (error) {
      console.error("SSE stream error:", error);
      res.status(500).end();
    }
  },
};
