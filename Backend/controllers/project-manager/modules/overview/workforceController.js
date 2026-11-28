import { pmWorkforceService } from "../../../../services/project-manager/index.js";

export const pmWorkforceController = {
  /**
   * GET /api/project-manager/workforce
   */
  async getWorkforce(req, res, next) {
    try {
      const managerId = req.userId;
      const data = await pmWorkforceService.getWorkforce(managerId, req.query);
      res.json({
        success: true,
        data,
      });
    } catch (error) {
      next(error);
    }
  },
};
