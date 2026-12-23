import express from "express";
import { goodsReceivingController } from "../../controllers/procurement/goodsReceivingController.js";
import { authenticate, authorize } from "../../middlewares/authMiddleware.js";
import { USER_ROLES } from "../../constants/roles.js";

const router = express.Router();

router.use(authenticate);
router.use(authorize(USER_ROLES.PROCUREMENT_OFFICER, USER_ROLES.GENERAL_MANAGER));

router.get("/materials", goodsReceivingController.listMaterials);
router.get("/materials/:id", goodsReceivingController.getMaterial);
router.post("/materials/:id/in-transit", goodsReceivingController.markInTransit);
router.post("/materials/:id/inspect", goodsReceivingController.inspectMaterial);

router.get("/equipment", goodsReceivingController.listEquipment);
router.post("/equipment/:id/confirm-receipt", goodsReceivingController.confirmEquipment);

export default router;
