import { randomUUID } from "crypto";
import prisma from "../../config/prisma.js";
import {
  pmActivityRepository,
  pmMaterialManagementRepository,
  pmEquipmentRepository,
  pmWorkforceRepository,
} from "../../repositories/project-manager/index.js";
import { notificationService } from "../notificationService.js";
import { clarificationRepository } from "../../repositories/clarificationRepository.js";
import { reportHistoryRepository } from "../../repositories/reportHistoryRepository.js";
import {
  normalizeWorkLogStatusFilter,
  serializeReviewHistoryRow,
} from "../reportWorkflow.js";
import { formatResourceRequirement, sumAllocatedFromNotes } from "./resourcePlanAllocation.js";
import {
  httpError,
  assertNoDependencyCycles,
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

const repo = pmActivityRepository;

const ACTIVITY_PRIORITIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];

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
  const action =
    log.status === "RETURNED" ? "RETURNED" : log.status === "APPROVED" ? "APPROVED" : "SUBMITTED";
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

function serializeActivity(activity) {
  if (!activity) return null;
  const activeAssignees = (activity.assignees || []).filter((assignee) => assignee.isActive !== false);
  const dependencies = (activity.dependencies || []).map((dep) => ({
    ...dep,
    dependsOnActivity: dep.dependsOnActivity
      ? {
          ...dep.dependsOnActivity,
          plannedEndDate: formatDateOnly(dep.dependsOnActivity.plannedEndDate),
        }
      : null,
  }));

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
    dependenciesReady: dependencies.every((dep) => dep.dependsOnActivity?.status === "COMPLETED"),
    isOverdue:
      isOverdue(activity.plannedEndDate) &&
      !["COMPLETED", "CANCELLED"].includes(effectiveStatus),
    pendingLogsCount: Array.isArray(activity.workLogs)
      ? activity.workLogs.filter((l) => l.status === "PENDING_REVIEW").length
      : 0,
    workLogs: Array.isArray(activity.workLogs) ? activity.workLogs.map(serializeWorkLog) : undefined,
    assignees: activity.assignees,
    clarificationRequestsCount: activeAssignees.filter((a) => a.clarificationRequest).length,
    pendingClarificationsCount: activeAssignees.filter(
      (a) => a.clarificationRequest && !a.clarificationResponse
    ).length,
  };
}

function serializeMilestone(milestone) {
  const derived = deriveMilestoneState(milestone.activities || [], milestone.dueDate);
  const doneCount = (milestone.activities || []).filter((a) => a.status === "COMPLETED").length;
  return {
    ...milestone,
    plannedStartDate: formatDateOnly(milestone.plannedStartDate),
    dueDate: formatDateOnly(milestone.dueDate),
    progressPercent: derived ? derived.progressPercent : milestone.progressPercent,
    status: derived ? derived.status : milestone.status,
    isOverdue:
      isOverdue(milestone.dueDate) && (derived ? derived.status : milestone.status) !== "COMPLETED",
    activitiesCount: (milestone.activities || []).filter((a) => a.status !== "CANCELLED").length,
    completedActivitiesCount: doneCount,
    activities: (milestone.activities || []).map((a) => ({
      ...a,
      plannedEndDate: formatDateOnly(a.plannedEndDate),
      plannedQuantity: a.plannedQuantity != null ? Number(a.plannedQuantity) : null,
    })),
  };
}

function parseOptionalDate(value, fieldName) {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  const parsed = toDateOnly(value);
  if (!parsed) throw httpError(400, `${fieldName} is not a valid date.`);
  return parsed;
}

function normalizeAssigneePayload(payload, { required }) {
  const rawIds = Array.isArray(payload.assigneeIds) ? payload.assigneeIds : [];
  const assigneeIds = [...new Set(rawIds.filter(Boolean))];
  const leadAssigneeId = payload.leadAssigneeId || null;

  if (required || assigneeIds.length > 0) {
    if (assigneeIds.length === 0) throw httpError(400, "At least one Site Engineer must be assigned.");
    if (!leadAssigneeId) throw httpError(400, "A Lead Site Engineer must be selected.");
    if (!assigneeIds.includes(leadAssigneeId)) {
      throw httpError(400, "Lead Site Engineer must be one of the assigned engineers.");
    }
  }

  return { assigneeIds, leadAssigneeId };
}

async function assertSiteEngineers(assigneeIds, projectId, managerId) {
  if (!assigneeIds.length) return;
  const projectEngineers = await repo.findProjectSiteEngineers(projectId, managerId);
  if (!projectEngineers) throw httpError(404, "Project not found or not assigned to you.");
  const allowed = new Set(projectEngineers.map((engineer) => engineer.id));
  if (assigneeIds.some((id) => !allowed.has(id))) {
    throw httpError(
      400,
      "Every assignee must be a Site Engineer assigned to this project by the General Manager."
    );
  }
}

async function buildResourceRequirement({
  projectId,
  entries,
  field,
  repo,
  quantityKey,
  nameKey,
  unit,
  label,
}) {
  const existingActivities = await pmActivityRepository.findProjectResourceNotes(projectId);
  const seen = new Set();
  const requestedByItem = new Map();
  const lines = [];
  const entriesList = Array.isArray(entries) ? entries : [];

  // Prefetch all plan items for this allocation in parallel instead of doing one
  // sequential round-trip per item.
  const planItemIds = [...new Set(entriesList.map((entry) => entry?.planItemId).filter(Boolean))];
  const planItems = planItemIds.length
    ? await Promise.all(planItemIds.map((id) => repo.findPlanItem(id)))
    : [];
  const planItemById = new Map(planItemIds.map((id, index) => [id, planItems[index]]));

  for (const entry of entriesList) {
    const planItemId = entry?.planItemId;
    const quantity = Number(entry?.quantity);
    if (!planItemId) throw httpError(400, `Each activity ${label} item must come from the project plan.`);
    if (seen.has(planItemId)) {
      throw httpError(400, `Each ${label} item can only be added once per activity.`);
    }
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw httpError(400, `Activity ${label} quantities must be greater than zero.`);
    }
    const planItem = planItemById.get(planItemId);
    if (!planItem || planItem.projectId !== projectId) {
      throw httpError(400, `${label} item is not in this project's plan.`);
    }

    const planned = Number(planItem[quantityKey] || 0);
    const allocated = sumAllocatedFromNotes(existingActivities, field, planItem[nameKey]);
    const requested = requestedByItem.get(planItemId) || 0;
    if (allocated + requested + quantity > planned) {
      throw httpError(
        400,
        `Allocating ${quantity} ${unit} of "${planItem[nameKey]}" exceeds the ${planned} ${unit} planned. Revise the ${label} plan first.`
      );
    }

    seen.add(planItemId);
    requestedByItem.set(planItemId, requested + quantity);
    lines.push(formatResourceRequirement(planItem[nameKey], quantity, unit));
  }

  return lines.length ? lines.join("; ") : null;
}

async function validateDependencies({ activityId, projectId, dependencyIds }) {
  const ids = [...new Set((dependencyIds || []).filter(Boolean))];
  if (!ids.length) return [];

  if (ids.includes(activityId)) {
    throw httpError(400, "An activity cannot depend on itself.");
  }

  const found = await repo.findActivitiesByIds(ids, projectId);
  if (found.length !== ids.length) {
    throw httpError(400, "All dependencies must belong to the same project.");
  }

  const existing = await repo.getDependencyEdges(projectId);
  const withoutSelf = existing.filter((edge) => edge.activityId !== activityId);
  assertNoDependencyCycles(
    withoutSelf,
    ids.map((dependsOnActivityId) => ({ activityId, dependsOnActivityId }))
  );

  return ids;
}

async function syncAssignees(tx, activityId, assigneeIds, leadAssigneeId, managerId) {
  const existing = await repo.findAssignees(activityId, tx);
  const keep = new Set(assigneeIds);
  const created = [];

  for (const row of existing) {
    if (keep.has(row.siteEngineerId)) {
      const isLead = row.siteEngineerId === leadAssigneeId;
      if (!row.isActive) {
        await repo.updateAssignee(
          row.id,
          {
            isActive: true,
            isLead,
            removedAt: null,
            acceptanceStatus: "PENDING",
            acceptedAt: null,
          },
          tx
        );
        created.push(row.siteEngineerId);
      } else if (row.isLead !== isLead) {
        await repo.updateAssignee(row.id, { isLead }, tx);
      }
    } else if (row.isActive) {
      await repo.updateAssignee(
        row.id,
        { isActive: false, isLead: false, removedAt: new Date() },
        tx
      );
    }
  }

  const existingIds = new Set(existing.map((row) => row.siteEngineerId));
  const missing = assigneeIds.filter((id) => !existingIds.has(id));
  for (const siteEngineerId of missing) {
    await repo.createAssignee(
      {
        activityId,
        siteEngineerId,
        isLead: siteEngineerId === leadAssigneeId,
        assignedById: managerId || null,
      },
      tx
    );
    created.push(siteEngineerId);
  }

  await repo.updateActivityRecord(activityId, { leadAssigneeId }, tx);
  return created;
}

async function activateReadyDependents(tx, activityId) {
  const dependents = await tx.activityDependency.findMany({
    where: { dependsOnActivityId: activityId },
    select: { activityId: true },
  });
  for (const dep of dependents) {
    const target = await tx.activity.findUnique({
      where: { id: dep.activityId },
      select: {
        id: true,
        status: true,
        dependencies: {
          select: { dependsOnActivity: { select: { status: true } } },
        },
      },
    });
    if (!target) continue;
    const allReady = (target.dependencies || []).every(
      (d) => d.dependsOnActivity?.status === "COMPLETED"
    );
    if (!allReady) continue;
    if (target.status === "DRAFT") {
      await repo.updateActivityRecord(target.id, { status: "PENDING_ACCEPTANCE" }, tx);
    } else if (target.status === "BLOCKED") {
      await repo.updateActivityRecord(target.id, { status: "ACCEPTED", blockerReason: null }, tx);
    }
  }
}

async function recomputeActivity(tx, activityId) {
  const core = await repo.findActivityCore(activityId, tx);
  if (!core) return null;
  const approvedLogs = await repo.findApprovedLogs(activityId, tx);
  const progress = computeActivityProgressFromLogs({
    isMeasurable: core.isMeasurable,
    plannedQuantity: core.plannedQuantity,
    approvedLogs,
  });

  const data = { progressPercent: progress };
  if (progress >= 100 && core.status !== "CANCELLED") {
    data.status = "COMPLETED";
    data.completedAt = core.completedAt || new Date();
  } else if (core.status === "ACCEPTED" && approvedLogs.length > 0) {
    data.status = "IN_PROGRESS";
  }
  await repo.updateActivityRecord(activityId, data, tx);

  if (data.status === "COMPLETED") {
    await activateReadyDependents(tx, activityId);
  }

  return { ...core, ...data };
}

async function recomputeMilestone(tx, milestoneId) {
  const milestone = await repo.findMilestoneCore(milestoneId, tx);
  if (!milestone) return;
  const activities = await repo.findMilestoneActivities(milestoneId, tx);
  const derived = deriveMilestoneState(activities, milestone.dueDate);
  if (!derived) return;
  await repo.updateMilestoneRecord(
    milestoneId,
    {
      progressPercent: derived.progressPercent,
      status: derived.status,
    },
    tx
  );
}

async function notifyUsers(userIds, payload) {
  for (const recipientUserId of [...new Set(userIds)]) {
    await notificationService.createNotification({ ...payload, recipientUserId });
  }
}

export const pmActivityService = {
  async getScheduleMilestones(managerId, query) {
    const milestones = await repo.findMilestones(managerId, {
      projectId: query.projectId,
      status: query.status,
      search: query.search,
    });
    return milestones.map(serializeMilestone);
  },

  async createMilestone(managerId, payload) {
    const { projectId, milestoneName, description, plannedStartDate, dueDate, completionCriteria, assignedEngineerId } =
      payload || {};

    if (!projectId) throw httpError(400, "projectId is required.");
    if (!milestoneName || !milestoneName.trim()) throw httpError(400, "Milestone name is required.");
    if (!dueDate) throw httpError(400, "Target completion date is required.");

    const project = await repo.findProject(projectId, managerId);
    if (!project) throw httpError(404, "Project not found or not assigned to you.");

    const plannedStart = parseOptionalDate(plannedStartDate, "plannedStartDate");
    const due = toDateOnly(dueDate);
    if (!due) throw httpError(400, "dueDate is not a valid date.");
    if (plannedStart && plannedStart.getTime() > due.getTime()) {
      throw httpError(400, "Planned start date cannot be after the target completion date.");
    }

    const milestone = await repo.createMilestone({
      projectId,
      milestoneName: milestoneName.trim(),
      description: description || null,
      plannedStartDate: plannedStart ?? null,
      dueDate: due,
      completionCriteria: completionCriteria || null,
      assignedEngineerId: assignedEngineerId || null,
      createdById: managerId || null,
    });

    if (assignedEngineerId) {
      await notifyUsers([assignedEngineerId], {
        title: "Milestone assigned",
        message: `${milestoneName.trim()} (${project.projectName}) was assigned to you.`,
        type: "INFO",
        category: "SCHEDULE",
        link: "/site-engineer/projects",
      });
    }

    const withActivities = await repo.findMilestones(managerId, { projectId });
    return serializeMilestone(withActivities.find((m) => m.id === milestone.id) || milestone);
  },

  async updateMilestone(managerId, milestoneId, payload) {
    const existing = await repo.findMilestoneById(milestoneId, managerId);
    if (!existing) throw httpError(404, "Milestone not found or does not belong to you.");

    const data = {};
    if (payload.milestoneName !== undefined) {
      if (!payload.milestoneName.trim()) throw httpError(400, "Milestone name cannot be empty.");
      data.milestoneName = payload.milestoneName.trim();
    }
    if (payload.description !== undefined) data.description = payload.description || null;
    if (payload.completionCriteria !== undefined) {
      data.completionCriteria = payload.completionCriteria || null;
    }
    if (payload.assignedEngineerId !== undefined) {
      data.assignedEngineerId = payload.assignedEngineerId || null;
    }

    const plannedStart = parseOptionalDate(payload.plannedStartDate, "plannedStartDate");
    if (plannedStart !== undefined) data.plannedStartDate = plannedStart;

    const due = parseOptionalDate(payload.dueDate, "dueDate");
    if (due !== undefined) {
      if (!due) throw httpError(400, "Target completion date is required.");
      data.dueDate = due;
    }

    const nextStart = data.plannedStartDate !== undefined ? data.plannedStartDate : existing.plannedStartDate;
    const nextDue = data.dueDate !== undefined ? data.dueDate : existing.dueDate;
    if (nextStart && nextDue && nextStart.getTime() > nextDue.getTime()) {
      throw httpError(400, "Planned start date cannot be after the target completion date.");
    }

    await repo.updateMilestoneRecord(milestoneId, data);
    const milestones = await repo.findMilestones(managerId, { projectId: existing.projectId });
    const updated = milestones.find((m) => m.id === milestoneId);

    const engineerChanged =
      data.assignedEngineerId !== undefined &&
      data.assignedEngineerId !== existing.assignedEngineerId;
    const scheduleChanged = data.dueDate !== undefined || data.plannedStartDate !== undefined;
    if (updated?.assignedEngineerId && (engineerChanged || scheduleChanged)) {
      await notifyUsers([updated.assignedEngineerId], {
        title: engineerChanged ? "Milestone assigned" : "Milestone schedule updated",
        message: `${updated.milestoneName} (${existing.project.projectName}) ${
          engineerChanged ? "was assigned to you" : "has updated dates"
        }.`,
        type: "INFO",
        category: "SCHEDULE",
        link: "/site-engineer/projects",
      });
    }

    return serializeMilestone(updated);
  },

  async deleteMilestone(managerId, milestoneId) {
    const existing = await repo.findMilestoneById(milestoneId, managerId);
    if (!existing) throw httpError(404, "Milestone not found or does not belong to you.");

    const activityCount = await prisma.activity.count({
      where: { milestoneId, status: { not: "CANCELLED" } },
    });
    if (activityCount > 0) {
      throw httpError(
        409,
        `This milestone still has ${activityCount} active activities. Delete or move them before deleting the milestone.`
      );
    }

    await prisma.milestone.delete({ where: { id: milestoneId } });

    if (existing.assignedEngineerId) {
      await notifyUsers([existing.assignedEngineerId], {
        title: "Milestone deleted",
        message: `${existing.milestoneName} (${existing.project.projectName}) was deleted by the Project Manager.`,
        type: "WARNING",
        category: "SCHEDULE",
        link: "/site-engineer/projects",
      });
    }

    return { id: milestoneId };
  },

  async getActivities(managerId, query) {
    // Sync any legacy 100% activities that are not yet marked COMPLETED
    await prisma.activity.updateMany({
      where: {
        progressPercent: { gte: 100 },
        status: { notIn: ["COMPLETED", "CANCELLED"] },
        project: managerId ? { projectManagerId: managerId } : undefined,
      },
      data: { status: "COMPLETED", completedAt: new Date() },
    });

    const activities = await repo.findActivities(managerId, query);
    const openCounts = await clarificationRepository.countOpenByActivityIds(
      activities.map((a) => a.id)
    );
    return activities.map((a) => ({
      ...serializeActivity(a),
      pendingClarificationsCount: openCounts.get(a.id) ?? 0,
    }));
  },

  async getActivityById(managerId, activityId) {
    const [activity, clarifications] = await Promise.all([
      repo.findActivityById(activityId, managerId),
      clarificationRepository.listForActivity(activityId),
    ]);
    if (!activity) throw httpError(404, "Activity not found.");
    return {
      ...serializeActivity(activity),
      clarifications,
      pendingClarificationsCount: clarifications.filter((c) => c.status === "OPEN").length,
    };
  },

  async getAssignees(managerId, query) {
    const projectId = query.projectId || "";
    const projects = await repo.getManagerProjects(managerId);

    let engineers = [];
    if (projectId) {
      const scoped = await repo.findProjectSiteEngineers(projectId, managerId);
      if (!scoped) throw httpError(404, "Project not found or not assigned to you.");
      engineers = scoped;
    } else {
      engineers = await repo.findManagerSiteEngineers(managerId);
    }

    return { engineers, projects, projectId: projectId || null };
  },

  async createActivity(managerId, payload) {
    const saveAsDraft = Boolean(payload.saveAsDraft);
    if (!payload.projectId) throw httpError(400, "projectId is required.");
    if (!payload.milestoneId) throw httpError(400, "A milestone is required for every activity.");
    if (!payload.title || !payload.title.trim()) throw httpError(400, "Activity title is required.");

    const project = await repo.findProject(payload.projectId, managerId);
    if (!project) throw httpError(404, "Project not found or not assigned to you.");

    const milestone = await repo.findMilestoneById(payload.milestoneId, managerId);
    if (!milestone || milestone.projectId !== payload.projectId) {
      throw httpError(400, "Milestone does not belong to the selected project.");
    }

    const normalizedTitle = payload.title.trim();
    const existingTitle = await repo.findActivityByTitleInProject(payload.projectId, normalizedTitle);
    if (existingTitle) {
      throw httpError(409, `An activity named "${existingTitle.title}" already exists in this project.`);
    }

    const priority = (payload.priority || "MEDIUM").toUpperCase();
    if (!ACTIVITY_PRIORITIES.includes(priority)) throw httpError(400, "Invalid activity priority.");

    const isMeasurable = payload.isMeasurable === true;
    let plannedQuantity = null;
    let quantityUnit = null;
    if (isMeasurable) {
      plannedQuantity = Number(payload.plannedQuantity);
      if (!Number.isFinite(plannedQuantity) || plannedQuantity <= 0) {
        throw httpError(400, "Planned quantity must be greater than zero for measurable activities.");
      }
      quantityUnit = (payload.quantityUnit || "").trim() || null;
      if (!quantityUnit) throw httpError(400, "Quantity unit is required for measurable activities.");
    }

    const plannedStart = parseOptionalDate(payload.plannedStartDate, "plannedStartDate");
    const plannedEnd = parseOptionalDate(payload.plannedEndDate, "plannedEndDate");
    if (plannedStart && plannedEnd && plannedStart.getTime() > plannedEnd.getTime()) {
      throw httpError(400, "Planned start date cannot be after the planned end date.");
    }

    const { assigneeIds, leadAssigneeId } = normalizeAssigneePayload(payload, { required: !saveAsDraft });
    if (!saveAsDraft) await assertSiteEngineers(assigneeIds, payload.projectId, managerId);

    const activityId = randomUUID();
    const dependencyIds = await validateDependencies({
      activityId,
      projectId: payload.projectId,
      dependencyIds: payload.dependencyIds,
    });

    const materialAllocations = [];
    const seenMaterials = new Set();
    for (const entry of Array.isArray(payload.materialAllocations) ? payload.materialAllocations : []) {
      const materialId = entry?.materialId;
      const quantity = Number(entry?.quantity);
      if (!materialId) throw httpError(400, "Each activity material must come from the project plan.");
      if (seenMaterials.has(materialId)) {
        throw httpError(400, "Each material can only be added once per activity.");
      }
      if (!Number.isFinite(quantity) || quantity <= 0) {
        throw httpError(400, "Activity material quantities must be greater than zero.");
      }

      const planItem = await pmMaterialManagementRepository.findActivePlanItemByMaterial(
        payload.projectId,
        materialId
      );
      if (!planItem) throw httpError(400, "Material is not in this project's material plan.");

      const totals = await pmMaterialManagementRepository.sumAllocatedForMaterial(
        payload.projectId,
        materialId
      );
      const committed = Number(totals.allocated || 0) + Number(totals.approved || 0);
      if (committed + quantity > Number(planItem.plannedQuantity)) {
        throw httpError(
          400,
          `Allocating ${quantity} ${planItem.unit} of "${planItem.name}" exceeds the ${Number(
            planItem.plannedQuantity
          )} ${planItem.unit} planned. Revise the plan first.`
        );
      }

      seenMaterials.add(materialId);
      materialAllocations.push({ materialId, quantity, name: planItem.name, unit: planItem.unit });
    }

    const requiredMaterialsText = materialAllocations.length
      ? materialAllocations.map((entry) => `${entry.name} — ${entry.quantity} ${entry.unit}`).join("; ")
      : payload.requiredMaterials || null;

    const requiredEquipmentText =
      (await buildResourceRequirement({
        projectId: payload.projectId,
        entries: payload.equipmentAllocations,
        field: "requiredEquipment",
        repo: pmEquipmentRepository,
        quantityKey: "plannedQuantity",
        nameKey: "name",
        unit: "units",
        label: "equipment",
      })) || (payload.requiredEquipment ? String(payload.requiredEquipment).trim() || null : null);

    const requiredWorkforceText =
      (await buildResourceRequirement({
        projectId: payload.projectId,
        entries: payload.workforceAllocations,
        field: "requiredWorkforce",
        repo: pmWorkforceRepository,
        quantityKey: "plannedWorkers",
        nameKey: "trade",
        unit: "workers",
        label: "workforce",
      })) || (payload.requiredWorkforce ? String(payload.requiredWorkforce).trim() || null : null);

    await prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`activity:${payload.projectId}:${normalizedTitle.toLowerCase()}`}))`;
        const duplicateInTx = await repo.findActivityByTitleInProject(payload.projectId, normalizedTitle, null, tx);
        if (duplicateInTx) {
          throw httpError(409, `An activity named "${duplicateInTx.title}" already exists in this project.`);
        }

        await repo.createActivityRecord(
          {
            id: activityId,
            projectId: payload.projectId,
            milestoneId: payload.milestoneId,
            title: normalizedTitle,
            description: payload.description || null,
            priority,
            status: saveAsDraft ? "DRAFT" : "PENDING_ACCEPTANCE",
            plannedStartDate: plannedStart ?? null,
            plannedEndDate: plannedEnd ?? null,
            plannedQuantity,
            quantityUnit,
            isMeasurable,
            completionCriteria: payload.completionCriteria || null,
            requiredMaterials: requiredMaterialsText,
            requiredEquipment: requiredEquipmentText,
            requiredWorkforce: requiredWorkforceText,
            leadAssigneeId: leadAssigneeId || null,
            createdById: managerId || null,
          },
          tx
        );

        const followUps = [
          repo.createEvent(
            {
              activityId,
              actorId: managerId || null,
              eventType: saveAsDraft ? "DRAFT_CREATED" : "PUBLISHED",
              message: saveAsDraft
                ? "Activity saved as draft."
                : "Activity published and assigned to Site Engineers.",
            },
            tx
          ),
        ];
        if (assigneeIds.length) {
          followUps.push(repo.createAssignees(activityId, assigneeIds, leadAssigneeId, managerId, tx));
        }
        if (dependencyIds.length) {
          followUps.push(repo.replaceDependencies(activityId, dependencyIds, tx));
        }
        for (const entry of materialAllocations) {
          followUps.push(
            pmMaterialManagementRepository.upsertAllocation(
              {
                projectId: payload.projectId,
                activityId,
                materialId: entry.materialId,
                plannedQuantity: entry.quantity,
                createdById: managerId,
              },
              tx
            )
          );
        }
        await Promise.all(followUps);
      },
      { maxWait: 10000, timeout: 25000 }
    );

    if (!saveAsDraft) {
      await notifyUsers(assigneeIds, {
        title: "New activity assigned",
        message: `${payload.title.trim()} (${project.projectName}) is ready for your acceptance.`,
        type: "INFO",
        category: "SCHEDULE",
        link: "/site-engineer/activities",
      });
    }

    return this.getActivityById(managerId, activityId);
  },

  async updateActivity(managerId, activityId, payload) {
    const activity = await repo.findActivityById(activityId, managerId);
    if (!activity) throw httpError(404, "Activity not found.");
    if (["COMPLETED", "CANCELLED"].includes(activity.status)) {
      throw httpError(409, "Completed or cancelled activities cannot be edited.");
    }

    const data = {};
    if (payload.title !== undefined) {
      if (!payload.title.trim()) throw httpError(400, "Activity title cannot be empty.");
      const normalizedTitle = payload.title.trim();
      if (normalizedTitle.toLowerCase() !== String(activity.title || "").trim().toLowerCase()) {
        const duplicateTitle = await repo.findActivityByTitleInProject(
          activity.projectId,
          normalizedTitle,
          activityId
        );
        if (duplicateTitle) {
          throw httpError(409, `An activity named "${duplicateTitle.title}" already exists in this project.`);
        }
      }
      data.title = normalizedTitle;
    }
    if (payload.description !== undefined) data.description = payload.description || null;
    if (payload.priority !== undefined) {
      const priority = String(payload.priority).toUpperCase();
      if (!ACTIVITY_PRIORITIES.includes(priority)) throw httpError(400, "Invalid activity priority.");
      data.priority = priority;
    }
    if (payload.completionCriteria !== undefined) data.completionCriteria = payload.completionCriteria || null;
    if (payload.requiredMaterials !== undefined) data.requiredMaterials = payload.requiredMaterials || null;
    if (payload.requiredEquipment !== undefined) data.requiredEquipment = payload.requiredEquipment || null;
    if (payload.requiredWorkforce !== undefined) data.requiredWorkforce = payload.requiredWorkforce || null;

    const plannedStart = parseOptionalDate(payload.plannedStartDate, "plannedStartDate");
    if (plannedStart !== undefined) data.plannedStartDate = plannedStart;
    const plannedEnd = parseOptionalDate(payload.plannedEndDate, "plannedEndDate");
    if (plannedEnd !== undefined) data.plannedEndDate = plannedEnd;

    if (payload.milestoneId !== undefined && payload.milestoneId !== activity.milestoneId) {
      const milestone = await repo.findMilestoneById(payload.milestoneId, managerId);
      if (!milestone || milestone.projectId !== activity.projectId) {
        throw httpError(400, "Milestone does not belong to this activity's project.");
      }
      data.milestoneId = payload.milestoneId;
    }

    if (payload.isMeasurable !== undefined) {
      if (activity.workLogs?.some((log) => log.status === "APPROVED")) {
        throw httpError(409, "Measurement mode cannot change after work has been approved.");
      }
      data.isMeasurable = Boolean(payload.isMeasurable);
    }

    const nextMeasurable = data.isMeasurable !== undefined ? data.isMeasurable : activity.isMeasurable;
    if (payload.plannedQuantity !== undefined || payload.quantityUnit !== undefined || data.isMeasurable !== undefined) {
      if (nextMeasurable) {
        const approved = await repo.aggregateApproved(activityId);
        const approvedQty = Number(approved._sum?.quantityCompleted || 0);
        const qty = payload.plannedQuantity !== undefined ? Number(payload.plannedQuantity) : Number(activity.plannedQuantity);
        if (!Number.isFinite(qty) || qty <= 0) throw httpError(400, "Planned quantity must be greater than zero.");
        if (qty < approvedQty) {
          throw httpError(409, `Planned quantity cannot be lower than approved work (${approvedQty}).`);
        }
        data.plannedQuantity = qty;
        const unit = payload.quantityUnit !== undefined ? String(payload.quantityUnit).trim() : activity.quantityUnit;
        if (!unit) throw httpError(400, "Quantity unit is required for measurable activities.");
        data.quantityUnit = unit;
      } else {
        data.plannedQuantity = null;
        data.quantityUnit = null;
      }
    }

    if (payload.assigneeIds !== undefined || payload.leadAssigneeId !== undefined) {
      const currentActive = (activity.assignees || []).filter((a) => a.isActive).map((a) => a.siteEngineerId);
      let assigneeIds = payload.assigneeIds !== undefined ? payload.assigneeIds : currentActive;
      let leadAssigneeId = payload.leadAssigneeId !== undefined ? payload.leadAssigneeId : activity.leadAssigneeId;
      ({ assigneeIds, leadAssigneeId } = normalizeAssigneePayload(
        { assigneeIds, leadAssigneeId },
        { required: true }
      ));
      await assertSiteEngineers(assigneeIds, activity.projectId, managerId);

      const newlyAdded = await prisma.$transaction((tx) =>
        syncAssignees(tx, activityId, assigneeIds, leadAssigneeId, managerId)
      );
      if (newlyAdded.length) {
        await notifyUsers(newlyAdded, {
          title: "Activity assignment updated",
          message: `${activity.title} (${activity.project?.projectName || "project"}) was assigned to you.`,
          type: "INFO",
          category: "SCHEDULE",
          link: "/site-engineer/activities",
        });
      }
    }

    if (payload.dependencyIds !== undefined) {
      if (!["DRAFT", "PENDING_ACCEPTANCE", "ACCEPTED"].includes(activity.status)) {
        throw httpError(409, "Dependencies are locked once an activity has started.");
      }
      const dependencyIds = await validateDependencies({
        activityId,
        projectId: activity.projectId,
        dependencyIds: payload.dependencyIds,
      });
      await repo.replaceDependencies(activityId, dependencyIds);
    }

    if (payload.status === "PENDING_ACCEPTANCE" && activity.status === "DRAFT") {
      if (!activity.assignees?.length && payload.assigneeIds === undefined) {
        throw httpError(400, "Assign at least one Site Engineer before publishing.");
      }
      data.status = "PENDING_ACCEPTANCE";
    }

    if (Object.keys(data).length) {
      await repo.updateActivityRecord(activityId, data);
      await recomputeActivity(prisma, activityId);
      await repo.createEvent({
        activityId,
        actorId: managerId || null,
        eventType: "UPDATED",
        message: `Activity updated: ${Object.keys(data).join(", ")}.`,
      });
    }

    return this.getActivityById(managerId, activityId);
  },

  async cancelActivity(managerId, activityId, reason) {
    const activity = await repo.findActivityById(activityId, managerId);
    if (!activity) throw httpError(404, "Activity not found.");
    if (activity.status === "COMPLETED") throw httpError(409, "Completed activities cannot be cancelled.");
    if (activity.status === "CANCELLED") return serializeActivity(activity);
    if (!reason || !String(reason).trim()) throw httpError(400, "A cancellation reason is required.");

    await prisma.$transaction(async (tx) => {
      await repo.updateActivityRecord(
        activityId,
        { status: "CANCELLED", cancelledReason: String(reason).trim(), completedAt: null },
        tx
      );
      await recomputeMilestone(tx, activity.milestoneId);
      await repo.createEvent(
        {
          activityId,
          actorId: managerId || null,
          eventType: "CANCELLED",
          message: `Activity cancelled: ${String(reason).trim()}`,
        },
        tx
      );
    });

    return this.getActivityById(managerId, activityId);
  },

  async deleteActivity(managerId, activityId) {
    const activity = await repo.findActivityById(activityId, managerId);
    if (!activity) throw httpError(404, "Activity not found.");

    if (activity.status === "COMPLETED") {
      throw httpError(409, "Completed activities cannot be deleted.");
    }

    const dependents = activity.dependents || [];
    if (dependents.length > 0) {
      const names = dependents
        .slice(0, 3)
        .map((dependency) => dependency.activity?.title)
        .filter(Boolean)
        .join(", ");
      throw httpError(
        409,
        `This activity is a prerequisite for ${dependents.length} other ${
          dependents.length === 1 ? "activity" : "activities"
        }${names ? ` (${names})` : ""}. Remove those dependencies first.`
      );
    }

    const approvedLogs = (activity.workLogs || []).filter((log) => log.status === "APPROVED");
    if (approvedLogs.length > 0) {
      throw httpError(
        409,
        `This activity has ${approvedLogs.length} approved work ${
          approvedLogs.length === 1 ? "log" : "logs"
        }. Approved work cannot be deleted.`
      );
    }

    const materialUses = await pmMaterialManagementRepository.countActivityMaterialConsumption(activityId);
    if (materialUses > 0) {
      throw httpError(409, "This activity has recorded material usage and cannot be deleted.");
    }

    const assigneeIds = (activity.assignees || [])
      .filter((assignee) => assignee.isActive)
      .map((assignee) => assignee.siteEngineerId);

    await prisma.$transaction(async (tx) => {
      await pmMaterialManagementRepository.deleteAllocationsForActivity(activityId, tx);
      await repo.deleteActivityRecord(activityId, tx);
      await recomputeMilestone(tx, activity.milestoneId);
    });

    await notifyUsers(assigneeIds, {
      title: "Activity deleted",
      message: `${activity.title} (${activity.project?.projectName || "project"}) was deleted by the Project Manager.`,
      type: "WARNING",
      category: "SCHEDULE",
      link: "/site-engineer/activities",
    });

    return { id: activityId };
  },

  async reviewWorkLog(managerId, logId, payload) {
    const decision = String(payload?.decision || "").toUpperCase();
    if (!["APPROVED", "RETURNED"].includes(decision)) {
      throw httpError(400, "decision must be APPROVED or RETURNED.");
    }
    const rawNotes = payload?.reviewNotes ?? payload?.reason ?? payload?.correctionReason;
    const notes = rawNotes !== undefined && rawNotes !== null ? String(rawNotes).trim() : "";
    if (decision === "RETURNED" && !notes) {
      throw httpError(400, "A correction reason is required when returning a work log.");
    }

    const log = await repo.findWorkLogById(logId, managerId);
    if (!log) throw httpError(404, "Work log not found.");
    if (log.status === "DRAFT") throw httpError(404, "Work log not found.");
    if (log.status !== "PENDING_REVIEW") {
      throw httpError(
        409,
        log.status === "APPROVED"
          ? "This work log has already been approved."
          : "Only submitted work logs can be reviewed."
      );
    }

    let updatedProgress = null;
    await prisma.$transaction(async (tx) => {
      await repo.updateWorkLogRecord(
        logId,
        {
          status: decision,
          reviewNotes: notes || null,
          reviewedById: managerId || null,
          reviewedAt: new Date(),
        },
        tx
      );

      await reportHistoryRepository.create(
        {
          reportType: "DAILY",
          reportId: logId,
          action: decision,
          notes: notes || null,
          actorId: managerId || null,
        },
        tx
      );

      if (decision === "APPROVED") {
        const result = await recomputeActivity(tx, log.activityId);
        updatedProgress = result?.progressPercent ?? null;
        await recomputeMilestone(tx, log.activity.milestoneId);
      }

      await repo.createEvent(
        {
          activityId: log.activityId,
          actorId: managerId || null,
          eventType: decision === "APPROVED" ? "WORK_LOG_APPROVED" : "WORK_LOG_RETURNED",
          message:
            decision === "APPROVED"
              ? `Work log for ${formatDateOnly(log.workDate)} approved.`
              : `Work log for ${formatDateOnly(log.workDate)} returned for correction.`,
          metadata: { logId },
        },
        tx
      );
    });

    await notifyUsers([log.siteEngineerId], {
      title: decision === "APPROVED" ? "Work log approved" : "Work log returned",
      message:
        decision === "APPROVED"
          ? `${log.activity.title}: your work log for ${formatDateOnly(log.workDate)} was approved.`
          : `${log.activity.title}: your work log was returned. ${notes}`.trim(),
      type: decision === "APPROVED" ? "SUCCESS" : "WARNING",
      category: "SCHEDULE",
      link: "/site-engineer/site-diary",
    });

    const [serialized] = await attachWorkLogHistory([
      {
        ...log,
        status: decision,
        reviewNotes: notes || null,
        reviewedById: managerId || null,
        reviewedBy: null,
        reviewedAt: new Date(),
      },
    ]);

    return {
      log: serialized,
      activityProgress: updatedProgress,
    };
  },

  async verifyCompletion(managerId, activityId, payload) {
    const activity = await repo.findActivityById(activityId, managerId);
    if (!activity) throw httpError(404, "Activity not found.");
    if (activity.status !== "SUBMITTED_FOR_REVIEW") {
      throw httpError(409, "Only activities submitted for review can be verified.");
    }

    let finalProgress = 0;
    await prisma.$transaction(async (tx) => {
      const pending = await repo.countPendingLogs(activityId, tx);
      if (pending > 0) {
        throw httpError(409, "Approve or return all pending work logs before verifying completion.");
      }
      const computed = await recomputeActivity(tx, activityId);
      finalProgress = computed?.progressPercent ?? 0;
      if (finalProgress < 100) {
        throw httpError(409, `Verified progress is ${finalProgress}%. Completion requires 100%.`);
      }

      await repo.updateActivityRecord(
        activityId,
        {
          status: "COMPLETED",
          progressPercent: 100,
          completedAt: new Date(),
          verifiedById: managerId || null,
          verifiedAt: new Date(),
          reviewNotes: payload?.reviewNotes || null,
        },
        tx
      );
      await activateReadyDependents(tx, activityId);
      await recomputeMilestone(tx, activity.milestoneId);
      await repo.createEvent(
        {
          activityId,
          actorId: managerId || null,
          eventType: "COMPLETION_VERIFIED",
          message: "Project Manager verified completion.",
        },
        tx
      );
    });

    await notifyUsers(
      (activity.assignees || []).map((a) => a.siteEngineerId),
      {
        title: "Activity completed",
        message: `${activity.title} was verified as complete by the Project Manager.`,
        type: "SUCCESS",
        category: "SCHEDULE",
        link: "/site-engineer/activities",
      }
    );

    return this.getActivityById(managerId, activityId);
  },

  async respondClarification(managerId, activityId, payload) {
    const responseText = String(payload?.response || "").trim();
    if (!responseText) {
      throw httpError(400, "A clarification response is required.");
    }
    const activity = await repo.findActivityById(activityId, managerId);
    if (!activity) throw httpError(404, "Activity not found.");

    const managerUser = managerId
      ? await prisma.user.findUnique({ where: { id: managerId }, select: { fullName: true } })
      : null;

    if (payload?.clarificationId) {
      const clarification = await clarificationRepository.findById(payload.clarificationId, activityId);
      if (!clarification) throw httpError(404, "Clarification request not found for this activity.");

      await clarificationRepository.respond({
        clarificationId: clarification.id,
        managerId,
        managerName: managerUser?.fullName || "Project Manager",
        response: responseText,
      });
      await repo.createEvent({
        activityId,
        actorId: managerId || null,
        eventType: "CLARIFICATION_RESPONDED",
        message: `Project Manager replied to clarification (${clarification.topic}).`,
      });
      await notifyUsers([clarification.engineerId], {
        title: `Clarification answered (${clarification.topic})`,
        message: `${activity.title}: ${responseText}`,
        type: "INFO",
        category: "SCHEDULE",
        link: `/site-engineer/activities?activityId=${activityId}`,
      });

      return this.getActivityById(managerId, activityId);
    }

    const assignee = (activity.assignees || []).find(
      (a) => a.siteEngineerId === payload.siteEngineerId
    );
    if (!assignee) throw httpError(404, "Assigned Site Engineer not found.");

    await repo.updateAssignee(assignee.id, {
      clarificationResponse: responseText,
      clarificationRespondedAt: new Date(),
    });
    await repo.createEvent({
      activityId,
      actorId: managerId || null,
      eventType: "CLARIFICATION_RESPONDED",
      message: "Project Manager responded to a clarification request.",
    });
    await notifyUsers([assignee.siteEngineerId], {
      title: "Clarification response",
      message: `${activity.title}: the Project Manager responded to your question.`,
      type: "INFO",
      category: "SCHEDULE",
      link: `/site-engineer/activities?activityId=${activityId}`,
    });

    return this.getActivityById(managerId, activityId);
  },

  async getWorkLogs(managerId, query) {
    const logs = await repo.findWorkLogs(managerId, {
      projectId: query.projectId,
      activityId: query.activityId,
      engineerId: query.engineerId,
      status: normalizeWorkLogStatusFilter(query.status),
      search: query.search,
      from: parseOptionalDate(query.from, "from") || undefined,
      to: parseOptionalDate(query.to, "to") || undefined,
    });
    return attachWorkLogHistory(logs);
  },

  async getWorkReports(managerId, query) {
    const periodType = String(query.periodType || "DAILY").toUpperCase();
    if (!["DAILY", "WEEKLY", "MONTHLY"].includes(periodType)) {
      throw httpError(400, "periodType must be DAILY, WEEKLY or MONTHLY.");
    }

    let rangeFrom = parseOptionalDate(query.from, "from") || null;
    let rangeTo = parseOptionalDate(query.to, "to") || null;
    if (!rangeFrom && !rangeTo) {
      const bounds = periodBounds(periodType, query.date);
      rangeFrom = bounds.periodStart;
      rangeTo = bounds.periodEnd;
    }
    if (rangeFrom && rangeTo && rangeFrom.getTime() > rangeTo.getTime()) {
      throw httpError(400, "from date cannot be after to date.");
    }

    const logs = await repo.findLogsForReports(managerId, {
      projectId: query.projectId,
      from: rangeFrom,
      to: rangeTo,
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
        engineer: log.siteEngineer,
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
      const projectIds = [...new Set(reports.map((r) => r.project.id))];
      const notes = await repo.findPeriodNotes(projectIds, {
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
            engineer: note.siteEngineer,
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
};

export default pmActivityService;
