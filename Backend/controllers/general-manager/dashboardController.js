import { dashboardService } from "../../services/general-manager/dashboardService.js";

export const dashboardController = {
  async getDashboardMetrics(req, res, next) {
    try {
      const metrics = await dashboardService.getDashboardMetrics();

      res.json({
        success: true,
        data: metrics,
      });
    } catch (error) {
      console.error("Get dashboard metrics error:", error);
      res.status(500).json({
        success: false,
        message: "Unable to fetch dashboard metrics. Please try again.",
      });
    }
  },

  async getAuditLogs(req, res, next) {
    try {
      const { page, limit, action, entityType, actorUserId, search, criticalOnly, sortBy, sortOrder } = req.query;

      const result = await dashboardService.getAuditLogs({
        page: parseInt(page) || 1,
        limit: parseInt(limit) || 15,
        action: action || "",
        entityType: entityType || "",
        actorUserId: actorUserId || "",
        search: search || "",
        criticalOnly: criticalOnly === "true" || criticalOnly === true,
        sortBy: sortBy || "createdAt",
        sortOrder: sortOrder || "desc",
      });

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      console.error("Get audit logs error:", error);
      res.status(500).json({
        success: false,
        message: "Unable to fetch audit logs. Please try again.",
      });
    }
  },

  async getInventoryOverview(req, res) {
    try {
      const data = await dashboardService.getInventoryOverview();
      res.json({ success: true, data });
    } catch (error) {
      console.error("Get GM inventory overview error:", error);
      res.status(500).json({
        success: false,
        message: "Unable to fetch inventory overview. Please try again.",
      });
    }
  },

  async getEquipmentOverview(req, res) {
    try {
      const data = await dashboardService.getEquipmentOverview();
      res.json({ success: true, data });
    } catch (error) {
      console.error("Get GM equipment overview error:", error);
      res.status(500).json({
        success: false,
        message: "Unable to fetch equipment overview. Please try again.",
      });
    }
  },

  async getProcurementOverview(req, res) {
    try {
      const data = await dashboardService.getProcurementOverview();
      res.json({ success: true, data });
    } catch (error) {
      console.error("Get GM procurement overview error:", error);
      res.status(500).json({
        success: false,
        message: "Unable to fetch procurement overview. Please try again.",
      });
    }
  },

  async reviewMaterialRequest(req, res) {
    try {
      const data = await dashboardService.reviewMaterialRequest(
        req.params.id,
        req.body,
        req.user
      );
      res.json({
        success: true,
        data,
        message: `Material request marked as ${data.status}`,
      });
    } catch (error) {
      console.error("Review material request error:", error);
      res.status(error.status || 500).json({
        success: false,
        message: error.message || "Unable to review material request.",
      });
    }
  },

  async adjustMaterialStock(req, res) {
    try {
      const data = await dashboardService.adjustMaterialStock(
        req.params.id,
        req.body,
        req.user
      );
      res.json({
        success: true,
        data,
        message: "Material stock updated successfully.",
      });
    } catch (error) {
      console.error("Adjust material stock error:", error);
      res.status(error.status || 500).json({
        success: false,
        message: error.message || "Unable to adjust material stock.",
      });
    }
  },

  async getWorkforceOverview(req, res) {
    try {
      const data = await dashboardService.getWorkforceOverview();
      res.json({ success: true, data });
    } catch (error) {
      console.error("Get GM workforce overview error:", error);
      res.status(500).json({
        success: false,
        message: "Unable to fetch workforce overview. Please try again.",
      });
    }
  },

  async getTasksOverview(req, res) {
    try {
      const data = await dashboardService.getTasksOverview();
      res.json({ success: true, data });
    } catch (error) {
      console.error("Get GM tasks overview error:", error);
      res.status(500).json({
        success: false,
        message: "Unable to fetch tasks & progress overview.",
      });
    }
  },

  async getFinanceOverview(req, res) {
    try {
      const data = await dashboardService.getFinanceOverview();
      res.json({ success: true, data });
    } catch (error) {
      console.error("Get GM finance overview error:", error);
      res.status(500).json({
        success: false,
        message: "Unable to fetch finance & expenses overview.",
      });
    }
  },

  async reviewBudgetAdjustment(req, res) {
    try {
      const { id } = req.params;
      const { status, reviewComment } = req.body;
      const data = await dashboardService.reviewBudgetAdjustment(
        id,
        { status, reviewComment },
        req.user
      );
      res.json({
        success: true,
        message: `Budget adjustment request ${status.toLowerCase()} successfully.`,
        data,
      });
    } catch (error) {
      console.error("Review budget adjustment error:", error);
      res.status(error.status || 500).json({
        success: false,
        message: error.message || "Unable to review budget adjustment request.",
      });
    }
  },

  async getReportsOverview(req, res) {
    try {
      const data = await dashboardService.getReportsOverview();
      res.json({ success: true, data });
    } catch (error) {
      console.error("Get GM reports overview error:", error);
      res.status(500).json({
        success: false,
        message: "Unable to fetch reports & analytics overview.",
      });
    }
  },
};

export default dashboardController;
