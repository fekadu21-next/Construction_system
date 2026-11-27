import express from "express";
import {
  pmScheduleController,
  pmMilestoneController,
} from "../../../controllers/project-manager/index.js";
import {
  validateProjectIdParam,
  validateMilestoneUpdate,
} from "../../../validations/project-manager/index.js";

const router = express.Router();

// Schedule
router.get("/projects/:projectId/schedule", validateProjectIdParam, pmScheduleController.getProjectSchedule);
router.get("/projects/:projectId/calendar", validateProjectIdParam, pmScheduleController.getCalendarEvents);
router.get("/projects/:projectId/schedule-monitoring", validateProjectIdParam, pmScheduleController.getScheduleMonitoring);

// Activities
router.get("/projects/:projectId/activities", validateProjectIdParam, pmScheduleController.getActivities);
router.post("/projects/:projectId/activities", validateProjectIdParam, pmScheduleController.createActivity);
router.post("/activities", pmScheduleController.createActivity);
router.get("/activities/:activityId", pmScheduleController.getActivityById);
router.put("/activities/:activityId", pmScheduleController.updateActivity);
router.delete("/activities/:activityId", pmScheduleController.deleteActivity);
router.post("/activities/:activityId/dependencies", pmScheduleController.addDependency);
router.delete("/activities/:activityId/dependencies/:dependencyId", pmScheduleController.removeDependency);
router.post("/activities/:activityId/progress", pmScheduleController.recordProgressUpdate);
router.get("/activities/:activityId/progress", pmScheduleController.getProgressHistory);

// Milestones
router.get("/projects/:projectId/milestones", validateProjectIdParam, pmScheduleController.getMilestones);
router.post("/projects/:projectId/milestones", validateProjectIdParam, pmScheduleController.createMilestone);
router.post("/milestones", pmScheduleController.createMilestone);
router.put("/milestones/:milestoneId", pmScheduleController.updateMilestone);
router.delete("/milestones/:milestoneId", pmScheduleController.deleteMilestone);
router.patch("/milestones/:milestoneId", validateMilestoneUpdate, pmMilestoneController.updateMilestone);
router.patch("/milestones/:milestoneId/verify", pmScheduleController.verifyMilestone);

export default router;