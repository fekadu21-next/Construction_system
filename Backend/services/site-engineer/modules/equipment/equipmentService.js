import { seEquipmentRepository } from "../../../../repositories/site-engineer/modules/equipment/equipmentRepository.js";
import { seProjectService } from "../projects/projectService.js";
import { badRequest, notFound } from "../../../shared/httpError.js";

async function loadAccessibleEquipment(equipmentId, userId, projectId = null) {
  const equipment = await seEquipmentRepository.getEquipmentById(equipmentId);
  if (!equipment) {
    throw notFound("Equipment not found");
  }
  const scopeProjectId = projectId || equipment.projectId;
  if (scopeProjectId && userId) {
    await seProjectService.ensureProjectAssigned(scopeProjectId, userId);
  }
  return equipment;
}

export const seEquipmentService = {
  async getInventory(userId, query) {
    return await seEquipmentRepository.getInventory(userId, query);
  },

  async getEquipmentById(equipmentId, userId) {
    return await loadAccessibleEquipment(equipmentId, userId);
  },

  async getEquipmentRequests(userId, query) {
    return await seEquipmentRepository.getEquipmentRequests(userId, query);
  },

  async createEquipmentRequest(userId, user, data) {
    if (!data.projectId) {
      throw badRequest("Project is required");
    }
    if (!data.equipmentName || !data.equipmentType) {
      throw badRequest("Equipment name and type are required");
    }
    if (!data.startDate || !data.endDate) {
      throw badRequest("Required start date and expected return date are required");
    }

    const start = new Date(data.startDate);
    const end = new Date(data.endDate);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      throw badRequest("Invalid start or end date");
    }
    if (start > end) {
      throw badRequest("Start date cannot be after expected return date");
    }

    await seProjectService.ensureProjectAssigned(data.projectId, userId);

    const payload = {
      ...data,
      requestedByName: user.fullName || "Site Engineer"
    };

    return await seEquipmentRepository.createEquipmentRequest(userId, payload);
  },

  async updateEquipmentRequest(requestId, userId, user, data) {
    if (data.startDate && data.endDate) {
      const start = new Date(data.startDate);
      const end = new Date(data.endDate);
      if (start > end) {
        throw badRequest("Start date cannot be after expected return date");
      }
    }

    const payload = {
      ...data,
      requestedByName: user.fullName || "Site Engineer"
    };

    return await seEquipmentRepository.updateEquipmentRequest(requestId, userId, payload);
  },

  async cancelEquipmentRequest(requestId, userId) {
    return await seEquipmentRepository.cancelEquipmentRequest(requestId, userId);
  },

  async confirmEquipmentArrival(equipmentId, userId, data) {
    await loadAccessibleEquipment(equipmentId, userId);
    return await seEquipmentRepository.confirmEquipmentArrival(equipmentId, userId, data);
  },

  async recordUsageLog(equipmentId, userId, data) {
    if (!data.operatingHours || parseFloat(data.operatingHours) <= 0) {
      throw badRequest("Operating hours must be a positive number");
    }
    if (parseFloat(data.operatingHours) > 24) {
      throw badRequest("Operating hours cannot exceed 24 hours per day");
    }

    await loadAccessibleEquipment(equipmentId, userId, data.projectId);
    return await seEquipmentRepository.recordUsageLog(equipmentId, userId, data);
  },

  async reportMaintenanceBreakdown(equipmentId, userId, data) {
    if (!data.description || data.description.trim() === "") {
      throw badRequest("Breakdown description is required");
    }

    await loadAccessibleEquipment(equipmentId, userId, data.projectId);
    return await seEquipmentRepository.reportMaintenanceBreakdown(equipmentId, userId, data);
  },

  async confirmReturn(equipmentId, userId, data) {
    await loadAccessibleEquipment(equipmentId, userId);
    return await seEquipmentRepository.confirmReturn(equipmentId, userId, data);
  },

  async getUsageHistory(userId, query) {
    return await seEquipmentRepository.getUsageHistory(userId, query);
  }
};