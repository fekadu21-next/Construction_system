import { purchaseOrderService } from "../../services/procurement/purchaseOrderService.js";

const handle = (res, error, fallback) => {
  console.error("Purchase orders error:", error);
  res.status(error.statusCode || 500).json({
    success: false,
    message: error.statusCode && error.statusCode < 500 ? error.message : fallback,
  });
};

export const purchaseOrderController = {
  async list(req, res) {
    try {
      const data = await purchaseOrderService.listPurchaseOrders(req.query);
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load purchase orders");
    }
  },

  async getOne(req, res) {
    try {
      const data = await purchaseOrderService.getPurchaseOrder(req.params.id);
      res.json({ success: true, data });
    } catch (error) {
      handle(res, error, "Failed to load purchase order");
    }
  },

  async create(req, res) {
    try {
      const data = await purchaseOrderService.createPurchaseOrder(req.userId, req.body || {});
      res.status(201).json({ success: true, data, message: "Purchase order drafted successfully" });
    } catch (error) {
      handle(res, error, "Failed to create purchase order");
    }
  },

  async submit(req, res) {
    try {
      const data = await purchaseOrderService.submitPurchaseOrder(req.params.id, req.userId);
      res.json({ success: true, data, message: "Purchase order submitted successfully" });
    } catch (error) {
      handle(res, error, "Failed to submit purchase order");
    }
  },

  async issue(req, res) {
    try {
      const data = await purchaseOrderService.issuePurchaseOrder(req.params.id, req.userId);
      res.json({ success: true, data, message: "Purchase order issued successfully" });
    } catch (error) {
      handle(res, error, "Failed to issue purchase order");
    }
  },

  async gmDecision(req, res) {
    try {
      const data = await purchaseOrderService.gmDecision(req.params.id, req.userId, req.body || {});
      res.json({ success: true, data, message: "Purchase order reviewed successfully" });
    } catch (error) {
      handle(res, error, "Failed to review purchase order");
    }
  },

  async receive(req, res) {
    try {
      const data = await purchaseOrderService.receivePurchaseOrder(req.params.id, req.userId, req.body || {});
      res.json({ success: true, data, message: "Goods receipt recorded successfully" });
    } catch (error) {
      handle(res, error, "Failed to record goods receipt");
    }
  },

  async close(req, res) {
    try {
      const data = await purchaseOrderService.closePurchaseOrder(req.params.id, req.userId, req.body || {});
      res.json({ success: true, data, message: "Purchase order closed successfully" });
    } catch (error) {
      handle(res, error, "Failed to close purchase order");
    }
  },

  async cancel(req, res) {
    try {
      const data = await purchaseOrderService.cancelPurchaseOrder(req.params.id, req.userId, req.body || {});
      res.json({ success: true, data, message: "Purchase order cancelled successfully" });
    } catch (error) {
      handle(res, error, "Failed to cancel purchase order");
    }
  },
};
