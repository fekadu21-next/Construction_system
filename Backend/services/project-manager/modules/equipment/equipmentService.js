import { pmEquipmentRepository } from "../../../../repositories/project-manager/modules/equipment/equipmentRepository.js";

export const pmEquipmentService = {
  async getEquipmentOverview(pmUserId, query) {
    return await pmEquipmentRepository.getEquipmentOverview(pmUserId, query);
  },

  async getEquipmentById(equipmentId) {
    const equipment = await pmEquipmentRepository.getEquipmentById(equipmentId);
    if (!equipment) {
      const error = new Error("Equipment not found");
      error.statusCode = 404;
      throw error;
    }
    return equipment;
  },

  async getEquipmentRequests(pmUserId, query) {
    return await pmEquipmentRepository.getEquipmentRequests(pmUserId, query);
  },

  async approveEquipmentRequest(requestId, pmUserId, pmUser, data) {
    return await pmEquipmentRepository.approveEquipmentRequest(requestId, pmUserId, pmUser, data);
  },

  async rejectEquipmentRequest(requestId, pmUserId, pmUser, data) {
    return await pmEquipmentRepository.rejectEquipmentRequest(requestId, pmUserId, pmUser, data);
  },

  async requestChangesEquipmentRequest(requestId, pmUserId, pmUser, data) {
    return await pmEquipmentRepository.requestChangesEquipmentRequest(requestId, pmUserId, pmUser, data);
  },

  async getUtilizationAndMaintenance(pmUserId, query) {
    return await pmEquipmentRepository.getUtilizationAndMaintenance(pmUserId, query);
  }
};
