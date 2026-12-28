import { goodsReceivingService } from "../../services/procurement/goodsReceivingService.js";

const handle = (res, error, fallback) => {
  console.error("Goods receiving error:", error);
  res.status(error.statusCode || 500).json({
    success: false,
    message: error.statusCode && error.statusCode < 500 ? error.message : fallback,
  });
};

export const goodsReceivingController = {
  async listMaterials(req, res) {
    try {
      const data = await goodsReceivingService.listMaterialDeliveries(req.query);
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load deliveries");
    }
  },

  async getMaterial(req, res) {
    try {
      const data = await goodsReceivingService.getMaterialDelivery(req.params.id);
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load delivery");
    }
  },

  async markInTransit(req, res) {
    try {
      const data = await goodsReceivingService.markInTransit(req.params.id, req.userId, req.body || {});
      res.json({ success: true, data, message: "Shipment marked in transit" });
    } catch (error) {
      handle(res, error, "Failed to mark shipment in transit");
    }
  },

  async inspectMaterial(req, res) {
    try {
      const data = await goodsReceivingService.inspectDelivery(req.params.id, req.userId, req.body || {});
      res.json({ success: true, data, message: "Goods Received Note recorded successfully" });
    } catch (error) {
      handle(res, error, "Failed to record GRN inspection");
    }
  },

  async listEquipment(req, res) {
    try {
      const data = await goodsReceivingService.listEquipmentReceipts(req.query);
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load equipment receipts");
    }
  },

  async confirmEquipment(req, res) {
    try {
      const data = await goodsReceivingService.confirmEquipmentReceipt(req.params.id, req.userId, req.body || {});
      res.json({ success: true, data, message: "Equipment delivery accepted (EDIN) successfully" });
    } catch (error) {
      handle(res, error, "Failed to confirm equipment receipt");
    }
  },
};
