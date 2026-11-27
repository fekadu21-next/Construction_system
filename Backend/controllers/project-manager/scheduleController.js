import { pmScheduleService } from "../../services/project-manager/index.js";

export const pmScheduleController = {
  /**
   * GET /api/project-manager/projects/:projectId/schedule
   */
  async getProjectSchedule(req, res) {
    try {
      const managerId = req.userId;
      const { projectId } = req.params;
      const data = await pmScheduleService.getProjectSchedule(projectId, managerId, req.userRole);
      res.json({
        success: true,
        data,
      });
    } catch (error) {
      console.error("PM getProjectSchedule error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to fetch project schedule",
      });
    }
  },

  /**
   * GET /api/project-manager/projects/:projectId/activities
   */
  async getActivities(req, res) {
    try {
      const managerId = req.userId;
      const { projectId } = req.params;
      const data = await pmScheduleService.getActivities(projectId, managerId, req.query, req.userRole);
      res.json({
        success: true,
        data,
      });
    } catch (error) {
      console.error("PM getActivities error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to fetch project activities",
      });
    }
  },

  /**
   * GET /api/project-manager/activities/:activityId
   */
  async getActivityById(req, res) {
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
      console.error("PM getActivityById error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to fetch activity details",
      });
    }
  },

  /**
   * POST /api/project-manager/projects/:projectId/activities
   */
  async createActivity(req, res) {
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
      console.error("PM createActivity error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to create activity",
      });
    }
  },

  /**
   * PUT /api/project-manager/activities/:activityId
   */
  async updateActivity(req, res) {
    try {
      const { activityId } = req.params;
      const data = await pmScheduleService.updateActivity(activityId, req.body, req.userId, req.userRole);
      res.json({
        success: true,
        message: "Activity updated successfully",
        data,
      });
    } catch (error) {
      console.error("PM updateActivity error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to update activity",
      });
    }
  },

  /**
   * DELETE /api/project-manager/activities/:activityId
   */
  async deleteActivity(req, res) {
    try {
      const { activityId } = req.params;
      await pmScheduleService.deleteActivity(activityId, req.userId, req.userRole);
      res.json({
        success: true,
        message: "Activity deleted successfully",
      });
    } catch (error) {
      console.error("PM deleteActivity error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to delete activity",
      });
    }
  },

  /**
   * POST /api/project-manager/activities/:activityId/dependencies
   */
  async addDependency(req, res) {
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
      console.error("PM addDependency error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to add dependency",
      });
    }
  },

  /**
   * DELETE /api/project-manager/activities/:activityId/dependencies/:dependencyId
   */
  async removeDependency(req, res) {
    try {
      const { dependencyId } = req.params;
      await pmScheduleService.removeDependency(dependencyId, req.userId, req.userRole);
      res.json({
        success: true,
        message: "Dependency removed successfully",
      });
    } catch (error) {
      console.error("PM removeDependency error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to remove dependency",
      });
    }
  },

  /**
   * POST /api/project-manager/activities/:activityId/progress
   */
  async recordProgressUpdate(req, res) {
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
      console.error("PM recordProgressUpdate error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to record progress update",
      });
    }
  },

  /**
   * GET /api/project-manager/activities/:activityId/progress
   */
  async getProgressHistory(req, res) {
    try {
      const { activityId } = req.params;
      const data = await pmScheduleService.getProgressHistory(activityId, req.userId, req.userRole);
      res.json({
        success: true,
        data,
      });
    } catch (error) {
      console.error("PM getProgressHistory error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to fetch progress history",
      });
    }
  },

  /**
   * GET /api/project-manager/projects/:projectId/milestones
   */
  async getMilestones(req, res) {
    try {
      const managerId = req.userId;
      const { projectId } = req.params;
      const data = await pmScheduleService.getMilestones(projectId, managerId, req.query, req.userRole);
      res.json({
        success: true,
        data,
      });
    } catch (error) {
      console.error("PM getMilestones error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to fetch milestones",
      });
    }
  },

  /**
   * POST /api/project-manager/projects/:projectId/milestones
   */
  async createMilestone(req, res) {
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
      console.error("PM createMilestone error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to create milestone",
      });
    }
  },

  /**
   * PUT /api/project-manager/milestones/:milestoneId
   */
  async updateMilestone(req, res) {
    try {
      const { milestoneId } = req.params;
      const data = await pmScheduleService.updateMilestone(milestoneId, req.body, req.userId, req.userRole);
      res.json({
        success: true,
        message: "Milestone updated successfully",
        data,
      });
    } catch (error) {
      console.error("PM updateMilestone error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to update milestone",
      });
    }
  },

  /**
   * DELETE /api/project-manager/milestones/:milestoneId
   */
  async deleteMilestone(req, res) {
    try {
      const { milestoneId } = req.params;
      await pmScheduleService.deleteMilestone(milestoneId, req.userId, req.userRole);
      res.json({
        success: true,
        message: "Milestone deleted successfully",
      });
    } catch (error) {
      console.error("PM deleteMilestone error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to delete milestone",
      });
    }
  },

  /**
   * PATCH /api/project-manager/milestones/:milestoneId/verify
   */
  async verifyMilestone(req, res) {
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
      console.error("PM verifyMilestone error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to verify milestone",
      });
    }
  },

  /**
   * GET /api/project-manager/projects/:projectId/calendar
   */
  async getCalendarEvents(req, res) {
    try {
      const managerId = req.userId;
      const { projectId } = req.params;
      const data = await pmScheduleService.getCalendarEvents(projectId, managerId, req.query, req.userRole);
      res.json({
        success: true,
        data,
      });
    } catch (error) {
      console.error("PM getCalendarEvents error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to fetch calendar events",
      });
    }
  },

  /**
   * GET /api/project-manager/projects/:projectId/schedule-monitoring
   */
  async getScheduleMonitoring(req, res) {
    try {
      const managerId = req.userId;
      const { projectId } = req.params;
      const data = await pmScheduleService.getScheduleMonitoring(projectId, managerId, req.userRole);
      res.json({
        success: true,
        data,
      });
    } catch (error) {
      console.error("PM getScheduleMonitoring error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to fetch schedule monitoring data",
      });
    }
  },
};

