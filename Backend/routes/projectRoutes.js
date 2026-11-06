import express from "express";
import { projectController } from "../controllers/projectController.js";
import { authenticate, authorize } from "../middlewares/authMiddleware.js";
import { USER_ROLES } from "../constants/projectConstants.js";
import {
  validateCreateProject,
  validateUpdateProject,
  validateAssignManager,
  validateAssignStaff,
  validateStatusUpdate,
} from "../validations/projectValidator.js";

const router = express.Router();

// All project routes require authentication
router.use(authenticate);

const PROJECT_VIEWERS = [
  USER_ROLES.GENERAL_MANAGER,
  USER_ROLES.PROJECT_MANAGER,
  USER_ROLES.SITE_ENGINEER,
  USER_ROLES.ACCOUNTANT,
  USER_ROLES.SUPERVISOR,
  "SUPERVISER",
];

// Metrics and code generation
router.get("/metrics", authorize(...PROJECT_VIEWERS), projectController.getProjectMetrics);
router.get("/next-code", authorize(USER_ROLES.GENERAL_MANAGER), projectController.getNextProjectCode);

// Project querying
router.get("/", authorize(...PROJECT_VIEWERS), projectController.getProjects);
router.get("/:id", authorize(...PROJECT_VIEWERS), projectController.getProjectById);

// Creation and modification restricted strictly to General Manager
router.post("/", authorize(USER_ROLES.GENERAL_MANAGER), validateCreateProject, projectController.createProject);
router.patch("/:id", authorize(USER_ROLES.GENERAL_MANAGER), validateUpdateProject, projectController.updateProject);
router.patch("/:id/manager", authorize(USER_ROLES.GENERAL_MANAGER), validateAssignManager, projectController.assignManager);

// Staff assignments (GM management)
router.get("/:id/assignments", authorize(...PROJECT_VIEWERS), projectController.getProjectAssignments);
router.post("/:id/assignments", authorize(USER_ROLES.GENERAL_MANAGER), validateAssignStaff, projectController.assignStaff);
router.delete("/:id/assignments/:assignmentId", authorize(USER_ROLES.GENERAL_MANAGER), projectController.removeStaffAssignment);

// Staff requests (PM request review by GM)
router.get("/:id/staff-requests", authorize(...PROJECT_VIEWERS), projectController.getStaffRequests);
router.patch("/:id/staff-requests/:requestId", authorize(USER_ROLES.GENERAL_MANAGER), projectController.reviewStaffRequest);

// Status, Archive, Delete
router.patch("/:id/status", authorize(USER_ROLES.GENERAL_MANAGER, USER_ROLES.PROJECT_MANAGER), validateStatusUpdate, projectController.updateProjectStatus);
router.patch("/:id/archive", authorize(USER_ROLES.GENERAL_MANAGER), projectController.archiveProject);
router.delete("/:id", authorize(USER_ROLES.GENERAL_MANAGER), projectController.deleteProject);

export default router;
