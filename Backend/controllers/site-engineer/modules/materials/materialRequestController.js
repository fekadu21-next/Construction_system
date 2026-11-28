import { seMaterialRequestService as service } from "../../../../services/site-engineer/index.js";

export const seMaterialRequestController = {
  async getMaterialRequests(req, res) {
    const data = await service.getMaterialRequests(req.userId, req.query);
    res.json({ success: true, data });
  },

  async getMaterialRequestById(req, res) {
    const data = await service.getMaterialRequestById(req.params.requestId, req.userId);
    res.json({ success: true, data });
  },

  async submitMaterialRequest(req, res) {
    const data = await service.submitMaterialRequest(req.userId, req.body);
    res.status(201).json({
      success: true,
      message:
        data.status === "DRAFT"
          ? `Material requisition draft ${data.requestNumber} saved.`
          : `Material requisition ${data.requestNumber} submitted successfully.`,
      data,
    });
  },

  async updateMaterialRequest(req, res) {
    const data = await service.updateMaterialRequest(req.params.requestId, req.userId, req.body);
    res.json({ success: true, message: `Material requisition ${data.requestNumber} updated successfully.`, data });
  },

  async cancelMaterialRequest(req, res) {
    const data = await service.cancelMaterialRequest(req.params.requestId, req.userId, req.body);
    res.json({ success: true, message: `Material requisition ${data.requestNumber} cancelled.`, data });
  },
};