import { seTaskRepository } from "../../repositories/site-engineer/index.js";
import { pmScheduleRepository } from "../../repositories/project-manager/index.js";

export const seTaskService = {
  /**
   * Get paginated assigned tasks with filters
   */
  async getTasks(engineerId, query) {
    return seTaskRepository.findAssignedTasks(engineerId, query);
  },

  /**
   * Get single task details ensuring assignment
   */
  async getTaskById(taskId, engineerId) {
    const task = await seTaskRepository.findById(taskId, engineerId);
    if (!task) {
      const error = new Error("Task not found or not assigned to you.");
      error.statusCode = 404;
      throw error;
    }
    return task;
  },

  /**
   * Update task progress, work descriptions, attachments & status with historical tracking
   */
  async updateTaskProgress(taskId, engineerId, data) {
    await this.getTaskById(taskId, engineerId);
    return seTaskRepository.updateProgress(taskId, engineerId, data);
  },

  /**
   * Report milestone completion for Project Manager verification
   */
  async reportMilestoneCompletion(milestoneId, engineerId, data) {
    return pmScheduleRepository.reportMilestoneCompletion(milestoneId, data, engineerId);
  },

  /**
   * Get historical progress audit trail for a task
   */
  async getProgressHistory(taskId, engineerId) {
    await this.getTaskById(taskId, engineerId);
    return seTaskRepository.getProgressHistory(taskId);
  },
};
