import { seResourceRequestService as service } from "../../services/site-engineer/resourceRequestService.js";

const handle = (res, error, fallback) => {
  console.error("SE resource request error:", error);
  res.status(error.statusCode || 500).json({ success: false, message: error.message || fallback });
};

export const seResourceRequestController = {
  async getOptions(req, res) {
    try {
      const data = await service.getActivityResourceOptions(req.userId, req.params.activityId);
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load resource options");
    }
  },

  async listAll(req, res) {
    try {
      const data = await service.listAllRequests(req.userId, req.query || {});
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load resource requests");
    }
  },

  async list(req, res) {
    try {
      const data = await service.listActivityRequests(req.userId, req.params.activityId);
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load resource requests");
    }
  },

  async create(req, res) {
    try {
      const data = await service.createRequest(req.userId, req.params.activityId, req.body || {});
      res.status(201).json({ success: true, data, message: "Resource request submitted" });
    } catch (error) {
      handle(res, error, "Failed to submit resource request");
    }
  },
};
