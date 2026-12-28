import prisma from "../../config/prisma.js";

const userMini = { select: { id: true, fullName: true, email: true, phone: true } };
const projectMini = { select: { id: true, projectName: true, projectCode: true } };
const milestoneMini = { select: { id: true, milestoneName: true, dueDate: true, status: true } };

const managerProjectWhere = (managerId) =>
  managerId ? { projectManagerId: managerId, archivedAt: null } : { archivedAt: null };

export const pmActivityRepository = {
  db(tx) {
    return tx || prisma;
  },

  async getManagerProjects(managerId) {
    return prisma.project.findMany({
      where: managerProjectWhere(managerId),
      select: projectMini.select,
      orderBy: { projectName: "asc" },
    });
  },

  async findProjectResourceNotes(projectId) {
    return prisma.activity.findMany({
      where: { projectId, status: { not: "CANCELLED" } },
      select: { requiredEquipment: true, requiredWorkforce: true },
    });
  },

  async findProject(projectId, managerId) {
    return prisma.project.findFirst({
      where: { id: projectId, ...managerProjectWhere(managerId) },
      select: { id: true, projectName: true, projectCode: true, projectManagerId: true },
    });
  },

  async findProjectIds(managerId) {
    const projects = await prisma.project.findMany({
      where: managerProjectWhere(managerId),
      select: { id: true },
    });
    return projects.map((p) => p.id);
  },

  async findMilestones(managerId, { projectId, status, search } = {}) {
    return prisma.milestone.findMany({
      where: {
        project: managerProjectWhere(managerId),
        ...(projectId ? { projectId } : {}),
        ...(status && status !== "ALL" ? { status } : {}),
        ...(search
          ? {
              OR: [
                { milestoneName: { contains: search, mode: "insensitive" } },
                { description: { contains: search, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
      include: {
        project: projectMini,
        assignedEngineer: userMini,
        activities: {
          select: {
            id: true,
            title: true,
            status: true,
            progressPercent: true,
            plannedQuantity: true,
            isMeasurable: true,
            plannedEndDate: true,
          },
        },
      },
    });
  },

  async findMilestoneById(milestoneId, managerId, tx) {
    return this.db(tx).milestone.findFirst({
      where: {
        id: milestoneId,
        project: managerProjectWhere(managerId),
      },
      include: {
        project: { select: { id: true, projectName: true, projectCode: true, projectManagerId: true } },
      },
    });
  },

  async createMilestone(data) {
    return prisma.milestone.create({
      data,
      include: { project: projectMini, assignedEngineer: userMini },
    });
  },

  async updateMilestoneRecord(milestoneId, data, tx) {
    return this.db(tx).milestone.update({
      where: { id: milestoneId },
      data,
      include: { project: projectMini, assignedEngineer: userMini },
    });
  },

  async findActivities(managerId, { projectId, milestoneId, status, priority, search } = {}) {
    return prisma.activity.findMany({
      where: {
        project: managerProjectWhere(managerId),
        ...(projectId ? { projectId } : {}),
        ...(milestoneId ? { milestoneId } : {}),
        ...(status && status !== "ALL" ? { status } : {}),
        ...(priority && priority !== "ALL" ? { priority } : {}),
        ...(search
          ? {
              OR: [
                { title: { contains: search, mode: "insensitive" } },
                { description: { contains: search, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: [{ plannedEndDate: "asc" }, { createdAt: "desc" }],
      include: {
        project: projectMini,
        milestone: milestoneMini,
        leadAssignee: userMini,
        assignees: {
          where: { isActive: true },
          select: {
            id: true,
            siteEngineerId: true,
            isLead: true,
            acceptanceStatus: true,
            acceptedAt: true,
            clarificationRequest: true,
            clarificationResponse: true,
            siteEngineer: userMini,
          },
        },
        dependencies: {
          select: {
            id: true,
            dependsOnActivityId: true,
            dependsOnActivity: {
              select: {
                id: true,
                title: true,
                status: true,
                progressPercent: true,
                plannedEndDate: true,
              },
            },
          },
        },
        workLogs: {
          where: { status: "PENDING_REVIEW" },
          select: { id: true, status: true },
        },
      },
    });
  },

  async findActivityById(activityId, managerId) {
    return prisma.activity.findFirst({
      where: { id: activityId, project: managerProjectWhere(managerId) },
      include: {
        project: { select: { id: true, projectName: true, projectCode: true, projectManagerId: true } },
        milestone: milestoneMini,
        leadAssignee: userMini,
        createdBy: userMini,
        verifiedBy: userMini,
        assignees: {
          where: { isActive: true },
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            siteEngineerId: true,
            isLead: true,
            acceptanceStatus: true,
            acceptedAt: true,
            isActive: true,
            clarificationRequest: true,
            clarificationResponse: true,
            clarificationRequestedAt: true,
            clarificationRespondedAt: true,
            siteEngineer: userMini,
          },
        },
        dependencies: {
          select: {
            id: true,
            dependsOnActivityId: true,
            dependsOnActivity: {
              select: {
                id: true,
                title: true,
                status: true,
                progressPercent: true,
                plannedEndDate: true,
              },
            },
          },
        },
        dependents: {
          select: {
            id: true,
            activityId: true,
            activity: { select: { id: true, title: true, status: true } },
          },
        },
        workLogs: {
          orderBy: [{ workDate: "desc" }, { createdAt: "desc" }],
          include: {
            siteEngineer: userMini,
            reviewedBy: { select: { id: true, fullName: true } },
          },
        },
        events: {
          orderBy: { createdAt: "desc" },
          take: 50,
          include: { actor: { select: { id: true, fullName: true } } },
        },
      },
    });
  },

  async getDependencyEdges(projectId) {
    return prisma.activityDependency.findMany({
      where: { activity: { projectId } },
      select: { activityId: true, dependsOnActivityId: true },
    });
  },

  async findActivitiesByIds(activityIds, projectId) {
    if (!activityIds.length) return [];
    return prisma.activity.findMany({
      where: { id: { in: activityIds }, projectId },
      select: { id: true, title: true, status: true, plannedEndDate: true },
    });
  },

  async findActivityByTitleInProject(projectId, title, excludeActivityId = null, tx) {
    return (tx || prisma).activity.findFirst({
      where: {
        projectId,
        status: { not: "CANCELLED" },
        title: { equals: String(title || "").trim(), mode: "insensitive" },
        ...(excludeActivityId ? { id: { not: excludeActivityId } } : {}),
      },
      select: { id: true, title: true },
    });
  },

  async findUsersByIds(userIds) {
    if (!userIds.length) return [];
    return prisma.user.findMany({
      where: { id: { in: userIds }, isActive: true },
      select: { id: true, fullName: true, email: true, role: { select: { name: true } } },
    });
  },

  async findProjectSiteEngineers(projectId, managerId) {
    const project = await prisma.project.findFirst({
      where: { id: projectId, ...managerProjectWhere(managerId) },
      select: {
        siteEngineer: {
          select: { id: true, fullName: true, email: true, phone: true },
        },
        projectSiteEngineers: {
          orderBy: [{ isLead: "desc" }, { assignedAt: "asc" }],
          select: {
            isLead: true,
            specialty: true,
            siteEngineer: {
              select: { id: true, fullName: true, email: true, phone: true },
            },
          },
        },
      },
    });

    if (!project) return null;

    const engineers = new Map();
    const add = (user, { isLead = false, specialty = null } = {}) => {
      if (!user?.id || engineers.has(user.id)) {
        if (user?.id && isLead && engineers.has(user.id)) {
          engineers.get(user.id).isLead = true;
        }
        return;
      }
      engineers.set(user.id, {
        id: user.id,
        fullName: user.fullName || "Site Engineer",
        email: user.email || "",
        phone: user.phone || "—",
        specialty: specialty || (isLead ? "Lead Site Engineer" : "Site Engineer"),
        isLead: Boolean(isLead),
      });
    };

    for (const assignment of project.projectSiteEngineers) {
      add(assignment.siteEngineer, { isLead: assignment.isLead, specialty: assignment.specialty });
    }
    add(project.siteEngineer, { isLead: project.projectSiteEngineers.length === 0 });
    if (![...engineers.values()].some((engineer) => engineer.isLead) && engineers.size > 0) {
      engineers.values().next().value.isLead = true;
    }

    return [...engineers.values()].sort(
      (a, b) => Number(b.isLead) - Number(a.isLead) || a.fullName.localeCompare(b.fullName)
    );
  },

  async findManagerSiteEngineers(managerId) {
    const projectWhere = managerProjectWhere(managerId);
    const [projects, logEngineers, reportEngineers] = await Promise.all([
      prisma.project.findMany({
        where: projectWhere,
        select: {
          siteEngineer: {
            select: { id: true, fullName: true, email: true, phone: true },
          },
          projectSiteEngineers: {
            select: {
              isLead: true,
              specialty: true,
              siteEngineer: {
                select: { id: true, fullName: true, email: true, phone: true },
              },
            },
          },
        },
      }),
      prisma.activityWorkLog.findMany({
        where: { activity: { project: projectWhere } },
        distinct: ["siteEngineerId"],
        select: { siteEngineer: { select: { id: true, fullName: true, email: true, phone: true } } },
      }),
      prisma.progressReport.findMany({
        where: { project: projectWhere },
        distinct: ["siteEngineerId"],
        select: { siteEngineer: { select: { id: true, fullName: true, email: true, phone: true } } },
      }),
    ]);

    const engineers = new Map();
    const add = (user) => {
      if (!user?.id || engineers.has(user.id)) return;
      engineers.set(user.id, {
        id: user.id,
        fullName: user.fullName || "Site Engineer",
        email: user.email || "",
        phone: user.phone || "",
        isLead: false,
      });
    };

    for (const project of projects) {
      for (const assignment of project.projectSiteEngineers) {
        add(assignment.siteEngineer);
        if (assignment.siteEngineer?.id && assignment.isLead) {
          const row = engineers.get(assignment.siteEngineer.id);
          if (row) row.isLead = true;
        }
      }
      add(project.siteEngineer);
    }
    for (const row of logEngineers) add(row.siteEngineer);
    for (const row of reportEngineers) add(row.siteEngineer);

    return [...engineers.values()].sort(
      (a, b) => Number(b.isLead) - Number(a.isLead) || a.fullName.localeCompare(b.fullName)
    );
  },

  async findSiteEngineers() {
    return prisma.user.findMany({
      where: { isActive: true, role: { name: "SITE_ENGINEER" } },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        projectSiteEngineerAssignments: {
          select: { projectId: true, isLead: true },
        },
      },
      orderBy: { fullName: "asc" },
    });
  },

  async createActivityRecord(data, tx) {
    return this.db(tx).activity.create({ data });
  },

  async updateActivityRecord(activityId, data, tx) {
    return this.db(tx).activity.update({ where: { id: activityId }, data });
  },

  async deleteActivityRecord(activityId, tx) {
    return this.db(tx).activity.delete({ where: { id: activityId } });
  },

  async createAssignees(activityId, assigneeIds, leadId, managerId, tx) {
    if (!assigneeIds.length) return;
    await this.db(tx).activityAssignee.createMany({
      data: assigneeIds.map((siteEngineerId) => ({
        activityId,
        siteEngineerId,
        isLead: siteEngineerId === leadId,
        assignedById: managerId || null,
      })),
      skipDuplicates: true,
    });
  },

  async findAssignees(activityId, tx) {
    return this.db(tx).activityAssignee.findMany({
      where: { activityId },
      select: { id: true, siteEngineerId: true, isLead: true, isActive: true, acceptanceStatus: true },
    });
  },

  async updateAssignee(assigneeId, data, tx) {
    return this.db(tx).activityAssignee.update({ where: { id: assigneeId }, data });
  },

  async createAssignee(data, tx) {
    return this.db(tx).activityAssignee.create({ data });
  },

  async replaceDependencies(activityId, dependencyIds, tx) {
    await this.db(tx).activityDependency.deleteMany({ where: { activityId } });
    if (!dependencyIds.length) return;
    await this.db(tx).activityDependency.createMany({
      data: dependencyIds.map((dependsOnActivityId) => ({ activityId, dependsOnActivityId })),
      skipDuplicates: true,
    });
  },

  async createEvent(data, tx) {
    return this.db(tx).activityEvent.create({ data });
  },

  async findActivityCore(activityId, tx) {
    return this.db(tx).activity.findUnique({
      where: { id: activityId },
      select: {
        id: true,
        projectId: true,
        milestoneId: true,
        isMeasurable: true,
        plannedQuantity: true,
        status: true,
        progressPercent: true,
      },
    });
  },

  async findMilestoneCore(milestoneId, tx) {
    return this.db(tx).milestone.findUnique({
      where: { id: milestoneId },
      select: { id: true, dueDate: true, status: true, progressPercent: true },
    });
  },

  async countPendingLogs(activityId, tx) {
    return this.db(tx).activityWorkLog.count({
      where: { activityId, status: "PENDING_REVIEW" },
    });
  },

  async aggregateApproved(activityId, tx) {
    return this.db(tx).activityWorkLog.aggregate({
      where: { activityId, status: "APPROVED" },
      _sum: { quantityCompleted: true, reportedPercent: true },
      _count: { _all: true },
    });
  },

  async findMilestoneActivities(milestoneId, tx) {
    return this.db(tx).activity.findMany({
      where: { milestoneId },
      select: {
        id: true,
        status: true,
        progressPercent: true,
        plannedQuantity: true,
        isMeasurable: true,
      },
    });
  },

  async findWorkLogs(managerId, { projectId, activityId, engineerId, status, search, from, to } = {}) {
    if (status === "DRAFT") return [];
    return prisma.activityWorkLog.findMany({
      where: {
        activity: { project: managerProjectWhere(managerId) },
        status: status && status !== "ALL" ? status : { not: "DRAFT" },
        ...(projectId ? { projectId } : {}),
        ...(activityId ? { activityId } : {}),
        ...(engineerId ? { siteEngineerId: engineerId } : {}),
        ...(search
          ? {
              OR: [
                { description: { contains: search, mode: "insensitive" } },
                { equipmentUsed: { contains: search, mode: "insensitive" } },
                { problemsDelays: { contains: search, mode: "insensitive" } },
                { activity: { title: { contains: search, mode: "insensitive" } } },
                { project: { projectName: { contains: search, mode: "insensitive" } } },
                { siteEngineer: { fullName: { contains: search, mode: "insensitive" } } },
              ],
            }
          : {}),
        ...(from || to
          ? {
              workDate: {
                ...(from ? { gte: from } : {}),
                ...(to ? { lte: to } : {}),
              },
            }
          : {}),
      },
      orderBy: [{ workDate: "desc" }, { createdAt: "desc" }],
      include: {
        project: projectMini,
        activity: {
          select: {
            id: true,
            title: true,
            milestoneId: true,
            plannedQuantity: true,
            quantityUnit: true,
            isMeasurable: true,
            status: true,
          },
        },
        siteEngineer: userMini,
        reviewedBy: { select: { id: true, fullName: true } },
      },
    });
  },

  async findWorkLogById(logId, managerId) {
    return prisma.activityWorkLog.findFirst({
      where: { id: logId, activity: { project: managerProjectWhere(managerId) } },
      include: {
        activity: {
          select: {
            id: true,
            title: true,
            milestoneId: true,
            isMeasurable: true,
            plannedQuantity: true,
            quantityUnit: true,
            projectId: true,
            status: true,
          },
        },
        project: projectMini,
      },
    });
  },

  async findApprovedLogs(activityId, tx) {
    return this.db(tx).activityWorkLog.findMany({
      where: { activityId, status: "APPROVED" },
      orderBy: [{ workDate: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        workDate: true,
        createdAt: true,
        reportedPercent: true,
        quantityCompleted: true,
        quantityUnit: true,
        description: true,
        problemsDelays: true,
        nextDayPlan: true,
        photoUrls: true,
        activityId: true,
        activity: { select: { id: true, title: true, quantityUnit: true } },
      },
    });
  },

  async updateWorkLogRecord(logId, data, tx) {
    return this.db(tx).activityWorkLog.update({ where: { id: logId }, data });
  },

  async findPeriodNotes(projectIds, { periodType, from, to } = {}) {
    if (!projectIds.length) return [];
    return prisma.periodReportNote.findMany({
      where: {
        projectId: { in: projectIds },
        ...(periodType ? { periodType } : {}),
        ...(from || to
          ? {
              periodStart: {
                ...(from ? { gte: from } : {}),
                ...(to ? { lte: to } : {}),
              },
            }
          : {}),
      },
      include: {
        project: projectMini,
        siteEngineer: userMini,
      },
      orderBy: { periodStart: "desc" },
    });
  },

  async findLogsForReports(managerId, { projectId, from, to } = {}) {
    return prisma.activityWorkLog.findMany({
      where: {
        activity: { project: managerProjectWhere(managerId) },
        status: "APPROVED",
        ...(projectId ? { projectId } : {}),
        ...(from || to
          ? {
              workDate: {
                ...(from ? { gte: from } : {}),
                ...(to ? { lte: to } : {}),
              },
            }
          : {}),
      },
      orderBy: { workDate: "asc" },
      include: {
        project: projectMini,
        activity: {
          select: {
            id: true,
            title: true,
            quantityUnit: true,
            isMeasurable: true,
            milestone: { select: { id: true, milestoneName: true } },
          },
        },
        siteEngineer: userMini,
      },
    });
  },
};
