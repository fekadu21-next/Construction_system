import { seEquipmentService as service } from "../../services/site-engineer/equipmentService.js";

const handle = (res, error, fallback) => {
  console.error("SE equipment error:", error);
  res.status(error.statusCode || 500).json({ success: false, message: error.message || fallback });
};

export const seEquipmentController = {
  async getWorkspace(req, res) {
    try {
      const data = await service.getWorkspace(req.userId, req.query);
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load equipment");
    }
  },

  async updateStatus(req, res) {
    try {
      const data = await service.updateStatus(req.userId, req.params.equipmentId, req.body || {});
      res.json({ success: true, data, message: "Equipment status updated" });
    } catch (error) {
      handle(res, error, "Failed to update equipment status");
    }
  },

  async createEquipmentRequest(req, res) {
    try {
      const data = await service.createEquipmentRequest(req.userId, req.body || {});
      res.status(201).json({ success: true, data, message: "Equipment request submitted for Project Manager approval" });
    } catch (error) {
      handle(res, error, "Failed to submit equipment request");
    }
  },

  async listMyEquipmentRequests(req, res) {
    try {
      const data = await service.listMyEquipmentRequests(req.userId);
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load equipment requests");
    }
  },

  async cancelEquipmentRequest(req, res) {
    try {
      const data = await service.cancelEquipmentRequest(req.userId, req.params.requestId);
      res.json({ success: true, data, message: "Equipment request cancelled" });
    } catch (error) {
      handle(res, error, "Failed to cancel equipment request");
    }
  },

  async createUsageLog(req, res) {
    try {
      const data = await service.createUsageLog(req.userId, req.body || {});
      res.status(201).json({ success: true, data, message: "Equipment usage logged" });
    } catch (error) {
      handle(res, error, "Failed to log equipment usage");
    }
  },

  async listUsageLogs(req, res) {
    try {
      const data = await service.listUsageLogs(req.userId, req.query);
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load equipment usage logs");
    }
  },
};
