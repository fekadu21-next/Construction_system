import express from "express";
import {
  seDashboardController,
  seProjectController,
  seAttendanceController,
  seActivityController,
  seNotificationController,
} from "../../../controllers/site-engineer/index.js";

const router = express.Router();

router.get("/dashboard", seDashboardController.getDashboard);

router.get("/projects", seProjectController.getProjects);
router.get("/projects/:projectId", seProjectController.getProjectById);
router.get("/projects/:projectId/workers", seAttendanceController.getProjectWorkers);
router.get("/projects/:projectId/schedule-activities", seActivityController.getScheduleActivities);
router.get("/projects/:projectId/tasks", seActivityController.getProjectTasks);

router.get("/notifications", seNotificationController.getNotifications);
router.patch("/notifications/mark-all-read", seNotificationController.markAllAsRead);
router.patch("/notifications/:notificationId/read", seNotificationController.markAsRead);

export default router;