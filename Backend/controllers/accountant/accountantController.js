import { accountantService } from "../../services/accountant/accountantService.js";

const getUserCtx = (req) => ({ actorId: req.userId, userRole: req.userRole });

export const accountantController = {
  async getDashboard(req, res, next) {
    try {
      const { projectId } = req.query;
      const data = await accountantService.getDashboardMetrics(projectId, getUserCtx(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async getBudgets(req, res, next) {
    try {
      const { projectId } = req.query;
      const data = await accountantService.getBudgets(projectId, getUserCtx(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async createBudget(req, res, next) {
    try {
      const data = await accountantService.createOrReviseBudget(req.body, req.userId, req.userRole);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async updateProjectBudget(req, res, next) {
    try {
      const { projectId } = req.params;
      const data = await accountantService.updateProjectAllocatedBudget(projectId, req.body, req.userId, req.userRole);
      res.json({ success: true, data, message: "Project allocated budget updated successfully" });
    } catch (err) {
      next(err);
    }
  },

  async getBudgetAdjustments(req, res, next) {
    try {
      const data = await accountantService.getBudgetAdjustmentRequests(req.query, getUserCtx(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async reviewBudgetAdjustment(req, res, next) {
    try {
      const data = await accountantService.reviewBudgetAdjustmentRequest(
        req.params.id,
        req.body,
        req.userId,
        req.userRole
      );
      res.json({ success: true, data, message: "Budget adjustment request reviewed successfully" });
    } catch (err) {
      next(err);
    }
  },

  async getExpenses(req, res, next) {
    try {
      const data = await accountantService.getExpenses(req.query, getUserCtx(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async getCentralizedProjectExpenses(req, res, next) {
    try {
      const { projectId, ...filters } = req.query;
      const data = await accountantService.getAllProjectExpenses(projectId, filters, getUserCtx(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async createExpense(req, res, next) {
    try {
      const data = await accountantService.createExpense(req.body, req.userId, req.userRole);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async updateExpense(req, res, next) {
    try {
      const data = await accountantService.updateExpense(req.params.id, req.body, req.userId, req.userRole);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async deleteExpense(req, res, next) {
    try {
      const data = await accountantService.deleteExpense(req.params.id, req.userId, req.userRole);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async reviewExpense(req, res, next) {
    try {
      const { id } = req.params;
      const data = await accountantService.reviewExpense(id, req.body, req.userId, req.userRole);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async recordPayment(req, res, next) {
    try {
      const { id } = req.params;
      const data = await accountantService.recordExpensePayment(id, req.body, req.userId, req.userRole);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async getEligibleLaborCosts(req, res, next) {
    try {
      const data = await accountantService.getEligibleAttendanceSheets(req.query, getUserCtx(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async postLaborCost(req, res, next) {
    try {
      const data = await accountantService.postLaborCost(req.body, req.userId, req.userRole);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async getEligibleLaborPaymentWorkers(req, res, next) {
    try {
      const data = await accountantService.getEligibleLaborPaymentWorkers(req.query, getUserCtx(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async confirmLaborPayment(req, res, next) {
    try {
      const data = await accountantService.confirmLaborPayment(req.body, req.userId, req.userRole);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async getLaborPaymentHistory(req, res, next) {
    try {
      const data = await accountantService.getLaborPaymentHistory(req.query, getUserCtx(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async getLaborPaymentById(req, res, next) {
    try {
      const data = await accountantService.getLaborPaymentById(req.params.id, getUserCtx(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async getWorkerPaymentDetails(req, res, next) {
    try {
      const data = await accountantService.getWorkerPaymentDetails(req.params.employeeId, req.query, getUserCtx(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async exportPermanentWorkersCSV(req, res, next) {
    try {
      const { filename, csvContent } = await accountantService.generateLaborPaymentCSV("PERMANENT", req.query, getUserCtx(req));
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      return res.status(200).send(csvContent);
    } catch (err) {
      next(err);
    }
  },

  async exportDailyWorkersCSV(req, res, next) {
    try {
      const { filename, csvContent } = await accountantService.generateLaborPaymentCSV("DAILY", req.query, getUserCtx(req));
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      return res.status(200).send(csvContent);
    } catch (err) {
      next(err);
    }
  },

  async exportContractualWorkersCSV(req, res, next) {
    try {
      const { filename, csvContent } = await accountantService.generateLaborPaymentCSV("CONTRACTUAL", req.query, getUserCtx(req));
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      return res.status(200).send(csvContent);
    } catch (err) {
      next(err);
    }
  },

  async getInvoices(req, res, next) {
    try {
      const { projectId } = req.query;
      const data = await accountantService.getInvoices(projectId, getUserCtx(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async createInvoice(req, res, next) {
    try {
      const data = await accountantService.createInvoice(req.body, req.userId, req.userRole);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async payInvoice(req, res, next) {
    try {
      const { id } = req.params;
      const data = await accountantService.payInvoice(id, req.body, req.userId, req.userRole);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async getReports(req, res, next) {
    try {
      const data = await accountantService.getFinancialReports(req.query, getUserCtx(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async getSuppliers(req, res, next) {
    try {
      const data = await accountantService.getSuppliers();
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async getMaterialCosts(req, res, next) {
    try {
      const { projectId } = req.query;
      const data = await accountantService.getMaterialCosts(projectId, getUserCtx(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async recordMaterialCost(req, res, next) {
    try {
      const data = await accountantService.recordMaterialCost(req.body, req.userId, req.userRole);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async getProcurementCosts(req, res, next) {
    try {
      const data = await accountantService.getProcurementCosts(req.query, getUserCtx(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async getMaterialCostAnalysis(req, res, next) {
    try {
      const { projectId, ...filters } = req.query;
      const data = await accountantService.getMaterialCostAnalysis(projectId, filters, getUserCtx(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async getMaterialMovementHistory(req, res, next) {
    try {
      const { materialId } = req.params;
      const data = await accountantService.getMaterialMovementHistory(materialId, req.query, getUserCtx(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async getEquipmentOtherCosts(req, res, next) {
    try {
      const data = await accountantService.getEquipmentOtherCosts(req.query, getUserCtx(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async getFinancialAnalysis(req, res, next) {
    try {
      const data = await accountantService.getFinancialAnalysis(req.query, getUserCtx(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async getReportRecipients(req, res, next) {
    try {
      const data = await accountantService.getReportRecipients(req.query.projectId, getUserCtx(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async previewFinancialReport(req, res, next) {
    try {
      const data = await accountantService.previewFinancialReport(req.body, req.userId, req.userRole);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async generateAndDistributeReport(req, res, next) {
    try {
      const data = await accountantService.generateAndDistributeReport(req.body, req.userId, req.userRole);
      res.status(201).json({ success: true, data, message: "Report generated and distributed successfully" });
    } catch (err) {
      next(err);
    }
  },

  async getGeneratedReportsHistory(req, res, next) {
    try {
      const data = await accountantService.getGeneratedReportsHistory(req.query, getUserCtx(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async getReportById(req, res, next) {
    try {
      const data = await accountantService.getReportForViewOrDownload(req.params.id, getUserCtx(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async markReportViewed(req, res, next) {
    try {
      const data = await accountantService.markReportViewed(req.params.id, getUserCtx(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async getProjectManagerReceivedReports(req, res, next) {
    try {
      const data = await accountantService.getProjectManagerReceivedReports(req.userId);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
};
