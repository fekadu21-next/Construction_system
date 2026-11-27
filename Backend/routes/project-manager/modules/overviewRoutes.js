import express from "express";
import {
  pmDashboardController,
  pmWorkforceController,
  pmAiInsightsController,
} from "../../../controllers/project-manager/index.js";

const router = express.Router();

router.get("/dashboard", pmDashboardController.getDashboard);
router.get("/workforce", pmWorkforceController.getWorkforce);
router.get("/ai-insights", pmAiInsightsController.getAiInsights);

export default router;