import express from "express";
import { aiController } from "../controllers/aiController.js";
import { authenticate, authorize } from "../middlewares/authMiddleware.js";
import { USER_ROLES } from "../constants/roles.js";

const router = express.Router();

router.use(authenticate);
router.use(
  authorize(
    USER_ROLES.GENERAL_MANAGER,
    USER_ROLES.PROJECT_MANAGER,
    USER_ROLES.SITE_ENGINEER,
    USER_ROLES.ACCOUNTANT,
    USER_ROLES.SUPERVISOR
  )
);

router.get("/cost-prediction/:projectId", aiController.getCostPrediction);
router.get("/delay-prediction/:projectId", aiController.getDelayPrediction);
router.get("/workforce-utilization/:projectId", aiController.getWorkforceUtilization);
router.get("/insights", aiController.getAllInsights);

export default router;
