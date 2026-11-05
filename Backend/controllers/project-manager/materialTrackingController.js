import { pmMaterialTrackingService } from "../../services/project-manager/index.js";

export const pmMaterialTrackingController = {
  /**
   * GET /api/project-manager/material-tracking
   * Returns dashboard metrics, usage overview chart, alerts, and inventory table
   */
  async getMaterialTracking(req, res) {
    try {
      const managerId = req.userId;
      const data = await pmMaterialTrackingService.getMaterialTracking(managerId, req.query);
      res.json({
        success: true,
        data,
      });
    } catch (error) {
      console.error("PM getMaterialTracking error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to fetch material usage and tracking data",
      });
    }
  },

  /**
   * GET /api/project-manager/material-tracking/materials/:materialId
   * Returns complete material details, delivery history, consumption history, and adjustments
   */
  async getMaterialDetails(req, res) {
    try {
      const managerId = req.userId;
      const { materialId } = req.params;
      const { projectId } = req.query;

      const data = await pmMaterialTrackingService.getMaterialDetails(managerId, materialId, projectId);
      res.json({
        success: true,
        data,
      });
    } catch (error) {
      console.error("PM getMaterialDetails error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to fetch material details",
      });
    }
  },

  /**
   * GET /api/project-manager/material-tracking/deliveries
   * Returns procurement deliveries for assigned projects (Read-only for PM)
   */
  async getDeliveries(req, res) {
    try {
      const managerId = req.userId;
      const data = await pmMaterialTrackingService.getDeliveries(managerId, req.query);
      res.json({
        success: true,
        data,
      });
    } catch (error) {
      console.error("PM getDeliveries error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to fetch material deliveries",
      });
    }
  },

  /**
   * GET /api/project-manager/material-tracking/alerts
   * Returns active material alerts
   */
  async getAllAlerts(req, res) {
    try {
      const managerId = req.userId;
      const data = await pmMaterialTrackingService.getAllAlerts(managerId, req.query);
      res.json({
        success: true,
        data,
      });
    } catch (error) {
      console.error("PM getAllAlerts error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to fetch material alerts",
      });
    }
  },
};
