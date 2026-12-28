import prisma from "../../config/prisma.js";

const userMini = { select: { id: true, fullName: true, email: true, phone: true } };
const projectMini = { select: { id: true, projectName: true, projectCode: true, location: true } };
const milestoneMini = { select: { id: true, milestoneName: true, dueDate: true, status: true } };

const assignedFilter = (engineerId) => ({
  assignees: { some: { siteEngineerId: engineerId, isActive: true } },
});

function buildMyActivityWhere(engineerId, { projectId, status, priority, search, scope, today } = {}) {
  const conditions = [
    { project: { archivedAt: null } },
    assignedFilter(engineerId),
  ];
  if (projectId) conditions.push({ projectId });
  if (status && status !== "ALL") conditions.push({ status });
  if (priority && priority !== "ALL") conditions.push({ priority });
  if (search) {
    conditions.push({
      OR: [
        { title: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
      ],
    });
  }
  if (scope === "today" && today) {
    conditions.push({
      OR: [
        { plannedStartDate: { lte: today }, plannedEndDate: { gte: today } },
        {
          plannedEndDate: { lt: today },
          status: { notIn: ["COMPLETED", "CANCELLED"] },
        },
        { status: { in: ["IN_PROGRESS", "BLOCKED"] } },
      ],
    });
  }
  return { AND: conditions };
}

const myActivityOrder = [{ plannedEndDate: "asc" }, { createdAt: "desc" }];

export const seScheduleRepository = {
  db(tx) {
    return tx || prisma;
  },

  assignedFilter,

  async findMyActivities(engineerId, filters = {}) {
    return prisma.activity.findMany({
      where: buildMyActivityWhere(engineerId, filters),
      orderBy: myActivityOrder,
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
            siteEngineer: userMini,
          },
        },
        dependencies: {
          select: {
            id: true,
            dependsOnActivityId: true,
            dependsOnActivity: {
              select: { id: true, title: true, status: true, progressPercent: true, plannedEndDate: true },
            },
          },
        },
        workLogs: {
          where: { siteEngineerId: engineerId },
          select: { id: true, workDate: true, status: true },
        },
      },
    });
  },

  async findMyActivityList(engineerId, filters = {}) {
    return prisma.activity.findMany({
      where: buildMyActivityWhere(engineerId, filters),
      orderBy: myActivityOrder,
      select: {
        id: true,
        projectId: true,
        title: true,
        status: true,
        priority: true,
        progressPercent: true,
        isMeasurable: true,
        plannedQuantity: true,
        quantityUnit: true,
        plannedStartDate: true,
        plannedEndDate: true,
        project: projectMini,
        milestone: milestoneMini,
        assignees: {
          where: { siteEngineerId: engineerId, isActive: true },
          select: { id: true, siteEngineerId: true, isLead: true, acceptanceStatus: true, acceptedAt: true },
        },
        dependencies: {
          select: {
            id: true,
            dependsOnActivityId: true,
            dependsOnActivity: {
              select: { id: true, title: true, status: true, progressPercent: true, plannedEndDate: true },
            },
          },
        },
        workLogs: {
          where: { siteEngineerId: engineerId },
          select: { id: true, siteEngineerId: true, workDate: true, status: true },
        },
      },
    });
  },

  async findMyDiaryActivities(engineerId) {
    return prisma.activity.findMany({
      where: {
        project: { archivedAt: null },
        assignees: { some: { siteEngineerId: engineerId, isActive: true } },
        status: { in: ["ACCEPTED", "IN_PROGRESS", "BLOCKED"] },
      },
      orderBy: [{ plannedEndDate: "asc" }, { createdAt: "desc" }],
      select: {
        id: true,
        projectId: true,
        title: true,
        status: true,
        priority: true,
        progressPercent: true,
        isMeasurable: true,
        plannedQuantity: true,
        quantityUnit: true,
        plannedStartDate: true,
        plannedEndDate: true,
        project: projectMini,
        milestone: milestoneMini,
        assignees: {
          where: { siteEngineerId: engineerId, isActive: true },
          select: { id: true, isLead: true, acceptanceStatus: true },
        },
        dependencies: {
          select: {
            id: true,
            dependsOnActivityId: true,
            dependsOnActivity: { select: { id: true, title: true, status: true } },
          },
        },
      },
    });
  },

  async findActivityById(activityId, engineerId) {
    return prisma.activity.findFirst({
      where: { id: activityId, ...assignedFilter(engineerId) },
      select: {
        id: true,
        projectId: true,
        milestoneId: true,
        title: true,
        description: true,
        status: true,
        priority: true,
        progressPercent: true,
        isMeasurable: true,
        plannedQuantity: true,
        quantityUnit: true,
        plannedStartDate: true,
        plannedEndDate: true,
        leadAssigneeId: true,
        blockerReason: true,
        submittedForReviewAt: true,
        createdAt: true,
        updatedAt: true,
        requiredMaterials: true,
        requiredEquipment: true,
        requiredWorkforce: true,
        completionCriteria: true,
        project: {
          select: {
            id: true,
            projectName: true,
            projectCode: true,
            location: true,
            projectManagerId: true,
            projectManager: userMini,
          },
        },
        milestone: milestoneMini,
        leadAssignee: userMini,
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
              select: { id: true, title: true, status: true, progressPercent: true, plannedEndDate: true },
            },
          },
        },
        workLogs: {
          orderBy: [{ workDate: "desc" }, { createdAt: "desc" }],
          take: 500,
          select: {
            id: true,
            workDate: true,
            status: true,
            quantityCompleted: true,
            quantityUnit: true,
            reportedPercent: true,
            description: true,
            workersCount: true,
            equipmentUsed: true,
            problemsDelays: true,
            photoUrls: true,
            submittedAt: true,
            reviewedAt: true,
            reviewNotes: true,
            siteEngineer: userMini,
            reviewedBy: { select: { id: true, fullName: true } },
          },
        },
        events: {
          orderBy: { createdAt: "desc" },
          take: 50,
          select: {
            id: true,
            eventType: true,
            message: true,
            metadata: true,
            createdAt: true,
            actor: userMini,
          },
        },
      },
    });
  },

  async findActivityContext(activityId, engineerId) {
    return prisma.activity.findFirst({
      where: { id: activityId, ...assignedFilter(engineerId) },
      select: {
        id: true,
        projectId: true,
        milestoneId: true,
        title: true,
        status: true,
        progressPercent: true,
        isMeasurable: true,
        plannedQuantity: true,
        quantityUnit: true,
        plannedStartDate: true,
        plannedEndDate: true,
        blockerReason: true,
        submittedForReviewAt: true,
        project: {
          select: {
            id: true,
            projectName: true,
            projectCode: true,
            projectManagerId: true,
          },
        },
        milestone: milestoneMini,
        assignees: {
          where: { isActive: true },
          select: {
            id: true,
            siteEngineerId: true,
            isLead: true,
            acceptanceStatus: true,
            acceptedAt: true,
            isActive: true,
            siteEngineer: userMini,
          },
        },
        dependencies: {
          select: {
            id: true,
            dependsOnActivityId: true,
            dependsOnActivity: {
              select: { id: true, title: true, status: true, progressPercent: true, plannedEndDate: true },
            },
          },
        },
      },
    });
  },

  async findActivityNotificationContext(activityId, engineerId) {
    return prisma.activity.findFirst({
      where: { id: activityId, ...assignedFilter(engineerId) },
      select: {
        id: true,
        title: true,
        status: true,
        project: { select: { id: true, projectName: true, projectManagerId: true } },
      },
    });
  },

  async findAssignee(activityId, engineerId, tx) {
    return this.db(tx).activityAssignee.findUnique({
      where: { activityId_siteEngineerId: { activityId, siteEngineerId: engineerId } },
      select: {
        id: true,
        activityId: true,
        siteEngineerId: true,
        isLead: true,
        isActive: true,
        acceptanceStatus: true,
      },
    });
  },

  async findActiveAssignees(activityId, tx) {
    return this.db(tx).activityAssignee.findMany({
      where: { activityId, isActive: true },
      select: { id: true, siteEngineerId: true, acceptanceStatus: true, isLead: true },
    });
  },

  async updateAssignee(assigneeId, data, tx) {
    return this.db(tx).activityAssignee.update({ where: { id: assigneeId }, data });
  },

  async findActivityCore(activityId, tx) {
    return this.db(tx).activity.findUnique({
      where: { id: activityId },
      select: {
        id: true,
        projectId: true,
        milestoneId: true,
        title: true,
        status: true,
        progressPercent: true,
        isMeasurable: true,
        plannedQuantity: true,
        quantityUnit: true,
        leadAssigneeId: true,
        blockerReason: true,
        submittedForReviewAt: true,
        project: { select: { id: true, projectName: true, projectManagerId: true } },
      },
    });
  },

  async findMilestoneCore(milestoneId, tx) {
    return this.db(tx).milestone.findUnique({
      where: { id: milestoneId },
      select: { id: true, dueDate: true, status: true, progressPercent: true },
    });
  },

  async updateActivityRecord(activityId, data, tx) {
    return this.db(tx).activity.update({ where: { id: activityId }, data });
  },

  async findByDate(activityId, engineerId, workDate, tx) {
    return this.db(tx).activityWorkLog.findUnique({
      where: {
        activityId_siteEngineerId_workDate: {
          activityId,
          siteEngineerId: engineerId,
          workDate,
        },
      },
      select: { id: true, status: true },
    });
  },

  async createWorkLog(data, tx) {
    return this.db(tx).activityWorkLog.create({ data });
  },

  async findWorkLogById(logId, engineerId) {
    return prisma.activityWorkLog.findFirst({
      where: { id: logId, siteEngineerId: engineerId },
      include: {
        activity: {
          select: {
            id: true,
            title: true,
            status: true,
            milestoneId: true,
            projectId: true,
            isMeasurable: true,
            plannedQuantity: true,
            quantityUnit: true,
            project: { select: { id: true, projectName: true, projectManagerId: true } },
          },
        },
      },
    });
  },

  async findWorkLogForUpdate(logId, engineerId, tx) {
    return this.db(tx).activityWorkLog.findFirst({
      where: { id: logId, siteEngineerId: engineerId },
      select: {
        id: true,
        activityId: true,
        projectId: true,
        siteEngineerId: true,
        workDate: true,
        description: true,
        quantityCompleted: true,
        quantityUnit: true,
        reportedPercent: true,
        workersCount: true,
        equipmentUsed: true,
        problemsDelays: true,
        nextDayPlan: true,
        photoUrls: true,
        status: true,
        reviewNotes: true,
        reviewedAt: true,
        submittedAt: true,
        activity: { select: { id: true, title: true, milestoneId: true, status: true } },
        project: { select: { id: true, projectName: true, projectManagerId: true } },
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

  async deleteWorkLogRecord(logId, tx) {
    return this.db(tx).activityWorkLog.delete({ where: { id: logId } });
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

  async getDependencyEdges(projectId) {
    return prisma.activityDependency.findMany({
      where: { activity: { projectId } },
      select: { activityId: true, dependsOnActivityId: true },
    });
  },

  async createEvent(data, tx) {
    return this.db(tx).activityEvent.create({ data });
  },

  async findProjectMilestones(projectId, engineerId) {
    return prisma.milestone.findMany({
      where: { projectId, project: { archivedAt: null } },
      orderBy: { dueDate: "asc" },
      include: {
        activities: {
          where: assignedFilter(engineerId),
          orderBy: { plannedEndDate: "asc" },
          select: {
            id: true,
            title: true,
            status: true,
            progressPercent: true,
            priority: true,
            plannedStartDate: true,
            plannedEndDate: true,
            plannedQuantity: true,
            quantityUnit: true,
            isMeasurable: true,
          },
        },
      },
    });
  },

  async findMyLogs(engineerId, { projectId, activityId, from, to, status } = {}) {
    return prisma.activityWorkLog.findMany({
      where: {
        siteEngineerId: engineerId,
        ...(projectId ? { projectId } : {}),
        ...(activityId ? { activityId } : {}),
        ...(status && status !== "ALL" ? { status } : {}),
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
            quantityUnit: true,
            isMeasurable: true,
            milestone: { select: { id: true, milestoneName: true } },
          },
        },
        reviewedBy: { select: { id: true, fullName: true } },
      },
    });
  },

  async findPeriodNotes(engineerId, { projectId, periodType, from, to } = {}) {
    return prisma.periodReportNote.findMany({
      where: {
        siteEngineerId: engineerId,
        ...(projectId ? { projectId } : {}),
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
      include: { project: projectMini },
      orderBy: { periodStart: "desc" },
    });
  },

  async findPeriodNote(projectId, engineerId, periodType, periodStart) {
    return prisma.periodReportNote.findUnique({
      where: {
        projectId_siteEngineerId_periodType_periodStart: {
          projectId,
          siteEngineerId: engineerId,
          periodType,
          periodStart,
        },
      },
    });
  },

  async upsertPeriodNote(data) {
    return prisma.periodReportNote.upsert({
      where: {
        projectId_siteEngineerId_periodType_periodStart: {
          projectId: data.projectId,
          siteEngineerId: data.siteEngineerId,
          periodType: data.periodType,
          periodStart: data.periodStart,
        },
      },
      create: data,
      update: { notes: data.notes, periodEnd: data.periodEnd, createdById: data.createdById },
      include: { project: projectMini },
    });
  },
};
