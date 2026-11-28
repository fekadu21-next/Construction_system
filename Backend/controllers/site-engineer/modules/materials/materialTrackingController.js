import { seMaterialTrackingService } from "../../../../services/site-engineer/modules/materials/materialTrackingService.js";

export const seMaterialTrackingController = {
  async getInventory(req, res, next) {
    try {
      const data = await seMaterialTrackingService.getInventory(req.userId, req.query);
      res.json({
        success: true,
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  async getDeliveries(req, res, next) {
    try {
      const data = await seMaterialTrackingService.getDeliveries(req.userId, req.query);
      res.json({
        success: true,
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  async confirmDelivery(req, res, next) {
    try {
      const confirmed = await seMaterialTrackingService.confirmDelivery(
        req.userId,
        req.params.deliveryId,
        req.body
      );
      res.json({
        success: true,
        message: `Delivery ${confirmed.deliveryNumber} confirmed successfully.`,
        data: confirmed,
      });
    } catch (error) {
      next(error);
    }
  },

  async recordConsumption(req, res, next) {
    try {
      const consumption = await seMaterialTrackingService.recordConsumption(req.userId, req.body);
      res.status(201).json({
        success: true,
        message: `Material consumption recorded successfully.`,
        data: consumption,
      });
    } catch (error) {
      next(error);
    }
  },

  async getConsumptions(req, res, next) {
    try {
      const data = await seMaterialTrackingService.getConsumptions(req.userId, req.query);
      res.json({
        success: true,
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  async getTransactions(req, res, next) {
    try {
      const data = await seMaterialTrackingService.getTransactions(req.userId, req.query);
      res.json({
        success: true,
        data,
      });
    } catch (error) {
      next(error);
    }
  },
};
