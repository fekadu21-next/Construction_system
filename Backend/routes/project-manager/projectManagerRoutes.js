import express from "express";
import {
  pmDashboardController,
  pmProjectController,
  pmMilestoneController,
  pmProgressReportController,
  pmBudgetController,
  pmReportController,
  pmTaskController,
  pmWorkforceController,
  pmAiInsightsController,
  pmMaterialManagementController,
  pmResourceRequestController,
  pmSiteEngineerRequestController,
  pmActivityController,
  pmEquipmentController,
} from "../../controllers/project-manager/index.js";
import { authenticate, authorize } from "../../middlewares/authMiddleware.js";
import { USER_ROLES } from "../../constants/roles.js";
import {
  validateProjectIdParam,
  validateMilestoneUpdate,
  validateCreateMilestone,
  validateCreateActivity,
  validateUpdateActivity,
  validateCancelActivity,
  validateWorkLogReview,
  validateClarificationResponse,
  validateProgressReportReview,
  validateCreateSiteEngineerRequest,
} from "../../validations/project-manager/index.js";

const router = express.Router();

// Role-based access control: Project Manager & General Manager only
router.use(authenticate);
router.use(authorize(USER_ROLES.PROJECT_MANAGER, USER_ROLES.GENERAL_MANAGER));

// 1. Dashboard Overview
router.get("/dashboard", pmDashboardController.getDashboard);

// 2. Assigned Projects
router.get("/projects", pmProjectController.getProjects);
router.patch("/projects/:projectId/status", validateProjectIdParam, pmProjectController.updateProjectStatus);
router.get("/projects/:projectId", validateProjectIdParam, pmProjectController.getProjectById);
router.get("/projects/:projectId/milestones", validateProjectIdParam, pmMilestoneController.getMilestones);

// 3. Project Schedule - Milestones
router.get("/schedule/milestones", pmMilestoneController.getScheduleMilestones);
router.post("/milestones", validateCreateMilestone, pmMilestoneController.createMilestone);
router.patch("/milestones/:milestoneId", validateMilestoneUpdate, pmMilestoneController.updateMilestone);
router.delete("/milestones/:milestoneId", pmMilestoneController.deleteMilestone);

// 4. Project Schedule - Activities & Work Logs
router.get("/activities", pmActivityController.getActivities);
router.get("/activities/assignees", pmActivityController.getAssignees);
router.get("/work-logs", pmActivityController.getWorkLogs);
router.get("/work-reports", pmActivityController.getWorkReports);
router.post("/activities", validateCreateActivity, pmActivityController.createActivity);
router.get("/activities/:activityId", pmActivityController.getActivityById);
router.patch("/activities/:activityId", validateUpdateActivity, pmActivityController.updateActivity);
router.delete("/activities/:activityId", pmActivityController.deleteActivity);
router.patch("/activities/:activityId/cancel", validateCancelActivity, pmActivityController.cancelActivity);
router.patch("/activities/:activityId/verify-completion", pmActivityController.verifyCompletion);
router.patch(
  "/activities/:activityId/clarification",
  validateClarificationResponse,
  pmActivityController.respondClarification
);
router.patch(
  "/activities/:activityId/clarifications/:clarificationId/respond",
  pmActivityController.respondClarification
);
router.patch("/work-logs/:logId/review", validateWorkLogReview, pmActivityController.reviewWorkLog);

// 5. Tasks & Assignments (legacy, retained for older clients)
router.get("/tasks", pmTaskController.getTasks);
router.get("/tasks/assignees", pmTaskController.getAssignees);
router.post("/tasks", pmTaskController.createTask);
router.patch("/tasks/:taskId", pmTaskController.updateTask);
router.delete("/tasks/:taskId", pmTaskController.deleteTask);

// 6. Workforce Management (planning, registrations, approved workers)
router.get("/workforce", pmWorkforceController.getWorkforce);
router.get("/workforce/overview", pmWorkforceController.getOverview);
router.get("/workforce/plan-options", pmWorkforceController.getPlanOptions);
router.get("/workforce/plan-items", pmWorkforceController.getPlanItems);
router.post("/workforce/plan", pmWorkforceController.createPlanItem);
router.patch("/workforce/plan/:planItemId", pmWorkforceController.updatePlanItem);
router.delete("/workforce/plan/:planItemId", pmWorkforceController.deletePlanItem);
router.patch("/workforce/registrations/:registrationId/decision", pmWorkforceController.decideRegistration);

// Workforce assignments
router.get("/workforce/assignments", pmWorkforceController.listAssignments);
router.post("/workforce/assignments", pmWorkforceController.createAssignment);
router.patch("/workforce/assignments/:assignmentId", pmWorkforceController.updateAssignment);
router.delete("/workforce/assignments/:assignmentId", pmWorkforceController.deleteAssignment);

// Workforce resource requests (SE -> PM, PM -> HR staffing)
router.get("/workforce/requests", pmWorkforceController.listResourceRequests);
router.post("/workforce/requests", pmWorkforceController.createHrWorkerRequest);
router.patch("/workforce/requests/:requestId/decision", pmWorkforceController.decideResourceRequest);

// Workforce attendance (read-only)
router.get("/workforce/attendance", pmWorkforceController.getAttendance);

// 7. Equipment Management (planning, project fleet, status history)
router.get("/equipment/overview", pmEquipmentController.getOverview);
router.get("/equipment/plan-options", pmEquipmentController.getPlanOptions);
router.post("/equipment/plan", pmEquipmentController.createPlanItem);
router.patch("/equipment/plan/:planItemId", pmEquipmentController.updatePlanItem);
router.delete("/equipment/plan/:planItemId", pmEquipmentController.deletePlanItem);
router.get("/equipment/requests", pmEquipmentController.listEquipmentRequests);
router.patch("/equipment/requests/:requestId/review", pmEquipmentController.reviewEquipmentRequest);

// Specific equipment sub-resource routes (must come before /equipment/:equipmentId)
router.get("/equipment/workspace", pmEquipmentController.getEquipmentWorkspace);
router.get("/equipment/inventory", pmEquipmentController.listInventory);
router.post("/equipment", pmEquipmentController.registerEquipment);
router.get("/equipment/allocations", pmEquipmentController.listAllocations);
router.post("/equipment/allocations", pmEquipmentController.createAllocation);
router.patch("/equipment/allocations/:allocationId", pmEquipmentController.reassignAllocation);
router.patch("/equipment/allocations/:allocationId/release", pmEquipmentController.releaseAllocation);
router.get("/equipment/usage-logs", pmEquipmentController.listUsageLogs);
router.get("/equipment/maintenances", pmEquipmentController.listMaintenances);
router.post("/equipment/maintenances", pmEquipmentController.createMaintenance);
router.get("/equipment/costs", pmEquipmentController.getCosts);

router.get("/equipment/:equipmentId", pmEquipmentController.getEquipmentDetail);
router.patch("/equipment/:equipmentId", pmEquipmentController.updateEquipment);
router.get("/equipment/:equipmentId/full", pmEquipmentController.getEquipmentFullDetail);
router.patch("/equipment/maintenances/:maintenanceId/resolve", pmEquipmentController.resolveMaintenance);
router.patch("/equipment/plan/:planItemId/actual", pmEquipmentController.updatePlanActual);

// 8. AI Insights
router.get("/ai-insights", pmAiInsightsController.getAiInsights);

// 8. Material Management (planning, activity allocations, stock & history - read only stock)
router.get("/materials/overview", pmMaterialManagementController.getOverview);
router.get("/materials/requests", pmMaterialManagementController.getProjectRequests);
router.get("/materials/catalogue", pmMaterialManagementController.listCatalogue);
router.get("/materials/plan-options", pmMaterialManagementController.getPlanOptions);
router.post("/materials/plan", pmMaterialManagementController.createPlanItem);
router.patch("/materials/plan/:planItemId", pmMaterialManagementController.updatePlanItem);
router.delete("/materials/plan/:planItemId", pmMaterialManagementController.archivePlanItem);
router.get("/activities/:activityId/materials", pmMaterialManagementController.getActivityMaterials);
router.post("/activities/:activityId/materials", pmMaterialManagementController.allocateMaterial);
router.patch("/materials/allocations/:allocationId", pmMaterialManagementController.updateAllocation);
router.delete("/materials/allocations/:allocationId", pmMaterialManagementController.removeAllocation);
router.patch("/materials/requests/:requestId/decision", pmMaterialManagementController.decideRequest);

// Unified resource requests (material, workforce, equipment)
router.get("/resource-requests", pmResourceRequestController.listAll);
router.get("/resource-requests/pending", pmResourceRequestController.getPending);
router.get("/activities/:activityId/resource-requests", pmResourceRequestController.getActivityRequests);
router.patch("/resource-requests/:requestId/decision", pmResourceRequestController.decide);

// 9. Site Engineer Weekly / Monthly Reports
router.get("/progress-reports", pmProgressReportController.getProgressReports);
router.patch(
  "/progress-reports/:reportId/review",
  validateProgressReportReview,
  pmProgressReportController.reviewProgressReport
);

// 10. Budget & Expenditure Ledger
router.get("/budget", pmBudgetController.getBudget);
router.post("/budget/allocations", pmBudgetController.saveAllocation);
router.post("/budget/set", pmBudgetController.setBudget);
router.post("/budget/adjust", pmBudgetController.adjustBudget);
router.post("/budget/transfer-contingency", pmBudgetController.transferContingency);
router.post("/budget/other-expenses", pmBudgetController.addOtherExpense);
router.patch("/budget/other-expenses/:expenseId", pmBudgetController.editOtherExpense);
router.post("/budget/other-expenses/:expenseId/reverse", pmBudgetController.reverseOtherExpense);

// 12. Performance Reports & Analytics
router.get("/reports", pmReportController.getReports);
router.get("/reports/options", pmReportController.getReportOptions);
router.get("/reports/generate", pmReportController.generateReport);

// 13. Site Engineer Staffing Requests (to General Manager)
router.get("/site-engineer-requests", pmSiteEngineerRequestController.getRequests);
router.post("/site-engineer-requests", validateCreateSiteEngineerRequest, pmSiteEngineerRequestController.createRequest);

export default router;
