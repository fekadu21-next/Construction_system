import { pmMaterialRequestRepository as repo } from "../../../../repositories/project-manager/index.js";
import { verifyPMProjectAccess, getPMProjectWhere } from "../../../../utils/projectAuth.js";
import { badRequest, notFound, unauthorized } from "../../../shared/httpError.js";
import { MR_STATUS as S, PM_REVIEWABLE_STATUSES, FORWARDED_DECISIONS } from "../../../shared/materialRequests/constants.js";
import { buildHistoryEntry, parsePagination } from "../../../shared/materialRequests/helpers.js";
import { materialRequestNotifications as notify } from "../../../shared/materialRequests/notifications.js";
import { buildKpis, buildMaterialDistribution, buildRecentActivity } from "./materialRequestInsights.js";

const DECISION_RULES = {
  [S.APPROVED]: {
    from: PM_REVIEWABLE_STATUSES,
    verb: "approved",
    defaultNotes: "Approved by Project Manager",
  },
  [S.PARTIALLY_APPROVED]: {
    from: PM_REVIEWABLE_STATUSES,
    verb: "partially approved",
    defaultNotes: "Partially approved by Project Manager",
  },
  [S.CHANGES_REQUESTED]: {
    from: [S.PENDING],
    verb: "sent back for changes",
    requiredNotesMessage: "Notes explaining requested changes are required.",
  },
  [S.REJECTED]: {
    from: PM_REVIEWABLE_STATUSES,
    verb: "rejected",
    requiredNotesMessage: "Rejection reason is required before rejecting a request.",
  },
};

/** Pure: decides the approved quantity of every item for a given decision. */
function resolveApprovedQuantities(decision, items, approvedItems) {
  if (decision === S.CHANGES_REQUESTED) return [];

  return items.map((item) => {
    const requested = Number(item.quantity);
    let approved = requested;

    if (decision === S.REJECTED) {
      approved = 0;
    } else if (decision === S.PARTIALLY_APPROVED) {
      const match = approvedItems.find((a) => a.id === item.id || a.itemId === item.id);
      const value = Number(match?.approvedQuantity);
      if (match && Number.isFinite(value)) approved = Math.max(0, Math.min(requested, value));
    }
    return { id: item.id, approvedQuantity: approved };
  });
}

async function notifyAfterDecision(updated, decision, notes) {
  await notify.toSiteEngineer({ request: updated, decision, notes });

  if (FORWARDED_DECISIONS.includes(decision)) {
    try {
      const recipients = await repo.findProcurementRecipients();
      await notify.toProcurement({ recipients, request: updated, decision });
    } catch (err) {
      console.warn("[material-request] procurement notification failed:", err.message);
    }
  }
}

async function decide(decision, requestId, actor, { notes = "", approvedItems = [] } = {}) {
  const rule = DECISION_RULES[decision];
  const cleanNotes = String(notes || "").trim();

  // 1. Cheap input checks first (no DB hit)
  if (!requestId) throw badRequest("Request ID is required");
  if (rule.requiredNotesMessage && !cleanNotes) throw badRequest(rule.requiredNotesMessage);
  if (decision === S.PARTIALLY_APPROVED && approvedItems.length === 0) {
    throw badRequest("Approved quantities are required for a partial approval.");
  }

  // 2. Authorization: PM of the project (or GM), project not closed
  const request = await repo.findById(requestId);
  if (!request) throw notFound("Material request not found");
  await verifyPMProjectAccess(request.projectId, actor.userId, actor.role, { requireWritable: true });

  // 3. State rule
  if (!rule.from.includes(request.status)) {
    throw badRequest(`Material request is already ${request.status.toLowerCase()} and cannot be ${rule.verb}.`);
  }

  const quantities = resolveApprovedQuantities(decision, request.items, approvedItems);
  if (decision === S.PARTIALLY_APPROVED && quantities.every((q) => q.approvedQuantity === 0)) {
    throw badRequest("All approved quantities are zero. Reject the request instead.");
  }

  // 4. Build history and persist atomically
  const reviewer = await repo.findUserSummary(actor.userId);
  const reviewerName = reviewer?.fullName || "Project Manager";
  const forwarded = FORWARDED_DECISIONS.includes(decision);
  const storedNotes = cleanNotes || rule.defaultNotes || `Decision: ${decision}`;

  const historyEntries = [
    buildHistoryEntry({
      action: decision,
      actorName: reviewerName,
      actorId: actor.userId,
      notes: storedNotes,
      ...(decision === S.PARTIALLY_APPROVED ? { approvedQuantities: quantities } : {}),
    }),
  ];
  if (forwarded) {
    historyEntries.push(
      buildHistoryEntry({
        action: S.SENT_TO_PROCUREMENT,
        actorName: "System",
        actorId: null,
        notes: "Approved quantities forwarded to Procurement",
      })
    );
  }

  const updated = await repo.recordDecision({
    requestId,
    reviewerId: actor.userId,
    decision,
    allowedFrom: rule.from,
    finalStatus: forwarded ? S.SENT_TO_PROCUREMENT : decision,
    notes: storedNotes,
    quantities,
    historyEntries,
  });

  // 5. After commit
  await notifyAfterDecision(updated, decision, storedNotes);
  return updated;
}

export const pmMaterialRequestService = {
  async getRequests(actor, filters = {}) {
    if (!actor?.userId) throw unauthorized("Project Manager ID is required");

    if (filters.projectId && filters.projectId !== "ALL") {
      await verifyPMProjectAccess(filters.projectId, actor.userId, actor.role);
    }

    const projectWhere = await getPMProjectWhere(actor.userId, actor.role);
    const { page, limit, skip } = parsePagination(filters.page, filters.limit);
    const raw = await repo.listForManager({ projectWhere, filters, skip, take: limit });

    return {
      requests: raw.requests,
      total: raw.total,
      page,
      limit,
      totalPages: Math.ceil(raw.total / limit) || 1,
      kpis: buildKpis(raw.statusCounts),
      materialDistribution: buildMaterialDistribution(raw.textRows),
      recentActivity: buildRecentActivity(raw.recent),
      projects: raw.projects,
      siteEngineers: raw.engineerRows.map((r) => r.requestedBy).filter(Boolean),
    };
  },

  async getRequestById(requestId, actor) {
    if (!requestId) throw badRequest("Request ID is required");
    const request = await repo.findById(requestId);
    if (!request) throw notFound("Material request not found");
    await verifyPMProjectAccess(request.projectId, actor.userId, actor.role);
    return request;
  },

  approveRequest: (requestId, actor, notes) => decide(S.APPROVED, requestId, actor, { notes }),

  partiallyApproveRequest: (requestId, actor, { approvedItems, notes }) =>
    decide(S.PARTIALLY_APPROVED, requestId, actor, { approvedItems, notes }),

  requestChanges: (requestId, actor, notes) => decide(S.CHANGES_REQUESTED, requestId, actor, { notes }),

  rejectRequest: (requestId, actor, notes) => decide(S.REJECTED, requestId, actor, { notes }),
};