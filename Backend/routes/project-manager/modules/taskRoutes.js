import express from "express";
import { pmTaskController } from "../../../controllers/project-manager/index.js";

const router = express.Router();

router.get("/tasks", pmTaskController.getTasks);
router.get("/tasks/assignees", pmTaskController.getAssignees); // must stay above /tasks/:taskId
router.get("/tasks/:taskId", pmTaskController.getTaskById);
router.post("/tasks", pmTaskController.createTask);
router.patch("/tasks/:taskId", pmTaskController.updateTask);
router.patch("/tasks/:taskId/reassign", pmTaskController.reassignTask);
router.patch("/tasks/:taskId/review", pmTaskController.reviewTask);
router.patch("/tasks/:taskId/cancel", pmTaskController.cancelTask);
router.post("/tasks/:taskId/attachments", pmTaskController.addAttachment);
router.delete("/tasks/:taskId", pmTaskController.deleteTask);

export default router;