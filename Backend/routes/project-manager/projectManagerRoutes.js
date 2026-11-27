import express from "express";
import { authenticate, authorize } from "../../middlewares/authMiddleware.js";
import { USER_ROLES } from "../../constants/roles.js";

import overviewRoutes from "./modules/overviewRoutes.js";
import projectRoutes from "./modules/projectRoutes.js";
import scheduleRoutes from "./modules/scheduleRoutes.js";
import taskRoutes from "./modules/taskRoutes.js";
import materialRoutes from "./modules/materialRoutes.js";
import siteReportingRoutes from "./modules/siteReportingRoutes.js";
import financeRoutes from "./modules/financeRoutes.js";
import reportRoutes from "./modules/reportRoutes.js";
import equipmentRoutes from "./modules/equipmentRoutes.js";
import monitoringCloseoutRoutes from "./modules/monitoringCloseoutRoutes.js";

const router = express.Router();

// Project Manager & General Manager only
router.use(authenticate);
router.use(authorize(USER_ROLES.PROJECT_MANAGER, USER_ROLES.GENERAL_MANAGER));

router.use(overviewRoutes);
router.use(projectRoutes);
router.use(scheduleRoutes);
router.use(taskRoutes);
router.use(materialRoutes);
router.use(siteReportingRoutes);
router.use(financeRoutes);
router.use(reportRoutes);
router.use(equipmentRoutes);
router.use(monitoringCloseoutRoutes);

export default router;