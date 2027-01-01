import express from "express";
import { accountantController } from "../../controllers/accountant/accountantController.js";
import { authenticate, authorize } from "../../middlewares/authMiddleware.js";
import { USER_ROLES } from "../../constants/roles.js";
import {
  validateCreateBudget,
  validateUpdateProjectBudget,
  validateReviewBudgetAdjustment,
  validateCreateExpense,
  validateReviewExpense,
  validateRecordExpensePayment,
  validatePostLaborCost,
  validateConfirmLaborPayment,
  validateCreateInvoice,
  validatePayInvoice,
  validateRecordMaterialCost,
} from "../../validations/accountantValidator.js";

const router = express.Router();

router.use(authenticate);

const ACCOUNTANT_ROLES = [
  USER_ROLES.ACCOUNTANT,
  USER_ROLES.GENERAL_MANAGER,
];

const REPORT_VIEWER_ROLES = [
  USER_ROLES.ACCOUNTANT,
  USER_ROLES.GENERAL_MANAGER,
  USER_ROLES.PROJECT_MANAGER,
];

// Generated financial reports (accessible to Accountant, GM, and PM for their projects)
router.get("/reports/generated", authorize(...REPORT_VIEWER_ROLES), accountantController.getGeneratedReportsHistory);
router.get("/reports/recipients", authorize(...ACCOUNTANT_ROLES), accountantController.getReportRecipients);
router.get("/reports/:id", authorize(...REPORT_VIEWER_ROLES), accountantController.getReportById);
router.patch("/reports/:id/viewed", authorize(...REPORT_VIEWER_ROLES), accountantController.markReportViewed);

router.use(authorize(...ACCOUNTANT_ROLES));

// Financial dashboard
router.get("/dashboard", accountantController.getDashboard);

// Budget management
router.get("/budgets", accountantController.getBudgets);
router.post("/budgets", validateCreateBudget, accountantController.createBudget);
router.patch("/budgets/project/:projectId", validateUpdateProjectBudget, accountantController.updateProjectBudget);
router.put("/budgets/project/:projectId", validateUpdateProjectBudget, accountantController.updateProjectBudget);
router.get("/budget-adjustments", accountantController.getBudgetAdjustments);
router.patch("/budget-adjustments/:id/review", validateReviewBudgetAdjustment, accountantController.reviewBudgetAdjustment);

// Expenses management
router.get("/expenses", accountantController.getExpenses);
router.get("/project-expenses", accountantController.getCentralizedProjectExpenses);
router.post("/expenses", validateCreateExpense, accountantController.createExpense);
router.patch("/expenses/:id", accountantController.updateExpense);
router.delete("/expenses/:id", accountantController.deleteExpense);
router.patch("/expenses/:id/approval", validateReviewExpense, accountantController.reviewExpense);
router.patch("/expenses/:id/payment", validateRecordExpensePayment, accountantController.recordPayment);

// Labor cost review & authorized posting
router.get("/labor-costs", accountantController.getEligibleLaborCosts);
router.post("/labor-costs/post", validatePostLaborCost, accountantController.postLaborCost);

// Worker Payment Management & History
router.get("/labor-payments/eligible", accountantController.getEligibleLaborPaymentWorkers);
router.post("/labor-payments/confirm", validateConfirmLaborPayment, accountantController.confirmLaborPayment);
router.get("/labor-payments/history", accountantController.getLaborPaymentHistory);
router.get("/labor-payments/history/:id", accountantController.getLaborPaymentById);
router.get("/labor-payments/worker/:employeeId/details", accountantController.getWorkerPaymentDetails);
router.get("/labor-payments/export/permanent", accountantController.exportPermanentWorkersCSV);
router.get("/labor-payments/export/daily", accountantController.exportDailyWorkersCSV);
router.get("/labor-payments/export/contractual", accountantController.exportContractualWorkersCSV);

// Invoices & payments
router.get("/invoices", accountantController.getInvoices);
router.post("/invoices", validateCreateInvoice, accountantController.createInvoice);
router.post("/invoices/:id/pay", validatePayInvoice, accountantController.payInvoice);

// Material costs & requisition tracking
router.get("/material-costs", accountantController.getMaterialCosts);
router.post("/material-costs/record", validateRecordMaterialCost, accountantController.recordMaterialCost);
// Material cost ledger & equipment/other costs
router.get("/material-cost", accountantController.getMaterialCostAnalysis);
router.get("/material-cost/:materialId/history", accountantController.getMaterialMovementHistory);
router.get("/procurement-costs", accountantController.getProcurementCosts);
router.get("/equipment-other-costs", accountantController.getEquipmentOtherCosts);
router.get("/analysis", accountantController.getFinancialAnalysis);

// Reports & lookups
router.get("/reports", accountantController.getReports);
router.post("/reports/preview", accountantController.previewFinancialReport);
router.post("/reports/generate", accountantController.generateAndDistributeReport);
router.get("/suppliers", accountantController.getSuppliers);

export default router;
