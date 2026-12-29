import prisma from "../../config/prisma.js";
import { seScheduleRepository } from "../../repositories/site-engineer/index.js";
import { seProjectRepository } from "../../repositories/site-engineer/projectRepository.js";
import {
  clarificationRepository,
  CLARIFICATION_TOPICS,
} from "../../repositories/clarificationRepository.js";
import { notificationService } from "../notificationService.js";
import { reportHistoryRepository } from "../../repositories/reportHistoryRepository.js";
import { normalizeWorkLogStatusFilter, serializeReviewHistoryRow } from "../reportWorkflow.js";
import {
  httpError,
  computeActivityProgressFromLogs,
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
    nextDayPlan: log.nextDayPlan || null,
    reviewHistory: Array.isArray(log.reviewHistory) ? log.reviewHistory : [],
  };
}

function legacyWorkLogHistory(log) {
  if (!log.reviewedAt) return [];
  const action = log.status === "RETURNED" ? "RETURNED" : log.status === "APPROVED" ? "APPROVED" : "SUBMITTED";
  return [
    {
      id: `legacy-${log.id}`,
      action,
      notes: log.reviewNotes || null,
      actor: log.reviewedBy ? { id: log.reviewedBy.id, fullName: log.reviewedBy.fullName } : null,
      actorName: log.reviewedBy?.fullName || "Project Manager",
      createdAt: log.reviewedAt,
    },
  ];
}

async function attachWorkLogHistory(logs) {
  const ids = logs.map((log) => log.id);
  const rows = await reportHistoryRepository.findByReports("DAILY", ids);
  const byLog = new Map();
  for (const row of rows) {
    const list = byLog.get(row.reportId) || [];
    list.push(serializeReviewHistoryRow(row));
    byLog.set(row.reportId, list);
  }
  return logs.map((log) => {
    const history = byLog.get(log.id) || [];
    return serializeWorkLog({
      ...log,
      reviewHistory: history.length ? history : legacyWorkLogHistory(log),
    });
  });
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

  const effectiveStatus =
    Number(activity.progressPercent) >= 100 && !["COMPLETED", "CANCELLED"].includes(activity.status)
      ? "COMPLETED"
      : activity.status;

  return {
    ...activity,
    status: effectiveStatus,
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
      !["COMPLETED", "CANCELLED"].includes(effectiveStatus),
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
      MANAGEABLE.includes(effectiveStatus),
    canStart:
      Boolean(mine?.isLead) &&
      dependenciesReady &&
      ["ACCEPTED", "BLOCKED"].includes(effectiveStatus),
    canSubmit:
      Boolean(mine?.isLead) &&
      effectiveStatus === "IN_PROGRESS" &&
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
async function normalizeLogQuantity(activity, body, { allowEmpty = false } = {}) {
  const hasPercent =
    body.reportedPercent !== undefined &&
    body.reportedPercent !== null &&
    body.reportedPercent !== "";
  if (hasPercent) {
    const percent = Number(body.reportedPercent);
    if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
      throw httpError(400, "Progress percentage must be between 0 and 100.");
    }
    let quantityCompleted = null;
    let quantityUnit = null;
    if (
      body.quantityCompleted !== undefined &&
      body.quantityCompleted !== null &&
      body.quantityCompleted !== ""
    ) {
      const quantity = Number(body.quantityCompleted);
      if (Number.isFinite(quantity) && quantity >= 0) {
        quantityCompleted = quantity;
        quantityUnit = (body.quantityUnit || activity.quantityUnit || "").trim() || null;
      }
    }
    return {
      quantityCompleted,
      quantityUnit,
      reportedPercent: Math.round(percent),
    };
  }

  if (allowEmpty) {
    return { quantityCompleted: null, quantityUnit: null, reportedPercent: null };
  }

  if (activity.isMeasurable) {
    const approved = await repo.aggregateApproved(activity.id);
    const approvedQty = Number(approved._sum?.quantityCompleted || 0);
    const quantity = Number(body.quantityCompleted);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw httpError(400, "Quantity completed must be greater than zero.");
    }
    const planned = Number(activity.plannedQuantity || 0);
    const total = approvedQty + quantity;
    if (planned > 0 && total > planned) {
      if (total - planned > planned * 0.1) {
        throw httpError(
          409,
          `Reported quantity exceeds the planned total (${planned} ${activity.quantityUnit || ""}).`
        );
      }
    }
    return {
      quantityCompleted: quantity,
      quantityUnit: (body.quantityUnit || activity.quantityUnit || "").trim() || null,
      reportedPercent: null,
    };
  }

  throw httpError(400, "Overall activity progress must be between 0 and 100.");
}

export const seScheduleService = {
  async getSiteDiary(engineerId) {
    const [activities, logs, projects] = await Promise.all([
      repo.findMyDiaryActivities(engineerId),
      repo.findMyLogs(engineerId, {}),
      seProjectRepository.findAssignedProjectOptions(engineerId),
    ]);
    const serializedLogs = await attachWorkLogHistory(logs);
    return {
      activities: activities.map(serializeDiaryActivity),
      logs: serializedLogs,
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
    const [activity, clarifications] = await Promise.all([
      repo.findActivityContext(activityId, engineerId),
      clarificationRepository.listForActivity(activityId),
    ]);
    if (!activity) throw httpError(404, "Activity not found or not assigned to you.");
    return {
      ...serializeActivity(activity, engineerId),
      clarifications,
    };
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

  async requestClarification(engineerId, activityId, payload) {
    const raw = typeof payload === "string" ? { question: payload, topic: "Other" } : payload || {};
    const question = String(raw.question || raw.message || "").trim();
    const topic = CLARIFICATION_TOPICS.includes(raw.topic) ? raw.topic : "Other";
    const attachmentUrl = raw.attachmentUrl ? String(raw.attachmentUrl).trim().slice(0, 500) : null;

    if (!question) {
      throw httpError(400, "A clarification question is required.");
    }
    const activity = await repo.findActivityContext(activityId, engineerId);
    if (!activity) throw httpError(404, "Activity not found or not assigned to you.");
    const assignee = getMyAssignableActivity(activity, engineerId);
    if (["COMPLETED", "CANCELLED"].includes(activity.status)) {
      throw httpError(409, "Clarification cannot be requested on completed or cancelled activities.");
    }

    await clarificationRepository.create({
      activityId,
      projectId: activity.projectId,
      engineerId,
      engineerName: assignee.siteEngineer?.fullName || "Site Engineer",
      topic,
      question,
      attachmentUrl,
    });
    await repo.createEvent({
      activityId,
      actorId: engineerId,
      eventType: "CLARIFICATION_REQUESTED",
      message: `Clarification requested (${topic}): ${question}`,
    });
    await notifyManager(activity.project, {
      title: `Clarification requested (${topic})`,
      message: `${activity.title}: ${question}`,
      type: "WARNING",
      category: "SCHEDULE",
      link: `/project-manager/activities?activityId=${activityId}&tab=clarifications`,
    });

    return this.getActivityById(engineerId, activityId);
  },

  async resolveClarification(engineerId, activityId, clarificationId) {
    const activity = await repo.findActivityContext(activityId, engineerId);
    if (!activity) throw httpError(404, "Activity not found or not assigned to you.");
    const assignee = getMyAssignableActivity(activity, engineerId);

    const clarification = await clarificationRepository.findById(clarificationId, activityId);
    if (!clarification) throw httpError(404, "Clarification request not found for this activity.");
    if (clarification.status === "RESOLVED") {
      return this.getActivityById(engineerId, activityId);
    }

    await clarificationRepository.resolve({
      clarificationId,
      engineerId,
      engineerName: assignee.siteEngineer?.fullName || "Site Engineer",
    });
    await repo.createEvent({
      activityId,
      actorId: engineerId,
      eventType: "CLARIFICATION_RESOLVED",
      message: `Clarification (${clarification.topic}) marked as resolved.`,
    });

    return this.getActivityById(engineerId, activityId);
  },

  async reopenClarification(engineerId, activityId, clarificationId, note) {
    const activity = await repo.findActivityContext(activityId, engineerId);
    if (!activity) throw httpError(404, "Activity not found or not assigned to you.");
    const assignee = getMyAssignableActivity(activity, engineerId);

    const clarification = await clarificationRepository.findById(clarificationId, activityId);
    if (!clarification) throw httpError(404, "Clarification request not found for this activity.");

    await clarificationRepository.reopen({
      clarificationId,
      engineerId,
      engineerName: assignee.siteEngineer?.fullName || "Site Engineer",
      note: note ? String(note).trim() : null,
    });
    await repo.createEvent({
      activityId,
      actorId: engineerId,
      eventType: "CLARIFICATION_REOPENED",
      message: `Clarification (${clarification.topic}) reopened.${note ? ` ${String(note).trim()}` : ""}`,
    });
    await notifyManager(activity.project, {
      title: `Clarification reopened (${clarification.topic})`,
      message: `${activity.title}: ${note ? String(note).trim() : clarification.question}`,
      type: "WARNING",
      category: "SCHEDULE",
      link: `/project-manager/activities?activityId=${activityId}&tab=clarifications`,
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

    const [pending, approvedLogs] = await Promise.all([
      repo.countPendingLogs(activityId),
      repo.findApprovedLogs(activityId),
    ]);
    if (pending > 0) {
      throw httpError(409, "Wait for all submitted work logs to be reviewed before submitting.");
    }
    const progress = computeActivityProgressFromLogs({
      isMeasurable: activity.isMeasurable,
      plannedQuantity: activity.plannedQuantity,
      approvedLogs,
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
    const saveAsDraft =
      body.saveAsDraft === true || String(body.status || "").toUpperCase() === "DRAFT";
    if (!body.workDate) throw httpError(400, "Work date is required.");
    const workDate = toDateOnly(body.workDate);
    if (!workDate) throw httpError(400, "Work date is invalid.");
    if (workDate.getTime() > todayDateOnly().getTime()) {
      throw httpError(400, "Work logs cannot be dated in the future.");
    }
    if (!saveAsDraft && (!body.description || !String(body.description).trim())) {
      throw httpError(400, "Work description is required.");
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
      throw httpError(
        409,
        "You already recorded work for this activity on that date. Edit the existing log."
      );
    }

    const quantity = await normalizeLogQuantity(activity, body, { allowEmpty: saveAsDraft });
    const photoUrls = Array.isArray(body.photoUrls)
      ? body.photoUrls.map((url) => String(url).trim()).filter(Boolean)
      : [];
    const status = saveAsDraft ? "DRAFT" : "PENDING_REVIEW";

    let created;
    await prisma.$transaction(async (tx) => {
      created = await repo.createWorkLog(
        {
          activityId,
          projectId: activity.projectId,
          siteEngineerId: engineerId,
          workDate,
          description: body.description ? String(body.description).trim() : "",
          ...quantity,
          workersCount: Math.max(0, parseInt(body.workersCount, 10) || 0),
          equipmentUsed: body.equipmentUsed || null,
          problemsDelays: body.problemsDelays ? String(body.problemsDelays).trim() || null : null,
          nextDayPlan: body.nextDayPlan ? String(body.nextDayPlan).trim() || null : null,
          photoUrls,
          status,
          submittedAt: saveAsDraft ? null : new Date(),
        },
        tx
      );

      if (!saveAsDraft) {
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
        await reportHistoryRepository.create(
          {
            reportType: "DAILY",
            reportId: created.id,
            action: "SUBMITTED",
            actorId: engineerId,
          },
          tx
        );
      }
    });

    if (!saveAsDraft) {
      await notifyManager(activity.project, {
        title: "Work log submitted",
        message: `${activity.project.projectName} · ${activity.title}: new daily log awaiting review.`,
        type: "INFO",
        category: "SCHEDULE",
        link: `/project-manager/site-reports?status=PENDING_REVIEW&logId=${created.id}`,
      });
    }

    const [serialized] = await attachWorkLogHistory([created]);
    return { log: serialized };
  },

  async updateWorkLog(engineerId, logId, body) {
    const log = await repo.findWorkLogForUpdate(logId, engineerId, prisma);
    if (!log) throw httpError(404, "Work log not found.");
    if (!["DRAFT", "RETURNED"].includes(log.status)) {
      throw httpError(409, "Only draft or returned work logs can be edited.");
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
      if (duplicate && duplicate.id !== logId) {
        throw httpError(409, "A work log already exists for that date.");
      }
    }

    const saveAsDraft =
      log.status === "DRAFT" &&
      (body.saveAsDraft === true || String(body.status || "").toUpperCase() === "DRAFT");

    const nextDescription =
      body.description !== undefined ? String(body.description).trim() : String(log.description || "").trim();
    if (!saveAsDraft && !nextDescription) {
      throw httpError(400, "Work description is required.");
    }

    const quantity = await normalizeLogQuantity(
      activity,
      {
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
      },
      { allowEmpty: saveAsDraft }
    );

    const nextStatus = saveAsDraft ? "DRAFT" : "PENDING_REVIEW";
    const isResubmission = log.status === "RETURNED";

    const updated = await prisma.$transaction(async (tx) => {
      const row = await repo.updateWorkLogRecord(
        logId,
        {
          workDate,
          description: nextDescription,
          ...quantity,
          workersCount:
            body.workersCount !== undefined
              ? Math.max(0, parseInt(body.workersCount, 10) || 0)
              : undefined,
          equipmentUsed: body.equipmentUsed !== undefined ? body.equipmentUsed || null : undefined,
          problemsDelays:
            body.problemsDelays !== undefined ? body.problemsDelays || null : undefined,
          nextDayPlan: body.nextDayPlan !== undefined ? body.nextDayPlan || null : undefined,
          photoUrls: Array.isArray(body.photoUrls)
            ? body.photoUrls.map((url) => String(url).trim()).filter(Boolean)
            : undefined,
          status: nextStatus,
          ...(saveAsDraft
            ? {}
            : {
                reviewNotes: null,
                reviewedById: null,
                reviewedAt: null,
                submittedAt: new Date(),
              }),
        },
        tx
      );

      if (!saveAsDraft) {
        const latest = await repo.findActivityCore(log.activityId, tx);
        if (latest?.status === "ACCEPTED" || latest?.status === "BLOCKED") {
          await repo.updateActivityRecord(
            log.activityId,
            { status: "IN_PROGRESS", blockerReason: null },
            tx
          );
          await recomputeMilestone(tx, activity.milestoneId);
        }
        await repo.createEvent(
          {
            activityId: log.activityId,
            actorId: engineerId,
            eventType: isResubmission ? "WORK_LOG_RESUBMITTED" : "WORK_LOG_SUBMITTED",
            message: isResubmission
              ? `Daily work log for ${formatDateOnly(workDate)} updated and resubmitted.`
              : `Daily work log submitted for ${formatDateOnly(workDate)}.`,
            metadata: { logId },
          },
          tx
        );
        await reportHistoryRepository.create(
          {
            reportType: "DAILY",
            reportId: logId,
            action: isResubmission ? "RESUBMITTED" : "SUBMITTED",
            actorId: engineerId,
          },
          tx
        );
      }
      return row;
    });

    if (!saveAsDraft) {
      await notifyManager(activity.project, {
        title: isResubmission ? "Work log resubmitted" : "Work log submitted",
        message: `${activity.project.projectName} · ${activity.title}: daily log for ${formatDateOnly(workDate)} is awaiting review.`,
        type: "INFO",
        category: "SCHEDULE",
        link: `/project-manager/site-reports?status=PENDING_REVIEW&logId=${logId}`,
      });
    }

    const [serialized] = await attachWorkLogHistory([updated]);
    return serialized;
  },

  async submitWorkLog(engineerId, logId, body = {}) {
    const log = await repo.findWorkLogForUpdate(logId, engineerId, prisma);
    if (!log) throw httpError(404, "Work log not found.");
    if (!["DRAFT", "RETURNED"].includes(log.status)) {
      throw httpError(409, "Only draft or returned work logs can be submitted.");
    }
    const activity = await repo.findActivityById(log.activityId, engineerId);
    if (!activity) throw httpError(404, "Activity not found or not assigned to you.");

    const nextDescription =
      body.description !== undefined ? String(body.description).trim() : String(log.description || "").trim();
    if (!nextDescription) throw httpError(400, "Work description is required.");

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

    const isResubmission = log.status === "RETURNED";
    const workDate = toDateOnly(log.workDate);

    const updated = await prisma.$transaction(async (tx) => {
      const row = await repo.updateWorkLogRecord(
        logId,
        {
          ...quantity,
          status: "PENDING_REVIEW",
          reviewNotes: null,
          reviewedById: null,
          reviewedAt: null,
          submittedAt: new Date(),
        },
        tx
      );
      const current = await repo.findActivityCore(log.activityId, tx);
      if (current?.status === "ACCEPTED" || current?.status === "BLOCKED") {
        await repo.updateActivityRecord(
          log.activityId,
          { status: "IN_PROGRESS", blockerReason: null },
          tx
        );
        await recomputeMilestone(tx, activity.milestoneId);
      }
      await repo.createEvent(
        {
          activityId: log.activityId,
          actorId: engineerId,
          eventType: isResubmission ? "WORK_LOG_RESUBMITTED" : "WORK_LOG_SUBMITTED",
          message: isResubmission
            ? `Daily work log for ${formatDateOnly(workDate)} resubmitted.`
            : `Daily work log submitted for ${formatDateOnly(workDate)}.`,
          metadata: { logId },
        },
        tx
      );
      await reportHistoryRepository.create(
        {
          reportType: "DAILY",
          reportId: logId,
          action: isResubmission ? "RESUBMITTED" : "SUBMITTED",
          actorId: engineerId,
        },
        tx
      );
      return row;
    });

    await notifyManager(activity.project, {
      title: isResubmission ? "Work log resubmitted" : "Work log submitted",
      message: `${activity.project.projectName} · ${activity.title}: daily log for ${formatDateOnly(workDate)} is awaiting review.`,
      type: "INFO",
      category: "SCHEDULE",
      link: `/project-manager/site-reports?status=PENDING_REVIEW&logId=${logId}`,
    });

    const [serialized] = await attachWorkLogHistory([updated]);
    return serialized;
  },

  async deleteWorkLog(engineerId, logId) {
    const log = await repo.findWorkLogForUpdate(logId, engineerId, prisma);
    if (!log) throw httpError(404, "Work log not found.");
    if (log.status !== "DRAFT") {
      throw httpError(409, "Only draft work logs can be deleted.");
    }

    const activity = await repo.findActivityNotificationContext(log.activityId, engineerId);
    if (!activity) throw httpError(404, "Activity not found or not assigned to you.");

    await prisma.$transaction(async (tx) => {
      await reportHistoryRepository.deleteByReport("DAILY", logId, tx);
      await repo.deleteWorkLogRecord(logId, tx);
    });

    return { id: logId };
  },

  async getMyWorkLogs(engineerId, query) {
    const logs = await repo.findMyLogs(engineerId, {
      projectId: query.projectId,
      activityId: query.activityId,
      status: normalizeWorkLogStatusFilter(query.status),
      from: query.from ? toDateOnly(query.from) : undefined,
      to: query.to ? toDateOnly(query.to) : undefined,
    });
    return attachWorkLogHistory(logs);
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
