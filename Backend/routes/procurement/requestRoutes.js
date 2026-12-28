import express from "express";
import { procurementRequestController } from "../../controllers/procurement/requestController.js";
import { authenticate, authorize } from "../../middlewares/authMiddleware.js";
import { USER_ROLES } from "../../constants/roles.js";

const router = express.Router();

router.use(authenticate);
router.use(authorize(USER_ROLES.PROCUREMENT_OFFICER, USER_ROLES.GENERAL_MANAGER));

router.get("/materials", procurementRequestController.listMaterials);
router.get("/materials/:id", procurementRequestController.getMaterial);
router.patch("/materials/:id/procurement", procurementRequestController.updateMaterial);
router.post("/materials/:id/issue-stock", procurementRequestController.issueMaterialFromStock);

router.get("/equipment", procurementRequestController.listEquipment);
router.get("/equipment/:id", procurementRequestController.getEquipment);
router.patch("/equipment/:id/allocate", procurementRequestController.allocateEquipment);
router.patch("/equipment/:id/rent", procurementRequestController.rentEquipment);
router.patch("/equipment/:id/reject", procurementRequestController.rejectEquipment);
router.patch("/equipment/:id/complete", procurementRequestController.completeEquipment);

export default router;
