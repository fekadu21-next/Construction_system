import { pmProgressReportService } from "../../../../services/project-manager/index.js";

export const pmProgressReportController = {
  /**
   * GET /api/project-manager/progress-reports
   */
  async getProgressReports(req, res, next) {
    try {
      const managerId = req.userId;
      const { projectId, reviewStatus, page, limit } = req.query;

      const reports = await pmProgressReportService.getReports(managerId, {
        projectId,
        reviewStatus,
        page,
        limit,
      });

      res.json({
        success: true,
        data: reports,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * PATCH /api/project-manager/progress-reports/:reportId/review
   */
  async reviewProgressReport(req, res, next) {
    try {
      const managerId = req.userId;
      const { reportId } = req.params;
      const { reviewerNotes, decision } = req.body || {};

      const reviewed = await pmProgressReportService.reviewReport(reportId, managerId, reviewerNotes, decision);

      res.json({
        success: true,
        message: decision === "REVISION_REQUESTED" ? "Revision requested for progress report" : "Progress report reviewed and acknowledged",
        data: reviewed,
      });
    } catch (error) {
      next(error);
    }
  },
};
