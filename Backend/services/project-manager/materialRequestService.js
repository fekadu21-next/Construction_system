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

    if (managerId && request.project.projectManagerId && request.project.projectManagerId !== managerId) {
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

    if (request.status !== "PENDING") {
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

    if (request.status !== "PENDING") {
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
