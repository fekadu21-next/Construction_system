import { siteOperationsService } from "../../../../services/shared/siteOperationsService.js";
import { closeoutService } from "../../../../services/project-manager/modules/monitoring/closeoutService.js";

export const pmMonitoringCloseoutController = {
  async getIssues(req, res, next) {
    try {
      const data = await siteOperationsService.getQualityAndIssues(req.params.projectId, req.userId, req.userRole, false);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async updateIssueAction(req, res, next) {
    try {
      const data = await siteOperationsService.updateIssueAction(req.params.projectId, req.params.issueId, req.userId, req.userRole, req.body);
      res.json({ success: true, message: "Issue updated", data });
    } catch (err) {
      next(err);
    }
  },

  async getRevisions(req, res, next) {
    try {
      const data = await siteOperationsService.getChangeRevisions(req.params.projectId, req.userId, req.userRole);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async createRevision(req, res, next) {
    try {
      const data = await siteOperationsService.createChangeRevision(req.params.projectId, req.userId, req.userRole, req.body);
      res.status(201).json({ success: true, message: "Change revision submitted", data });
    } catch (err) {
      next(err);
    }
  },

  async decideRevision(req, res, next) {
    try {
      const data = await siteOperationsService.decideChangeRevision(req.params.projectId, req.params.revisionId, req.userId, req.userRole, req.body);
      res.json({ success: true, message: "Change revision decision recorded", data });
    } catch (err) {
      next(err);
    }
  },

  async getMonitoringAlerts(req, res, next) {
    try {
      const data = await siteOperationsService.getMonitoringAlerts(req.params.projectId, req.userId, req.userRole);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async getCloseoutOverview(req, res, next) {
    try {
      const data = await closeoutService.getPMCloseoutOverview(req.params.projectId, req.userId, req.userRole);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async updateCloseoutChecklist(req, res, next) {
    try {
      const data = await closeoutService.updateChecklist(req.params.projectId, req.userId, req.userRole, req.body);
      res.json({ success: true, message: "Closeout checklist updated", data });
    } catch (err) {
      next(err);
    }
  },

  async closeProject(req, res, next) {
    try {
      const data = await closeoutService.closeProject(req.params.projectId, req.userId, req.userRole, req.body);
      res.json({ success: true, message: "Project formally closed", data });
    } catch (err) {
      next(err);
    }
  },
};
