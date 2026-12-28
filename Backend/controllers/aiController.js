import { aiService } from "../services/aiService.js";

const getCtx = (req) => ({ actorId: req.userId, userRole: req.userRole });

export const aiController = {
  async getCostPrediction(req, res, next) {
    try {
      const { projectId } = req.params;
      const data = await aiService.getCostPrediction(projectId, getCtx(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async getDelayPrediction(req, res, next) {
    try {
      const { projectId } = req.params;
      const data = await aiService.getDelayPrediction(projectId, getCtx(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async getWorkforceUtilization(req, res, next) {
    try {
      const { projectId } = req.params;
      const data = await aiService.getWorkforceUtilization(projectId, getCtx(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async getAllInsights(req, res, next) {
    try {
      const data = await aiService.getAllInsights(getCtx(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
};
