import { pmEquipmentService as service } from "../../services/project-manager/equipmentService.js";
import { pmEquipmentRequestService } from "../../services/project-manager/equipmentRequestService.js";

const handle = (res, error, fallback) => {
  console.error("PM equipment error:", error);
  res.status(error.statusCode || 500).json({ success: false, message: error.message || fallback });
};

export const pmEquipmentController = {
  async getOverview(req, res) {
    try {
      const data = await service.getOverview(req.userId, req.query);
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load equipment");
    }
  },

  async getPlanOptions(req, res) {
    try {
      const data = await service.getPlanOptions(req.userId, req.query.projectId);
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load equipment plan options");
    }
  },

  async createPlanItem(req, res) {
    try {
      const data = await service.createPlanItem(req.userId, req.body || {});
      res.status(201).json({ success: true, data, message: "Equipment plan line added" });
    } catch (error) {
      handle(res, error, "Failed to add equipment plan line");
    }
  },

  async updatePlanItem(req, res) {
    try {
      const data = await service.updatePlanItem(req.userId, req.params.planItemId, req.body || {});
      res.json({ success: true, data, message: "Equipment plan updated" });
    } catch (error) {
      handle(res, error, "Failed to update equipment plan");
    }
  },

  async deletePlanItem(req, res) {
    try {
      const data = await service.deletePlanItem(req.userId, req.params.planItemId);
      res.json({ success: true, data, message: "Equipment plan line removed" });
    } catch (error) {
      handle(res, error, "Failed to remove equipment plan line");
    }
  },

  async getEquipmentDetail(req, res) {
    try {
      const data = await service.getEquipmentDetail(req.userId, req.params.equipmentId);
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load equipment details");
    }
  },

  async listEquipmentRequests(req, res) {
    try {
      const data = await pmEquipmentRequestService.listForManager(req.userId, req.query);
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load equipment requests");
    }
  },

  async reviewEquipmentRequest(req, res) {
    try {
      const data = await pmEquipmentRequestService.review(req.userId, req.params.requestId, req.body || {});
      res.json({ success: true, data, message: "Equipment request reviewed" });
    } catch (error) {
      handle(res, error, "Failed to review equipment request");
    }
  },
};
