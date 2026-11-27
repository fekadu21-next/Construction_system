import express from "express";
import { pmMonitoringCloseoutController as c } from "../../../controllers/project-manager/index.js";
import { validateProjectIdParam } from "../../../validations/project-manager/index.js";

const router = express.Router();

// Site monitoring, issues, change revisions & alerts
router.get("/monitoring/:projectId/issues", validateProjectIdParam, c.getIssues);
router.patch("/monitoring/:projectId/issues/:issueId", validateProjectIdParam, c.updateIssueAction);
router.get("/monitoring/:projectId/revisions", validateProjectIdParam, c.getRevisions);
router.post("/monitoring/:projectId/revisions", validateProjectIdParam, c.createRevision);
router.patch("/monitoring/:projectId/revisions/:revisionId/decide", validateProjectIdParam, c.decideRevision);
router.get("/monitoring/:projectId/alerts", validateProjectIdParam, c.getMonitoringAlerts);

// Project closeout
router.get("/closeout/:projectId", validateProjectIdParam, c.getCloseoutOverview);
router.patch("/closeout/:projectId/checklist", validateProjectIdParam, c.updateCloseoutChecklist);
router.post("/closeout/:projectId/close", validateProjectIdParam, c.closeProject);

export default router;