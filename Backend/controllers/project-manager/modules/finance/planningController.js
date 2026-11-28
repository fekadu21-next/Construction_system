import { pmPlanningService } from "../../../../services/project-manager/modules/finance/planningService.js";

export const pmPlanningController = {
  async getProjectOverview(req, res, next) {
    try {
      const data = await pmPlanningService.getProjectOverview(req.params.projectId, req.userId, req.userRole);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async updateProjectInfo(req, res, next) {
    try {
      const data = await pmPlanningService.updateProjectInfo(req.params.projectId, req.userId, req.userRole, req.body);
      res.json({ success: true, message: "Project information updated", data });
    } catch (err) {
      next(err);
    }
  },

  async getDocuments(req, res, next) {
    try {
      const data = await pmPlanningService.getDocuments(req.params.projectId, req.userId, req.userRole, req.query);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async addDocument(req, res, next) {
    try {
      const data = await pmPlanningService.addDocument(req.params.projectId, req.userId, req.userRole, req.body);
      res.status(201).json({ success: true, message: "Document added", data });
    } catch (err) {
      next(err);
    }
  },

  async archiveDocument(req, res, next) {
    try {
      const data = await pmPlanningService.archiveDocument(req.params.projectId, req.params.docId, req.userId, req.userRole);
      res.json({ success: true, message: "Document archived", data });
    } catch (err) {
      next(err);
    }
  },

  async getResourcePlan(req, res, next) {
    try {
      const data = await pmPlanningService.getResourcePlan(req.params.projectId, req.userId, req.userRole, req.query);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async createResourcePlanItem(req, res, next) {
    try {
      const data = await pmPlanningService.createResourcePlanItem(req.params.projectId, req.userId, req.userRole, req.body);
      res.status(201).json({ success: true, message: "Resource plan item added", data });
    } catch (err) {
      next(err);
    }
  },

  async updateResourcePlanItem(req, res, next) {
    try {
      const data = await pmPlanningService.updateResourcePlanItem(req.params.projectId, req.params.itemId, req.userId, req.userRole, req.body);
      res.json({ success: true, message: "Resource plan item revised", data });
    } catch (err) {
      next(err);
    }
  },

  async toggleArchiveResourcePlanItem(req, res, next) {
    try {
      const data = await pmPlanningService.toggleArchiveResourcePlanItem(req.params.projectId, req.params.itemId, req.userId, req.userRole);
      res.json({ success: true, message: "Resource plan item status updated", data });
    } catch (err) {
      next(err);
    }
  },

  async getBudgetSummary(req, res, next) {
    try {
      const data = await pmPlanningService.getBudgetSummary(req.params.projectId, req.userId, req.userRole);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async saveBudgetAllocations(req, res, next) {
    try {
      const data = await pmPlanningService.saveBudgetAllocations(req.params.projectId, req.userId, req.userRole, req.body);
      res.status(201).json({ success: true, message: "Budget allocations saved (new version preserved)", data });
    } catch (err) {
      next(err);
    }
  },

  async getProjectExpenses(req, res, next) {
    try {
      const data = await pmPlanningService.getProjectExpenses(req.params.projectId, req.userId, req.userRole, req.query);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async createProjectExpense(req, res, next) {
    try {
      const data = await pmPlanningService.createProjectExpense(req.params.projectId, req.userId, req.userRole, req.body);
      res.status(201).json({ success: true, message: "Expense recorded", data });
    } catch (err) {
      next(err);
    }
  },
};
