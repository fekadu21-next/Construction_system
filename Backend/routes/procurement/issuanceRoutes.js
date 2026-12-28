import express from "express";
import { issuanceController } from "../../controllers/procurement/issuanceController.js";
import { authenticate, authorize } from "../../middlewares/authMiddleware.js";
import { USER_ROLES } from "../../constants/roles.js";

const router = express.Router();

router.use(authenticate);
router.use(authorize(USER_ROLES.PROCUREMENT_OFFICER, USER_ROLES.GENERAL_MANAGER));

// Materials: warehouse dispatch (SIV), returns to store, voucher history, store usage
router.get("/materials/queue", issuanceController.listMaterialQueue);
router.post("/materials/:id/issue", issuanceController.issueMaterial);
router.post("/materials/:id/return", issuanceController.returnMaterial);
router.get("/materials/sivs", issuanceController.listSivs);
router.get("/materials/sivs/:sivNumber", issuanceController.getSiv);
router.get("/usage", issuanceController.listUsage);

// Equipment: dispatch of company-owned / rented units, active deployments, returns
router.get("/equipment/queue", issuanceController.listEquipmentQueue);
router.post("/equipment/:id/dispatch", issuanceController.dispatchEquipment);
router.get("/equipment/active", issuanceController.listActiveEquipment);
router.post("/equipment/:id/receive-back", issuanceController.receiveBackEquipment);
router.get("/equipment/history", issuanceController.listEquipmentHistory);

export default router;
