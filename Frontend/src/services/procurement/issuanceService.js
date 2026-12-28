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

const cleanParams = (params = {}) => {
  const cleaned = {};
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "" && value !== "ALL") cleaned[key] = value;
  });
  return cleaned;
};

const BASE = "/api/procurement/issuance";

export const issuanceService = {
  async listMaterialQueue(params = {}) {
    try {
      return unwrap(await api.get(`${BASE}/materials/queue`, { params: cleanParams(params) }));
    } catch (error) {
      return failure(error, "Failed to load material issuance queue");
    }
  },

  async issueMaterial(id, payload) {
    try {
      return unwrap(await api.post(`${BASE}/materials/${id}/issue`, payload));
    } catch (error) {
      return failure(error, "Failed to issue materials from warehouse");
    }
  },

  async returnMaterial(id, payload) {
    try {
      return unwrap(await api.post(`${BASE}/materials/${id}/return`, payload));
    } catch (error) {
      return failure(error, "Failed to record return to store");
    }
  },

  async listSivs(params = {}) {
    try {
      return unwrap(await api.get(`${BASE}/materials/sivs`, { params: cleanParams(params) }));
    } catch (error) {
      return failure(error, "Failed to load Store Issue Vouchers");
    }
  },

  async getSiv(sivNumber) {
    try {
      return unwrap(await api.get(`${BASE}/materials/sivs/${encodeURIComponent(sivNumber)}`));
    } catch (error) {
      return failure(error, "Failed to load Store Issue Voucher");
    }
  },

  async listUsage(params = {}) {
    try {
      return unwrap(await api.get(`${BASE}/usage`, { params: cleanParams(params) }));
    } catch (error) {
      return failure(error, "Failed to load store usage");
    }
  },

  async listEquipmentQueue(params = {}) {
    try {
      return unwrap(await api.get(`${BASE}/equipment/queue`, { params: cleanParams(params) }));
    } catch (error) {
      return failure(error, "Failed to load equipment dispatch queue");
    }
  },

  async dispatchEquipment(id, payload) {
    try {
      return unwrap(await api.post(`${BASE}/equipment/${id}/dispatch`, payload));
    } catch (error) {
      return failure(error, "Failed to dispatch equipment");
    }
  },

  async listActiveEquipment(params = {}) {
    try {
      return unwrap(await api.get(`${BASE}/equipment/active`, { params: cleanParams(params) }));
    } catch (error) {
      return failure(error, "Failed to load deployed equipment");
    }
  },

  async receiveBackEquipment(id, payload) {
    try {
      return unwrap(await api.post(`${BASE}/equipment/${id}/receive-back`, payload));
    } catch (error) {
      return failure(error, "Failed to receive equipment back");
    }
  },

  async listEquipmentHistory(params = {}) {
    try {
      return unwrap(await api.get(`${BASE}/equipment/history`, { params: cleanParams(params) }));
    } catch (error) {
      return failure(error, "Failed to load equipment dispatch history");
    }
  },
};
