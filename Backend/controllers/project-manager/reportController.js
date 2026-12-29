import { pmReportService } from "../../services/project-manager/index.js";

const respondError = (res, error, fallback) => {
  console.error("PM reports error:", error);
  res.status(error.statusCode || 500).json({
    success: false,
    message: error.message || fallback,
  });
};

export const pmReportController = {
  /**
   * GET /api/project-manager/reports
   */
  async getReports(req, res) {
    try {
      const managerId = req.userId;
      const reports = await pmReportService.getPerformanceReports(managerId);

      res.json({
        success: true,
        data: reports,
      });
    } catch (error) {
      respondError(res, error, "Failed to fetch performance analytics");
    }
  },

  /**
   * GET /api/project-manager/reports/options?projectId=...
   */
  async getReportOptions(req, res) {
    try {
      const data = await pmReportService.getReportOptions(req.userId, {
        projectId: req.query.projectId,
      });
      res.json({ success: true, data });
    } catch (error) {
      respondError(res, error, "Failed to load report filter options");
    }
  },

  /**
   * GET /api/project-manager/reports/generate
   * Read-only report generation scoped to the selected project and filters.
   */
  async generateReport(req, res) {
    try {
      const data = await pmReportService.generateReport(req.userId, req.query);
      res.json({ success: true, data });
    } catch (error) {
      respondError(res, error, "Failed to generate report");
    }
  },
};
