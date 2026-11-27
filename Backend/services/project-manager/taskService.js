import prisma from "../../config/prisma.js";
import { pmTaskRepository } from "../../repositories/project-manager/index.js";
import { verifyPMProjectAccess } from "../../utils/projectAuth.js";

async function verifyTaskAccess(taskId, managerId, userRole, opts = {}) {
  const task = await prisma.task.findUnique({ where: { id: taskId }, select: { projectId: true } });
  if (!task) {
    const error = new Error("Task not found.");
    error.statusCode = 404;
    throw error;
  }
  await verifyPMProjectAccess(task.projectId, managerId, userRole, opts);
}

export const pmTaskService = {
  async getTasks(managerId, query, userRole) {
    if (query?.projectId && query.projectId !== "ALL") {
      await verifyPMProjectAccess(query.projectId, managerId, userRole);
    }
    return pmTaskRepository.getTasks(managerId, query);
  },

  async getTaskById(managerId, taskId, userRole) {
    if (!taskId) {
      const error = new Error("Task ID is required.");
      error.statusCode = 400;
      throw error;
    }
    await verifyTaskAccess(taskId, managerId, userRole);
    return pmTaskRepository.getTaskById(managerId, taskId);
  },

  async getAssignees(managerId, projectId, userRole) {
    if (!projectId || projectId === "ALL") {
      return { users: [] };
    }
    await verifyPMProjectAccess(projectId, managerId, userRole);
    return pmTaskRepository.getAssignees(managerId, projectId);
  },

  async createTask(managerId, taskData, userRole) {
    await verifyPMProjectAccess(taskData.projectId, managerId, userRole, { requireWritable: true });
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

  async updateTask(managerId, taskId, updateData, userRole) {
    if (!taskId) {
      const error = new Error("Task ID is required.");
      error.statusCode = 400;
      throw error;
    }
    await verifyTaskAccess(taskId, managerId, userRole, { requireWritable: true });
    return pmTaskRepository.updateTask(managerId, taskId, updateData);
  },

  async reassignTask(managerId, taskId, data, userRole) {
    if (!taskId) {
      const error = new Error("Task ID is required.");
      error.statusCode = 400;
      throw error;
    }
    await verifyTaskAccess(taskId, managerId, userRole, { requireWritable: true });
    if (!data.assignedToId) {
      const error = new Error("New assigned engineer is required.");
      error.statusCode = 400;
      throw error;
    }
    return pmTaskRepository.reassignTask(managerId, taskId, data);
  },

  async reviewTask(managerId, taskId, data, userRole) {
    if (!taskId) {
      const error = new Error("Task ID is required.");
      error.statusCode = 400;
      throw error;
    }
    await verifyTaskAccess(taskId, managerId, userRole, { requireWritable: true });
    if (!data.decision || !["APPROVED", "REVISION_REQUESTED"].includes(data.decision)) {
      const error = new Error("Review decision must be 'APPROVED' or 'REVISION_REQUESTED'.");
      error.statusCode = 400;
      throw error;
    }
    return pmTaskRepository.reviewTask(managerId, taskId, data);
  },

  async cancelTask(managerId, taskId, data = {}, userRole) {
    if (!taskId) {
      const error = new Error("Task ID is required.");
      error.statusCode = 400;
      throw error;
    }
    await verifyTaskAccess(taskId, managerId, userRole, { requireWritable: true });
    return pmTaskRepository.cancelTask(managerId, taskId, data);
  },

  async addAttachment(managerId, taskId, data, userRole) {
    if (!taskId) {
      const error = new Error("Task ID is required.");
      error.statusCode = 400;
      throw error;
    }
    await verifyTaskAccess(taskId, managerId, userRole, { requireWritable: true });
    return pmTaskRepository.addAttachment(managerId, taskId, data);
  },

  async deleteTask(managerId, taskId, userRole) {
    if (!taskId) {
      const error = new Error("Task ID is required.");
      error.statusCode = 400;
      throw error;
    }
    await verifyTaskAccess(taskId, managerId, userRole, { requireWritable: true });
    return pmTaskRepository.deleteTask(managerId, taskId);
  },
};
