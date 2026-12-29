import { pmBudgetService } from "../../services/project-manager/index.js";

const respondError = (res, error, fallback) => {
  console.error("PM budget error:", error);
  res.status(error.statusCode || 500).json({
    success: false,
    message: error.message || fallback,
  });
};

export const pmBudgetController = {
  /**
   * GET /api/project-manager/budget
   */
  async getBudget(req, res) {
    try {
      const managerId = req.userId;
      const { projectId, category, startDate, endDate, search, page, limit } = req.query;

      const result = await pmBudgetService.getBudgetAndExpenses(managerId, {
        projectId,
        category,
        startDate,
        endDate,
        search,
        page,
        limit,
      });

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      respondError(res, error, "Failed to fetch budget metrics and expense ledger");
    }
  },

  /**
   * POST /api/project-manager/budget/set
   * Initial budget creation (allowed once per project).
   */
  async setBudget(req, res) {
    try {
      const result = await pmBudgetService.setBudget(req.userId, req.body);
      res.status(201).json({
        success: true,
        message: "Project budget set successfully",
        data: result,
      });
    } catch (error) {
      respondError(res, error, "Failed to set the project budget");
    }
  },

  /**
   * POST /api/project-manager/budget/adjust
   * Increase / Decrease / Reallocate.
   */
  async adjustBudget(req, res) {
    try {
      const result = await pmBudgetService.adjustBudget(req.userId, req.body);
      res.json({
        success: true,
        message: "Project budget adjusted successfully",
        data: result,
      });
    } catch (error) {
      respondError(res, error, "Failed to adjust the project budget");
    }
  },

  /**
   * POST /api/project-manager/budget/transfer-contingency
   */
  async transferContingency(req, res) {
    try {
      const result = await pmBudgetService.transferContingency(req.userId, req.body);
      res.json({
        success: true,
        message: "Contingency transferred successfully",
        data: result,
      });
    } catch (error) {
      respondError(res, error, "Failed to transfer contingency");
    }
  },

  /**
   * POST /api/project-manager/budget/other-expenses
   */
  async addOtherExpense(req, res) {
    try {
      const result = await pmBudgetService.addOtherExpense(req.userId, req.body);
      res.status(201).json({
        success: true,
        message: "Other expense recorded successfully",
        data: result,
      });
    } catch (error) {
      respondError(res, error, "Failed to record the other expense");
    }
  },

  /**
   * PATCH /api/project-manager/budget/other-expenses/:expenseId
   */
  async editOtherExpense(req, res) {
    try {
      const result = await pmBudgetService.editOtherExpense(
        req.userId,
        req.params.expenseId,
        req.body
      );
      res.json({
        success: true,
        message: "Expense updated successfully",
        data: result,
      });
    } catch (error) {
      respondError(res, error, "Failed to update the expense");
    }
  },

  /**
   * POST /api/project-manager/budget/other-expenses/:expenseId/reverse
   */
  async reverseOtherExpense(req, res) {
    try {
      const result = await pmBudgetService.reverseOtherExpense(
        req.userId,
        req.params.expenseId,
        req.body
      );
      res.json({
        success: true,
        message: "Expense reversed successfully",
        data: result,
      });
    } catch (error) {
      respondError(res, error, "Failed to reverse the expense");
    }
  },

  /**
   * POST /api/project-manager/budget/allocations (legacy)
   */
  async saveAllocation(req, res) {
    try {
      const result = await pmBudgetService.saveAllocation(req.userId, req.body);

      res.json({
        success: true,
        message: result.isReallocation
          ? "Project budget reallocated successfully"
          : "Project budget allocated successfully",
        data: result,
      });
    } catch (error) {
      respondError(res, error, "Failed to save the budget allocation");
    }
  },
};
