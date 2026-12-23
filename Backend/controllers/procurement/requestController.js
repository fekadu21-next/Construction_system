import { procurementRequestService } from "../../services/procurement/requestService.js";

const handle = (res, error, fallback) => {
  console.error("Procurement requests error:", error);
  res.status(error.statusCode || 500).json({
    success: false,
    message: error.statusCode && error.statusCode < 500 ? error.message : fallback,
  });
};

export const procurementRequestController = {
  async listMaterials(req, res) {
    try {
      const data = await procurementRequestService.listMaterialRequests(req.query);
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load material requests");
    }
  },

  async getMaterial(req, res) {
    try {
      const data = await procurementRequestService.getMaterialRequest(req.params.id);
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load material request");
    }
  },

  async updateMaterial(req, res) {
    try {
      const data = await procurementRequestService.updateMaterialProcurement(req.params.id, req.userId, req.body || {});
      res.json({ success: true, data, message: "Material request updated successfully" });
    } catch (error) {
      handle(res, error, "Failed to update material request");
    }
  },

  async issueMaterialFromStock(req, res) {
    try {
      const data = await procurementRequestService.issueFromStock(req.params.id, req.userId, req.body || {});
      res.json({ success: true, data, message: "Materials issued from warehouse stock successfully" });
    } catch (error) {
      handle(res, error, "Failed to issue material from stock");
    }
  },

  async listEquipment(req, res) {
    try {
      const data = await procurementRequestService.listEquipmentRequests(req.query);
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load equipment requests");
    }
  },

  async getEquipment(req, res) {
    try {
      const data = await procurementRequestService.getEquipmentRequest(req.params.id);
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load equipment request");
    }
  },

  async allocateEquipment(req, res) {
    try {
      const data = await procurementRequestService.allocateEquipment(req.params.id, req.userId, req.body || {});
      res.json({ success: true, data, message: "Equipment allocated successfully" });
    } catch (error) {
      handle(res, error, "Failed to allocate equipment");
    }
  },

  async rentEquipment(req, res) {
    try {
      const data = await procurementRequestService.rentEquipment(req.params.id, req.userId, req.body || {});
      res.json({ success: true, data, message: "Equipment rental arranged successfully" });
    } catch (error) {
      handle(res, error, "Failed to arrange equipment rental");
    }
  },

  async rejectEquipment(req, res) {
    try {
      const data = await procurementRequestService.rejectEquipmentRequest(req.params.id, req.userId, req.body || {});
      res.json({ success: true, data, message: "Equipment request rejected" });
    } catch (error) {
      handle(res, error, "Failed to reject equipment request");
    }
  },

  async completeEquipment(req, res) {
    try {
      const data = await procurementRequestService.completeEquipmentRequest(req.params.id, req.userId, req.body || {});
      res.json({ success: true, data, message: "Equipment request completed" });
    } catch (error) {
      handle(res, error, "Failed to complete equipment request");
    }
  },
};
