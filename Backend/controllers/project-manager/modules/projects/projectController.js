import { pmProjectService } from "../../../../services/project-manager/index.js";

export const pmProjectController = {
  /**
   * GET /api/project-manager/projects
   */
  async getProjects(req, res, next) {
    try {
      const managerId = req.userId;
      const { page, limit, search, status, sortBy, sortOrder } = req.query;

      const result = await pmProjectService.getAssignedProjects(managerId, {
        page,
        limit,
        search,
        status,
        sortBy,
        sortOrder,
      });

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * GET /api/project-manager/projects/:projectId
   */
  async getProjectById(req, res, next) {
    try {
      const managerId = req.userId;
      const { projectId } = req.params;

      const project = await pmProjectService.getProjectDetails(projectId, managerId);

      res.json({
        success: true,
        data: project,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * POST /api/project-manager/projects/:projectId/request-site-engineer
   */
  async requestSiteEngineer(req, res, next) {
    try {
      const { projectId } = req.params;
      const staffRequest = await pmProjectService.requestSiteEngineer(projectId, req.userId, req.userRole, req.body);

      res.status(201).json({
        success: true,
        data: staffRequest,
        message: "Site Engineer request submitted to General Manager successfully.",
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * GET /api/project-manager/projects/:projectId/staff-requests
   */
  async getStaffRequests(req, res, next) {
    try {
      const requests = await pmProjectService.getStaffRequests(req.params.projectId, req.userId, req.userRole);

      res.json({
        success: true,
        data: requests,
      });
    } catch (error) {
      next(error);
    }
  },
};