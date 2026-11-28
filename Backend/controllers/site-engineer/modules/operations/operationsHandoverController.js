import { siteOperationsService } from "../../../../services/shared/siteOperationsService.js";
import { closeoutService } from "../../../../services/project-manager/modules/monitoring/closeoutService.js";

export const seOperationsHandoverController = {
  async generateReport(req, res, next) {
    try {
      const { projectId } = req.body;
      const data = await siteOperationsService.generateAggregatedReport(projectId, req.userId, req.body);
      res.status(201).json({ success: true, message: "Report generated from daily site records", data });
    } catch (err) {
      next(err);
    }
  },

  async getQualityAndSafety(req, res, next) {
    try {
      const data = await siteOperationsService.getQualityAndIssues(req.params.projectId, req.userId, req.userRole, true);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async createInspection(req, res, next) {
    try {
      const data = await siteOperationsService.createQualityInspection(req.params.projectId, req.userId, req.body);
      res.status(201).json({ success: true, message: "Quality inspection recorded", data });
    } catch (err) {
      next(err);
    }
  },

  async reportIssue(req, res, next) {
    try {
      const data = await siteOperationsService.reportSiteIssue(req.params.projectId, req.userId, req.body);
      res.status(201).json({ success: true, message: "Site issue reported", data });
    } catch (err) {
      next(err);
    }
  },

  async getHandoverOverview(req, res, next) {
    try {
      const data = await closeoutService.getSEHandoverOverview(req.params.projectId, req.userId);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async uploadHandoverDocument(req, res, next) {
    try {
      const data = await closeoutService.uploadSEHandoverDocument(req.params.projectId, req.userId, req.body);
      res.status(201).json({ success: true, message: "Handover document uploaded", data });
    } catch (err) {
      next(err);
    }
  },
};
