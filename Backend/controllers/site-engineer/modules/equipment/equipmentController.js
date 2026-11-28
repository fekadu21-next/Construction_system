import { seEquipmentService } from "../../../../services/site-engineer/modules/equipment/equipmentService.js";

export const seEquipmentController = {
  async getEquipmentOverview(req, res, next) {
    try {
      const result = await seEquipmentService.getInventory(req.userId, req.query);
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
      const equipment = await seEquipmentService.getEquipmentById(req.params.equipmentId, req.userId);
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
      const result = await seEquipmentService.getEquipmentRequests(req.userId, req.query);
      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      next(error);
    }
  },

  async createEquipmentRequest(req, res, next) {
    try {
      const created = await seEquipmentService.createEquipmentRequest(req.userId, req.user || {}, req.body);
      res.status(201).json({
        success: true,
        message: `Equipment requisition ${created.requestNumber} submitted successfully.`,
        data: created
      });
    } catch (error) {
      next(error);
    }
  },

  async updateEquipmentRequest(req, res, next) {
    try {
      const updated = await seEquipmentService.updateEquipmentRequest(req.params.requestId, req.userId, req.user || {}, req.body);
      res.json({
        success: true,
        message: `Equipment requisition ${updated.requestNumber} updated successfully.`,
        data: updated
      });
    } catch (error) {
      next(error);
    }
  },

  async cancelEquipmentRequest(req, res, next) {
    try {
      const cancelled = await seEquipmentService.cancelEquipmentRequest(req.params.requestId, req.userId);
      res.json({
        success: true,
        message: `Equipment requisition ${cancelled.requestNumber} cancelled.`,
        data: cancelled
      });
    } catch (error) {
      next(error);
    }
  },

  async confirmEquipmentArrival(req, res, next) {
    try {
      const result = await seEquipmentService.confirmEquipmentArrival(req.params.equipmentId, req.userId, req.body);
      res.json({
        success: true,
        message: `Equipment ${result.name} (${result.code}) arrival confirmed on site.`,
        data: result
      });
    } catch (error) {
      next(error);
    }
  },

  async recordUsageLog(req, res, next) {
    try {
      const result = await seEquipmentService.recordUsageLog(req.params.equipmentId, req.userId, req.body);
      res.status(201).json({
        success: true,
        message: `Logged ${result.operatingHours} operating hours for equipment.`,
        data: result
      });
    } catch (error) {
      next(error);
    }
  },

  async reportMaintenanceBreakdown(req, res, next) {
    try {
      const result = await seEquipmentService.reportMaintenanceBreakdown(req.params.equipmentId, req.userId, req.body);
      res.status(201).json({
        success: true,
        message: `Maintenance ticket ${result.maintenanceNumber} logged. Project Manager has been alerted.`,
        data: result
      });
    } catch (error) {
      next(error);
    }
  },

  async confirmReturn(req, res, next) {
    try {
      const result = await seEquipmentService.confirmReturn(req.params.equipmentId, req.userId, req.body);
      res.json({
        success: true,
        message: `Equipment return confirmed (${result.ownership === 'RENTED' ? 'Returned to Supplier' : 'Returned to Fleet'}).`,
        data: result
      });
    } catch (error) {
      next(error);
    }
  },

  async getUsageHistory(req, res, next) {
    try {
      const result = await seEquipmentService.getUsageHistory(req.userId, req.query);
      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      next(error);
    }
  }
};
