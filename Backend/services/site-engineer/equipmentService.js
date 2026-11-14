import { seEquipmentRepository } from "../../repositories/site-engineer/equipmentRepository.js";

export const seEquipmentService = {
  async getInventory(userId, query) {
    return await seEquipmentRepository.getInventory(userId, query);
  },

  async getEquipmentById(equipmentId) {
    const equipment = await seEquipmentRepository.getEquipmentById(equipmentId);
    if (!equipment) {
      const error = new Error("Equipment not found");
      error.statusCode = 404;
      throw error;
    }
    return equipment;
  },

  async getEquipmentRequests(userId, query) {
    return await seEquipmentRepository.getEquipmentRequests(userId, query);
  },

  async createEquipmentRequest(userId, user, data) {
    if (!data.projectId) {
      const error = new Error("Project is required");
      error.statusCode = 400;
      throw error;
    }
    if (!data.equipmentName || !data.equipmentType) {
      const error = new Error("Equipment name and type are required");
      error.statusCode = 400;
      throw error;
    }
    if (!data.startDate || !data.endDate) {
      const error = new Error("Required start date and expected return date are required");
      error.statusCode = 400;
      throw error;
    }

    const start = new Date(data.startDate);
    const end = new Date(data.endDate);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      const error = new Error("Invalid start or end date");
      error.statusCode = 400;
      throw error;
    }
    if (start > end) {
      const error = new Error("Start date cannot be after expected return date");
      error.statusCode = 400;
      throw error;
    }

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
        const error = new Error("Start date cannot be after expected return date");
        error.statusCode = 400;
        throw error;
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
    return await seEquipmentRepository.confirmEquipmentArrival(equipmentId, userId, data);
  },

  async recordUsageLog(equipmentId, userId, data) {
    if (!data.operatingHours || parseFloat(data.operatingHours) <= 0) {
      const error = new Error("Operating hours must be a positive number");
      error.statusCode = 400;
      throw error;
    }
    if (parseFloat(data.operatingHours) > 24) {
      const error = new Error("Operating hours cannot exceed 24 hours per day");
      error.statusCode = 400;
      throw error;
    }

    return await seEquipmentRepository.recordUsageLog(equipmentId, userId, data);
  },

  async reportMaintenanceBreakdown(equipmentId, userId, data) {
    if (!data.description || data.description.trim() === '') {
      const error = new Error("Breakdown description is required");
      error.statusCode = 400;
      throw error;
    }

    return await seEquipmentRepository.reportMaintenanceBreakdown(equipmentId, userId, data);
  },

  async confirmReturn(equipmentId, userId, data) {
    return await seEquipmentRepository.confirmReturn(equipmentId, userId, data);
  },

  async getUsageHistory(userId, query) {
    return await seEquipmentRepository.getUsageHistory(userId, query);
  }
};
