import { pmMaterialTrackingRepository } from "../../../../repositories/project-manager/index.js";

export const pmMaterialTrackingService = {
  /**
   * Get material tracking dashboard data (KPIs, usage chart, alerts, inventory)
   */
  async getMaterialTracking(managerId, query) {
    return pmMaterialTrackingRepository.getMaterialTracking(managerId, query);
  },

  /**
   * Get comprehensive material details drawer data
   */
  async getMaterialDetails(managerId, materialId, projectId) {
    if (!materialId || !projectId) {
      const error = new Error("Both materialId and projectId are required");
      error.statusCode = 400;
      throw error;
    }
    return pmMaterialTrackingRepository.getMaterialDetails(managerId, materialId, projectId);
  },

  /**
   * Get Procurement deliveries list (Read-only for Project Manager)
   */
  async getDeliveries(managerId, query) {
    return pmMaterialTrackingRepository.getDeliveries(managerId, query);
  },

  /**
   * Get all active alerts
   */
  async getAllAlerts(managerId, query) {
    return pmMaterialTrackingRepository.getAllAlerts(managerId, query);
  },
};
