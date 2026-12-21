import express from "express";
import { dashboardController } from "../../controllers/general-manager/dashboardController.js";
import { authenticate, authorize } from "../../middlewares/authMiddleware.js";
import { USER_ROLES } from "../../utils/constants.js";

const router = express.Router();

// All dashboard routes require authentication and General Manager role
router.use(authenticate);
router.use(authorize(USER_ROLES.GENERAL_MANAGER));

router.get("/metrics", dashboardController.getDashboardMetrics);
router.get("/audit-logs", dashboardController.getAuditLogs);
router.get("/workforce-overview", dashboardController.getWorkforceOverview);
router.get("/inventory-overview", dashboardController.getInventoryOverview);
router.get("/equipment-overview", dashboardController.getEquipmentOverview);
router.get("/procurement-overview", dashboardController.getProcurementOverview);
router.get("/tasks-overview", dashboardController.getTasksOverview);
router.get("/finance-overview", dashboardController.getFinanceOverview);
router.get("/reports-overview", dashboardController.getReportsOverview);
router.patch("/material-requests/:id/review", dashboardController.reviewMaterialRequest);
router.post("/materials/:id/adjust-stock", dashboardController.adjustMaterialStock);
router.patch("/budget-adjustments/:id/review", dashboardController.reviewBudgetAdjustment);

export default router;
