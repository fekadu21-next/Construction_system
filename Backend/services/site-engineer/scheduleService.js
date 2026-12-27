import prisma from "../../config/prisma.js";
import { seScheduleRepository } from "../../repositories/site-engineer/index.js";
import { seProjectRepository } from "../../repositories/site-engineer/projectRepository.js";
import { notificationService } from "../notificationService.js";
import {
  httpError,
  computeActivityProgress,
  deriveMilestoneState,
  periodBounds,
  groupPeriodKey,
} from "../scheduleDomain.js";
import {
  toDateOnly,
  todayDateOnly,
  formatDateOnly,
  isOverdue,
} from "../../utils/scheduleDates.js";

const repo = seScheduleRepository;
const MANAGEABLE = ["ACCEPTED", "IN_PROGRESS", "BLOCKED"];

function serializeWorkLog(log) {
  return {
    ...log,
    workDate: formatDateOnly(log.workDate),
    quantityCompleted: log.quantityCompleted != null ? Number(log.quantityCompleted) : null,
  };
}

function serializeActivity(activity, engineerId, today = todayDateOnly()) {
  const assignees = activity.assignees || [];
  const mine = assignees.find((a) => a.siteEngineerId === engineerId) || null;
  const dependencies = (activity.dependencies || []).map((dep) => ({
    ...dep,
    dependsOnActivity: dep.dependsOnActivity
      ? {
          ...dep.dependsOnActivity,
          plannedEndDate: formatDateOnly(dep.dependsOnActivity.plannedEndDate),
        }
      : null,
  }));
  const dependenciesReady = dependencies.every(
    (dep) => dep.dependsOnActivity?.status === "COMPLETED"
  );

  const myLogs = (activity.workLogs || []).filter(
    (log) => !log.siteEngineerId || log.siteEngineerId === engineerId
  );
  const pendingLogsCount = myLogs.filter((log) => log.status === "PENDING_REVIEW").length;
  const returnedLogsCount = myLogs.filter((log) => log.status === "RETURNED").length;
  const hasLogToday = myLogs.some((log) => formatDateOnly(log.workDate) === formatDateOnly(today));

  return {
    ...activity,
    plannedStartDate: formatDateOnly(activity.plannedStartDate),
    plannedEndDate: formatDateOnly(activity.plannedEndDate),
    plannedQuantity: activity.plannedQuantity != null ? Number(activity.plannedQuantity) : null,
    milestone: activity.milestone
      ? { ...activity.milestone, dueDate: formatDateOnly(activity.milestone.dueDate) }
      : null,
    dependencies,
    dependenciesReady,
    isOverdue:
      isOverdue(activity.plannedEndDate) &&
      !["COMPLETED", "CANCELLED"].includes(activity.status),
    myAcceptance: mine
      ? {
          id: mine.id,
          isLead: mine.isLead,
          acceptanceStatus: mine.acceptanceStatus,
          acceptedAt: mine.acceptedAt,
        }
      : null,
    hasLogToday,
    pendingLogsCount,
    returnedLogsCount,
    workLogs: Array.isArray(activity.workLogs) ? activity.workLogs.map(serializeWorkLog) : undefined,
    canLog:
      Boolean(mine) &&
      mine.acceptanceStatus === "ACCEPTED" &&
      dependenciesReady &&
      MANAGEABLE.includes(activity.status),
    canStart:
      Boolean(mine?.isLead) &&
      dependenciesReady &&
      ["ACCEPTED", "BLOCKED"].includes(activity.status),
    canSubmit:
      Boolean(mine?.isLead) &&
      activity.status === "IN_PROGRESS" &&
      pendingLogsCount === 0 &&
      Number(activity.progressPercent) >= 100,
  };
}

function serializeDiaryActivity(activity) {
  const mine = (activity.assignees || [])[0] || null;
  const dependenciesReady = (activity.dependencies || []).every(
    (dep) => dep.dependsOnActivity?.status === "COMPLETED"
  );
  return {
    id: activity.id,
    projectId: activity.projectId,
    title: activity.title,
    status: activity.status,
    priority: activity.priority,
    progressPercent: Number(activity.progressPercent || 0),
    isMeasurable: activity.isMeasurable,
    plannedQuantity:
      activity.plannedQuantity != null ? Number(activity.plannedQuantity) : null,
    quantityUnit: activity.quantityUnit,
    plannedStartDate: formatDateOnly(activity.plannedStartDate),
    plannedEndDate: formatDateOnly(activity.plannedEndDate),
    project: activity.project,
    milestone: activity.milestone
      ? { ...activity.milestone, dueDate: formatDateOnly(activity.milestone.dueDate) }
      : null,
    myAcceptance: mine
      ? { isLead: mine.isLead, acceptanceStatus: mine.acceptanceStatus }
      : null,
    dependenciesReady,
    canLog:
      Boolean(mine) &&
      mine.acceptanceStatus === "ACCEPTED" &&
      dependenciesReady &&
      MANAGEABLE.includes(activity.status),
  };
}

async function recomputeMilestone(tx, milestoneId) {
  const milestone = await tx.milestone.findUnique({
    where: { id: milestoneId },
    select: {
      dueDate: true,
      activities: {
        select: { id: true, status: true, progressPercent: true, plannedQuantity: true, isMeasurable: true },
      },
    },
  });
  if (!milestone) return;
  const derived = deriveMilestoneState(milestone.activities, milestone.dueDate);
  if (!derived) return;
  await tx.milestone.update({
    where: { id: milestoneId },
    data: { progressPercent: derived.progressPercent, status: derived.status },
  });
}

async function notifyManager(project, payload) {
  if (!project?.projectManagerId) return;
  await notificationService.createNotification({
    ...payload,
    recipientUserId: project.projectManagerId,
  });
}

function getMyAssignableActivity(activity, engineerId) {
  const assignee = (activity.assignees || []).find(
    (a) => a.siteEngineerId === engineerId && a.isActive
  );
  if (!assignee) throw httpError(403, "You are not assigned to this activity.");
  return assignee;
}

/**
 * Validate work-log quantity/percent values against the activity definition.
 */
async function normalizeLogQuantity(activity, body) {
  const approved = await repo.aggregateApproved(activity.id);
  const approvedQty = Number(approved._sum?.quantityCompleted || 0);
  const approvedPercent = Number(approved._sum?.reportedPercent || 0);

  if (activity.isMeasurable) {
    const quantity = Number(body.quantityCompleted);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw httpError(400, "Quantity completed must be greater than zero.");
    }
    const planned = Number(activity.plannedQuantity || 0);
    let total = approvedQty + quantity;
    if (planned > 0 && total > planned) {
      if (total - planned > planned * 0.1) {
        throw httpError(
          409,
          `Reported quantity exceeds the planned total (${planned} ${activity.quantityUnit || ""}).`
        );
      }
      total = planned;
    }
    return {
      quantityCompleted: quantity,
      quantityUnit: (body.quantityUnit || activity.quantityUnit || "").trim() || null,
      reportedPercent: null,
    };
  }

  const percent = Number(body.reportedPercent);
  if (!Number.isFinite(percent) || percent <= 0 || percent > 100) {
    throw httpError(400, "Reported progress percentage must be between 1 and 100.");
  }
  if (approvedPercent + percent > 100) {
    throw httpError(409, "Reported percentage exceeds the remaining activity progress.");
  }
  return {
    quantityCompleted: null,
    quantityUnit: null,
    reportedPercent: Math.round(percent),
  };
}

export const seScheduleService = {
  async getSiteDiary(engineerId) {
    const [activities, logs, projects] = await Promise.all([
      repo.findMyDiaryActivities(engineerId),
      repo.findMyLogs(engineerId, {}),
      seProjectRepository.findAssignedProjectOptions(engineerId),
    ]);
    return {
      activities: activities.map(serializeDiaryActivity),
      logs: logs.map(serializeWorkLog),
      projects,
    };
  },

  async getMyActivities(engineerId, query) {
    const today = todayDateOnly();
    const filters = {
      projectId: query.projectId,
      status: query.status,
      priority: query.priority,
      search: query.search,
      scope: query.scope,
      today,
    };
    const activities =
      query.view === "list"
        ? await repo.findMyActivityList(engineerId, filters)
        : await repo.findMyActivities(engineerId, filters);
    return activities.map((activity) => serializeActivity(activity, engineerId, today));
  },

  async getActivityById(engineerId, activityId) {
    const activity = await repo.findActivityContext(activityId, engineerId);
    if (!activity) throw httpError(404, "Activity not found or not assigned to you.");
    return serializeActivity(activity, engineerId);
  },

  async acceptActivity(engineerId, activityId) {
    const activity = await repo.findActivityContext(activityId, engineerId);
    if (!activity) throw httpError(404, "Activity not found or not assigned to you.");
    const assignee = getMyAssignableActivity(activity, engineerId);

    await prisma.$transaction(async (tx) => {
      if (assignee.acceptanceStatus !== "ACCEPTED") {
        await repo.updateAssignee(
          assignee.id,
          { acceptanceStatus: "ACCEPTED", acceptedAt: new Date() },
          tx
        );
      }
      const assignees = await repo.findActiveAssignees(activityId, tx);
      const allAccepted = assignees.every((a) =>
        a.id === assignee.id ? true : a.acceptanceStatus === "ACCEPTED"
      );
      if (allAccepted && activity.status === "PENDING_ACCEPTANCE") {
        await repo.updateActivityRecord(activityId, { status: "ACCEPTED" }, tx);
      }
      await repo.createEvent(
        {
          activityId,
          actorId: engineerId,
          eventType: "ACCEPTED",
          message: "Site Engineer accepted the assignment.",
        },
        tx
      );
    });

    return this.getActivityById(engineerId, activityId);
  },

  async requestClarification(engineerId, activityId, message) {
    if (!message || !String(message).trim()) {
      throw httpError(400, "A clarification message is required.");
    }
    const activity = await repo.findActivityContext(activityId, engineerId);
    if (!activity) throw httpError(404, "Activity not found or not assigned to you.");
    const assignee = getMyAssignableActivity(activity, engineerId);
    if (!["PENDING_ACCEPTANCE", "DRAFT"].includes(activity.status)) {
      throw httpError(409, "Clarification can only be requested before the activity starts.");
    }

    await repo.updateAssignee(assignee.id, {
      acceptanceStatus: "CLARIFICATION_REQUESTED",
      clarificationRequest: String(message).trim(),
      clarificationRequestedAt: new Date(),
    });
    await repo.createEvent({
      activityId,
      actorId: engineerId,
      eventType: "CLARIFICATION_REQUESTED",
      message: "Site Engineer requested clarification.",
    });
    await notifyManager(activity.project, {
      title: "Clarification requested",
      message: `${activity.title}: ${String(message).trim()}`,
      type: "WARNING",
      category: "SCHEDULE",
      link: `/project-manager/activities?activityId=${activityId}`,
    });

    return this.getActivityById(engineerId, activityId);
  },

  async startActivity(engineerId, activityId) {
    const activity = await repo.findActivityContext(activityId, engineerId);
    if (!activity) throw httpError(404, "Activity not found or not assigned to you.");
    const assignee = getMyAssignableActivity(activity, engineerId);
    if (!assignee.isLead) throw httpError(403, "Only the Lead Site Engineer can start this activity.");
    if (!["ACCEPTED", "BLOCKED"].includes(activity.status)) {
      throw httpError(409, "Only accepted activities can be started.");
    }
    const waiting = (activity.dependencies || []).filter(
      (dep) => dep.dependsOnActivity?.status !== "COMPLETED"
    );
    if (waiting.length) {
      throw httpError(
        409,
        `Waiting for prerequisite activities: ${waiting
          .map((dep) => dep.dependsOnActivity?.title || "activity")
          .join(", ")}.`
      );
    }

    await prisma.$transaction(async (tx) => {
      await repo.updateActivityRecord(
        activityId,
        { status: "IN_PROGRESS", blockerReason: null },
        tx
      );
      await repo.createEvent(
        {
          activityId,
          actorId: engineerId,
          eventType: "STARTED",
          message: "Lead Site Engineer started the activity.",
        },
        tx
      );
      await recomputeMilestone(tx, activity.milestoneId);
    });

    return this.getActivityById(engineerId, activityId);
  },

  async reportBlocker(engineerId, activityId, reason) {
    if (!reason || !String(reason).trim()) throw httpError(400, "A blocker reason is required.");
    const activity = await repo.findActivityContext(activityId, engineerId);
    if (!activity) throw httpError(404, "Activity not found or not assigned to you.");
    getMyAssignableActivity(activity, engineerId);
    if (!["ACCEPTED", "IN_PROGRESS"].includes(activity.status)) {
      throw httpError(409, "Only accepted or in-progress activities can be blocked.");
    }

    await prisma.$transaction(async (tx) => {
      await repo.updateActivityRecord(
        activityId,
        { status: "BLOCKED", blockerReason: String(reason).trim() },
        tx
      );
      await repo.createEvent(
        {
          activityId,
          actorId: engineerId,
          eventType: "BLOCKED",
          message: `Blocker reported: ${String(reason).trim()}`,
        },
        tx
      );
      await recomputeMilestone(tx, activity.milestoneId);
    });

    await notifyManager(activity.project, {
      title: "Activity blocked",
      message: `${activity.title}: ${String(reason).trim()}`,
      type: "WARNING",
      category: "SCHEDULE",
      link: `/project-manager/activities?activityId=${activityId}`,
    });

    return this.getActivityById(engineerId, activityId);
  },

  async submitForReview(engineerId, activityId) {
    const activity = await repo.findActivityContext(activityId, engineerId);
    if (!activity) throw httpError(404, "Activity not found or not assigned to you.");
    const assignee = getMyAssignableActivity(activity, engineerId);
    if (!assignee.isLead) {
      throw httpError(403, "Only the Lead Site Engineer can submit completion.");
    }
    if (activity.status !== "IN_PROGRESS") {
      throw httpError(409, "Only in-progress activities can be submitted for review.");
    }

    const pending = await repo.countPendingLogs(activityId);
    if (pending > 0) {
      throw httpError(409, "Wait for all submitted work logs to be reviewed before submitting.");
    }
    const approved = await repo.aggregateApproved(activityId);
    const progress = computeActivityProgress({
      isMeasurable: activity.isMeasurable,
      plannedQuantity: activity.plannedQuantity,
      approvedQuantity: approved._sum?.quantityCompleted,
      approvedPercent: approved._sum?.reportedPercent,
    });
    if (progress < 100) {
      throw httpError(409, `Verified progress is ${progress}%. Reach 100% before submitting.`);
    }

    await prisma.$transaction(async (tx) => {
      await repo.updateActivityRecord(
        activityId,
        { status: "SUBMITTED_FOR_REVIEW", submittedForReviewAt: new Date(), progressPercent: 100 },
        tx
      );
      await repo.createEvent(
        {
          activityId,
          actorId: engineerId,
          eventType: "SUBMITTED_FOR_REVIEW",
          message: "Completion submitted for Project Manager review.",
        },
        tx
      );
      await recomputeMilestone(tx, activity.milestoneId);
    });

    await notifyManager(activity.project, {
      title: "Activity submitted for review",
      message: `${activity.title} was submitted for completion verification.`,
      type: "INFO",
      category: "SCHEDULE",
      link: `/project-manager/activities?activityId=${activityId}`,
    });

    return this.getActivityById(engineerId, activityId);
  },

  async createWorkLog(engineerId, activityId, body) {
    if (!body.description || !String(body.description).trim()) {
      throw httpError(400, "Work description is required.");
    }
    if (!body.workDate) throw httpError(400, "Work date is required.");
    const workDate = toDateOnly(body.workDate);
    if (!workDate) throw httpError(400, "Work date is invalid.");
    if (workDate.getTime() > todayDateOnly().getTime()) {
      throw httpError(400, "Work logs cannot be dated in the future.");
    }

    // Independent reads: the activity/assignee/dependencies and the duplicate
    // date check do not depend on each other. Run them concurrently.
    const [activity, duplicate] = await Promise.all([
      repo.findActivityContext(activityId, engineerId),
      repo.findByDate(activityId, engineerId, workDate),
    ]);
    if (!activity) throw httpError(404, "Activity not found or not assigned to you.");
    const assignee = getMyAssignableActivity(activity, engineerId);
    if (assignee.acceptanceStatus !== "ACCEPTED") {
      throw httpError(409, "Accept the activity before recording work.");
    }
    if (!["ACCEPTED", "IN_PROGRESS", "BLOCKED"].includes(activity.status)) {
      throw httpError(409, "Work can no longer be recorded on this activity.");
    }
    const waiting = (activity.dependencies || []).filter(
      (dep) => dep.dependsOnActivity?.status !== "COMPLETED"
    );
    if (waiting.length) {
      throw httpError(409, "Complete all prerequisite activities before recording work.");
    }
    if (duplicate) {
      throw httpError(409, "You already recorded work for this activity on that date. Edit the existing log.");
    }

    const quantity = await normalizeLogQuantity(activity, body);
    const photoUrls = Array.isArray(body.photoUrls)
      ? body.photoUrls.map((url) => String(url).trim()).filter(Boolean)
      : [];

    let created;
    await prisma.$transaction(async (tx) => {
      created = await repo.createWorkLog(
        {
          activityId,
          projectId: activity.projectId,
          siteEngineerId: engineerId,
          workDate,
          description: String(body.description).trim(),
          ...quantity,
          workersCount: Math.max(0, parseInt(body.workersCount, 10) || 0),
          equipmentUsed: body.equipmentUsed || null,
          problemsDelays: body.problemsDelays || null,
          photoUrls,
          status: "PENDING_REVIEW",
          submittedAt: new Date(),
        },
        tx
      );

      const statusData = {};
      if (activity.status === "ACCEPTED" || activity.status === "BLOCKED") {
        statusData.status = "IN_PROGRESS";
        statusData.blockerReason = null;
      }
      if (Object.keys(statusData).length) {
        await repo.updateActivityRecord(activityId, statusData, tx);
        await recomputeMilestone(tx, activity.milestoneId);
      }
      await repo.createEvent(
        {
          activityId,
          actorId: engineerId,
          eventType: "WORK_LOG_SUBMITTED",
          message: `Daily work log submitted for ${formatDateOnly(workDate)}.`,
          metadata: { logId: created.id },
        },
        tx
      );
    });

    await notifyManager(activity.project, {
      title: "Work log submitted",
      message: `${activity.project.projectName} · ${activity.title}: new daily log awaiting review.`,
      type: "INFO",
      category: "SCHEDULE",
      link: `/project-manager/site-reports?status=PENDING_REVIEW&logId=${created.id}`,
    });

    return { log: serializeWorkLog(created) };
  },

  async updateWorkLog(engineerId, logId, body) {
    const log = await repo.findWorkLogForUpdate(logId, engineerId, prisma);
    if (!log) throw httpError(404, "Work log not found.");
    if (!["PENDING_REVIEW", "RETURNED"].includes(log.status)) {
      throw httpError(409, "Approved work logs cannot be edited.");
    }

    const activity = await repo.findActivityById(log.activityId, engineerId);
    if (!activity) throw httpError(404, "Activity not found or not assigned to you.");

    const workDate = body.workDate ? toDateOnly(body.workDate) : toDateOnly(log.workDate);
    if (!workDate) throw httpError(400, "Work date is invalid.");
    if (workDate.getTime() > todayDateOnly().getTime()) {
      throw httpError(400, "Work logs cannot be dated in the future.");
    }
    if (workDate.getTime() !== toDateOnly(log.workDate).getTime()) {
      const duplicate = await repo.findByDate(log.activityId, engineerId, workDate);
      if (duplicate) {
        throw httpError(409, "A work log already exists for that date.");
      }
    }

    const quantity = await normalizeLogQuantity(activity, {
      quantityCompleted:
        body.quantityCompleted !== undefined
          ? body.quantityCompleted
          : log.quantityCompleted != null
          ? Number(log.quantityCompleted)
          : undefined,
      quantityUnit: body.quantityUnit !== undefined ? body.quantityUnit : log.quantityUnit,
      reportedPercent:
        body.reportedPercent !== undefined
          ? body.reportedPercent
          : log.reportedPercent != null
          ? Number(log.reportedPercent)
          : undefined,
    });

    if (body.description !== undefined && !String(body.description).trim()) {
      throw httpError(400, "Work description cannot be empty.");
    }

    const updated = await repo.updateWorkLogRecord(logId, {
      workDate,
      description:
        body.description !== undefined ? String(body.description).trim() : undefined,
      ...quantity,
      workersCount:
        body.workersCount !== undefined ? Math.max(0, parseInt(body.workersCount, 10) || 0) : undefined,
      equipmentUsed: body.equipmentUsed !== undefined ? body.equipmentUsed || null : undefined,
      problemsDelays: body.problemsDelays !== undefined ? body.problemsDelays || null : undefined,
      photoUrls: Array.isArray(body.photoUrls)
        ? body.photoUrls.map((url) => String(url).trim()).filter(Boolean)
        : undefined,
      status: "PENDING_REVIEW",
      reviewNotes: null,
      reviewedById: null,
      reviewedAt: null,
      submittedAt: new Date(),
    });

    await repo.createEvent({
      activityId: log.activityId,
      actorId: engineerId,
      eventType: "WORK_LOG_RESUBMITTED",
      message: `Daily work log for ${formatDateOnly(workDate)} updated and resubmitted.`,
      metadata: { logId },
    });

    await notifyManager(activity.project, {
      title: "Work log resubmitted",
      message: `${activity.project.projectName} · ${activity.title}: daily log for ${formatDateOnly(workDate)} is awaiting review.`,
      type: "INFO",
      category: "SCHEDULE",
      link: `/project-manager/site-reports?status=PENDING_REVIEW&logId=${logId}`,
    });

    return serializeWorkLog(updated);
  },

  async deleteWorkLog(engineerId, logId) {
    const log = await repo.findWorkLogForUpdate(logId, engineerId, prisma);
    if (!log) throw httpError(404, "Work log not found.");
    if (!["PENDING_REVIEW", "RETURNED"].includes(log.status)) {
      throw httpError(409, "Only pending or returned work logs can be deleted.");
    }

    const activity = await repo.findActivityNotificationContext(log.activityId, engineerId);
    if (!activity) throw httpError(404, "Activity not found or not assigned to you.");

    await prisma.$transaction(async (tx) => {
      await repo.deleteWorkLogRecord(logId, tx);
      await repo.createEvent(
        {
          activityId: log.activityId,
          actorId: engineerId,
          eventType: "WORK_LOG_DELETED",
          message: `Daily work log for ${formatDateOnly(log.workDate)} deleted.`,
        },
        tx
      );
    });

    if (activity?.project) {
      await notifyManager(activity.project, {
        title: "Work log withdrawn",
        message: `${activity.project.projectName} · ${activity.title}: the daily log for ${formatDateOnly(log.workDate)} was withdrawn.`,
        type: "INFO",
        category: "SCHEDULE",
        link: `/project-manager/site-reports?logId=${logId}`,
      });
    }

    return { id: logId };
  },

  async getMyWorkLogs(engineerId, query) {
    const logs = await repo.findMyLogs(engineerId, {
      projectId: query.projectId,
      activityId: query.activityId,
      status: query.status,
      from: query.from ? toDateOnly(query.from) : undefined,
      to: query.to ? toDateOnly(query.to) : undefined,
    });
    return logs.map(serializeWorkLog);
  },

  async getReports(engineerId, query) {
    const periodType = String(query.periodType || "DAILY").toUpperCase();
    if (!["DAILY", "WEEKLY", "MONTHLY"].includes(periodType)) {
      throw httpError(400, "periodType must be DAILY, WEEKLY or MONTHLY.");
    }

    let rangeFrom = query.from ? toDateOnly(query.from) : null;
    let rangeTo = query.to ? toDateOnly(query.to) : null;
    if (!rangeFrom && !rangeTo) {
      const bounds = periodBounds(periodType, query.date);
      rangeFrom = bounds.periodStart;
      rangeTo = bounds.periodEnd;
    }
    if (rangeFrom && rangeTo && rangeFrom.getTime() > rangeTo.getTime()) {
      throw httpError(400, "from date cannot be after to date.");
    }

    const logs = await repo.findMyLogs(engineerId, {
      projectId: query.projectId,
      from: rangeFrom,
      to: rangeTo,
      status: "APPROVED",
    });

    const groups = new Map();
    for (const log of logs) {
      const periodKey = groupPeriodKey(periodType, log.workDate);
      const key = `${log.projectId}::${periodKey}`;
      let group = groups.get(key);
      if (!group) {
        const bounds = periodBounds(periodType, log.workDate);
        group = {
          key,
          project: log.project,
          periodStart: formatDateOnly(bounds.periodStart),
          periodEnd: formatDateOnly(bounds.periodEnd),
          entries: [],
          quantityByUnit: {},
          workersTotal: 0,
          activityIds: new Set(),
          notes: [],
        };
        groups.set(key, group);
      }
      const quantity = log.quantityCompleted != null ? Number(log.quantityCompleted) : 0;
      const unit = log.quantityUnit || log.activity.quantityUnit || "—";
      if (quantity > 0) {
        group.quantityByUnit[unit] = (group.quantityByUnit[unit] || 0) + quantity;
      }
      group.workersTotal += Number(log.workersCount || 0);
      group.activityIds.add(log.activity.id);
      group.entries.push({
        id: log.id,
        workDate: formatDateOnly(log.workDate),
        description: log.description,
        quantity: quantity || null,
        unit,
        reportedPercent: log.reportedPercent,
        workersCount: log.workersCount,
        equipmentUsed: log.equipmentUsed,
        problemsDelays: log.problemsDelays,
        photoUrls: log.photoUrls || [],
        activity: { id: log.activity.id, title: log.activity.title },
      });
    }

    const reports = [...groups.values()].map((group) => ({
      ...group,
      activityCount: group.activityIds.size,
      activityIds: undefined,
      quantityByUnit: Object.entries(group.quantityByUnit).map(([unit, total]) => ({ unit, total })),
      entries: group.entries.sort((a, b) => (a.workDate < b.workDate ? -1 : 1)),
    }));

    if (periodType !== "DAILY" && reports.length) {
      const notes = await repo.findPeriodNotes(engineerId, {
        projectId: query.projectId,
        periodType,
        from: rangeFrom,
        to: rangeTo,
      });
      for (const note of notes) {
        const noteStart = formatDateOnly(note.periodStart);
        const target = reports.find(
          (r) => r.project.id === note.projectId && r.periodStart === noteStart
        );
        if (target) {
          target.notes.push({
            id: note.id,
            notes: note.notes,
            updatedAt: note.updatedAt,
          });
        }
      }
    }

    const totals = {
      logs: logs.length,
      reports: reports.length,
      workers: reports.reduce((acc, r) => acc + r.workersTotal, 0),
      quantityByUnit: reports
        .flatMap((r) => r.quantityByUnit)
        .reduce((acc, item) => {
          const found = acc.find((x) => x.unit === item.unit);
          if (found) found.total += item.total;
          else acc.push({ ...item });
          return acc;
        }, []),
      blockers: logs.filter((l) => l.problemsDelays && String(l.problemsDelays).trim()).length,
    };

    return {
      periodType,
      from: formatDateOnly(rangeFrom),
      to: formatDateOnly(rangeTo),
      totals,
      reports: reports.sort((a, b) => (a.periodStart < b.periodStart ? 1 : -1)),
    };
  },

  async savePeriodNote(engineerId, body) {
    const periodType = String(body.periodType || "").toUpperCase();
    if (!["WEEKLY", "MONTHLY"].includes(periodType)) {
      throw httpError(400, "periodType must be WEEKLY or MONTHLY.");
    }
    if (!body.projectId) throw httpError(400, "projectId is required.");
    if (!body.notes || !String(body.notes).trim()) throw httpError(400, "Notes are required.");

    const assigned = await seProjectRepository.isAssignedToEngineer(body.projectId, engineerId);
    if (!assigned) throw httpError(403, "You are not assigned to this project.");

    const bounds = periodBounds(periodType, body.periodStart || body.date || todayDateOnly());
    const note = await repo.upsertPeriodNote({
      projectId: body.projectId,
      siteEngineerId: engineerId,
      periodType,
      periodStart: bounds.periodStart,
      periodEnd: bounds.periodEnd,
      notes: String(body.notes).trim(),
      createdById: engineerId,
    });

    return {
      ...note,
      periodStart: formatDateOnly(note.periodStart),
      periodEnd: formatDateOnly(note.periodEnd),
    };
  },

  async getProjectSchedule(projectId, engineerId) {
    const project = await seProjectRepository.findProjectById(projectId, engineerId);
    if (!project) throw httpError(404, "Project not found or not assigned to you.");

    const milestones = await repo.findProjectMilestones(projectId, engineerId);
    return {
      project: {
        id: project.id,
        projectName: project.projectName,
        projectCode: project.projectCode,
        location: project.location,
        status: project.status,
        startDate: project.startDate,
        endDate: project.endDate,
        projectManager: project.projectManager,
        projectSiteEngineers: project.projectSiteEngineers,
      },
      milestones: milestones.map((milestone) => {
        const derived = deriveMilestoneState(milestone.activities, milestone.dueDate);
        return {
          ...milestone,
          plannedStartDate: formatDateOnly(milestone.plannedStartDate),
          dueDate: formatDateOnly(milestone.dueDate),
          progressPercent: derived ? derived.progressPercent : milestone.progressPercent,
          status: derived ? derived.status : milestone.status,
          activities: milestone.activities.map((activity) => ({
            ...activity,
            plannedStartDate: formatDateOnly(activity.plannedStartDate),
            plannedEndDate: formatDateOnly(activity.plannedEndDate),
            plannedQuantity:
              activity.plannedQuantity != null ? Number(activity.plannedQuantity) : null,
            isOverdue:
              isOverdue(activity.plannedEndDate) &&
              !["COMPLETED", "CANCELLED"].includes(activity.status),
          })),
        };
      }),
    };
  },
};

export default seScheduleService;
