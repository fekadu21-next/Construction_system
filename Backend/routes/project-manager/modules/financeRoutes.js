import express from "express";
import {
  pmBudgetController,
  pmPlanningController,
} from "../../../controllers/project-manager/index.js";
import { validateProjectIdParam } from "../../../validations/project-manager/index.js";

const router = express.Router();

// Budget & expenditure ledger
router.get("/budget", pmBudgetController.getBudget);
router.get("/budget/projects/:projectId", pmBudgetController.getProjectBudgetDetails);
router.get("/budget/expenses", pmBudgetController.getExpenses);
router.get("/budget/adjustment-requests", pmBudgetController.getAdjustmentRequests);
router.post("/budget/adjustment-requests", pmBudgetController.createAdjustmentRequest);

// Project planning (info, documents, resource plan, budget, expenses)
router.get("/planning/:projectId/overview", validateProjectIdParam, pmPlanningController.getProjectOverview);
router.patch("/planning/:projectId/info", validateProjectIdParam, pmPlanningController.updateProjectInfo);
router.get("/planning/:projectId/documents", validateProjectIdParam, pmPlanningController.getDocuments);
router.post("/planning/:projectId/documents", validateProjectIdParam, pmPlanningController.addDocument);
router.delete("/planning/:projectId/documents/:docId", validateProjectIdParam, pmPlanningController.archiveDocument);
router.get("/planning/:projectId/resources", validateProjectIdParam, pmPlanningController.getResourcePlan);
router.post("/planning/:projectId/resources", validateProjectIdParam, pmPlanningController.createResourcePlanItem);
router.put("/planning/:projectId/resources/:itemId", validateProjectIdParam, pmPlanningController.updateResourcePlanItem);
router.patch("/planning/:projectId/resources/:itemId/archive", validateProjectIdParam, pmPlanningController.toggleArchiveResourcePlanItem);
router.get("/planning/:projectId/budget-summary", validateProjectIdParam, pmPlanningController.getBudgetSummary);
router.post("/planning/:projectId/budget-allocations", validateProjectIdParam, pmPlanningController.saveBudgetAllocations);
router.get("/planning/:projectId/expenses", validateProjectIdParam, pmPlanningController.getProjectExpenses);
router.post("/planning/:projectId/expenses", validateProjectIdParam, pmPlanningController.createProjectExpense);

export default router;