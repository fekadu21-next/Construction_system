import express from "express";
import { seOperationsHandoverController as c } from "../../../controllers/site-engineer/index.js";

const router = express.Router();

router.post("/reports/generate", c.generateReport);

router.get("/quality-safety/:projectId", c.getQualityAndSafety);
router.post("/quality-safety/:projectId/inspections", c.createInspection);
router.post("/quality-safety/:projectId/issues", c.reportIssue);

router.get("/handover/:projectId", c.getHandoverOverview);
router.post("/handover/:projectId/documents", c.uploadHandoverDocument);

export default router;