import { pmDashboardService } from "../../../../services/project-manager/index.js";

export const pmDashboardController = {
  /**
   * GET /api/project-manager/dashboard
   */
  async getDashboard(req, res, next) {
    try {
      const managerId = req.userId;
      const data = await pmDashboardService.getOverview(managerId, req.userRole, req.query.projectId);

      res.json({
        success: true,
        data,
      });
    } catch (error) {
      next(error);
    }
  },
};
