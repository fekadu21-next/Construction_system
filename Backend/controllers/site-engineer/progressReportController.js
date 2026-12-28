import { seProgressReportService } from "../../services/site-engineer/index.js";

const handleError = (res, error) => {
  if (res.headersSent) return;
  res.status(error.statusCode || 500).json({ success: false, message: error.message });
};

export const seProgressReportController = {
  async getProgressReports(req, res) {
    try {
      const result = await seProgressReportService.getReports(req.userId, req.query);
      res.json({ success: true, data: result });
    } catch (error) {
      handleError(res, error);
    }
  },

  async previewProgressReport(req, res) {
    try {
      const data = await seProgressReportService.getPreview(req.userId, req.query);
      res.json({ success: true, data });
    } catch (error) {
      handleError(res, error);
    }
  },

  async getProgressReportById(req, res) {
    try {
      const report = await seProgressReportService.getReportById(req.params.reportId, req.userId);
      res.json({ success: true, data: report });
    } catch (error) {
      handleError(res, error);
    }
  },

  async submitProgressReport(req, res) {
    try {
      const created = await seProgressReportService.createReport(req.userId, req.body);
      const isDraft = created.reviewStatus === "DRAFT";
      res.status(201).json({
        success: true,
        message: isDraft ? "Report saved as draft." : "Report submitted to Project Manager.",
        data: created,
      });
    } catch (error) {
      handleError(res, error);
    }
  },

  async createProgressReport(req, res) {
    return this.submitProgressReport(req, res);
  },

  async updateProgressReport(req, res) {
    try {
      const updated = await seProgressReportService.updateReport(
        req.userId,
        req.params.reportId,
        req.body
      );
      const isDraft = updated.reviewStatus === "DRAFT";
      res.json({
        success: true,
        message: isDraft ? "Draft report updated." : "Report submitted to Project Manager.",
        data: updated,
      });
    } catch (error) {
      handleError(res, error);
    }
  },

  async submitExistingProgressReport(req, res) {
    try {
      const updated = await seProgressReportService.submitReport(
        req.userId,
        req.params.reportId,
        req.body
      );
      res.json({
        success: true,
        message: "Report submitted to Project Manager.",
        data: updated,
      });
    } catch (error) {
      handleError(res, error);
    }
  },

  async deleteProgressReport(req, res) {
    try {
      const data = await seProgressReportService.deleteReport(req.userId, req.params.reportId);
      res.json({ success: true, message: "Draft report deleted.", data });
    } catch (error) {
      handleError(res, error);
    }
  },
};
