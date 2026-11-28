import { pmBudgetRepository } from "../../../../repositories/project-manager/index.js";

export const pmBudgetService = {
  /**
   * Get budget overview, KPIs, charts, alerts, and project summary
   */
  async getBudgetDashboard(managerId, filters) {
    if (!managerId) {
      const error = new Error("Project Manager ID is required");
      error.statusCode = 401;
      throw error;
    }
    return pmBudgetRepository.getBudgetDashboard(managerId, filters);
  },

  /**
   * Get detailed single project budget breakdown, allocations, and revision history
   */
  async getProjectBudgetDetails(managerId, projectId) {
    if (!managerId) {
      const error = new Error("Project Manager ID is required");
      error.statusCode = 401;
      throw error;
    }
    if (!projectId) {
      const error = new Error("Project ID is required");
      error.statusCode = 400;
      throw error;
    }
    return pmBudgetRepository.getProjectBudgetDetails(managerId, projectId);
  },

  /**
   * Get searchable expense transactions
   */
  async getExpenses(managerId, filters) {
    return pmBudgetRepository.getExpenses(managerId, filters);
  },

  /**
   * Submit a new budget adjustment request
   */
  async createAdjustmentRequest(managerId, data) {
    return pmBudgetRepository.createAdjustmentRequest(managerId, data);
  },

  /**
   * Get budget adjustment requests
   */
  async getAdjustmentRequests(managerId, filters) {
    return pmBudgetRepository.getAdjustmentRequests(managerId, filters);
  },
};
