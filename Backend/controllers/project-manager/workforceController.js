import { pmWorkforceService as service } from "../../services/project-manager/workforceService.js";

const handle = (res, error, fallback) => {
  console.error("PM workforce error:", error);
  res.status(error.statusCode || 500).json({ success: false, message: error.message || fallback });
};

export const pmWorkforceController = {
  async getOverview(req, res) {
    try {
      const data = await service.getWorkforceOverview(req.userId, req.query);
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load workforce");
    }
  },

  async getWorkforce(req, res) {
    try {
      const data = await service.getWorkforceOverview(req.userId, req.query);
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to fetch workforce overview");
    }
  },

  async getPlanOptions(req, res) {
    try {
      const data = await service.getPlanOptions(req.userId, req.query.projectId);
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load workforce plan options");
    }
  },

  async createPlanItem(req, res) {
    try {
      const data = await service.createPlanItem(req.userId, req.body || {});
      res.status(201).json({ success: true, data, message: "Workforce plan line added" });
    } catch (error) {
      handle(res, error, "Failed to add workforce plan line");
    }
  },

  async updatePlanItem(req, res) {
    try {
      const data = await service.updatePlanItem(req.userId, req.params.planItemId, req.body || {});
      res.json({ success: true, data, message: "Workforce plan updated" });
    } catch (error) {
      handle(res, error, "Failed to update workforce plan");
    }
  },

  async deletePlanItem(req, res) {
    try {
      const data = await service.deletePlanItem(req.userId, req.params.planItemId);
      res.json({ success: true, data, message: "Workforce plan line removed" });
    } catch (error) {
      handle(res, error, "Failed to remove workforce plan line");
    }
  },

  async decideRegistration(req, res) {
    try {
      const data = await service.decideRegistration(req.userId, req.params.registrationId, req.body || {});
      res.json({ success: true, data, message: "Workforce registration reviewed" });
    } catch (error) {
      handle(res, error, "Failed to review workforce registration");
    }
  },
};
