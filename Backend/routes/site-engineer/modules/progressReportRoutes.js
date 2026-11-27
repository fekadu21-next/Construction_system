import express from "express";
import { seProgressReportController } from "../../../controllers/site-engineer/index.js";
import { validateCreateProgressReport } from "../../../validations/site-engineer/index.js";

const router = express.Router();

router.get("/progress-reports", seProgressReportController.getProgressReports);
router.get("/progress-reports/summary", seProgressReportController.getReportSummary); // above /:reportId
router.post("/progress-reports", validateCreateProgressReport, seProgressReportController.submitProgressReport);
router.get("/progress-reports/:reportId", seProgressReportController.getProgressReportById);

export default router;