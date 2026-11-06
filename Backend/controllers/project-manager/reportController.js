import { pmReportService } from "../../services/project-manager/index.js";

export const pmReportController = {
  /**
   * GET /api/project-manager/reports
   * Default overview / backwards-compatible
   */
  async getReports(req, res) {
    try {
      const managerId = req.userId;
      const userRole = req.userRole;
      const data = await pmReportService.getAnalyticsOverview(managerId, userRole, req.query);

      res.json({
        success: true,
        data,
      });
    } catch (error) {
      console.error("PM getReports error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to fetch performance analytics",
      });
    }
  },

  /**
   * GET /api/project-manager/reports/analytics-overview
   */
  async getAnalyticsOverview(req, res) {
    try {
      const userId = req.userId;
      const userRole = req.userRole;
      const data = await pmReportService.getAnalyticsOverview(userId, userRole, req.query);

      res.json({
        success: true,
        data,
      });
    } catch (error) {
      console.error("PM getAnalyticsOverview error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to fetch analytics overview",
      });
    }
  },

  /**
   * GET /api/project-manager/reports/project-progress
   */
  async getProjectProgress(req, res) {
    try {
      const userId = req.userId;
      const userRole = req.userRole;
      const data = await pmReportService.getProjectProgress(userId, userRole, req.query);

      res.json({
        success: true,
        data,
      });
    } catch (error) {
      console.error("PM getProjectProgress error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to fetch project progress analytics",
      });
    }
  },

  /**
   * GET /api/project-manager/reports/material-reports
   */
  async getMaterialReports(req, res) {
    try {
      const userId = req.userId;
      const userRole = req.userRole;
      const data = await pmReportService.getMaterialReports(userId, userRole, req.query);

      res.json({
        success: true,
        data,
      });
    } catch (error) {
      console.error("PM getMaterialReports error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to fetch material reports",
      });
    }
  },

  /**
   * GET /api/project-manager/reports/workforce-reports
   */
  async getWorkforceReports(req, res) {
    try {
      const userId = req.userId;
      const userRole = req.userRole;
      const data = await pmReportService.getWorkforceReports(userId, userRole, req.query);

      res.json({
        success: true,
        data,
      });
    } catch (error) {
      console.error("PM getWorkforceReports error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to fetch workforce reports",
      });
    }
  },

  /**
   * GET /api/project-manager/reports/financial-reports
   */
  async getFinancialReports(req, res) {
    try {
      const userId = req.userId;
      const userRole = req.userRole;
      const data = await pmReportService.getFinancialReports(userId, userRole, req.query);

      res.json({
        success: true,
        data,
      });
    } catch (error) {
      console.error("PM getFinancialReports error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to fetch financial reports",
      });
    }
  },

  /**
   * GET /api/project-manager/reports/generated
   */
  async getGeneratedReports(req, res) {
    try {
      const userId = req.userId;
      const userRole = req.userRole;
      const data = await pmReportService.getGeneratedReports(userId, userRole, req.query);

      res.json({
        success: true,
        data,
      });
    } catch (error) {
      console.error("PM getGeneratedReports error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to fetch generated reports",
      });
    }
  },

  /**
   * POST /api/project-manager/reports/generate
   */
  async generateReport(req, res) {
    try {
      const userId = req.userId;
      const userRole = req.userRole;
      const report = await pmReportService.generateReport(userId, userRole, req.body);

      res.status(201).json({
        success: true,
        message: "Report generated successfully",
        data: report,
      });
    } catch (error) {
      console.error("PM generateReport error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to generate report",
      });
    }
  },

  /**
   * GET /api/project-manager/reports/generated/:reportId
   */
  async getReportById(req, res) {
    try {
      const userId = req.userId;
      const userRole = req.userRole;
      const report = await pmReportService.getReportById(userId, userRole, req.params.reportId);

      res.json({
        success: true,
        data: report,
      });
    } catch (error) {
      console.error("PM getReportById error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to fetch report details",
      });
    }
  },

  /**
   * DELETE /api/project-manager/reports/generated/:reportId
   */
  async deleteReport(req, res) {
    try {
      const userId = req.userId;
      const userRole = req.userRole;
      const result = await pmReportService.deleteReport(userId, userRole, req.params.reportId);

      res.json({
        success: true,
        message: result.message,
      });
    } catch (error) {
      console.error("PM deleteReport error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to delete report",
      });
    }
  },
};
