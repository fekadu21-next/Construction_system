import express from "express";
import {
  seMaterialRequestController,
  seMaterialTrackingController,
} from "../../../controllers/site-engineer/index.js";
import {
  validateCreateMaterialRequest,
  validateUpdateMaterialRequest,
} from "../../../validations/site-engineer/index.js";

const router = express.Router();

router.get("/material-requests", seMaterialRequestController.getMaterialRequests);
router.post("/material-requests", validateCreateMaterialRequest, seMaterialRequestController.submitMaterialRequest);
router.get("/material-requests/:requestId", seMaterialRequestController.getMaterialRequestById);
router.put("/material-requests/:requestId", validateUpdateMaterialRequest, seMaterialRequestController.updateMaterialRequest);
router.patch("/material-requests/:requestId/cancel", seMaterialRequestController.cancelMaterialRequest);

router.get("/material-tracking", seMaterialTrackingController.getInventory);
router.get("/material-tracking/deliveries", seMaterialTrackingController.getDeliveries);
router.post("/material-tracking/deliveries/:deliveryId/confirm", seMaterialTrackingController.confirmDelivery);
router.get("/material-tracking/consumptions", seMaterialTrackingController.getConsumptions);
router.post("/material-tracking/consumptions", seMaterialTrackingController.recordConsumption);
router.get("/material-tracking/transactions", seMaterialTrackingController.getTransactions);

export default router;