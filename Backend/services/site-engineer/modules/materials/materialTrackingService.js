import { seMaterialTrackingRepository } from "../../../../repositories/site-engineer/modules/materials/materialTrackingRepository.js";

export const seMaterialTrackingService = {
  async getInventory(engineerId, query) {
    return seMaterialTrackingRepository.getInventory(engineerId, query);
  },

  async getDeliveries(engineerId, query) {
    return seMaterialTrackingRepository.getDeliveries(engineerId, query);
  },

  async confirmDelivery(engineerId, deliveryId, data) {
    if (!deliveryId) {
      const err = new Error("Delivery ID is required.");
      err.statusCode = 400;
      throw err;
    }
    return seMaterialTrackingRepository.confirmDelivery(engineerId, deliveryId, data);
  },

  async recordConsumption(engineerId, data) {
    if (!data.projectId) {
      const err = new Error("Project ID is required.");
      err.statusCode = 400;
      throw err;
    }
    if (!data.materialId) {
      const err = new Error("Material ID is required.");
      err.statusCode = 400;
      throw err;
    }
    if (!data.quantity || Number(data.quantity) <= 0) {
      const err = new Error("Valid positive quantity is required.");
      err.statusCode = 400;
      throw err;
    }
    return seMaterialTrackingRepository.recordConsumption(engineerId, data);
  },

  async getConsumptions(engineerId, query) {
    return seMaterialTrackingRepository.getConsumptions(engineerId, query);
  },

  async getTransactions(engineerId, query) {
    return seMaterialTrackingRepository.getTransactions(engineerId, query);
  },
};
