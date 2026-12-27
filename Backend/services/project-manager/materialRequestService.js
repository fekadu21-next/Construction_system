import { pmMaterialRequestRepository } from "../../repositories/project-manager/index.js";
import { notificationService } from "../notificationService.js";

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

    if (request.status === "APPROVED") {
      const error = new Error("Material request is already approved");
      error.statusCode = 400;
      throw error;
    }

    const updated = await pmMaterialRequestRepository.recordDecision(requestId, managerId, "APPROVED", reviewNotes);

    try {
      await notificationService.createNotification({
        recipientRole: "PROCUREMENT_OFFICER",
        title: `Material request ready for procurement: ${request.requestNumber}`,
        message: `Project Manager approved ${request.requestNumber} on ${request.project?.projectName || "a project"}: ${request.requestedMaterials}. Issue from warehouse stock or raise a purchase order in Material & Equipment Requests.`,
        type: "INFO",
        category: "MATERIAL_REQUESTS",
        link: "/procurement/material-requests",
      });
      if (request.requestedById) {
        await notificationService.createNotification({
          recipientUserId: request.requestedById,
          recipientRole: "SITE_ENGINEER",
          title: `Material request approved: ${request.requestNumber}`,
          message: `Project Manager approved ${request.requestNumber}${reviewNotes ? `. Note: ${reviewNotes}` : ""}. Procurement will now issue from stock or order from a supplier.`,
          type: "SUCCESS",
          category: "MATERIAL_REQUESTS",
          link: "/site-engineer/material-requests",
        });
      }
    } catch (error) {
      console.warn("Failed to notify material request approval:", error.message);
    }

    return updated;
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

    if (request.status === "REJECTED") {
      const error = new Error("Material request is already rejected");
      error.statusCode = 400;
      throw error;
    }

    return pmMaterialRequestRepository.recordDecision(requestId, managerId, "REJECTED", reviewNotes);
  },
};
