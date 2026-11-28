import { pmEquipmentService } from "../../../../services/project-manager/modules/equipment/equipmentService.js";

export const pmEquipmentController = {
  async getEquipmentOverview(req, res, next) {
    try {
      const result = await pmEquipmentService.getEquipmentOverview(req.userId, req.query);
      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      next(error);
    }
  },

  async getEquipmentDetails(req, res, next) {
    try {
      const equipment = await pmEquipmentService.getEquipmentById(req.params.equipmentId);
      res.json({
        success: true,
        data: equipment
      });
    } catch (error) {
      next(error);
    }
  },

  async getEquipmentRequests(req, res, next) {
    try {
      const result = await pmEquipmentService.getEquipmentRequests(req.userId, req.query);
      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      next(error);
    }
  },

  async approveEquipmentRequest(req, res, next) {
    try {
      const result = await pmEquipmentService.approveEquipmentRequest(req.params.requestId, req.userId, req.user || {}, req.body);
      res.json({
        success: true,
        message: `Equipment requisition ${result.requestNumber} approved and forwarded to Procurement Officer.`,
        data: result
      });
    } catch (error) {
      next(error);
    }
  },

  async rejectEquipmentRequest(req, res, next) {
    try {
      const result = await pmEquipmentService.rejectEquipmentRequest(req.params.requestId, req.userId, req.user || {}, req.body);
      res.json({
        success: true,
        message: `Equipment requisition ${result.requestNumber} has been rejected.`,
        data: result
      });
    } catch (error) {
      next(error);
    }
  },

  async requestChangesEquipmentRequest(req, res, next) {
    try {
      const result = await pmEquipmentService.requestChangesEquipmentRequest(req.params.requestId, req.userId, req.user || {}, req.body);
      res.json({
        success: true,
        message: `Changes requested on equipment requisition ${result.requestNumber}.`,
        data: result
      });
    } catch (error) {
      next(error);
    }
  },

  async getUtilizationAndMaintenance(req, res, next) {
    try {
      const result = await pmEquipmentService.getUtilizationAndMaintenance(req.userId, req.query);
      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      next(error);
    }
  }
};
