

import express from "express";
import {
  pmMaterialTrackingController,
  pmMaterialRequestController,
} from "../../../controllers/project-manager/index.js";
import { validateMaterialRequestDecision } from "../../../validations/project-manager/index.js";

const router = express.Router();

// Usage & tracking
router.get("/material-tracking", pmMaterialTrackingController.getMaterialTracking);
router.get("/material-tracking/deliveries", pmMaterialTrackingController.getDeliveries);
router.get("/material-tracking/alerts", pmMaterialTrackingController.getAllAlerts);
router.get("/material-tracking/materials/:materialId", pmMaterialTrackingController.getMaterialDetails);

// Requests & approvals
router.get("/material-requests", pmMaterialRequestController.getMaterialRequests);
router.get("/material-requests/:requestId", pmMaterialRequestController.getMaterialRequestById);
router.patch("/material-requests/:requestId/approve", validateMaterialRequestDecision, pmMaterialRequestController.approveMaterialRequest);
router.patch("/material-requests/:requestId/partial-approve", validateMaterialRequestDecision, pmMaterialRequestController.partiallyApproveMaterialRequest);
router.patch("/material-requests/:requestId/request-changes", validateMaterialRequestDecision, pmMaterialRequestController.requestChangesMaterialRequest);
router.patch("/material-requests/:requestId/reject", validateMaterialRequestDecision, pmMaterialRequestController.rejectMaterialRequest);

export default router;