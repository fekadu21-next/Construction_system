import api from "../api.js";

const unwrap = (response) => ({
  success: true,
  data: response.data?.data,
  message: response.data?.message,
});

const failure = (error, fallback) => ({
  success: false,
  error: error.response?.data?.message || fallback,
});

const BASE = "/api/procurement/purchase-orders";

export const procurementPurchaseOrderService = {
  async listPurchaseOrders(params = {}) {
    try {
      const cleaned = {};
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== "" && value !== "ALL") cleaned[key] = value;
      });
      return unwrap(await api.get(BASE, { params: cleaned }));
    } catch (error) {
      return failure(error, "Failed to load purchase orders");
    }
  },

  async getPurchaseOrder(id) {
    try {
      return unwrap(await api.get(`${BASE}/${id}`));
    } catch (error) {
      return failure(error, "Failed to load purchase order");
    }
  },

  async createPurchaseOrder(payload) {
    try {
      return unwrap(await api.post(BASE, payload));
    } catch (error) {
      return failure(error, "Failed to create purchase order");
    }
  },

  async submitPurchaseOrder(id) {
    try {
      return unwrap(await api.post(`${BASE}/${id}/submit`));
    } catch (error) {
      return failure(error, "Failed to submit purchase order");
    }
  },

  async issuePurchaseOrder(id) {
    try {
      return unwrap(await api.post(`${BASE}/${id}/issue`));
    } catch (error) {
      return failure(error, "Failed to issue purchase order");
    }
  },

  async gmDecision(id, payload) {
    try {
      return unwrap(await api.post(`${BASE}/${id}/gm-decision`, payload));
    } catch (error) {
      return failure(error, "Failed to review purchase order");
    }
  },

  async receivePurchaseOrder(id, payload) {
    try {
      return unwrap(await api.post(`${BASE}/${id}/receive`, payload));
    } catch (error) {
      return failure(error, "Failed to record goods receipt");
    }
  },

  async closePurchaseOrder(id, payload = {}) {
    try {
      return unwrap(await api.post(`${BASE}/${id}/close`, payload));
    } catch (error) {
      return failure(error, "Failed to close purchase order");
    }
  },

  async cancelPurchaseOrder(id, payload) {
    try {
      return unwrap(await api.post(`${BASE}/${id}/cancel`, payload));
    } catch (error) {
      return failure(error, "Failed to cancel purchase order");
    }
  },
};
