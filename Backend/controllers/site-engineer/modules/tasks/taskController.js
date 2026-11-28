import { seTaskService } from "../../../../services/site-engineer/index.js";

export const seTaskController = {
  async getTasks(req, res, next) {
    try {
      const result = await seTaskService.getTasks(req.userId, req.query);
      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  },

  async getTaskById(req, res, next) {
    try {
      const task = await seTaskService.getTaskById(req.params.taskId, req.userId);
      res.json({
        success: true,
        data: task,
      });
    } catch (error) {
      next(error);
    }
  },

  async updateProgress(req, res, next) {
    try {
      const updated = await seTaskService.updateTaskProgress(req.params.taskId, req.userId, req.body);
      res.json({
        success: true,
        message: "Task progress updated successfully.",
        data: updated,
      });
    } catch (error) {
      next(error);
    }
  },

  async reportMilestoneCompletion(req, res, next) {
    try {
      const { milestoneId } = req.params;
      const result = await seTaskService.reportMilestoneCompletion(milestoneId, req.userId, req.body);
      res.json({
        success: true,
        message: "Milestone completion reported successfully for Project Manager verification.",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  },

  async getProgressHistory(req, res, next) {
    try {
      const { taskId } = req.params;
      const data = await seTaskService.getProgressHistory(taskId, req.userId);
      res.json({
        success: true,
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  async acceptTask(req, res, next) {
    try {
      const { taskId } = req.params;
      const data = await seTaskService.acceptTask(taskId, req.userId);
      res.json({
        success: true,
        message: "Activity accepted successfully.",
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  async rejectTask(req, res, next) {
    try {
      const { taskId } = req.params;
      const data = await seTaskService.rejectTask(taskId, req.userId, req.body);
      res.json({
        success: true,
        message: "Activity rejected and notification sent to Project Manager.",
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  async startTask(req, res, next) {
    try {
      const { taskId } = req.params;
      const data = await seTaskService.startTask(taskId, req.userId);
      res.json({
        success: true,
        message: "Activity started successfully.",
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  async continueTask(req, res, next) {
    try {
      const { taskId } = req.params;
      const data = await seTaskService.continueTask(taskId, req.userId);
      res.json({
        success: true,
        message: "Work resumed on activity.",
        data,
      });
    } catch (error) {
      next(error);
    }
  },
};
