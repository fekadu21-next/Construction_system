import { pmTaskService } from "../../../../services/project-manager/index.js";

export const pmTaskController = {
  /**
   * GET /api/project-manager/tasks
   */
  async getTasks(req, res, next) {
    try {
      const managerId = req.userId;
      const data = await pmTaskService.getTasks(managerId, req.query, req.userRole);
      res.json({
        success: true,
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * GET /api/project-manager/tasks/:taskId
   */
  async getTaskById(req, res, next) {
    try {
      const managerId = req.userId;
      const { taskId } = req.params;
      const data = await pmTaskService.getTaskById(managerId, taskId, req.userRole);
      res.json({
        success: true,
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * GET /api/project-manager/tasks/assignees
   */
  async getAssignees(req, res, next) {
    try {
      const managerId = req.userId;
      const { projectId } = req.query;
      const data = await pmTaskService.getAssignees(managerId, projectId, req.userRole);
      res.json({
        success: true,
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * POST /api/project-manager/tasks
   */
  async createTask(req, res, next) {
    try {
      const managerId = req.userId;
      const task = await pmTaskService.createTask(managerId, req.body, req.userRole);
      res.status(201).json({
        success: true,
        message: "Task created and assigned successfully",
        data: task,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * PATCH /api/project-manager/tasks/:taskId
   */
  async updateTask(req, res, next) {
    try {
      const managerId = req.userId;
      const { taskId } = req.params;
      const task = await pmTaskService.updateTask(managerId, taskId, req.body, req.userRole);
      res.json({
        success: true,
        message: "Task updated successfully",
        data: task,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * PATCH /api/project-manager/tasks/:taskId/reassign
   */
  async reassignTask(req, res, next) {
    try {
      const managerId = req.userId;
      const { taskId } = req.params;
      const task = await pmTaskService.reassignTask(managerId, taskId, req.body, req.userRole);
      res.json({
        success: true,
        message: "Task reassigned successfully",
        data: task,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * PATCH /api/project-manager/tasks/:taskId/review
   */
  async reviewTask(req, res, next) {
    try {
      const managerId = req.userId;
      const { taskId } = req.params;
      const task = await pmTaskService.reviewTask(managerId, taskId, req.body, req.userRole);
      res.json({
        success: true,
        message: req.body.decision === "APPROVED" ? "Task approved and marked completed!" : "Task revision requested.",
        data: task,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * PATCH /api/project-manager/tasks/:taskId/cancel
   */
  async cancelTask(req, res, next) {
    try {
      const managerId = req.userId;
      const { taskId } = req.params;
      const task = await pmTaskService.cancelTask(managerId, taskId, req.body, req.userRole);
      res.json({
        success: true,
        message: "Task cancelled successfully",
        data: task,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * POST /api/project-manager/tasks/:taskId/attachments
   */
  async addAttachment(req, res, next) {
    try {
      const managerId = req.userId;
      const { taskId } = req.params;
      const task = await pmTaskService.addAttachment(managerId, taskId, req.body, req.userRole);
      res.json({
        success: true,
        message: "Attachment added successfully",
        data: task,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * DELETE /api/project-manager/tasks/:taskId
   */
  async deleteTask(req, res, next) {
    try {
      const managerId = req.userId;
      const { taskId } = req.params;
      const result = await pmTaskService.deleteTask(managerId, taskId, req.userRole);
      res.json({
        success: true,
        message: result.message || "Task deleted successfully",
      });
    } catch (error) {
      next(error);
    }
  },
};
