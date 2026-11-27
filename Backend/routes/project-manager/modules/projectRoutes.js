import express from "express";
import { pmProjectController } from "../../../controllers/project-manager/index.js";
import { validateProjectIdParam } from "../../../validations/project-manager/index.js";

const router = express.Router();

router.get("/projects", pmProjectController.getProjects);
router.get("/projects/:projectId", validateProjectIdParam, pmProjectController.getProjectById);

// Staffing
router.post("/projects/:projectId/request-site-engineer", validateProjectIdParam, pmProjectController.requestSiteEngineer);
router.get("/projects/:projectId/staff-requests", validateProjectIdParam, pmProjectController.getStaffRequests);

export default router;