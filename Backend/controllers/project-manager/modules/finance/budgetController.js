import { pmBudgetService } from "../../../../services/project-manager/index.js";

export const pmBudgetController = {
  /**
   * GET /api/project-manager/budget
   * Returns dashboard metrics, bar chart, donut chart, alerts, project summary
   */
  async getBudget(req, res, next) {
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
      next(error);
    }
  },

  /**
   * GET /api/project-manager/budget/projects/:projectId
   * Returns category allocations vs actuals, spending history, revisions history
   */
  async getProjectBudgetDetails(req, res, next) {
    try {
      const managerId = req.userId;
      const { projectId } = req.params;

      const result = await pmBudgetService.getProjectBudgetDetails(managerId, projectId);

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * GET /api/project-manager/budget/expenses
   * Returns searchable, paginated expense ledger
   */
  async getExpenses(req, res, next) {
    try {
      const managerId = req.userId;
      const result = await pmBudgetService.getExpenses(managerId, req.query);

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * GET /api/project-manager/budget/adjustment-requests
   * Returns all budget adjustment requests submitted by or assigned to PM
   */
  async getAdjustmentRequests(req, res, next) {
    try {
      const managerId = req.userId;
      const result = await pmBudgetService.getAdjustmentRequests(managerId, req.query);

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * POST /api/project-manager/budget/adjustment-requests
   * Submits a new budget adjustment request
   */
  async createAdjustmentRequest(req, res, next) {
    try {
      const managerId = req.userId;
      const result = await pmBudgetService.createAdjustmentRequest(managerId, req.body);

      res.status(201).json({
        success: true,
        message: `Budget adjustment request ${result.requestNumber} submitted successfully.`,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  },
};
