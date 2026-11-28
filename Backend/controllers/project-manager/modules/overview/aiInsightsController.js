import { pmAiInsightsService } from "../../../../services/project-manager/index.js";

export const pmAiInsightsController = {
  /**
   * GET /api/project-manager/ai-insights
   */
  async getAiInsights(req, res, next) {
    try {
      const managerId = req.userId;
      const data = await pmAiInsightsService.getAiInsights(managerId, req.query);
      res.json({
        success: true,
        data,
      });
    } catch (error) {
      next(error);
    }
  },
};
