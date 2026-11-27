import express from "express";
import { seEquipmentController as c } from "../../../controllers/site-engineer/index.js";

const router = express.Router();

router.get("/equipment", c.getEquipmentOverview);
router.get("/equipment/requests", c.getEquipmentRequests);
router.post("/equipment/requests", c.createEquipmentRequest);
router.put("/equipment/requests/:requestId", c.updateEquipmentRequest);
router.patch("/equipment/requests/:requestId/cancel", c.cancelEquipmentRequest);
router.get("/equipment/usage-history", c.getUsageHistory);
router.post("/equipment/:equipmentId/confirm-arrival", c.confirmEquipmentArrival);
router.post("/equipment/:equipmentId/usage", c.recordUsageLog);
router.post("/equipment/:equipmentId/maintenance", c.reportMaintenanceBreakdown);
router.post("/equipment/:equipmentId/confirm-return", c.confirmReturn);
router.get("/equipment/:equipmentId", c.getEquipmentDetails); // keep last

export default router;