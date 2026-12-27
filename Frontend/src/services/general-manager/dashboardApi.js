import api from "../api.js";

export const dashboardApi = {
  async getMetrics() {
    try {
      const response = await api.get("/api/general-manager/metrics");
      return { success: true, data: response.data.data };
    } catch (err) {
      const message = err.response?.data?.message || "Failed to fetch dashboard metrics";
      return { success: false, error: message };
    }
  },

  async getAuditLogs(params = {}) {
    try {
      const response = await api.get("/api/general-manager/audit-logs", { params });
      return { success: true, data: response.data.data };
    } catch (err) {
      const message = err.response?.data?.message || "Failed to fetch audit logs";
      return { success: false, error: message };
    }
  },

  async getWorkforceOverview() {
    try {
      const response = await api.get("/api/general-manager/workforce-overview");
      return { success: true, data: response.data.data };
    } catch (err) {
      const message = err.response?.data?.message || "Failed to fetch workforce overview";
      return { success: false, error: message };
    }
  },

  async getInventoryOverview() {
    try {
      const response = await api.get("/api/general-manager/inventory-overview");
      return { success: true, data: response.data.data };
    } catch (err) {
      const message = err.response?.data?.message || "Failed to fetch inventory overview";
      return { success: false, error: message };
    }
  },

  async getEquipmentOverview() {
    try {
      const response = await api.get("/api/general-manager/equipment-overview");
      return { success: true, data: response.data.data };
    } catch (err) {
      // Fallback to /api/procurement/equipment if GM route isn't loaded yet on a running server
      if (err.response?.status === 404) {
        try {
          const [eqRes, projRes] = await Promise.all([
            api.get("/api/procurement/equipment"),
            api.get("/api/shared/projects"),
          ]);
          const rawEq = eqRes.data?.data || [];
          const projects = projRes.data?.data || [];
          const equipment = rawEq.map((eq) => ({
            id: eq.id,
            code: eq.code,
            name: eq.name,
            model: eq.model,
            category: eq.category,
            ownership: eq.ownership,
            status: eq.status,
            condition: eq.condition,
            serialOrPlate: eq.serialOrPlate,
            agreementRef: eq.agreementRef,
            fuelRateType: eq.fuelRateType || "DRY_RATE",
            supplierName: eq.supplier?.name || eq.supplierName || "Company Fleet",
            projectId: eq.projectId,
            projectName: eq.project?.projectName || eq.projectName || "Central Yard",
            siteName: eq.project?.location || "Main Yard",
            operatorName: eq.operatorName || "Unassigned",
            currentHourMeter: eq.currentHourMeter ? Number(eq.currentHourMeter) : 0,
            nextServiceHours: eq.nextServiceHours ? Number(eq.nextServiceHours) : null,
            dailyRateETB:
              eq.ownership === "RENTED"
                ? Number(eq.rentalRateDailyETB || 0)
                : Number(eq.internalCostPerDayETB || 0),
            rentalStartDate: eq.rentalStartDate,
            rentalEndDate: eq.rentalEndDate,
            usageLogs: eq.usageLogs || [],
            maintenanceReports: eq.maintenanceReports || [],
          }));
          const categories = Array.from(new Set(equipment.map((e) => e.category))).sort();
          return {
            success: true,
            data: { equipment, categories, pendingRequests: [], projects },
          };
        } catch {
          // fall through to original error
        }
      }
      const message =
        err.response?.data?.message ||
        (err.code === "ERR_NETWORK"
          ? "Cannot reach backend server on port 5000. Please start the Backend server."
          : "Failed to fetch equipment overview");
      return { success: false, error: message };
    }
  },

  async getProcurementOverview() {
    try {
      const response = await api.get("/api/general-manager/procurement-overview");
      return { success: true, data: response.data.data };
    } catch (err) {
      const message = err.response?.data?.message || "Failed to fetch procurement overview";
      return { success: false, error: message };
    }
  },

  async reviewMaterialRequest(id, payload) {
    try {
      const response = await api.patch(`/api/general-manager/material-requests/${id}/review`, payload);
      return { success: true, data: response.data.data, message: response.data.message };
    } catch (err) {
      const message = err.response?.data?.message || "Failed to review material request";
      return { success: false, error: message };
    }
  },

  async adjustMaterialStock(materialId, payload) {
    try {
      const response = await api.post(`/api/general-manager/materials/${materialId}/adjust-stock`, payload);
      return { success: true, data: response.data.data, message: response.data.message };
    } catch (err) {
      const message = err.response?.data?.message || "Failed to adjust material stock";
      return { success: false, error: message };
    }
  },

  async getTasksOverview() {
    try {
      const response = await api.get("/api/general-manager/tasks-overview");
      return { success: true, data: response.data.data };
    } catch (err) {
      const message = err.response?.data?.message || "Failed to fetch tasks & progress overview";
      return { success: false, error: message };
    }
  },

  async getFinanceOverview() {
    try {
      const response = await api.get("/api/general-manager/finance-overview");
      return { success: true, data: response.data.data };
    } catch (err) {
      const message = err.response?.data?.message || "Failed to fetch finance & expenses overview";
      return { success: false, error: message };
    }
  },

  async reviewBudgetAdjustment(id, payload) {
    try {
      const response = await api.patch(`/api/general-manager/budget-adjustments/${id}/review`, payload);
      return { success: true, data: response.data.data, message: response.data.message };
    } catch (err) {
      const message = err.response?.data?.message || "Failed to review budget adjustment";
      return { success: false, error: message };
    }
  },

  async getReportsOverview() {
    try {
      const response = await api.get("/api/general-manager/reports-overview");
      return { success: true, data: response.data.data };
    } catch (err) {
      const message = err.response?.data?.message || "Failed to fetch reports & analytics overview";
      return { success: false, error: message };
    }
  },
};

export default dashboardApi;
