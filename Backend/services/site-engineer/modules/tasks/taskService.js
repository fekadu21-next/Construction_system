import { seTaskRepository } from "../../../../repositories/site-engineer/index.js";
import { pmScheduleRepository } from "../../../../repositories/project-manager/index.js";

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

  /**
   * SE accepts assigned activity
   */
  async acceptTask(taskId, engineerId) {
    return seTaskRepository.acceptTask(taskId, engineerId);
  },

  /**
   * SE rejects assigned activity with reason
   */
  async rejectTask(taskId, engineerId, data) {
    return seTaskRepository.rejectTask(taskId, engineerId, data || {});
  },

  /**
   * SE starts activity
   */
  async startTask(taskId, engineerId) {
    return seTaskRepository.startTask(taskId, engineerId);
  },

  /**
   * SE resumes work on revision requested activity
   */
  async continueTask(taskId, engineerId) {
    return seTaskRepository.continueTask(taskId, engineerId);
  },
};
