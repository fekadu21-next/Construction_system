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
};
