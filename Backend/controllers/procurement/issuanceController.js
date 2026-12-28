import { issuanceService } from "../../services/procurement/issuanceService.js";

const handle = (res, error, fallback) => {
  console.error("Material issuance error:", error);
  res.status(error.statusCode || 500).json({
    success: false,
    message: error.statusCode && error.statusCode < 500 ? error.message : fallback,
  });
};

export const issuanceController = {
  async listMaterialQueue(req, res) {
    try {
      const data = await issuanceService.listMaterialQueue(req.query || {});
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load issuance queue");
    }
  },

  async issueMaterial(req, res) {
    try {
      const data = await issuanceService.issueMaterial(req.params.id, req.userId, req.body || {});
      res.json({ success: true, data, message: "Materials issued from warehouse successfully" });
    } catch (error) {
      handle(res, error, "Failed to issue materials from warehouse");
    }
  },

  async returnMaterial(req, res) {
    try {
      const data = await issuanceService.returnMaterial(req.params.id, req.userId, req.body || {});
      res.json({ success: true, data, message: "Unused materials returned to store successfully" });
    } catch (error) {
      handle(res, error, "Failed to record return to store");
    }
  },

  async listSivs(req, res) {
    try {
      const data = await issuanceService.listSivs(req.query || {});
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load Store Issue Vouchers");
    }
  },

  async getSiv(req, res) {
    try {
      const data = await issuanceService.getSiv(req.params.sivNumber);
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load Store Issue Voucher");
    }
  },

  async listUsage(req, res) {
    try {
      const data = await issuanceService.listUsage(req.query || {});
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load store usage");
    }
  },

  async listEquipmentQueue(req, res) {
    try {
      const data = await issuanceService.listEquipmentQueue(req.query || {});
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load equipment dispatch queue");
    }
  },

  async dispatchEquipment(req, res) {
    try {
      const data = await issuanceService.dispatchEquipment(req.params.id, req.userId, req.body || {});
      res.json({ success: true, data, message: "Equipment dispatched successfully" });
    } catch (error) {
      handle(res, error, "Failed to dispatch equipment");
    }
  },

  async listActiveEquipment(req, res) {
    try {
      const data = await issuanceService.listActiveEquipment(req.query || {});
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load deployed equipment");
    }
  },

  async receiveBackEquipment(req, res) {
    try {
      const data = await issuanceService.receiveBackEquipment(req.params.id, req.userId, req.body || {});
      res.json({ success: true, data, message: "Equipment received back successfully" });
    } catch (error) {
      handle(res, error, "Failed to receive equipment back");
    }
  },

  async listEquipmentHistory(req, res) {
    try {
      const data = await issuanceService.listEquipmentHistory(req.query || {});
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load equipment dispatch history");
    }
  },
};
