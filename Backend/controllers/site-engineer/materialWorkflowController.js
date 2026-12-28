import { seMaterialWorkflowService as service } from "../../services/site-engineer/materialWorkflowService.js";

const handle = (res, error, fallback) => {
  console.error("SE material workflow error:", error);
  res.status(error.statusCode || 500).json({ success: false, message: error.message || fallback });
};

export const seMaterialWorkflowController = {
  async getActivityMaterials(req, res) {
    try {
      const data = await service.getActivityMaterials(req.userId, req.params.activityId);
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load activity materials");
    }
  },

  async submitAdditionalRequest(req, res) {
    try {
      const data = await service.submitAdditionalRequest(req.userId, req.params.activityId, req.body || {});
      res.status(201).json({ success: true, data, message: "Additional material request submitted" });
    } catch (error) {
      handle(res, error, "Failed to submit material request");
    }
  },

  async listActivityRequests(req, res) {
    try {
      const data = await service.listActivityRequests(req.userId);
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load material requests");
    }
  },

  async cancelRequest(req, res) {
    try {
      const data = await service.cancelRequest(req.userId, req.params.requestId);
      res.json({ success: true, data, message: "Material request cancelled" });
    } catch (error) {
      handle(res, error, "Failed to cancel material request");
    }
  },

  async updateRequest(req, res) {
    try {
      const data = await service.updateActivityRequest(req.userId, req.params.requestId, req.body || {});
      res.json({ success: true, data, message: "Material request updated" });
    } catch (error) {
      handle(res, error, "Failed to update material request");
    }
  },

  async getDeliveries(req, res) {
    try {
      const data = await service.getDeliveries(req.userId, req.query);
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load deliveries");
    }
  },

  async confirmDelivery(req, res) {
    try {
      const data = await service.confirmDelivery(req.userId, req.params.deliveryId, req.body || {});
      res.json({ success: true, data, message: "Delivery confirmed and stock updated" });
    } catch (error) {
      handle(res, error, "Failed to confirm delivery");
    }
  },

  async recordUsage(req, res) {
    try {
      const data = await service.recordUsage(req.userId, req.params.activityId, req.body || {});
      res.status(201).json({ success: true, data, message: "Material usage recorded" });
    } catch (error) {
      handle(res, error, "Failed to record material usage");
    }
  },
};
