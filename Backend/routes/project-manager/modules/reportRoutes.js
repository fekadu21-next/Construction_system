import express from "express";
import { pmReportController } from "../../../controllers/project-manager/index.js";

const router = express.Router();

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