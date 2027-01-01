import api from "../api.js";

export const accountantApi = {
  async getDashboard(projectId) {
    try {
      const response = await api.get("/api/accountant/dashboard", { params: { projectId } });
      return { success: true, data: response.data.data };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to load financial dashboard" };
    }
  },

  async getBudgets(projectId) {
    try {
      const response = await api.get("/api/accountant/budgets", { params: { projectId } });
      return { success: true, data: response.data.data };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to load budget allocations" };
    }
  },

  async createBudget(data) {
    try {
      const response = await api.post("/api/accountant/budgets", data);
      return { success: true, data: response.data.data };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to create budget allocation" };
    }
  },

  async updateProjectBudget(projectId, data) {
    try {
      const response = await api.patch(`/api/accountant/budgets/project/${projectId}`, data);
      return { success: true, data: response.data.data };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to update project allocated budget" };
    }
  },

  async getBudgetAdjustments(params = {}) {
    try {
      const response = await api.get("/api/accountant/budget-adjustments", { params });
      return { success: true, data: response.data.data };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to load budget adjustment requests" };
    }
  },

  async reviewBudgetAdjustment(id, data) {
    try {
      const response = await api.patch(`/api/accountant/budget-adjustments/${id}/review`, data);
      return { success: true, data: response.data.data };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to review budget adjustment request" };
    }
  },

  async getExpenses(params = {}) {
    try {
      const response = await api.get("/api/accountant/expenses", { params });
      return { success: true, data: response.data.data };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to load expense records" };
    }
  },

  async getCentralizedProjectExpenses(params = {}) {
    try {
      const response = await api.get("/api/accountant/project-expenses", { params });
      return { success: true, data: response.data.data };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to load centralized project expenses" };
    }
  },

  async createExpense(data) {
    try {
      const response = await api.post("/api/accountant/expenses", data);
      return { success: true, data: response.data.data };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to record expense" };
    }
  },

  async updateExpense(id, data) {
    try {
      const response = await api.patch(`/api/accountant/expenses/${id}`, data);
      return { success: true, data: response.data.data };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to update expense" };
    }
  },

  async deleteExpense(id) {
    try {
      const response = await api.delete(`/api/accountant/expenses/${id}`);
      return { success: true, data: response.data.data };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to delete expense" };
    }
  },

  async reviewExpense(id, data) {
    try {
      const response = await api.patch(`/api/accountant/expenses/${id}/approval`, data);
      return { success: true, data: response.data.data };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to review expense" };
    }
  },

  async recordPayment(id, data) {
    try {
      const response = await api.patch(`/api/accountant/expenses/${id}/payment`, data);
      return { success: true, data: response.data.data };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to record payment" };
    }
  },

  async getEligibleLaborCosts(params = {}) {
    try {
      const queryParams = typeof params === "string" ? { projectId: params } : params;
      const response = await api.get("/api/accountant/labor-costs", { params: queryParams });
      return { success: true, data: response.data.data };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to load eligible labor costs" };
    }
  },

  async getLaborCosts(params = {}) {
    return this.getEligibleLaborCosts(params);
  },

  async postLaborCost(data) {
    try {
      const response = await api.post("/api/accountant/labor-costs/post", data);
      return { success: true, data: response.data.data };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to post labor cost" };
    }
  },

  async getEligibleLaborPaymentWorkers(params = {}) {
    try {
      const response = await api.get("/api/accountant/labor-payments/eligible", { params });
      return { success: true, data: response.data.data };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to load eligible worker payments" };
    }
  },

  async confirmLaborPayment(data) {
    try {
      const response = await api.post("/api/accountant/labor-payments/confirm", data);
      return { success: true, data: response.data.data };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to record labor payment" };
    }
  },

  async getLaborPaymentHistory(params = {}) {
    try {
      const response = await api.get("/api/accountant/labor-payments/history", { params });
      return { success: true, data: response.data.data };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to load payment history" };
    }
  },

  async getLaborPaymentById(id) {
    try {
      const response = await api.get(`/api/accountant/labor-payments/history/${id}`);
      return { success: true, data: response.data.data };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to load payment details" };
    }
  },

  async getWorkerPaymentDetails(employeeId, params = {}) {
    try {
      const response = await api.get(`/api/accountant/labor-payments/worker/${employeeId}/details`, { params });
      return { success: true, data: response.data.data };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to load worker details" };
    }
  },

  async exportPermanentWorkersCSV(params = {}) {
    try {
      const response = await api.get("/api/accountant/labor-payments/export/permanent", {
        params,
        responseType: "blob",
      });
      return { success: true, data: response.data, headers: response.headers };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to export Permanent Workers CSV" };
    }
  },

  async exportDailyWorkersCSV(params = {}) {
    try {
      const response = await api.get("/api/accountant/labor-payments/export/daily", {
        params,
        responseType: "blob",
      });
      return { success: true, data: response.data, headers: response.headers };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to export Daily Workers CSV" };
    }
  },

  async exportContractualWorkersCSV(params = {}) {
    try {
      const response = await api.get("/api/accountant/labor-payments/export/contractual", {
        params,
        responseType: "blob",
      });
      return { success: true, data: response.data, headers: response.headers };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to export Contractual Workers CSV" };
    }
  },

  async getInvoices(projectId) {
    try {
      const response = await api.get("/api/accountant/invoices", { params: { projectId } });
      return { success: true, data: response.data.data };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to load invoices" };
    }
  },

  async createInvoice(data) {
    try {
      const response = await api.post("/api/accountant/invoices", data);
      return { success: true, data: response.data.data };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to record invoice" };
    }
  },

  async payInvoice(id, data) {
    try {
      const response = await api.post(`/api/accountant/invoices/${id}/pay`, data);
      return { success: true, data: response.data.data };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to execute invoice payment" };
    }
  },

  async getMaterialCosts(projectId) {
    try {
      const response = await api.get("/api/accountant/material-costs", { params: { projectId } });
      return { success: true, data: response.data.data };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to load material costs" };
    }
  },

  async recordMaterialCost(data) {
    try {
      const response = await api.post("/api/accountant/material-costs/record", data);
      return { success: true, data: response.data.data };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to record material cost" };
    }
  },

  async getReports(params = {}) {
    try {
      const response = await api.get("/api/accountant/reports", { params });
      return { success: true, data: response.data.data };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to generate financial reports" };
    }
  },

  async getSuppliers() {
    try {
      const response = await api.get("/api/accountant/suppliers");
      return { success: true, data: response.data.data };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to load suppliers" };
    }
  },

  async getProcurementCosts(params = {}) {
    try {
      const response = await api.get("/api/accountant/material-cost", { params });
      return { success: true, data: response.data.data };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to load material costs" };
    }
  },

  async getMaterialMovementHistory(materialId, params = {}) {
    try {
      const response = await api.get(`/api/accountant/material-cost/${materialId}/history`, { params });
      return { success: true, data: response.data.data };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to load material movement history" };
    }
  },

  async getEquipmentOtherCosts(params = {}) {
    try {
      const response = await api.get("/api/accountant/equipment-other-costs", { params });
      return { success: true, data: response.data.data };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to load equipment and other costs" };
    }
  },

  async getFinancialAnalysis(params = {}) {
    try {
      const response = await api.get("/api/accountant/analysis", { params });
      return { success: true, data: response.data.data };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to load financial analysis" };
    }
  },

  async getNotifications(params = {}) {
    try {
      const response = await api.get("/api/notifications", { params });
      return { success: true, data: response.data.data || response.data };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to load notifications" };
    }
  },

  async markNotificationRead(id) {
    try {
      const response = await api.patch(`/api/notifications/${id}/read`);
      return { success: true, data: response.data.data || response.data };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to mark notification as read" };
    }
  },

  async markAllNotificationsRead() {
    try {
      const response = await api.patch("/api/notifications/read-all");
      return { success: true, data: response.data.data || response.data };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to mark all notifications as read" };
    }
  },

  async previewReport(data) {
    try {
      const response = await api.post("/api/accountant/reports/preview", data);
      return { success: true, data: response.data.data };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to preview financial report" };
    }
  },

  async getReportRecipients(projectId) {
    try {
      const response = await api.get("/api/accountant/reports/recipients", { params: { projectId } });
      return { success: true, data: response.data.data };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to load report recipients" };
    }
  },

  async generateAndDistributeReport(data) {
    try {
      const response = await api.post("/api/accountant/reports/generate", data);
      return { success: true, data: response.data.data, message: response.data.message };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to generate and send report" };
    }
  },

  async getGeneratedReportsHistory(params = {}) {
    try {
      const response = await api.get("/api/accountant/reports/generated", { params });
      return { success: true, data: response.data.data };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to load generated reports" };
    }
  },

  async getReportById(id) {
    try {
      const response = await api.get(`/api/accountant/reports/${id}`);
      return { success: true, data: response.data.data };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to load report details" };
    }
  },

  async markReportViewed(id) {
    try {
      const response = await api.patch(`/api/accountant/reports/${id}/viewed`);
      return { success: true, data: response.data.data };
    } catch (err) {
      return { success: false, error: err.response?.data?.message || "Failed to update report view status" };
    }
  },
};

export default accountantApi;
