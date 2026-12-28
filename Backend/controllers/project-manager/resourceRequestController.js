import { pmResourceRequestService as service } from "../../services/project-manager/resourceRequestService.js";

const handle = (res, error, fallback) => {
  console.error("PM resource request error:", error);
  res.status(error.statusCode || 500).json({ success: false, message: error.message || fallback });
};

export const pmResourceRequestController = {
  async getActivityRequests(req, res) {
    try {
      const data = await service.getActivityRequests(req.userId, req.params.activityId);
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load resource requests");
    }
  },

  async getPending(req, res) {
    try {
      const data = await service.getPending(req.userId);
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load pending resource requests");
    }
  },

  async listAll(req, res) {
    try {
      const data = await service.listAll(req.userId, req.query || {});
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load resource requests");
    }
  },

  async decide(req, res) {
    try {
      const data = await service.decide(req.userId, req.params.requestId, req.body || {});
      res.json({ success: true, data, message: "Resource request reviewed" });
    } catch (error) {
      handle(res, error, "Failed to review resource request");
    }
  },
};
