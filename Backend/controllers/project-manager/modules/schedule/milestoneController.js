import { pmMilestoneService } from "../../../../services/project-manager/index.js";

export const pmMilestoneController = {
  /**
   * GET /api/project-manager/projects/:projectId/milestones
   */
  async getMilestones(req, res, next) {
    try {
      const managerId = req.userId;
      const { projectId } = req.params;

      const milestones = await pmMilestoneService.getProjectMilestones(projectId, managerId);

      res.json({
        success: true,
        data: milestones,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * PATCH /api/project-manager/milestones/:milestoneId
   */
  async updateMilestone(req, res, next) {
    try {
      const managerId = req.userId;
      const { milestoneId } = req.params;
      const data = req.body;

      const updated = await pmMilestoneService.updateMilestone(milestoneId, data, managerId);

      res.json({
        success: true,
        message: "Milestone updated successfully",
        data: updated,
      });
    } catch (error) {
      next(error);
    }
  },
};
