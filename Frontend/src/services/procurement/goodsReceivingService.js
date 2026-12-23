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

const BASE = "/api/procurement/goods-receiving";

export const goodsReceivingService = {
  async listMaterialDeliveries(params = {}) {
    try {
      const cleaned = {};
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== "" && value !== "ALL") cleaned[key] = value;
      });
      return unwrap(await api.get(`${BASE}/materials`, { params: cleaned }));
    } catch (error) {
      return failure(error, "Failed to load deliveries");
    }
  },

  async getMaterialDelivery(id) {
    try {
      return unwrap(await api.get(`${BASE}/materials/${id}`));
    } catch (error) {
      return failure(error, "Failed to load delivery");
    }
  },

  async markInTransit(id, payload) {
    try {
      return unwrap(await api.post(`${BASE}/materials/${id}/in-transit`, payload));
    } catch (error) {
      return failure(error, "Failed to mark shipment in transit");
    }
  },

  async inspectMaterialDelivery(id, payload) {
    try {
      return unwrap(await api.post(`${BASE}/materials/${id}/inspect`, payload));
    } catch (error) {
      return failure(error, "Failed to record GRN inspection");
    }
  },

  async listEquipmentReceipts(params = {}) {
    try {
      const cleaned = {};
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== "" && value !== "ALL") cleaned[key] = value;
      });
      return unwrap(await api.get(`${BASE}/equipment`, { params: cleaned }));
    } catch (error) {
      return failure(error, "Failed to load equipment receipts");
    }
  },

  async confirmEquipmentReceipt(id, payload) {
    try {
      return unwrap(await api.post(`${BASE}/equipment/${id}/confirm-receipt`, payload));
    } catch (error) {
      return failure(error, "Failed to confirm equipment receipt");
    }
  },
};
