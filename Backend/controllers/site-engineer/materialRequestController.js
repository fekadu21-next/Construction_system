import { seMaterialRequestService } from "../../services/site-engineer/index.js";

export const seMaterialRequestController = {
  async getMaterialRequests(req, res, next) {
    try {
      const result = await seMaterialRequestService.getMaterialRequests(req.userId, req.query);
      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  },

  async getMaterialRequestById(req, res, next) {
    try {
      const request = await seMaterialRequestService.getMaterialRequestById(req.params.requestId, req.userId);
      res.json({
        success: true,
        data: request,
      });
    } catch (error) {
      next(error);
    }
  },

  async submitMaterialRequest(req, res, next) {
    try {
      const created = await seMaterialRequestService.submitMaterialRequest(req.userId, req.body);
      const isDraft = created.status === "DRAFT";
      res.status(201).json({
        success: true,
        message: isDraft
          ? `Material requisition draft ${created.requestNumber} saved.`
          : `Material requisition ${created.requestNumber} submitted successfully.`,
        data: created,
      });
    } catch (error) {
      next(error);
    }
  },

  async updateMaterialRequest(req, res, next) {
    try {
      const updated = await seMaterialRequestService.updateMaterialRequest(req.params.requestId, req.userId, req.body);
      res.json({
        success: true,
        message: `Material requisition ${updated.requestNumber} updated successfully.`,
        data: updated,
      });
    } catch (error) {
      next(error);
    }
  },

  async cancelMaterialRequest(req, res, next) {
    try {
      const cancelled = await seMaterialRequestService.cancelMaterialRequest(req.params.requestId, req.userId, req.body);
      res.json({
        success: true,
        message: `Material requisition ${cancelled.requestNumber} cancelled.`,
        data: cancelled,
      });
    } catch (error) {
      next(error);
    }
  },
};
