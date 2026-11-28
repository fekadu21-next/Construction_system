import { pmReportService } from "../../../../services/project-manager/index.js";

export const pmReportController = {
  /**
   * GET /api/project-manager/reports
   * Default overview / backwards-compatible
   */
  async getReports(req, res, next) {
    try {
      const managerId = req.userId;
      const userRole = req.userRole;
      const data = await pmReportService.getAnalyticsOverview(managerId, userRole, req.query);

      res.json({
        success: true,
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * GET /api/project-manager/reports/analytics-overview
   */
  async getAnalyticsOverview(req, res, next) {
    try {
      const userId = req.userId;
      const userRole = req.userRole;
      const data = await pmReportService.getAnalyticsOverview(userId, userRole, req.query);

      res.json({
        success: true,
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * GET /api/project-manager/reports/project-progress
   */
  async getProjectProgress(req, res, next) {
    try {
      const userId = req.userId;
      const userRole = req.userRole;
      const data = await pmReportService.getProjectProgress(userId, userRole, req.query);

      res.json({
        success: true,
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * GET /api/project-manager/reports/material-reports
   */
  async getMaterialReports(req, res, next) {
    try {
      const userId = req.userId;
      const userRole = req.userRole;
      const data = await pmReportService.getMaterialReports(userId, userRole, req.query);

      res.json({
        success: true,
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * GET /api/project-manager/reports/workforce-reports
   */
  async getWorkforceReports(req, res, next) {
    try {
      const userId = req.userId;
      const userRole = req.userRole;
      const data = await pmReportService.getWorkforceReports(userId, userRole, req.query);

      res.json({
        success: true,
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * GET /api/project-manager/reports/financial-reports
   */
  async getFinancialReports(req, res, next) {
    try {
      const userId = req.userId;
      const userRole = req.userRole;
      const data = await pmReportService.getFinancialReports(userId, userRole, req.query);

      res.json({
        success: true,
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * GET /api/project-manager/reports/generated
   */
  async getGeneratedReports(req, res, next) {
    try {
      const userId = req.userId;
      const userRole = req.userRole;
      const data = await pmReportService.getGeneratedReports(userId, userRole, req.query);

      res.json({
        success: true,
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * POST /api/project-manager/reports/generate
   */
  async generateReport(req, res, next) {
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
      next(error);
    }
  },

  /**
   * GET /api/project-manager/reports/generated/:reportId
   */
  async getReportById(req, res, next) {
    try {
      const userId = req.userId;
      const userRole = req.userRole;
      const report = await pmReportService.getReportById(userId, userRole, req.params.reportId);

      res.json({
        success: true,
        data: report,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * DELETE /api/project-manager/reports/generated/:reportId
   */
  async deleteReport(req, res, next) {
    try {
      const userId = req.userId;
      const userRole = req.userRole;
      const result = await pmReportService.deleteReport(userId, userRole, req.params.reportId);

      res.json({
        success: true,
        message: result.message,
      });
    } catch (error) {
      next(error);
    }
  },
};
