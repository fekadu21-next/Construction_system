import prisma from "../../config/prisma.js";
import { seProjectRepository } from "./projectRepository.js";

const userMini = { select: { id: true, fullName: true, email: true, phone: true } };
const projectMini = { select: { id: true, projectName: true, projectCode: true, location: true } };

export const seDashboardRepository = {
  /**
   * Raw operational data for the Site Engineer "Today at site" dashboard.
   */
  async getDashboardData(engineerId, today, weekStart) {
    const projectFilter = seProjectRepository.getAssignmentFilter(engineerId);

    const [
      activities,
      pendingLogs,
      returnedLogs,
      projects,
      approvedLogsThisWeek,
    ] = await Promise.all([
      prisma.activity.findMany({
        where: {
          project: { archivedAt: null },
          assignees: { some: { siteEngineerId: engineerId, isActive: true } },
        },
        orderBy: [{ plannedEndDate: "asc" }, { createdAt: "desc" }],
        select: {
          id: true,
          title: true,
          description: true,
          status: true,
          priority: true,
          plannedStartDate: true,
          plannedEndDate: true,
          plannedQuantity: true,
          quantityUnit: true,
          isMeasurable: true,
          progressPercent: true,
          blockerReason: true,
          project: projectMini,
          milestone: { select: { id: true, milestoneName: true, dueDate: true, status: true } },
          assignees: {
            where: { isActive: true },
            select: {
              id: true,
              siteEngineerId: true,
              isLead: true,
              acceptanceStatus: true,
              siteEngineer: userMini,
            },
          },
          dependencies: {
            select: {
              id: true,
              dependsOnActivityId: true,
              dependsOnActivity: {
                select: { id: true, title: true, status: true },
              },
            },
          },
          workLogs: {
            where: { siteEngineerId: engineerId },
            select: { id: true, workDate: true, status: true },
          },
        },
      }),

      prisma.activityWorkLog.findMany({
        where: { siteEngineerId: engineerId, status: "PENDING_REVIEW" },
        orderBy: [{ workDate: "desc" }, { submittedAt: "desc" }],
        take: 5,
        include: {
          project: projectMini,
          activity: { select: { id: true, title: true, quantityUnit: true } },
        },
      }),

      prisma.activityWorkLog.findMany({
        where: { siteEngineerId: engineerId, status: "RETURNED" },
        orderBy: [{ reviewedAt: "desc" }, { workDate: "desc" }],
        take: 5,
        include: {
          project: projectMini,
          activity: { select: { id: true, title: true } },
          reviewedBy: { select: { id: true, fullName: true } },
        },
      }),

      prisma.project.findMany({
        where: projectFilter,
        orderBy: { updatedAt: "desc" },
        select: {
          id: true,
          projectName: true,
          projectCode: true,
          location: true,
          status: true,
          endDate: true,
          projectManager: userMini,
          projectSiteEngineers: {
            orderBy: { isLead: "desc" },
            select: {
              id: true,
              isLead: true,
              specialty: true,
              siteEngineer: userMini,
            },
          },
          milestones: {
            select: {
              id: true,
              milestoneName: true,
              dueDate: true,
              status: true,
              progressPercent: true,
            },
          },
          activities: {
            where: { assignees: { some: { siteEngineerId: engineerId, isActive: true } } },
            select: {
              id: true,
              status: true,
              progressPercent: true,
              plannedEndDate: true,
            },
          },
        },
      }),

      prisma.activityWorkLog.count({
        where: { siteEngineerId: engineerId, status: "APPROVED", workDate: { gte: weekStart } },
      }),
    ]);

    return {
      activities,
      pendingLogs,
      returnedLogs,
      projects,
      approvedLogsThisWeek,
      today,
    };
  },
};
