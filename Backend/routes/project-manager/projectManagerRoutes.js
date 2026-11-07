import express from "express";
import {
  pmDashboardController,
  pmProjectController,
  pmMilestoneController,
  pmProgressReportController,
  pmMaterialRequestController,
  pmBudgetController,
  pmReportController,
  pmTaskController,
  pmWorkforceController,
  pmAiInsightsController,
  pmMaterialTrackingController,
  pmScheduleController,
  pmDailyActivityController,
  pmEquipmentController,
} from "../../controllers/project-manager/index.js";
import { authenticate, authorize } from "../../middlewares/authMiddleware.js";
import { USER_ROLES } from "../../constants/roles.js";
import {
  validateProjectIdParam,
  validateMilestoneUpdate,
  validateMaterialRequestDecision,
  validateProgressReportReview,
} from "../../validations/project-manager/index.js";

const router = express.Router();

// Role-based access control: Project Manager & General Manager only
router.use(authenticate);
router.use(authorize(USER_ROLES.PROJECT_MANAGER, USER_ROLES.GENERAL_MANAGER));

// 1. Dashboard Overview
router.get("/dashboard", pmDashboardController.getDashboard);

// 2. Project Portfolio Management
router.get("/projects", pmProjectController.getProjects);
router.get("/projects/:projectId", validateProjectIdParam, pmProjectController.getProjectById);

// Staffing: Request additional site engineers
router.post("/projects/:projectId/request-site-engineer", validateProjectIdParam, pmProjectController.requestSiteEngineer);
router.get("/projects/:projectId/staff-requests", validateProjectIdParam, pmProjectController.getStaffRequests);

router.get("/projects/:projectId/milestones", validateProjectIdParam, pmScheduleController.getMilestones);

// 3. Project Schedule & Milestones
router.get("/projects/:projectId/schedule", validateProjectIdParam, pmScheduleController.getProjectSchedule);
router.get("/projects/:projectId/activities", validateProjectIdParam, pmScheduleController.getActivities);
router.post("/projects/:projectId/activities", validateProjectIdParam, pmScheduleController.createActivity);
router.post("/activities", pmScheduleController.createActivity);
router.get("/activities/:activityId", pmScheduleController.getActivityById);
router.put("/activities/:activityId", pmScheduleController.updateActivity);
router.delete("/activities/:activityId", pmScheduleController.deleteActivity);
router.post("/activities/:activityId/dependencies", pmScheduleController.addDependency);
router.delete("/activities/:activityId/dependencies/:dependencyId", pmScheduleController.removeDependency);
router.post("/activities/:activityId/progress", pmScheduleController.recordProgressUpdate);
router.get("/activities/:activityId/progress", pmScheduleController.getProgressHistory);

router.post("/projects/:projectId/milestones", validateProjectIdParam, pmScheduleController.createMilestone);
router.post("/milestones", pmScheduleController.createMilestone);
router.put("/milestones/:milestoneId", pmScheduleController.updateMilestone);
router.delete("/milestones/:milestoneId", pmScheduleController.deleteMilestone);
router.patch("/milestones/:milestoneId", validateMilestoneUpdate, pmMilestoneController.updateMilestone);
router.patch("/milestones/:milestoneId/verify", pmScheduleController.verifyMilestone);

router.get("/projects/:projectId/calendar", validateProjectIdParam, pmScheduleController.getCalendarEvents);
router.get("/projects/:projectId/schedule-monitoring", validateProjectIdParam, pmScheduleController.getScheduleMonitoring);

// 4. Tasks & Assignments
router.get("/tasks", pmTaskController.getTasks);
router.get("/tasks/assignees", pmTaskController.getAssignees);
router.get("/tasks/:taskId", pmTaskController.getTaskById);
router.post("/tasks", pmTaskController.createTask);
router.patch("/tasks/:taskId", pmTaskController.updateTask);
router.patch("/tasks/:taskId/reassign", pmTaskController.reassignTask);
router.patch("/tasks/:taskId/review", pmTaskController.reviewTask);
router.patch("/tasks/:taskId/cancel", pmTaskController.cancelTask);
router.post("/tasks/:taskId/attachments", pmTaskController.addAttachment);
router.delete("/tasks/:taskId", pmTaskController.deleteTask);

// 5. Workforce Overview
router.get("/workforce", pmWorkforceController.getWorkforce);

// 6. AI Insights & Risk Predictions
router.get("/ai-insights", pmAiInsightsController.getAiInsights);

// 7. Material Usage & Tracking
router.get("/material-tracking", pmMaterialTrackingController.getMaterialTracking);
router.get("/material-tracking/deliveries", pmMaterialTrackingController.getDeliveries);
router.get("/material-tracking/alerts", pmMaterialTrackingController.getAllAlerts);
router.get("/material-tracking/materials/:materialId", pmMaterialTrackingController.getMaterialDetails);

// 8. Site Engineer Progress Reports & Daily Site Activities
router.get("/progress-reports", pmProgressReportController.getProgressReports);
router.patch("/progress-reports/:reportId/review", validateProgressReportReview, pmProgressReportController.reviewProgressReport);
router.get("/daily-activities", pmDailyActivityController.getDailyActivities);
router.get("/daily-activities/:activityId", pmDailyActivityController.getDailyActivityById);
router.patch("/daily-activities/:activityId/review", pmDailyActivityController.reviewDailyActivity);

// 9. Material Requests & Approvals
router.get("/material-requests", pmMaterialRequestController.getMaterialRequests);
router.get("/material-requests/:requestId", pmMaterialRequestController.getMaterialRequestById);
router.patch("/material-requests/:requestId/approve", validateMaterialRequestDecision, pmMaterialRequestController.approveMaterialRequest);
router.patch("/material-requests/:requestId/partial-approve", validateMaterialRequestDecision, pmMaterialRequestController.partiallyApproveMaterialRequest);
router.patch("/material-requests/:requestId/request-changes", validateMaterialRequestDecision, pmMaterialRequestController.requestChangesMaterialRequest);
router.patch("/material-requests/:requestId/reject", validateMaterialRequestDecision, pmMaterialRequestController.rejectMaterialRequest);

// 10. Budget & Expenditure Ledger
router.get("/budget", pmBudgetController.getBudget);
router.get("/budget/projects/:projectId", pmBudgetController.getProjectBudgetDetails);
router.get("/budget/expenses", pmBudgetController.getExpenses);
router.get("/budget/adjustment-requests", pmBudgetController.getAdjustmentRequests);
router.post("/budget/adjustment-requests", pmBudgetController.createAdjustmentRequest);

// 11. Reports & Analytics
router.get("/reports", pmReportController.getReports);
router.get("/reports/analytics-overview", pmReportController.getAnalyticsOverview);
router.get("/reports/project-progress", pmReportController.getProjectProgress);
router.get("/reports/material-reports", pmReportController.getMaterialReports);
router.get("/reports/workforce-reports", pmReportController.getWorkforceReports);
router.get("/reports/financial-reports", pmReportController.getFinancialReports);
router.get("/reports/generated", pmReportController.getGeneratedReports);
router.post("/reports/generate", pmReportController.generateReport);
router.get("/reports/generated/:reportId", pmReportController.getReportById);
router.delete("/reports/generated/:reportId", pmReportController.deleteReport);

// 12. Equipment Management (Unified: Overview, Requests, Utilization & Maintenance)
router.get("/equipment", pmEquipmentController.getEquipmentOverview);
router.get("/equipment/requests", pmEquipmentController.getEquipmentRequests);
router.patch("/equipment/requests/:requestId/approve", pmEquipmentController.approveEquipmentRequest);
router.patch("/equipment/requests/:requestId/reject", pmEquipmentController.rejectEquipmentRequest);
router.patch("/equipment/requests/:requestId/request-changes", pmEquipmentController.requestChangesEquipmentRequest);
router.get("/equipment/utilization", pmEquipmentController.getUtilizationAndMaintenance);
router.get("/equipment/:equipmentId", pmEquipmentController.getEquipmentDetails);

export default router;
