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
  validateUpdateProgressReport,
} from "../../validations/site-engineer/index.js";

const router = express.Router();

// Role-based access control: Authenticated Site Engineer only
router.use(authenticate);
router.use(authorize(USER_ROLES.SITE_ENGINEER));

// 1. Dashboard Overview
router.get("/dashboard", seDashboardController.getDashboard);

// 2. Assigned Projects
router.get("/projects", seProjectController.getProjects);
router.get("/projects/milestones", seProjectController.getProjectMilestones);
router.get("/projects/:projectId", seProjectController.getProjectById);
router.get("/projects/:projectId/schedule", seScheduleController.getProjectSchedule);
router.get("/projects/:projectId/workers", seAttendanceController.getProjectWorkers);
router.get("/workforce/assigned", seAttendanceController.getActivityAssignedWorkers);
router.get("/workforce/attendance", seAttendanceController.getActivityAssignedAttendance);
router.get("/workforce/plan-options", seAttendanceController.getWorkforcePlanOptions);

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
router.post(
  "/activities/:activityId/clarifications",
  validateClarificationRequest,
  seScheduleController.requestClarification
);
router.patch(
  "/activities/:activityId/clarifications/:clarificationId/resolve",
  seScheduleController.resolveClarification
);
router.patch(
  "/activities/:activityId/clarifications/:clarificationId/reopen",
  seScheduleController.reopenClarification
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
router.patch("/activity-material-requests/:requestId", seMaterialWorkflowController.updateRequest);
router.patch("/activity-material-requests/:requestId/cancel", seMaterialWorkflowController.cancelRequest);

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
router.post("/work-logs/:logId/submit", seScheduleController.submitWorkLog);
router.delete("/work-logs/:logId", seScheduleController.deleteWorkLog);
router.get("/work-reports", seScheduleController.getReports);
router.post("/period-notes", validatePeriodNote, seScheduleController.savePeriodNote);

// 6. Worker Attendance
router.get("/attendance", seAttendanceController.getAttendance);
router.post("/attendance", validateRecordAttendance, seAttendanceController.recordAttendance);
router.patch("/attendance/:attendanceId", validateUpdateAttendance, seAttendanceController.updateAttendance);

// 6c. Project equipment status and usage history
router.get("/equipment", seEquipmentController.getWorkspace);
router.post("/equipment/requests", seEquipmentController.createEquipmentRequest);
router.get("/equipment/requests", seEquipmentController.listMyEquipmentRequests);
router.patch("/equipment/requests/:requestId/cancel", seEquipmentController.cancelEquipmentRequest);
router.patch("/equipment/requests/:requestId", seEquipmentController.updateEquipmentRequest);
router.post("/equipment/requests/:requestId/receive", seEquipmentController.receiveEquipmentRequest);
router.patch("/equipment/allocations/:allocationId/return", seEquipmentController.returnEquipment);
router.patch("/equipment/:equipmentId/status", seEquipmentController.updateStatus);
router.get("/equipment/:equipmentId/details", seEquipmentController.getEquipmentDetails);
router.post("/equipment/usage-logs", seEquipmentController.createUsageLog);
router.get("/equipment/usage-logs", seEquipmentController.listUsageLogs);

// 7. Weekly / Monthly progress reports
router.get("/progress-reports", seProgressReportController.getProgressReports);
router.get("/progress-reports/preview", seProgressReportController.previewProgressReport);
router.post(
  "/progress-reports",
  validateCreateProgressReport,
  seProgressReportController.submitProgressReport
);
router.get("/progress-reports/:reportId", seProgressReportController.getProgressReportById);
router.patch(
  "/progress-reports/:reportId",
  validateUpdateProgressReport,
  seProgressReportController.updateProgressReport
);
router.post("/progress-reports/:reportId/submit", seProgressReportController.submitExistingProgressReport);
router.delete("/progress-reports/:reportId", seProgressReportController.deleteProgressReport);

// 8. Notifications
router.get("/notifications", seNotificationController.getNotifications);
router.patch("/notifications/mark-all-read", seNotificationController.markAllAsRead);
router.patch("/notifications/:notificationId/read", seNotificationController.markAsRead);

export default router;
