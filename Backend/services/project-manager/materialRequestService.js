import { pmMaterialRequestRepository } from "../../repositories/project-manager/index.js";

export const pmMaterialRequestService = {
  /**
   * Retrieve material requests
   */
  async getRequests(managerId, filters) {
    if (!managerId) {
      const error = new Error("Project Manager ID is required");
      error.statusCode = 401;
      throw error;
    }
    return pmMaterialRequestRepository.findRequests(managerId, filters);
  },

  /**
   * Get single material request details
   */
  async getRequestById(requestId, managerId) {
    if (!requestId) {
      const error = new Error("Request ID is required");
      error.statusCode = 400;
      throw error;
    }
    const request = await pmMaterialRequestRepository.findById(requestId);
    if (!request) {
      const error = new Error("Material request not found");
      error.statusCode = 404;
      throw error;
    }

    if (managerId && request.project?.projectManagerId && request.project.projectManagerId !== managerId) {
      const error = new Error("Unauthorized: Request does not belong to your assigned project");
      error.statusCode = 403;
      throw error;
    }

    return request;
  },

  /**
   * Approve material request
   */
  async approveRequest(requestId, managerId, reviewNotes = "") {
    const request = await pmMaterialRequestRepository.findById(requestId);
    if (!request) {
      const error = new Error("Material request not found");
      error.statusCode = 404;
      throw error;
    }

    if (request.project.projectManagerId !== managerId) {
      const error = new Error("Unauthorized: Request does not belong to your assigned project");
      error.statusCode = 403;
      throw error;
    }

    if (request.status !== "PENDING" && request.status !== "CHANGES_REQUESTED") {
      const error = new Error(`Material request is already ${request.status.toLowerCase()} and cannot be approved.`);
      error.statusCode = 400;
      throw error;
    }

    return pmMaterialRequestRepository.recordDecision(
      requestId,
      managerId,
      "APPROVED",
      reviewNotes || "Approved by Project Manager"
    );
  },

  /**
   * Partially approve material request with specific item quantities
   */
  async partiallyApproveRequest(requestId, managerId, { approvedItems, notes }) {
    const request = await pmMaterialRequestRepository.findById(requestId);
    if (!request) {
      const error = new Error("Material request not found");
      error.statusCode = 404;
      throw error;
    }

    if (request.project.projectManagerId !== managerId) {
      const error = new Error("Unauthorized: Request does not belong to your assigned project");
      error.statusCode = 403;
      throw error;
    }

    if (request.status !== "PENDING" && request.status !== "CHANGES_REQUESTED") {
      const error = new Error(`Material request is already ${request.status.toLowerCase()} and cannot be partially approved.`);
      error.statusCode = 400;
      throw error;
    }

    return pmMaterialRequestRepository.recordDecision(
      requestId,
      managerId,
      "PARTIALLY_APPROVED",
      notes || "Partially approved by Project Manager",
      { approvedItems }
    );
  },

  /**
   * Request changes on material request
   */
  async requestChanges(requestId, managerId, notes = "") {
    const request = await pmMaterialRequestRepository.findById(requestId);
    if (!request) {
      const error = new Error("Material request not found");
      error.statusCode = 404;
      throw error;
    }

    if (request.project.projectManagerId !== managerId) {
      const error = new Error("Unauthorized: Request does not belong to your assigned project");
      error.statusCode = 403;
      throw error;
    }

    if (request.status !== "PENDING") {
      const error = new Error(`Material request is already ${request.status.toLowerCase()} and changes cannot be requested.`);
      error.statusCode = 400;
      throw error;
    }

    if (!notes || !notes.trim()) {
      const error = new Error("Notes explaining requested changes are required.");
      error.statusCode = 400;
      throw error;
    }

    return pmMaterialRequestRepository.recordDecision(
      requestId,
      managerId,
      "CHANGES_REQUESTED",
      notes.trim()
    );
  },

  /**
   * Reject material request
   */
  async rejectRequest(requestId, managerId, reviewNotes = "") {
    const request = await pmMaterialRequestRepository.findById(requestId);
    if (!request) {
      const error = new Error("Material request not found");
      error.statusCode = 404;
      throw error;
    }

    if (request.project.projectManagerId !== managerId) {
      const error = new Error("Unauthorized: Request does not belong to your assigned project");
      error.statusCode = 403;
      throw error;
    }

    if (request.status !== "PENDING" && request.status !== "CHANGES_REQUESTED") {
      const error = new Error(`Material request is already ${request.status.toLowerCase()} and cannot be rejected.`);
      error.statusCode = 400;
      throw error;
    }

    if (!reviewNotes || !reviewNotes.trim()) {
      const error = new Error("Rejection reason is required before rejecting a request.");
      error.statusCode = 400;
      throw error;
    }

    return pmMaterialRequestRepository.recordDecision(
      requestId,
      managerId,
      "REJECTED",
      reviewNotes.trim()
    );
  },
};
