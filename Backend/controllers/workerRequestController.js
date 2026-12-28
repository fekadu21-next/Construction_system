import { workerRequestService } from "../services/workerRequestService.js";

export const workerRequestController = {
  // Site Engineer
  async getSiteEngineerRequests(req, res) {
    try {
      const data = await workerRequestService.getSiteEngineerRequests(req.userId);
      res.json({ success: true, data });
    } catch (err) {
      res.status(err.statusCode || 500).json({ success: false, message: err.message });
    }
  },

  async createSiteEngineerRequest(req, res) {
    try {
      const data = await workerRequestService.createSiteEngineerRequest(req.body || {}, req.userId);
      res.status(201).json({
        success: true,
        data,
        message: data.status === "DRAFT" ? "Worker request saved as draft" : "Worker request submitted for approval",
      });
    } catch (err) {
      res.status(err.statusCode || 400).json({ success: false, message: err.message });
    }
  },

  async updateSiteEngineerRequest(req, res) {
    try {
      const data = await workerRequestService.updateSiteEngineerRequest(req.params.id, req.body || {}, req.userId);
      res.json({ success: true, data, message: "Worker request updated successfully" });
    } catch (err) {
      res.status(err.statusCode || 400).json({ success: false, message: err.message });
    }
  },

  async cancelSiteEngineerRequest(req, res) {
    try {
      const data = await workerRequestService.cancelSiteEngineerRequest(req.params.id, req.userId);
      res.json({ success: true, data, message: "Worker request cancelled" });
    } catch (err) {
      res.status(err.statusCode || 400).json({ success: false, message: err.message });
    }
  },

  // Project Manager
  async getProjectManagerRequests(req, res) {
    try {
      const data = await workerRequestService.getProjectManagerRequests(req.userId);
      res.json({ success: true, data });
    } catch (err) {
      res.status(err.statusCode || 500).json({ success: false, message: err.message });
    }
  },

  async reviewProjectManagerRequest(req, res) {
    try {
      const data = await workerRequestService.reviewByProjectManager(req.params.id, req.body || {}, req.userId);
      res.json({
        success: true,
        data,
        message: `Worker request ${data.status.toLowerCase().replace(/_/g, " ")}`,
      });
    } catch (err) {
      res.status(err.statusCode || 400).json({ success: false, message: err.message });
    }
  },

  // HR Manager
  async getHrApprovedRequests(req, res) {
    try {
      const data = await workerRequestService.getHrApprovedRequests();
      res.json({ success: true, data });
    } catch (err) {
      res.status(err.statusCode || 500).json({ success: false, message: err.message });
    }
  },

  async getRequestById(req, res) {
    try {
      const data = await workerRequestService.getRequestById(req.params.id, req.userId, req.userRole);
      res.json({ success: true, data });
    } catch (err) {
      res.status(err.statusCode || 400).json({ success: false, message: err.message });
    }
  },

  async getEligibleWorkers(req, res) {
    try {
      const data = await workerRequestService.getEligibleWorkersForRequest(req.params.id);
      res.json({ success: true, data });
    } catch (err) {
      res.status(err.statusCode || 400).json({ success: false, message: err.message });
    }
  },

  async assignWorkersToRequest(req, res) {
    try {
      const data = await workerRequestService.assignWorkersToApprovedRequest(
        req.params.id,
        req.body || {},
        req.userId
      );
      res.status(201).json({
        success: true,
        data,
        message: `${data.assignedCount} worker(s) assigned to approved request`,
      });
    } catch (err) {
      res.status(err.statusCode || 400).json({ success: false, message: err.message });
    }
  },
};
