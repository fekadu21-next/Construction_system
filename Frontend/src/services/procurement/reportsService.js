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

const BASE = "/api/procurement/reports";

export const reportsService = {
  async getMeta() {
    try {
      return unwrap(await api.get(`${BASE}/meta`));
    } catch (error) {
      return failure(error, "Failed to load report filters");
    }
  },

  async getMaterialReport(params = {}) {
    try {
      return unwrap(await api.get(`${BASE}/materials`, { params: cleanParams(params) }));
    } catch (error) {
      return failure(error, "Failed to load materials report");
    }
  },

  async getEquipmentReport(params = {}) {
    try {
      return unwrap(await api.get(`${BASE}/equipment`, { params: cleanParams(params) }));
    } catch (error) {
      return failure(error, "Failed to load equipment report");
    }
  },

  async getSupplierScorecard(params = {}) {
    try {
      return unwrap(await api.get(`${BASE}/suppliers`, { params: cleanParams(params) }));
    } catch (error) {
      return failure(error, "Failed to load supplier scorecard");
    }
  },

  async exportCsv(section, params = {}) {
    try {
      const response = await api.get(`${BASE}/export/${section}`, {
        params: cleanParams(params),
        responseType: "blob",
      });
      return { success: true, data: response.data };
    } catch (error) {
      return failure(error, "Failed to export report");
    }
  },
};
