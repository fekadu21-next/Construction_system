import { pmTaskRepository } from "../../repositories/project-manager/index.js";

export const pmTaskService = {
  async getTasks(managerId, query) {
    return pmTaskRepository.getTasks(managerId, query);
  },

  async getTaskById(managerId, taskId) {
    if (!taskId) {
      const error = new Error("Task ID is required.");
      error.statusCode = 400;
      throw error;
    }
    return pmTaskRepository.getTaskById(managerId, taskId);
  },

  async getAssignees(managerId, projectId) {
    return pmTaskRepository.getAssignees(managerId, projectId);
  },

  async createTask(managerId, taskData) {
    if (!taskData.projectId) {
      const error = new Error("Project ID is required to create a task.");
      error.statusCode = 400;
      throw error;
    }
    const name = taskData.taskName || taskData.name || taskData.title;
    if (!name || !name.trim()) {
      const error = new Error("Task title is required.");
      error.statusCode = 400;
      throw error;
    }
    if (!taskData.assignedToId) {
      const error = new Error("Assigned Site Engineer is required.");
      error.statusCode = 400;
      throw error;
    }
    if (!taskData.dueDate) {
      const error = new Error("Due date is required.");
      error.statusCode = 400;
      throw error;
    }
    return pmTaskRepository.createTask(managerId, { ...taskData, taskName: name.trim() });
  },

  async updateTask(managerId, taskId, updateData) {
    if (!taskId) {
      const error = new Error("Task ID is required.");
      error.statusCode = 400;
      throw error;
    }
    return pmTaskRepository.updateTask(managerId, taskId, updateData);
  },

  async reassignTask(managerId, taskId, data) {
    if (!taskId) {
      const error = new Error("Task ID is required.");
      error.statusCode = 400;
      throw error;
    }
    if (!data.assignedToId) {
      const error = new Error("New assigned engineer is required.");
      error.statusCode = 400;
      throw error;
    }
    return pmTaskRepository.reassignTask(managerId, taskId, data);
  },

  async reviewTask(managerId, taskId, data) {
    if (!taskId) {
      const error = new Error("Task ID is required.");
      error.statusCode = 400;
      throw error;
    }
    if (!data.decision || !["APPROVED", "REVISION_REQUESTED"].includes(data.decision)) {
      const error = new Error("Review decision must be 'APPROVED' or 'REVISION_REQUESTED'.");
      error.statusCode = 400;
      throw error;
    }
    return pmTaskRepository.reviewTask(managerId, taskId, data);
  },

  async cancelTask(managerId, taskId, data = {}) {
    if (!taskId) {
      const error = new Error("Task ID is required.");
      error.statusCode = 400;
      throw error;
    }
    return pmTaskRepository.cancelTask(managerId, taskId, data);
  },

  async addAttachment(managerId, taskId, data) {
    if (!taskId) {
      const error = new Error("Task ID is required.");
      error.statusCode = 400;
      throw error;
    }
    return pmTaskRepository.addAttachment(managerId, taskId, data);
  },

  async deleteTask(managerId, taskId) {
    if (!taskId) {
      const error = new Error("Task ID is required.");
      error.statusCode = 400;
      throw error;
    }
    return pmTaskRepository.deleteTask(managerId, taskId);
  },
};
