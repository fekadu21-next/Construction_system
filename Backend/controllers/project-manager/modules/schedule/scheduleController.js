import { pmScheduleService } from "../../../../services/project-manager/index.js";

export const pmScheduleController = {
  /**
   * GET /api/project-manager/projects/:projectId/schedule
   */
  async getProjectSchedule(req, res, next) {
    try {
      const managerId = req.userId;
      const { projectId } = req.params;
      const data = await pmScheduleService.getProjectSchedule(projectId, managerId, req.userRole);
      res.json({
        success: true,
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * GET /api/project-manager/projects/:projectId/activities
   */
  async getActivities(req, res, next) {
    try {
      const managerId = req.userId;
      const { projectId } = req.params;
      const data = await pmScheduleService.getActivities(projectId, managerId, req.query, req.userRole);
      res.json({
        success: true,
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * GET /api/project-manager/activities/:activityId
   */
  async getActivityById(req, res, next) {
    try {
      const { activityId } = req.params;
      const data = await pmScheduleService.findActivityById(activityId, req.userId, req.userRole);
      if (!data) {
        return res.status(404).json({
          success: false,
          message: "Activity not found",
        });
      }
      res.json({
        success: true,
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * POST /api/project-manager/projects/:projectId/activities
   */
  async createActivity(req, res, next) {
    try {
      const creatorId = req.userId;
      const projectId = req.params.projectId || req.body.projectId;
      const data = await pmScheduleService.createActivity(projectId, req.body, creatorId, req.userRole);
      res.status(201).json({
        success: true,
        message: "Activity created successfully",
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * PUT /api/project-manager/activities/:activityId
   */
  async updateActivity(req, res, next) {
    try {
      const { activityId } = req.params;
      const data = await pmScheduleService.updateActivity(activityId, req.body, req.userId, req.userRole);
      res.json({
        success: true,
        message: "Activity updated successfully",
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * DELETE /api/project-manager/activities/:activityId
   */
  async deleteActivity(req, res, next) {
    try {
      const { activityId } = req.params;
      await pmScheduleService.deleteActivity(activityId, req.userId, req.userRole);
      res.json({
        success: true,
        message: "Activity deleted successfully",
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * POST /api/project-manager/activities/:activityId/dependencies
   */
  async addDependency(req, res, next) {
    try {
      const { activityId } = req.params;
      const { predecessorId, dependencyType, lagDays } = req.body;
      const data = await pmScheduleService.addDependency(predecessorId, activityId, dependencyType, lagDays, req.userId, req.userRole);
      res.status(201).json({
        success: true,
        message: "Dependency added successfully",
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * DELETE /api/project-manager/activities/:activityId/dependencies/:dependencyId
   */
  async removeDependency(req, res, next) {
    try {
      const { dependencyId } = req.params;
      await pmScheduleService.removeDependency(dependencyId, req.userId, req.userRole);
      res.json({
        success: true,
        message: "Dependency removed successfully",
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * POST /api/project-manager/activities/:activityId/progress
   */
  async recordProgressUpdate(req, res, next) {
    try {
      const submittedById = req.userId;
      const { activityId } = req.params;
      const data = await pmScheduleService.recordProgressUpdate(activityId, req.body, submittedById, req.userRole);
      res.json({
        success: true,
        message: "Progress update recorded successfully",
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * GET /api/project-manager/activities/:activityId/progress
   */
  async getProgressHistory(req, res, next) {
    try {
      const { activityId } = req.params;
      const data = await pmScheduleService.getProgressHistory(activityId, req.userId, req.userRole);
      res.json({
        success: true,
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * GET /api/project-manager/projects/:projectId/milestones
   */
  async getMilestones(req, res, next) {
    try {
      const managerId = req.userId;
      const { projectId } = req.params;
      const data = await pmScheduleService.getMilestones(projectId, managerId, req.query, req.userRole);
      res.json({
        success: true,
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * POST /api/project-manager/projects/:projectId/milestones
   */
  async createMilestone(req, res, next) {
    try {
      const creatorId = req.userId;
      const projectId = req.params.projectId || req.body.projectId;
      const data = await pmScheduleService.createMilestone(projectId, req.body, creatorId, req.userRole);
      res.status(201).json({
        success: true,
        message: "Milestone created successfully",
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * PUT /api/project-manager/milestones/:milestoneId
   */
  async updateMilestone(req, res, next) {
    try {
      const { milestoneId } = req.params;
      const data = await pmScheduleService.updateMilestone(milestoneId, req.body, req.userId, req.userRole);
      res.json({
        success: true,
        message: "Milestone updated successfully",
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * DELETE /api/project-manager/milestones/:milestoneId
   */
  async deleteMilestone(req, res, next) {
    try {
      const { milestoneId } = req.params;
      await pmScheduleService.deleteMilestone(milestoneId, req.userId, req.userRole);
      res.json({
        success: true,
        message: "Milestone deleted successfully",
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * PATCH /api/project-manager/milestones/:milestoneId/verify
   */
  async verifyMilestone(req, res, next) {
    try {
      const verifierId = req.userId;
      const { milestoneId } = req.params;
      const data = await pmScheduleService.verifyMilestone(milestoneId, req.body, verifierId, req.userRole);
      res.json({
        success: true,
        message: `Milestone completion ${req.body.decision === "VERIFIED" ? "verified" : "rejected"} successfully`,
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * GET /api/project-manager/projects/:projectId/calendar
   */
  async getCalendarEvents(req, res, next) {
    try {
      const managerId = req.userId;
      const { projectId } = req.params;
      const data = await pmScheduleService.getCalendarEvents(projectId, managerId, req.query, req.userRole);
      res.json({
        success: true,
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * GET /api/project-manager/projects/:projectId/schedule-monitoring
   */
  async getScheduleMonitoring(req, res, next) {
    try {
      const managerId = req.userId;
      const { projectId } = req.params;
      const data = await pmScheduleService.getScheduleMonitoring(projectId, managerId, req.userRole);
      res.json({
        success: true,
        data,
      });
    } catch (error) {
      next(error);
    }
  },
};

