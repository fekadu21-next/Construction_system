import express from "express";
import {
  seDashboardController,
  seProjectController,
  seTaskController,
  seScheduleController,
  seAttendanceController,
  seProgressReportController,
  seMaterialWorkflowController,
  seResourceRequestController,
  seNotificationController,
  seWorkforceController,
  seEquipmentController,
} from "../../controllers/site-engineer/index.js";
import { authenticate, authorize } from "../../middlewares/authMiddleware.js";
import { USER_ROLES } from "../../constants/roles.js";
import {
  validateTaskProgressUpdate,
  validateRecordAttendance,
  validateUpdateAttendance,
  validateCreateProgressReport,
  validateClarificationRequest,
  validateBlockerReason,
  validateCreateWorkLog,
  validateUpdateWorkLog,
  validatePeriodNote,
} from "../../validations/site-engineer/index.js";

const router = express.Router();

// Role-based access control: Authenticated Site Engineer only
router.use(authenticate);
router.use(authorize(USER_ROLES.SITE_ENGINEER));

// 1. Dashboard Overview
router.get("/dashboard", seDashboardController.getDashboard);

// 2. Assigned Projects
router.get("/projects", seProjectController.getProjects);
router.get("/projects/:projectId", seProjectController.getProjectById);
router.get("/projects/:projectId/schedule", seScheduleController.getProjectSchedule);
router.get("/projects/:projectId/workers", seAttendanceController.getProjectWorkers);

// 3. Assigned Tasks (legacy)
router.get("/tasks", seTaskController.getTasks);
router.get("/tasks/:taskId", seTaskController.getTaskById);
router.patch("/tasks/:taskId/progress", validateTaskProgressUpdate, seTaskController.updateProgress);

// 4. Activity schedule workflow
router.get("/site-diary", seScheduleController.getSiteDiary);
router.get("/activities", seScheduleController.getMyActivities);
router.get("/activities/:activityId", seScheduleController.getActivityById);
router.patch("/activities/:activityId/accept", seScheduleController.acceptActivity);
router.patch(
  "/activities/:activityId/clarification",
  validateClarificationRequest,
  seScheduleController.requestClarification
);
router.patch("/activities/:activityId/start", seScheduleController.startActivity);
router.patch(
  "/activities/:activityId/blocker",
  validateBlockerReason,
  seScheduleController.reportBlocker
);
router.patch("/activities/:activityId/submit-review", seScheduleController.submitForReview);
router.post(
  "/activities/:activityId/work-logs",
  validateCreateWorkLog,
  seScheduleController.createWorkLog
);

// 4b. Activity materials (allocations, additional requests, usage recording)
router.get("/activities/:activityId/materials", seMaterialWorkflowController.getActivityMaterials);
router.post("/activities/:activityId/material-request", seMaterialWorkflowController.submitAdditionalRequest);
router.post("/activities/:activityId/material-usage", seMaterialWorkflowController.recordUsage);

router.get("/activity-material-requests", seMaterialWorkflowController.listActivityRequests);

// 4d. Unified resource requests (material, workforce, equipment)
router.get("/resource-requests", seResourceRequestController.listAll);
router.get("/activities/:activityId/resource-options", seResourceRequestController.getOptions);
router.get("/activities/:activityId/resource-requests", seResourceRequestController.list);
router.post("/activities/:activityId/resource-requests", seResourceRequestController.create);

// 4c. Deliveries - Site Engineer confirms what actually arrived
router.get("/material-deliveries", seMaterialWorkflowController.getDeliveries);
router.post("/material-deliveries/:deliveryId/confirm", seMaterialWorkflowController.confirmDelivery);

// 5. Daily work logs & reports
router.get("/work-logs", seScheduleController.getMyWorkLogs);
router.patch("/work-logs/:logId", validateUpdateWorkLog, seScheduleController.updateWorkLog);
router.delete("/work-logs/:logId", seScheduleController.deleteWorkLog);
router.get("/work-reports", seScheduleController.getReports);
router.post("/period-notes", validatePeriodNote, seScheduleController.savePeriodNote);

// 6. Worker Attendance
router.get("/attendance", seAttendanceController.getAttendance);
router.post("/attendance", validateRecordAttendance, seAttendanceController.recordAttendance);
router.patch("/attendance/:attendanceId", validateUpdateAttendance, seAttendanceController.updateAttendance);

// 6b. Workforce registration for Project Manager approval
router.get("/workforce", seWorkforceController.getWorkspace);
router.post("/workforce/registrations", seWorkforceController.register);

// 6c. Project equipment status and usage history
router.get("/equipment", seEquipmentController.getWorkspace);
router.post("/equipment/requests", seEquipmentController.createEquipmentRequest);
router.get("/equipment/requests", seEquipmentController.listMyEquipmentRequests);
router.patch("/equipment/requests/:requestId/cancel", seEquipmentController.cancelEquipmentRequest);
router.patch("/equipment/:equipmentId/status", seEquipmentController.updateStatus);

// 7. Progress Reports (legacy)
router.get("/progress-reports", seProgressReportController.getProgressReports);
router.post("/progress-reports", validateCreateProgressReport, seProgressReportController.submitProgressReport);
router.get("/progress-reports/:reportId", seProgressReportController.getProgressReportById);

// 8. Notifications
router.get("/notifications", seNotificationController.getNotifications);
router.patch("/notifications/mark-all-read", seNotificationController.markAllAsRead);
router.patch("/notifications/:notificationId/read", seNotificationController.markAsRead);

export default router;
