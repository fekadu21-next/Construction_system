import { pmProjectService } from "../../services/project-manager/index.js";

export const pmProjectController = {
  /**
   * GET /api/project-manager/projects
   */
  async getProjects(req, res) {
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
      console.error("PM getProjects error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to fetch assigned projects",
      });
    }
  },

  /**
   * GET /api/project-manager/projects/:projectId
   */
  async getProjectById(req, res) {
    try {
      const managerId = req.userId;
      const { projectId } = req.params;

      const project = await pmProjectService.getProjectDetails(projectId, managerId);

      res.json({
        success: true,
        data: project,
      });
    } catch (error) {
      console.error("PM getProjectById error:", error);
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "Failed to fetch project details",
      });
    }
  },

  /**
   * POST /api/project-manager/projects/:projectId/request-site-engineer
   */
  async requestSiteEngineer(req, res) {
    try {
      const { projectId } = req.params;
      const managerId = req.userId;
      const { numberOfEngineers = 1, reason, urgency = "MEDIUM" } = req.body;

      if (!reason || !reason.trim()) {
        return res.status(400).json({
          success: false,
          message: "Please state the reason and scope for the Site Engineer request.",
        });
      }

      const prisma = (await import("../../config/prisma.js")).default;
      const { notificationService } = await import("../../services/notificationService.js");

      // Verify PM manages this project
      const project = await prisma.project.findFirst({
        where: {
          id: projectId,
          OR: [
            { projectManagerId: managerId },
            { staffAssignments: { some: { userId: managerId, role: "PROJECT_MANAGER", status: "ACTIVE" } } },
          ],
        },
      });

      if (!project) {
        return res.status(403).json({
          success: false,
          message: "You can only request Site Engineers for projects assigned to you.",
        });
      }

      const staffRequest = await prisma.staffRequest.create({
        data: {
          projectId,
          requestedById: managerId,
          roleRequested: "SITE_ENGINEER",
          numberOfEngineers: parseInt(numberOfEngineers, 10) || 1,
          reason: reason.trim(),
          urgency: urgency || "MEDIUM",
          status: "PENDING",
        },
        include: {
          requestedBy: {
            select: { id: true, fullName: true, email: true },
          },
          project: {
            select: { id: true, projectName: true, projectCode: true },
          },
        },
      });

      // Notify General Manager
      await notificationService.createNotification({
        recipientRole: "GENERAL_MANAGER",
        title: "Site Engineer Request Submitted",
        message: `PM ${staffRequest.requestedBy.fullName} requested ${staffRequest.numberOfEngineers} Site Engineer(s) for "${project.projectName}". Reason: ${staffRequest.reason}`,
        type: "STAFF_REQUEST",
        category: "PROJECTS",
        link: `/general-manager/projects`,
      });

      res.status(201).json({
        success: true,
        data: staffRequest,
        message: "Site Engineer request submitted to General Manager successfully.",
      });
    } catch (error) {
      console.error("PM requestSiteEngineer error:", error);
      res.status(500).json({
        success: false,
        message: error.message || "Failed to submit Site Engineer request.",
      });
    }
  },

  /**
   * GET /api/project-manager/projects/:projectId/staff-requests
   */
  async getStaffRequests(req, res) {
    try {
      const { projectId } = req.params;
      const prisma = (await import("../../config/prisma.js")).default;

      const requests = await prisma.staffRequest.findMany({
        where: { projectId },
        include: {
          requestedBy: { select: { id: true, fullName: true, email: true } },
          reviewedBy: { select: { id: true, fullName: true, email: true } },
        },
        orderBy: { createdAt: "desc" },
      });

      res.json({
        success: true,
        data: requests,
      });
    } catch (error) {
      console.error("PM getStaffRequests error:", error);
      res.status(500).json({
        success: false,
        message: "Failed to fetch staff requests.",
      });
    }
  },
};