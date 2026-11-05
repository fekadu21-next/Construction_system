import { pmBudgetService } from "../../services/project-manager/index.js";

export const pmBudgetController = {
  /**
   * GET /api/project-manager/budget
   * Returns dashboard metrics, bar chart, donut chart, alerts, project summary
   */
  async getBudget(req, res) {
    try {
      const managerId = req.userId;
      const { projectId, dateRange, search } = req.query;

      const result = await pmBudgetService.getBudgetDashboard(managerId, {
        projectId,
        dateRange,
        search,
      });

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      console.error("PM getBudget error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to fetch budget metrics and financial summary",
      });
    }
  },

  /**
   * GET /api/project-manager/budget/projects/:projectId
   * Returns category allocations vs actuals, spending history, revisions history
   */
  async getProjectBudgetDetails(req, res) {
    try {
      const managerId = req.userId;
      const { projectId } = req.params;

      const result = await pmBudgetService.getProjectBudgetDetails(managerId, projectId);

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      console.error("PM getProjectBudgetDetails error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to fetch project budget details",
      });
    }
  },

  /**
   * GET /api/project-manager/budget/expenses
   * Returns searchable, paginated expense ledger
   */
  async getExpenses(req, res) {
    try {
      const managerId = req.userId;
      const result = await pmBudgetService.getExpenses(managerId, req.query);

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      console.error("PM getExpenses error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to fetch expense records",
      });
    }
  },

  /**
   * GET /api/project-manager/budget/adjustment-requests
   * Returns all budget adjustment requests submitted by or assigned to PM
   */
  async getAdjustmentRequests(req, res) {
    try {
      const managerId = req.userId;
      const result = await pmBudgetService.getAdjustmentRequests(managerId, req.query);

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      console.error("PM getAdjustmentRequests error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to fetch budget adjustment requests",
      });
    }
  },

  /**
   * POST /api/project-manager/budget/adjustment-requests
   * Submits a new budget adjustment request
   */
  async createAdjustmentRequest(req, res) {
    try {
      const managerId = req.userId;
      const result = await pmBudgetService.createAdjustmentRequest(managerId, req.body);

      res.status(201).json({
        success: true,
        message: `Budget adjustment request ${result.requestNumber} submitted successfully.`,
        data: result,
      });
    } catch (error) {
      console.error("PM createAdjustmentRequest error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to submit budget adjustment request",
      });
    }
  },
};
