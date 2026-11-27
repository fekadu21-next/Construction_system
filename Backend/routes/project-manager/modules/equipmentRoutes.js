import express from "express";
import { pmEquipmentController } from "../../../controllers/project-manager/index.js";

const router = express.Router();

router.get("/equipment", pmEquipmentController.getEquipmentOverview);
router.get("/equipment/requests", pmEquipmentController.getEquipmentRequests);
router.patch("/equipment/requests/:requestId/approve", pmEquipmentController.approveEquipmentRequest);
router.patch("/equipment/requests/:requestId/reject", pmEquipmentController.rejectEquipmentRequest);
router.patch("/equipment/requests/:requestId/request-changes", pmEquipmentController.requestChangesEquipmentRequest);
router.get("/equipment/utilization", pmEquipmentController.getUtilizationAndMaintenance);
router.get("/equipment/:equipmentId", pmEquipmentController.getEquipmentDetails); // keep last

export default router;