import { seWorkforceService as service } from "../../services/site-engineer/workforceService.js";

const handle = (res, error, fallback) => {
  console.error("SE workforce error:", error);
  res.status(error.statusCode || 500).json({ success: false, message: error.message || fallback });
};

export const seWorkforceController = {
  async getWorkspace(req, res) {
    try {
      const data = await service.getWorkspace(req.userId, req.query);
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load workforce");
    }
  },

  async register(req, res) {
    try {
      const data = await service.register(req.userId, req.body || {});
      res.status(201).json({ success: true, data, message: "Worker sent to the Project Manager for approval" });
    } catch (error) {
      handle(res, error, "Failed to register worker");
    }
  },
};
