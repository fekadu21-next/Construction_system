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

// 2. Assigned Projects
router.get("/projects", pmProjectController.getProjects);
router.get("/projects/:projectId", validateProjectIdParam, pmProjectController.getProjectById);

// Staff Requests (PM requests additional SEs from GM)
router.post("/projects/:projectId/request-site-engineer", validateProjectIdParam, pmProjectController.requestSiteEngineer);
router.get("/projects/:projectId/staff-requests", validateProjectIdParam, pmProjectController.getStaffRequests);

router.get("/projects/:projectId/milestones", validateProjectIdParam, pmScheduleController.getMilestones);

// 3. Milestones & Schedules (Schedule & Milestones Module)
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

// 4. Tasks & Assignments (Feature 1)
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

// 5. Workforce Overview (Feature 2)
router.get("/workforce", pmWorkforceController.getWorkforce);

// 6. AI Insights (Feature 3)
router.get("/ai-insights", pmAiInsightsController.getAiInsights);

// 7. Material Usage & Tracking (Feature 4)
router.get("/material-tracking", pmMaterialTrackingController.getMaterialTracking);
router.get("/material-tracking/deliveries", pmMaterialTrackingController.getDeliveries);
router.get("/material-tracking/alerts", pmMaterialTrackingController.getAllAlerts);
router.get("/material-tracking/materials/:materialId", pmMaterialTrackingController.getMaterialDetails);

// 8. Site Engineer Progress Reports
router.get("/progress-reports", pmProgressReportController.getProgressReports);
router.patch("/progress-reports/:reportId/review", validateProgressReportReview, pmProgressReportController.reviewProgressReport);

// 9. Material Requests & Approvals
router.get("/material-requests", pmMaterialRequestController.getMaterialRequests);
router.get("/material-requests/:requestId", pmMaterialRequestController.getMaterialRequestById);
router.patch("/material-requests/:requestId/approve", validateMaterialRequestDecision, pmMaterialRequestController.approveMaterialRequest);
router.patch("/material-requests/:requestId/reject", validateMaterialRequestDecision, pmMaterialRequestController.rejectMaterialRequest);

// 10. Budget & Expenditure Ledger
router.get("/budget", pmBudgetController.getBudget);
router.get("/budget/projects/:projectId", pmBudgetController.getProjectBudgetDetails);
router.get("/budget/expenses", pmBudgetController.getExpenses);
router.get("/budget/adjustment-requests", pmBudgetController.getAdjustmentRequests);
router.post("/budget/adjustment-requests", pmBudgetController.createAdjustmentRequest);

// 11. Performance Reports & Analytics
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

export default router;
