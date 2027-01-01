import prisma from "../../config/prisma.js";
import { normalizeProjectSiteEngineers } from "../../utils/siteEngineersHelper.js";
import {
  computeAutomaticProjectStatus,
  isDelayedProject,
  resolveProjectStatus,
} from "../../utils/projectStatus.js";

export const pmProjectRepository = {
  /**
   * Find paginated projects assigned to the project manager
   */
  async findAssignedProjects({
    managerId,
    page = 1,
    limit = 10,
    search = "",
    status = "",
    sortBy = "createdAt",
    sortOrder = "desc",
  }) {
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 10));
    const skip = (pageNum - 1) * limitNum;

    const now = new Date();
    const baseWhere = {
      projectManagerId: managerId,
      archivedAt: null,
    };

    const statusRows = await prisma.project.findMany({
      where: baseWhere,
      select: {
        id: true,
        status: true,
        endDate: true,
        milestones: { select: { status: true, progressPercent: true, archivedAt: true } },
        activities: { select: { status: true, progressPercent: true } },
      },
    });

    const effectiveStatusById = new Map();
    const statusCounts = {
      PLANNED: 0,
      IN_PROGRESS: 0,
      ON_HOLD: 0,
      COMPLETED: 0,
      CANCELLED: 0,
      DELAYED: 0,
    };
    const delayedIds = [];
    for (const row of statusRows) {
      const effectiveStatus = resolveProjectStatus(row);
      effectiveStatusById.set(row.id, effectiveStatus);
      if (statusCounts[effectiveStatus] !== undefined) {
        statusCounts[effectiveStatus] += 1;
      }
      if (isDelayedProject({ ...row, status: effectiveStatus }, now)) {
        statusCounts.DELAYED += 1;
        delayedIds.push(row.id);
      }
    }

    const where = { ...baseWhere };

    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { projectName: { contains: q, mode: "insensitive" } },
        { projectCode: { contains: q, mode: "insensitive" } },
        { location: { contains: q, mode: "insensitive" } },
      ];
    }

    if (status && status.trim() && status !== "ALL") {
      const normalizedStatus = status.trim().toUpperCase();
      const matchingIds =
        normalizedStatus === "DELAYED"
          ? delayedIds
          : statusRows
              .filter((row) => effectiveStatusById.get(row.id) === normalizedStatus)
              .map((row) => row.id);
      where.id = { in: matchingIds };
    }

    const allowedSort = ["projectName", "projectCode", "startDate", "endDate", "budget", "status", "createdAt"];
    const sortField = allowedSort.includes(sortBy) ? sortBy : "createdAt";
    const orderDirection = sortOrder.toLowerCase() === "asc" ? "asc" : "desc";

    const [projects, total] = await Promise.all([
      prisma.project.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { [sortField]: orderDirection },
        include: {
          projectManager: {
            select: { id: true, fullName: true, email: true, profilePhotoUrl: true, phone: true },
          },
          siteEngineer: {
            select: { id: true, fullName: true, email: true, profilePhotoUrl: true, phone: true },
          },
          projectSiteEngineers: {
            orderBy: [{ isLead: "desc" }, { assignedAt: "asc" }],
            include: {
              siteEngineer: {
                select: { id: true, fullName: true, email: true, profilePhotoUrl: true, phone: true },
              },
            },
          },
          milestones: {
            where: { archivedAt: null },
            select: { id: true, milestoneName: true, dueDate: true, status: true, progressPercent: true },
          },
          activities: {
            select: {
              status: true,
              progressPercent: true,
              assignees: {
                where: { isActive: true },
                select: {
                  isLead: true,
                  siteEngineer: {
                    select: { id: true, fullName: true, email: true, profilePhotoUrl: true, phone: true },
                  },
                },
              },
            },
          },
          expenses: {
            select: { amount: true },
          },
          _count: {
            select: { milestones: true, progressReports: true, materialRequests: true, siteEngineerRequests: true },
          },
        },
      }),
      prisma.project.count({ where }),
    ]);

    const normalizedProjects = projects.map((p) => {
      const effectiveStatus = effectiveStatusById.get(p.id) || resolveProjectStatus(p);
      const siteEngineers = normalizeProjectSiteEngineers(p);
      const plannedBudget = Number(p.budget || 0);
      const actualExpenditure = (p.expenses || []).reduce((sum, e) => sum + Number(e.amount || 0), 0);
      const projectMilestones = p.milestones || [];
      const completionPercent = projectMilestones.length
        ? Math.round(
            projectMilestones.reduce((sum, m) => sum + Number(m.progressPercent || 0), 0) /
              projectMilestones.length
          )
        : effectiveStatus === "COMPLETED"
        ? 100
        : 0;
      const isDelayed = isDelayedProject(
        { ...p, milestones: projectMilestones, status: effectiveStatus },
        now
      );
      const scheduleStatus = isDelayed ? "Delayed" : completionPercent >= 80 ? "Ahead" : "On Track";
      const milestonesTotal = projectMilestones.length;
      const milestonesCompleted = projectMilestones.filter((m) => m.status === "COMPLETED").length;

      return {
        ...p,
        status: effectiveStatus,
        siteEngineers,
        siteEngineer: siteEngineers.find((e) => e.isLead) || siteEngineers[0] || p.siteEngineer || null,
        plannedBudget,
        actualExpenditure,
        expectedEndDate: p.endDate,
        completionPercent,
        completionPercentage: completionPercent,
        milestonesCompleted,
        milestonesTotal,
        scheduleStatus,
        scope: p.description,
        expenses: undefined,
      };
    });

    return {
      projects: normalizedProjects,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum) || 1,
      statusCounts,
    };
  },

  /**
   * Manually place a project on hold, or resume automatic status calculation.
   */
  async updateProjectStatus(projectId, managerId, requestedStatus) {
    const project = await prisma.project.findFirst({
      where: { id: projectId, projectManagerId: managerId, archivedAt: null },
      select: {
        id: true,
        status: true,
        projectName: true,
        projectCode: true,
        milestones: { select: { status: true, progressPercent: true, archivedAt: true } },
        activities: { select: { status: true, progressPercent: true } },
      },
    });
    if (!project) return null;

    const normalized = String(requestedStatus || "AUTO").toUpperCase();
    let nextStatus;
    if (normalized === "ON_HOLD") {
      nextStatus = "ON_HOLD";
    } else if (project.status === "CANCELLED") {
      nextStatus = "CANCELLED";
    } else {
      nextStatus = computeAutomaticProjectStatus(project);
    }

    const updated = await prisma.project.update({
      where: { id: project.id },
      data: { status: nextStatus },
      select: { id: true, projectName: true, projectCode: true, status: true },
    });

    if (project.status !== nextStatus) {
      await prisma.auditLog.create({
        data: {
          actorUserId: managerId,
          action: "PROJECT_STATUS_CHANGED",
          entityType: "Project",
          entityId: project.id,
          details: { previousStatus: project.status, newStatus: nextStatus },
        },
      });
    }

    return { ...updated, previousStatus: project.status };
  },

  /**
   * Find a specific project ensuring it belongs to the manager
   */
  async findProjectById(projectId, managerId) {
    const where = {
      id: projectId,
      archivedAt: null,
    };

    if (managerId) {
      where.projectManagerId = managerId;
    }

    const project = await prisma.project.findFirst({
      where,
      include: {
        projectManager: {
          select: { id: true, fullName: true, email: true, profilePhotoUrl: true, phone: true },
        },
        siteEngineer: {
          select: { id: true, fullName: true, email: true, profilePhotoUrl: true, phone: true },
        },
        projectSiteEngineers: {
          orderBy: [{ isLead: "desc" }, { assignedAt: "asc" }],
          include: {
            siteEngineer: {
              select: { id: true, fullName: true, email: true, profilePhotoUrl: true, phone: true },
            },
          },
        },
        siteEngineerRequests: {
          orderBy: { createdAt: "desc" },
          include: {
            reviewedBy: { select: { id: true, fullName: true, email: true } },
          },
        },
        milestones: {
          where: { archivedAt: null },
          orderBy: { dueDate: "asc" },
          include: {
            assignedEngineer: { select: { id: true, fullName: true, email: true } },
          },
        },
        activities: {
          select: {
            id: true,
            status: true,
            progressPercent: true,
            assignees: {
              where: { isActive: true },
              select: {
                isLead: true,
                siteEngineer: {
                  select: { id: true, fullName: true, email: true, profilePhotoUrl: true, phone: true },
                },
              },
            },
          },
        },
        progressReports: {
          orderBy: { createdAt: "desc" },
          take: 5,
          include: {
            siteEngineer: { select: { id: true, fullName: true, email: true } },
          },
        },
        materialRequests: {
          orderBy: { createdAt: "desc" },
          take: 5,
          include: {
            requestedBy: { select: { id: true, fullName: true, email: true } },
            items: true,
          },
        },
        expenses: {
          orderBy: { expenseDate: "desc" },
        },
      },
    });
    if (!project) return null;
    const siteEngineers = normalizeProjectSiteEngineers(project);
    return {
      ...project,
      status: resolveProjectStatus(project),
      siteEngineers,
      siteEngineer: siteEngineers.find((e) => e.isLead) || siteEngineers[0] || project.siteEngineer || null,
    };
  },
};
