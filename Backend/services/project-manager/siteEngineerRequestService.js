import prisma from "../../config/prisma.js";
import { pmSiteEngineerRequestRepository } from "../../repositories/project-manager/siteEngineerRequestRepository.js";
import { notificationService } from "../notificationService.js";

export const pmSiteEngineerRequestService = {
  async getRequests(managerId, filters) {
    if (!managerId) {
      const error = new Error("Project Manager ID is required");
      error.statusCode = 401;
      throw error;
    }
    return pmSiteEngineerRequestRepository.findByManager(managerId, filters);
  },

  async createRequest(managerId, userRole, { projectId, numberOfEngineers, requiredSkills, reason }) {
    if (!managerId) {
      const error = new Error("Project Manager ID is required");
      error.statusCode = 401;
      throw error;
    }

    const project = await prisma.project.findFirst({
      where: { id: projectId, archivedAt: null },
      select: { id: true, projectName: true, projectCode: true, projectManagerId: true },
    });

    if (!project) {
      const error = new Error("Project not found");
      error.statusCode = 404;
      throw error;
    }

    if (userRole !== "GENERAL_MANAGER" && project.projectManagerId !== managerId) {
      const error = new Error("Unauthorized: You can only request Site Engineers for your assigned projects");
      error.statusCode = 403;
      throw error;
    }

    const created = await pmSiteEngineerRequestRepository.createRequest({
      projectId,
      requestedById: managerId,
      numberOfEngineers: parseInt(numberOfEngineers, 10),
      requiredSkills: requiredSkills.trim(),
      reason: reason.trim(),
    });

    await notificationService.createNotification({
      recipientRole: "GENERAL_MANAGER",
      title: `Additional Site Engineer Request (${created.requestNumber})`,
      message: `${created.requestedByName} requested ${created.numberOfEngineers} additional Site Engineer(s) for ${project.projectName} (${project.projectCode}).`,
      type: "ACTION",
      category: "WORKFORCE",
      link: "/general-manager/projects",
    });

    return created;
  },
};
