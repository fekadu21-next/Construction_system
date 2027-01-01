import { pmProjectRepository } from "../../repositories/project-manager/index.js";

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

  /**
   * Manually place a project on hold or resume automatic status.
   */
  async updateProjectStatus(projectId, managerId, status) {
    if (!projectId) {
      const error = new Error("Project ID is required");
      error.statusCode = 400;
      throw error;
    }
    if (!managerId) {
      const error = new Error("Project Manager ID is required");
      error.statusCode = 401;
      throw error;
    }

    const normalized = String(status || "AUTO").toUpperCase();
    if (!["ON_HOLD", "AUTO", "RESUME"].includes(normalized)) {
      const error = new Error("Only placing a project on hold or resuming automatic status is allowed.");
      error.statusCode = 400;
      throw error;
    }

    const updated = await pmProjectRepository.updateProjectStatus(projectId, managerId, normalized);
    if (!updated) {
      const error = new Error("Project not found or not assigned to your account");
      error.statusCode = 404;
      throw error;
    }
    return updated;
  },
};
