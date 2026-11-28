import { pmProjectRepository } from "../../../../repositories/project-manager/index.js";
import { notificationService } from "../../../notificationService.js";
import { verifyPMProjectAccess } from "../../../../utils/projectAuth.js";
import { badRequest } from "../../../shared/httpError.js";

export const pmProjectService = {
  /**
   * Get assigned projects with pagination & filters
   */
  async getAssignedProjects(managerId, params) {
    if (!managerId) {
      const error = new Error("Project Manager ID is required");
      error.statusCode = 401;
      throw error;
    }
    return pmProjectRepository.findAssignedProjects({
      managerId,
      ...params,
    });
  },

  /**
   * Get project details with authorization check
   */
  async getProjectDetails(projectId, managerId) {
    if (!projectId) {
      const error = new Error("Project ID is required");
      error.statusCode = 400;
      throw error;
    }

    const project = await pmProjectRepository.findProjectById(projectId, managerId);
    if (!project) {
      const error = new Error("Project not found or not assigned to your account");
      error.statusCode = 404;
      throw error;
    }

    return project;
  },

  async requestSiteEngineer(projectId, managerId, userRole, payload = {}) {
    const reason = (payload.reason || "").trim();
    if (!reason) {
      throw badRequest("Please state the reason and scope for the Site Engineer request.");
    }

    const project = await verifyPMProjectAccess(projectId, managerId, userRole);

    const staffRequest = await pmProjectRepository.createStaffRequest(projectId, managerId, {
      numberOfEngineers: parseInt(payload.numberOfEngineers, 10) || 1,
      reason,
      urgency: payload.urgency || "MEDIUM",
    });

    await notificationService.createNotification({
      recipientRole: "GENERAL_MANAGER",
      title: "Site Engineer Request Submitted",
      message: `PM ${staffRequest.requestedBy.fullName} requested ${staffRequest.numberOfEngineers} Site Engineer(s) for "${project.projectName}". Reason: ${staffRequest.reason}`,
      type: "STAFF_REQUEST",
      category: "PROJECTS",
      link: "/general-manager/projects",
    });

    return staffRequest;
  },

  async getStaffRequests(projectId, managerId, userRole) {
    await verifyPMProjectAccess(projectId, managerId, userRole);
    return pmProjectRepository.findStaffRequests(projectId);
  },
};
