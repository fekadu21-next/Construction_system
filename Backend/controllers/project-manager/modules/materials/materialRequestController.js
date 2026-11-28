import { pmMaterialRequestService as service } from "../../../../services/project-manager/index.js";

const actorFrom = (req) => ({ userId: req.userId, role: req.userRole });

// Accepts every field name the frontend has used for the PM's comment
const notesFrom = (body = {}) =>
  body.reviewNotes || body.notes || body.reason || body.rejectionReason || body.approvalNotes || "";

export const pmMaterialRequestController = {
  // GET /material-requests
  async getMaterialRequests(req, res) {
    const data = await service.getRequests(actorFrom(req), req.query);
    res.json({ success: true, data });
  },

  // GET /material-requests/:requestId
  async getMaterialRequestById(req, res) {
    const data = await service.getRequestById(req.params.requestId, actorFrom(req));
    res.json({ success: true, data });
  },

  // PATCH /material-requests/:requestId/approve
  async approveMaterialRequest(req, res) {
    const data = await service.approveRequest(req.params.requestId, actorFrom(req), notesFrom(req.body));
    res.json({
      success: true,
      message: `Material request ${data.requestNumber} approved successfully and sent to procurement.`,
      data,
    });
  },

  // PATCH /material-requests/:requestId/partial-approve
  async partiallyApproveMaterialRequest(req, res) {
    const { approvedItems, items } = req.body || {};
    const data = await service.partiallyApproveRequest(req.params.requestId, actorFrom(req), {
      approvedItems: approvedItems || items || [],
      notes: notesFrom(req.body),
    });
    res.json({
      success: true,
      message: `Material request ${data.requestNumber} partially approved and sent to procurement.`,
      data,
    });
  },

  // PATCH /material-requests/:requestId/request-changes
  async requestChangesMaterialRequest(req, res) {
    const data = await service.requestChanges(req.params.requestId, actorFrom(req), notesFrom(req.body));
    res.json({ success: true, message: `Changes requested on material request ${data.requestNumber}.`, data });
  },

  // PATCH /material-requests/:requestId/reject
  async rejectMaterialRequest(req, res) {
    const data = await service.rejectRequest(req.params.requestId, actorFrom(req), notesFrom(req.body));
    res.json({ success: true, message: `Material request ${data.requestNumber} rejected`, data });
  },
};