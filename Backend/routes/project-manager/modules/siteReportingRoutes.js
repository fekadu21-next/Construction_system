import express from "express";
import {
  pmProgressReportController,
  pmDailyActivityController,
} from "../../../controllers/project-manager/index.js";
import { validateProgressReportReview } from "../../../validations/project-manager/index.js";

const router = express.Router();

router.get("/progress-reports", pmProgressReportController.getProgressReports);
router.patch("/progress-reports/:reportId/review", validateProgressReportReview, pmProgressReportController.reviewProgressReport);

router.get("/daily-activities", pmDailyActivityController.getDailyActivities);
router.get("/daily-activities/:activityId", pmDailyActivityController.getDailyActivityById);
router.patch("/daily-activities/:activityId/review", pmDailyActivityController.reviewDailyActivity);

export default router;