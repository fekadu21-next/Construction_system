import { pmSiteEngineerRequestService } from "../../services/project-manager/index.js";

export const pmSiteEngineerRequestController = {
  /**
   * GET /api/project-manager/site-engineer-requests
   */
  async getRequests(req, res) {
    try {
      const managerId = req.userId;
      const { projectId, status, search, page, limit } = req.query;

      const result = await pmSiteEngineerRequestService.getRequests(managerId, {
        projectId,
        status,
        search,
        page,
        limit,
      });

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      console.error("PM getSiteEngineerRequests error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to fetch site engineer requests",
      });
    }
  },

  /**
   * POST /api/project-manager/site-engineer-requests
   */
  async createRequest(req, res) {
    try {
      const managerId = req.userId;
      const userRole = req.userRole;
      const { projectId, numberOfEngineers, requiredSkills, reason } = req.body;

      const created = await pmSiteEngineerRequestService.createRequest(managerId, userRole, {
        projectId,
        numberOfEngineers,
        requiredSkills,
        reason,
      });

      res.status(201).json({
        success: true,
        message: `Request ${created.requestNumber} submitted to General Manager for approval.`,
        data: created,
      });
    } catch (error) {
      console.error("PM createSiteEngineerRequest error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to submit site engineer request",
      });
    }
  },
};
