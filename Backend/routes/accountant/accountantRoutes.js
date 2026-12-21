import express from "express";
import { accountantController } from "../../controllers/accountant/accountantController.js";
import { authenticate, authorize } from "../../middlewares/authMiddleware.js";
import { USER_ROLES } from "../../constants/roles.js";

const router = express.Router();

router.use(authenticate);

const ACCOUNTANT_ROLES = [
  USER_ROLES.ACCOUNTANT,
  USER_ROLES.GENERAL_MANAGER,
];

router.use(authorize(...ACCOUNTANT_ROLES));

// Financial dashboard
router.get("/dashboard", accountantController.getDashboard);

// Budget management
router.get("/budgets", accountantController.getBudgets);
router.post("/budgets", accountantController.createBudget);
router.patch("/budgets/project/:projectId", accountantController.updateProjectBudget);
router.put("/budgets/project/:projectId", accountantController.updateProjectBudget);
router.get("/budget-adjustments", accountantController.getBudgetAdjustments);
router.patch("/budget-adjustments/:id/review", accountantController.reviewBudgetAdjustment);

// Expenses management
router.get("/expenses", accountantController.getExpenses);
router.post("/expenses", accountantController.createExpense);
router.patch("/expenses/:id", accountantController.updateExpense);
router.delete("/expenses/:id", accountantController.deleteExpense);
router.patch("/expenses/:id/approval", accountantController.reviewExpense);
router.patch("/expenses/:id/payment", accountantController.recordPayment);

// Labor cost review & authorized posting
router.get("/labor-costs", accountantController.getEligibleLaborCosts);
router.post("/labor-costs/post", accountantController.postLaborCost);

// Worker Payment Management & History
router.get("/labor-payments/eligible", accountantController.getEligibleLaborPaymentWorkers);
router.post("/labor-payments/confirm", accountantController.confirmLaborPayment);
router.get("/labor-payments/history", accountantController.getLaborPaymentHistory);
router.get("/labor-payments/history/:id", accountantController.getLaborPaymentById);
router.get("/labor-payments/worker/:employeeId/details", accountantController.getWorkerPaymentDetails);
router.get("/labor-payments/export/permanent", accountantController.exportPermanentWorkersCSV);
router.get("/labor-payments/export/daily", accountantController.exportDailyWorkersCSV);
router.get("/labor-payments/export/contractual", accountantController.exportContractualWorkersCSV);

// Invoices & payments
router.get("/invoices", accountantController.getInvoices);
router.post("/invoices", accountantController.createInvoice);
router.post("/invoices/:id/pay", accountantController.payInvoice);

// Material costs & requisition tracking
router.get("/material-costs", accountantController.getMaterialCosts);
router.post("/material-costs/record", accountantController.recordMaterialCost);
router.get("/procurement-costs", accountantController.getProcurementCosts);
router.get("/equipment-other-costs", accountantController.getEquipmentOtherCosts);
router.get("/analysis", accountantController.getFinancialAnalysis);

// Reports & lookups
router.get("/reports", accountantController.getReports);
router.get("/suppliers", accountantController.getSuppliers);

export default router;
