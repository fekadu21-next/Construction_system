import { pmMaterialManagementService as service } from "../../services/project-manager/materialManagementService.js";

const handle = (res, error, fallback) => {
  console.error("PM material management error:", error);
  res.status(error.statusCode || 500).json({
    success: false,
    message: error.message || fallback,
  });
};

export const pmMaterialManagementController = {
  async getOverview(req, res) {
    try {
      const data = await service.getOverview(req.userId, {
        projectId: req.query.projectId,
        activityId: req.query.activityId,
        tab: req.query.tab,
        historyLimit: req.query.historyLimit,
      });
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load material management data");
    }
  },

  async getProjectRequests(req, res) {
    try {
      const data = await service.listProjectRequests(
        req.userId,
        req.query.projectId,
        req.query.activityId
      );
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load project material requests");
    }
  },

  async listCatalogue(req, res) {
    try {
      const data = await service.listCatalogue();
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load material catalogue");
    }
  },

  async getPlanOptions(req, res) {
    try {
      const data = await service.getPlanOptions(req.userId, req.query.projectId);
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load project material plan");
    }
  },

  async createPlanItem(req, res) {
    try {
      const data = await service.createPlanItem(req.userId, req.body || {});
      res.status(201).json({ success: true, data, message: "Planned material added" });
    } catch (error) {
      handle(res, error, "Failed to add planned material");
    }
  },

  async updatePlanItem(req, res) {
    try {
      const data = await service.updatePlanItem(req.userId, req.params.planItemId, req.body || {});
      res.json({ success: true, data, message: "Project material plan updated" });
    } catch (error) {
      handle(res, error, "Failed to update planned material");
    }
  },

  async archivePlanItem(req, res) {
    try {
      const data = await service.archivePlanItem(req.userId, req.params.planItemId);
      res.json({ success: true, data, message: "Planned material removed" });
    } catch (error) {
      handle(res, error, "Failed to remove planned material");
    }
  },

  async getActivityMaterials(req, res) {
    try {
      const data = await service.getActivityMaterials(req.userId, req.params.activityId);
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load activity materials");
    }
  },

  async allocateMaterial(req, res) {
    try {
      const data = await service.allocateMaterial(req.userId, req.params.activityId, req.body || {});
      res.json({ success: true, data, message: "Material allocated to activity" });
    } catch (error) {
      handle(res, error, "Failed to allocate material");
    }
  },

  async removeAllocation(req, res) {
    try {
      const data = await service.removeAllocation(req.userId, req.params.allocationId);
      res.json({ success: true, data, message: "Unused allocation released" });
    } catch (error) {
      handle(res, error, "Failed to release allocation");
    }
  },

  async updateAllocation(req, res) {
    try {
      const data = await service.updateAllocation(req.userId, req.params.allocationId, req.body || {});
      res.json({ success: true, data, message: "Allocation updated" });
    } catch (error) {
      handle(res, error, "Failed to update allocation");
    }
  },

  async decideRequest(req, res) {
    try {
      const data = await service.decideRequest(req.userId, req.params.requestId, req.body || {});
      res.json({ success: true, data, message: `Material request ${data.status.toLowerCase().replace(/_/g, " ")}` });
    } catch (error) {
      handle(res, error, "Failed to review material request");
    }
  },
};
