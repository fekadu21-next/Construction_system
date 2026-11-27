import express from "express";
import { seTaskController } from "../../../controllers/site-engineer/index.js";
import { validateTaskProgressUpdate } from "../../../validations/site-engineer/index.js";

const router = express.Router();

router.get("/tasks", seTaskController.getTasks);
router.get("/tasks/:taskId", seTaskController.getTaskById);
router.patch("/tasks/:taskId/progress", validateTaskProgressUpdate, seTaskController.updateProgress);
router.patch("/tasks/:taskId/accept", seTaskController.acceptTask);
router.patch("/tasks/:taskId/reject", seTaskController.rejectTask);
router.patch("/tasks/:taskId/start", seTaskController.startTask);
router.patch("/tasks/:taskId/continue", seTaskController.continueTask);
router.get("/tasks/:taskId/progress", seTaskController.getProgressHistory);
router.get("/tasks/:taskId/history", seTaskController.getProgressHistory); // alias of /progress

router.post("/milestones/:milestoneId/report-completion", seTaskController.reportMilestoneCompletion);

export default router;