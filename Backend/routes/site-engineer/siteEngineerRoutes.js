import express from "express";
import { authenticate, authorize } from "../../middlewares/authMiddleware.js";
import { USER_ROLES } from "../../constants/roles.js";

import overviewRoutes from "./modules/overviewRoutes.js";
import taskRoutes from "./modules/taskRoutes.js";
import siteActivityRoutes from "./modules/siteActivityRoutes.js";
import progressReportRoutes from "./modules/progressReportRoutes.js";
import materialRoutes from "./modules/materialRoutes.js";
import equipmentRoutes from "./modules/equipmentRoutes.js";
import operationsRoutes from "./modules/operationsRoutes.js";

const router = express.Router();

router.use(authenticate);
router.use(authorize(USER_ROLES.SITE_ENGINEER));

router.use(overviewRoutes);
router.use(taskRoutes);
router.use(siteActivityRoutes);
router.use(progressReportRoutes);
router.use(materialRoutes);
router.use(equipmentRoutes);
router.use(operationsRoutes);

export default router;