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

export const procurementRequestService = {
  async listMaterialRequests(params = {}) {
    try {
      const cleaned = {};
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== "" && value !== "ALL") cleaned[key] = value;
      });
      return unwrap(await api.get("/api/procurement/requests/materials", { params: cleaned }));
    } catch (error) {
      return failure(error, "Failed to load material requests");
    }
  },

  async getMaterialRequest(id) {
    try {
      return unwrap(await api.get(`/api/procurement/requests/materials/${id}`));
    } catch (error) {
      return failure(error, "Failed to load material request");
    }
  },

  async updateMaterialProcurement(id, payload) {
    try {
      return unwrap(await api.patch(`/api/procurement/requests/materials/${id}/procurement`, payload));
    } catch (error) {
      return failure(error, "Failed to update procurement progress");
    }
  },

  async issueMaterialFromStock(id, payload) {
    try {
      return unwrap(await api.post(`/api/procurement/requests/materials/${id}/issue-stock`, payload));
    } catch (error) {
      return failure(error, "Failed to issue material from warehouse stock");
    }
  },

  async listEquipmentRequests(params = {}) {
    try {
      const cleaned = {};
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== "" && value !== "ALL") cleaned[key] = value;
      });
      return unwrap(await api.get("/api/procurement/requests/equipment", { params: cleaned }));
    } catch (error) {
      return failure(error, "Failed to load equipment requests");
    }
  },

  async getEquipmentRequest(id) {
    try {
      return unwrap(await api.get(`/api/procurement/requests/equipment/${id}`));
    } catch (error) {
      return failure(error, "Failed to load equipment request");
    }
  },

  async allocateEquipment(id, payload) {
    try {
      return unwrap(await api.patch(`/api/procurement/requests/equipment/${id}/allocate`, payload));
    } catch (error) {
      return failure(error, "Failed to allocate equipment");
    }
  },

  async rentEquipment(id, payload) {
    try {
      return unwrap(await api.patch(`/api/procurement/requests/equipment/${id}/rent`, payload));
    } catch (error) {
      return failure(error, "Failed to arrange equipment rental");
    }
  },

  async rejectEquipment(id, payload) {
    try {
      return unwrap(await api.patch(`/api/procurement/requests/equipment/${id}/reject`, payload));
    } catch (error) {
      return failure(error, "Failed to reject equipment request");
    }
  },

  async completeEquipment(id, payload = {}) {
    try {
      return unwrap(await api.patch(`/api/procurement/requests/equipment/${id}/complete`, payload));
    } catch (error) {
      return failure(error, "Failed to complete equipment request");
    }
  },
};
