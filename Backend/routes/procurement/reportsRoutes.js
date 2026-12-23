import express from "express";
import { reportsController } from "../../controllers/procurement/reportsController.js";
import { authenticate, authorize } from "../../middlewares/authMiddleware.js";
import { USER_ROLES } from "../../constants/roles.js";

const router = express.Router();

router.use(authenticate);
router.use(authorize(USER_ROLES.PROCUREMENT_OFFICER, USER_ROLES.GENERAL_MANAGER));

router.get("/meta", reportsController.getMeta);
router.get("/materials", reportsController.getMaterials);
router.get("/equipment", reportsController.getEquipment);
router.get("/suppliers", reportsController.getSuppliers);
router.get("/export/:section", reportsController.exportCsv);

export default router;
