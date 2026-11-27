import express from "express";
import {
  seDashboardController,
  seProjectController,
  seTaskController,
  seActivityController,
  seAttendanceController,
  seProgressReportController,
  seMaterialRequestController,
  seMaterialTrackingController,
  seEquipmentController,
  seNotificationController,
  seOperationsHandoverController,
} from "../../controllers/site-engineer/index.js";
import { authenticate, authorize } from "../../middlewares/authMiddleware.js";
import { USER_ROLES } from "../../constants/roles.js";
import {
  validateTaskProgressUpdate,
  validateCreateActivity,
  validateUpdateActivity,
  validateRecordAttendance,
  validateUpdateAttendance,
  validateCreateProgressReport,
  validateCreateMaterialRequest,
  validateUpdateMaterialRequest,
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
router.get("/projects/:projectId/workers", seAttendanceController.getProjectWorkers);
router.get("/projects/:projectId/schedule-activities", seActivityController.getScheduleActivities);
router.get("/projects/:projectId/tasks", seActivityController.getProjectTasks);

// 3. Assigned Tasks
router.get("/tasks", seTaskController.getTasks);
router.get("/tasks/:taskId", seTaskController.getTaskById);
router.patch("/tasks/:taskId/progress", validateTaskProgressUpdate, seTaskController.updateProgress);
router.patch("/tasks/:taskId/accept", seTaskController.acceptTask);
router.patch("/tasks/:taskId/reject", seTaskController.rejectTask);
router.patch("/tasks/:taskId/start", seTaskController.startTask);
router.patch("/tasks/:taskId/continue", seTaskController.continueTask);
router.get("/tasks/:taskId/progress", seTaskController.getProgressHistory);
router.get("/tasks/:taskId/history", seTaskController.getProgressHistory);

// Milestone completion reporting by Site Engineer
router.post("/milestones/:milestoneId/report-completion", seTaskController.reportMilestoneCompletion);

// 4. Daily Site Activities
router.get("/activities", seActivityController.getActivities);
router.post("/activities", validateCreateActivity, seActivityController.createActivity);
router.get("/activities/:activityId", seActivityController.getActivityById);
router.patch("/activities/:activityId", validateUpdateActivity, seActivityController.updateActivity);

// 5. Worker Attendance
router.get("/attendance", seAttendanceController.getAttendance);
router.post("/attendance", validateRecordAttendance, seAttendanceController.recordAttendance);
router.patch("/attendance/:attendanceId", validateUpdateAttendance, seAttendanceController.updateAttendance);

// 6. Progress Reports
router.get("/progress-reports", seProgressReportController.getProgressReports);
router.get("/progress-reports/summary", seProgressReportController.getReportSummary);
router.post("/progress-reports", validateCreateProgressReport, seProgressReportController.submitProgressReport);
router.get("/progress-reports/:reportId", seProgressReportController.getProgressReportById);

// 7. Material Requests
router.get("/material-requests", seMaterialRequestController.getMaterialRequests);
router.post("/material-requests", validateCreateMaterialRequest, seMaterialRequestController.submitMaterialRequest);
router.get("/material-requests/:requestId", seMaterialRequestController.getMaterialRequestById);
router.put("/material-requests/:requestId", validateUpdateMaterialRequest, seMaterialRequestController.updateMaterialRequest);
router.patch("/material-requests/:requestId/cancel", seMaterialRequestController.cancelMaterialRequest);

// 8. Material Tracking & Inventory
router.get("/material-tracking", seMaterialTrackingController.getInventory);
router.get("/material-tracking/deliveries", seMaterialTrackingController.getDeliveries);
router.post("/material-tracking/deliveries/:deliveryId/confirm", seMaterialTrackingController.confirmDelivery);
router.get("/material-tracking/consumptions", seMaterialTrackingController.getConsumptions);
router.post("/material-tracking/consumptions", seMaterialTrackingController.recordConsumption);
router.get("/material-tracking/transactions", seMaterialTrackingController.getTransactions);

// 9. Equipment Management (Unified: Inventory, Requests, Usage & Maintenance)
router.get("/equipment", seEquipmentController.getEquipmentOverview);
router.get("/equipment/requests", seEquipmentController.getEquipmentRequests);
router.post("/equipment/requests", seEquipmentController.createEquipmentRequest);
router.put("/equipment/requests/:requestId", seEquipmentController.updateEquipmentRequest);
router.patch("/equipment/requests/:requestId/cancel", seEquipmentController.cancelEquipmentRequest);
router.post("/equipment/:equipmentId/confirm-arrival", seEquipmentController.confirmEquipmentArrival);
router.post("/equipment/:equipmentId/usage", seEquipmentController.recordUsageLog);
router.post("/equipment/:equipmentId/maintenance", seEquipmentController.reportMaintenanceBreakdown);
router.post("/equipment/:equipmentId/confirm-return", seEquipmentController.confirmReturn);
router.get("/equipment/usage-history", seEquipmentController.getUsageHistory);
router.get("/equipment/:equipmentId", seEquipmentController.getEquipmentDetails);

// 10. Notifications
router.get("/notifications", seNotificationController.getNotifications);
router.patch("/notifications/mark-all-read", seNotificationController.markAllAsRead);
router.patch("/notifications/:notificationId/read", seNotificationController.markAsRead);

// 11. Phase 4 & 6: Generated Weekly/Monthly Reports, Quality & Safety, Project Handover
router.post("/reports/generate", seOperationsHandoverController.generateReport);
router.get("/quality-safety/:projectId", seOperationsHandoverController.getQualityAndSafety);
router.post("/quality-safety/:projectId/inspections", seOperationsHandoverController.createInspection);
router.post("/quality-safety/:projectId/issues", seOperationsHandoverController.reportIssue);
router.get("/handover/:projectId", seOperationsHandoverController.getHandoverOverview);
router.post("/handover/:projectId/documents", seOperationsHandoverController.uploadHandoverDocument);

export default router;
