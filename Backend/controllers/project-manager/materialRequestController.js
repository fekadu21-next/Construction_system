import { pmMaterialRequestService } from "../../services/project-manager/index.js";

export const pmMaterialRequestController = {
  /**
   * GET /api/project-manager/material-requests
   */
  async getMaterialRequests(req, res) {
    try {
      const managerId = req.userId;
      const { projectId, status, siteEngineerId, search, startDate, endDate, page, limit } = req.query;

      const result = await pmMaterialRequestService.getRequests(managerId, {
        projectId,
        status,
        siteEngineerId,
        search,
        startDate,
        endDate,
        page,
        limit,
      });

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      console.error("PM getMaterialRequests error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to fetch material requests",
      });
    }
  },

  /**
   * GET /api/project-manager/material-requests/:requestId
   */
  async getMaterialRequestById(req, res) {
    try {
      const managerId = req.userId;
      const { requestId } = req.params;

      const result = await pmMaterialRequestService.getRequestById(requestId, managerId);

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      console.error("PM getMaterialRequestById error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to fetch material request details",
      });
    }
  },

  /**
   * PATCH /api/project-manager/material-requests/:requestId/approve
   */
  async approveMaterialRequest(req, res) {
    try {
      const managerId = req.userId;
      const { requestId } = req.params;
      const { reviewNotes, approvalNotes } = req.body || {};

      const approved = await pmMaterialRequestService.approveRequest(
        requestId,
        managerId,
        reviewNotes || approvalNotes || ""
      );

      res.json({
        success: true,
        message: `Material request ${approved.requestNumber} approved successfully and sent to procurement.`,
        data: approved,
      });
    } catch (error) {
      console.error("PM approveMaterialRequest error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to approve material request",
      });
    }
  },

  /**
   * PATCH /api/project-manager/material-requests/:requestId/partial-approve
   */
  async partiallyApproveMaterialRequest(req, res) {
    try {
      const managerId = req.userId;
      const { requestId } = req.params;
      const { approvedItems, items, reviewNotes, notes } = req.body || {};

      const approved = await pmMaterialRequestService.partiallyApproveRequest(
        requestId,
        managerId,
        {
          approvedItems: approvedItems || items || [],
          notes: reviewNotes || notes || "",
        }
      );

      res.json({
        success: true,
        message: `Material request ${approved.requestNumber} partially approved and sent to procurement.`,
        data: approved,
      });
    } catch (error) {
      console.error("PM partiallyApproveMaterialRequest error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to partially approve material request",
      });
    }
  },

  /**
   * PATCH /api/project-manager/material-requests/:requestId/request-changes
   */
  async requestChangesMaterialRequest(req, res) {
    try {
      const managerId = req.userId;
      const { requestId } = req.params;
      const { reviewNotes, notes, reason } = req.body || {};

      const updated = await pmMaterialRequestService.requestChanges(
        requestId,
        managerId,
        reviewNotes || notes || reason || ""
      );

      res.json({
        success: true,
        message: `Changes requested on material request ${updated.requestNumber}.`,
        data: updated,
      });
    } catch (error) {
      console.error("PM requestChangesMaterialRequest error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to request changes on material request",
      });
    }
  },

  /**
   * PATCH /api/project-manager/material-requests/:requestId/reject
   */
  async rejectMaterialRequest(req, res) {
    try {
      const managerId = req.userId;
      const { requestId } = req.params;
      const { reviewNotes, rejectionReason, reason: bodyReason, notes } = req.body || {};

      const rejected = await pmMaterialRequestService.rejectRequest(
        requestId,
        managerId,
        reviewNotes || rejectionReason || bodyReason || notes || ""
      );

      res.json({
        success: true,
        message: `Material request ${rejected.requestNumber} rejected`,
        data: rejected,
      });
    } catch (error) {
      console.error("PM rejectMaterialRequest error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to reject material request",
      });
    }
  },
};
