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

  async getEquipmentWorkspace(req, res) {
    try {
      const data = await service.getEquipmentWorkspace(req.userId, req.query);
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load equipment workspace");
    }
  },

  async listInventory(req, res) {
    try {
      const data = await service.listInventory(req.userId, req.query);
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load equipment inventory");
    }
  },

  async registerEquipment(req, res) {
    try {
      const data = await service.registerEquipment(req.userId, req.body || {});
      res.status(201).json({ success: true, data, message: "Equipment registered" });
    } catch (error) {
      handle(res, error, "Failed to register equipment");
    }
  },

  async updateEquipment(req, res) {
    try {
      const data = await service.updateEquipment(req.userId, req.params.equipmentId, req.body || {});
      res.json({ success: true, data, message: "Equipment updated" });
    } catch (error) {
      handle(res, error, "Failed to update equipment");
    }
  },

  async getEquipmentFullDetail(req, res) {
    try {
      const data = await service.getEquipmentFullDetail(req.userId, req.params.equipmentId);
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load equipment details");
    }
  },

  async listAllocations(req, res) {
    try {
      const data = await service.listAllocations(req.userId, req.query);
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load equipment allocations");
    }
  },

  async createAllocation(req, res) {
    try {
      const data = await service.createAllocation(req.userId, req.body || {});
      res.status(201).json({ success: true, data, message: "Equipment allocated" });
    } catch (error) {
      handle(res, error, "Failed to allocate equipment");
    }
  },

  async reassignAllocation(req, res) {
    try {
      const data = await service.reassignAllocation(req.userId, req.params.allocationId, req.body || {});
      res.json({ success: true, data, message: "Equipment allocation updated" });
    } catch (error) {
      handle(res, error, "Failed to reassign equipment");
    }
  },

  async releaseAllocation(req, res) {
    try {
      const data = await service.releaseAllocation(req.userId, req.params.allocationId, req.body || {});
      res.json({ success: true, data, message: "Equipment released" });
    } catch (error) {
      handle(res, error, "Failed to release equipment");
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

  async listMaintenances(req, res) {
    try {
      const data = await service.listMaintenances(req.userId, req.query);
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load equipment maintenance records");
    }
  },

  async createMaintenance(req, res) {
    try {
      const data = await service.createMaintenance(req.userId, req.body || {});
      res.status(201).json({ success: true, data, message: "Maintenance recorded" });
    } catch (error) {
      handle(res, error, "Failed to record maintenance");
    }
  },

  async resolveMaintenance(req, res) {
    try {
      const data = await service.resolveMaintenance(req.userId, req.params.maintenanceId, req.body || {});
      res.json({ success: true, data, message: "Maintenance resolved" });
    } catch (error) {
      handle(res, error, "Failed to resolve maintenance");
    }
  },

  async getCosts(req, res) {
    try {
      const data = await service.getCosts(req.userId, req.query.projectId);
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load equipment costs");
    }
  },

  async updatePlanActual(req, res) {
    try {
      const data = await service.updatePlanActual(req.userId, req.params.planItemId, req.body || {});
      res.json({ success: true, data, message: "Actual cost updated" });
    } catch (error) {
      handle(res, error, "Failed to update actual cost");
    }
  },
};
