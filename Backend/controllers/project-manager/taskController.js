import { pmTaskService } from "../../services/project-manager/index.js";

export const pmTaskController = {
  /**
   * GET /api/project-manager/tasks
   */
  async getTasks(req, res) {
    try {
      const managerId = req.userId;
      const data = await pmTaskService.getTasks(managerId, req.query, req.userRole);
      res.json({
        success: true,
        data,
      });
    } catch (error) {
      console.error("PM getTasks error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to fetch project tasks",
      });
    }
  },

  /**
   * GET /api/project-manager/tasks/:taskId
   */
  async getTaskById(req, res) {
    try {
      const managerId = req.userId;
      const { taskId } = req.params;
      const data = await pmTaskService.getTaskById(managerId, taskId, req.userRole);
      res.json({
        success: true,
        data,
      });
    } catch (error) {
      console.error("PM getTaskById error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to fetch task details",
      });
    }
  },

  /**
   * GET /api/project-manager/tasks/assignees
   */
  async getAssignees(req, res) {
    try {
      const managerId = req.userId;
      const { projectId } = req.query;
      const data = await pmTaskService.getAssignees(managerId, projectId, req.userRole);
      res.json({
        success: true,
        data,
      });
    } catch (error) {
      console.error("PM getAssignees error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to fetch task assignees",
      });
    }
  },

  /**
   * POST /api/project-manager/tasks
   */
  async createTask(req, res) {
    try {
      const managerId = req.userId;
      const task = await pmTaskService.createTask(managerId, req.body, req.userRole);
      res.status(201).json({
        success: true,
        message: "Task created and assigned successfully",
        data: task,
      });
    } catch (error) {
      console.error("PM createTask error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to create task",
      });
    }
  },

  /**
   * PATCH /api/project-manager/tasks/:taskId
   */
  async updateTask(req, res) {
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
      console.error("PM updateTask error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to update task",
      });
    }
  },

  /**
   * PATCH /api/project-manager/tasks/:taskId/reassign
   */
  async reassignTask(req, res) {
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
      console.error("PM reassignTask error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to reassign task",
      });
    }
  },

  /**
   * PATCH /api/project-manager/tasks/:taskId/review
   */
  async reviewTask(req, res) {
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
      console.error("PM reviewTask error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to review task",
      });
    }
  },

  /**
   * PATCH /api/project-manager/tasks/:taskId/cancel
   */
  async cancelTask(req, res) {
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
      console.error("PM cancelTask error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to cancel task",
      });
    }
  },

  /**
   * POST /api/project-manager/tasks/:taskId/attachments
   */
  async addAttachment(req, res) {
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
      console.error("PM addAttachment error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to add attachment",
      });
    }
  },

  /**
   * DELETE /api/project-manager/tasks/:taskId
   */
  async deleteTask(req, res) {
    try {
      const managerId = req.userId;
      const { taskId } = req.params;
      const result = await pmTaskService.deleteTask(managerId, taskId, req.userRole);
      res.json({
        success: true,
        message: result.message || "Task deleted successfully",
      });
    } catch (error) {
      console.error("PM deleteTask error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to delete task",
      });
    }
  },
};
