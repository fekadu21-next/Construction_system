import prisma from "../../config/prisma.js";
import { pmScheduleRepository } from "../../repositories/project-manager/index.js";
import { verifyPMProjectAccess } from "../../utils/projectAuth.js";

async function getTaskProjectId(taskId) {
  const task = await prisma.task.findUnique({ where: { id: taskId }, select: { projectId: true } });
  if (!task) {
    const err = new Error("Activity not found.");
    err.statusCode = 404;
    throw err;
  }
  return task.projectId;
}

async function getMilestoneProjectId(milestoneId) {
  const milestone = await prisma.milestone.findUnique({ where: { id: milestoneId }, select: { projectId: true } });
  if (!milestone) {
    const err = new Error("Milestone not found.");
    err.statusCode = 404;
    throw err;
  }
  return milestone.projectId;
}

export const pmScheduleService = {
  async getProjectSchedule(projectId, managerId, userRole) {
    await verifyPMProjectAccess(projectId, managerId, userRole);
    return pmScheduleRepository.getProjectSchedule(projectId, managerId);
  },

  async getActivities(projectId, managerId, query, userRole) {
    await verifyPMProjectAccess(projectId, managerId, userRole);
    return pmScheduleRepository.getActivities(projectId, managerId, query);
  },

  async findActivityById(activityId, managerId, userRole) {
    if (!activityId) {
      const error = new Error("Activity ID is required.");
      error.statusCode = 400;
      throw error;
    }
    const projectId = await getTaskProjectId(activityId);
    await verifyPMProjectAccess(projectId, managerId, userRole);
    return pmScheduleRepository.findActivityById(activityId);
  },

  async createActivity(projectId, data, creatorId, userRole) {
    await verifyPMProjectAccess(projectId, creatorId, userRole, { requireWritable: true });
    const name = data.taskName || data.name || data.title;
    if (!name || !name.trim()) {
      const error = new Error("Activity title/name is required.");
      error.statusCode = 400;
      throw error;
    }
    return pmScheduleRepository.createActivity(
      projectId,
      { ...data, taskName: name.trim() },
      creatorId
    );
  },

  async updateActivity(activityId, data, managerId, userRole) {
    if (!activityId) {
      const error = new Error("Activity ID is required.");
      error.statusCode = 400;
      throw error;
    }
    const projectId = await getTaskProjectId(activityId);
    await verifyPMProjectAccess(projectId, managerId, userRole, { requireWritable: true });
    return pmScheduleRepository.updateActivity(activityId, data);
  },

  async deleteActivity(activityId, managerId, userRole) {
    if (!activityId) {
      const error = new Error("Activity ID is required.");
      error.statusCode = 400;
      throw error;
    }
    const projectId = await getTaskProjectId(activityId);
    await verifyPMProjectAccess(projectId, managerId, userRole, { requireWritable: true });
    return pmScheduleRepository.deleteActivity(activityId);
  },

  async addDependency(predecessorId, successorId, dependencyType, lagDays, managerId, userRole) {
    if (!predecessorId || !successorId) {
      const error = new Error("Both predecessor and successor activity IDs are required.");
      error.statusCode = 400;
      throw error;
    }
    const [predProjId, succProjId] = await Promise.all([
      getTaskProjectId(predecessorId),
      getTaskProjectId(successorId),
    ]);
    if (predProjId !== succProjId) {
      const error = new Error("Dependencies can only link activities within the same project.");
      error.statusCode = 400;
      throw error;
    }
    await verifyPMProjectAccess(succProjId, managerId, userRole, { requireWritable: true });
    return pmScheduleRepository.addDependency(predecessorId, successorId, dependencyType, lagDays);
  },

  async removeDependency(dependencyId, managerId, userRole) {
    if (!dependencyId) {
      const error = new Error("Dependency ID is required.");
      error.statusCode = 400;
      throw error;
    }
    const dep = await prisma.taskDependency.findUnique({
      where: { id: dependencyId },
      include: { successor: { select: { projectId: true } } },
    });
    if (!dep) {
      const error = new Error("Dependency not found.");
      error.statusCode = 404;
      throw error;
    }
    await verifyPMProjectAccess(dep.successor.projectId, managerId, userRole, { requireWritable: true });
    return pmScheduleRepository.removeDependency(dependencyId);
  },

  async recordProgressUpdate(activityId, data, submittedById, userRole) {
    if (!activityId) {
      const error = new Error("Activity ID is required.");
      error.statusCode = 400;
      throw error;
    }
    const projectId = await getTaskProjectId(activityId);
    await verifyPMProjectAccess(projectId, submittedById, userRole, { requireWritable: true });
    if (data.progressPercent === undefined && !data.status && !data.notes) {
      const error = new Error("Progress percentage, status, or notes are required.");
      error.statusCode = 400;
      throw error;
    }
    return pmScheduleRepository.recordProgressUpdate(activityId, data, submittedById);
  },

  async getProgressHistory(activityId, managerId, userRole) {
    if (!activityId) {
      const error = new Error("Activity ID is required.");
      error.statusCode = 400;
      throw error;
    }
    const projectId = await getTaskProjectId(activityId);
    await verifyPMProjectAccess(projectId, managerId, userRole);
    return pmScheduleRepository.getProgressHistory(activityId);
  },

  async getMilestones(projectId, managerId, query, userRole) {
    await verifyPMProjectAccess(projectId, managerId, userRole);
    return pmScheduleRepository.getMilestones(projectId, managerId, query);
  },

  async createMilestone(projectId, data, creatorId, userRole) {
    await verifyPMProjectAccess(projectId, creatorId, userRole, { requireWritable: true });
    const name = data.milestoneName || data.name || data.title;
    if (!name || !name.trim()) {
      const error = new Error("Milestone title/name is required.");
      error.statusCode = 400;
      throw error;
    }
    const targetDate = data.dueDate || data.targetDate;
    if (!targetDate) {
      const error = new Error("Target date is required for milestones.");
      error.statusCode = 400;
      throw error;
    }
    return pmScheduleRepository.createMilestone(
      projectId,
      {
        ...data,
        milestoneName: name.trim(),
        name: name.trim(),
        dueDate: targetDate,
        targetDate: targetDate,
      },
      creatorId
    );
  },

  async updateMilestone(milestoneId, data, managerId, userRole) {
    if (!milestoneId) {
      const error = new Error("Milestone ID is required.");
      error.statusCode = 400;
      throw error;
    }
    const projectId = await getMilestoneProjectId(milestoneId);
    await verifyPMProjectAccess(projectId, managerId, userRole, { requireWritable: true });
    return pmScheduleRepository.updateMilestone(milestoneId, data);
  },

  async deleteMilestone(milestoneId, managerId, userRole) {
    if (!milestoneId) {
      const error = new Error("Milestone ID is required.");
      error.statusCode = 400;
      throw error;
    }
    const projectId = await getMilestoneProjectId(milestoneId);
    await verifyPMProjectAccess(projectId, managerId, userRole, { requireWritable: true });
    return pmScheduleRepository.deleteMilestone(milestoneId);
  },

  async reportMilestoneCompletion(milestoneId, data, reporterId) {
    if (!milestoneId) {
      const error = new Error("Milestone ID is required.");
      error.statusCode = 400;
      throw error;
    }
    return pmScheduleRepository.reportMilestoneCompletion(milestoneId, data, reporterId);
  },

  async verifyMilestone(milestoneId, data, verifierId, userRole) {
    if (!milestoneId) {
      const error = new Error("Milestone ID is required.");
      error.statusCode = 400;
      throw error;
    }
    const projectId = await getMilestoneProjectId(milestoneId);
    await verifyPMProjectAccess(projectId, verifierId, userRole, { requireWritable: true });
    if (!data.decision || !["VERIFIED", "REJECTED"].includes(data.decision)) {
      const error = new Error("Verification decision must be 'VERIFIED' or 'REJECTED'.");
      error.statusCode = 400;
      throw error;
    }
    return pmScheduleRepository.verifyMilestone(milestoneId, data, verifierId);
  },

  async getCalendarEvents(projectId, managerId, query, userRole) {
    await verifyPMProjectAccess(projectId, managerId, userRole);
    return pmScheduleRepository.getCalendarEvents(projectId, managerId, query);
  },

  async getScheduleMonitoring(projectId, managerId, userRole) {
    await verifyPMProjectAccess(projectId, managerId, userRole);
    return pmScheduleRepository.getScheduleMonitoring(projectId, managerId);
  },
};
