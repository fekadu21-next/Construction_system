import { seMaterialRequestRepository as repo } from "../../../../repositories/site-engineer/index.js";
import { verifySEProjectAccess } from "../../../../utils/projectAuth.js";
import { badRequest, notFound } from "../../../shared/httpError.js";
import {
  MR_STATUS as S,
  SE_EDITABLE_STATUSES,
  SE_CANCELLABLE_STATUSES,
} from "../../../shared/materialRequests/constants.js";
import {
  buildHistoryEntry,
  appendHistory,
  buildItemsSummary,
  calcTotalCost,
  generateRequestNumber,
  normalizeMaterialRequestInput,
  parsePagination,
  trimOrNull,
} from "../../../shared/materialRequests/helpers.js";
import { materialRequestNotifications as notify } from "../../../shared/materialRequests/notifications.js";

/**
 * Builds the writable columns for both create and update.
 * `existing` supplies fallbacks, so a field the client did not send keeps its old value.
 */
function buildRequestFields(input, existing = {}) {
  const { items } = input;
  const hasItems = items.length > 0;
  const computedTotal = hasItems ? calcTotalCost(items) : 0;
  const optional = (incoming, current) => (incoming !== undefined ? incoming || null : current ?? null);

  return {
    requestedMaterials: hasItems ? buildItemsSummary(items) : existing.requestedMaterials ?? "",
    totalEstimatedCost:
      computedTotal > 0 ? computedTotal : input.totalEstimatedCost ?? existing.totalEstimatedCost ?? null,
    urgency: input.urgency ?? existing.urgency ?? "NORMAL",
    category: input.category ?? items[0]?.category ?? existing.category ?? null,
    requiredDate: input.requiredDate ? new Date(input.requiredDate) : existing.requiredDate ?? null,
    activityId: optional(input.activityId, existing.activityId),
    milestoneId: optional(input.milestoneId, existing.milestoneId),
    justification:
      input.justification !== undefined ? trimOrNull(input.justification) : existing.justification ?? null,
    deliveryLocation:
      input.deliveryLocation !== undefined ? trimOrNull(input.deliveryLocation) : existing.deliveryLocation ?? null,
    attachments: Array.isArray(input.attachments) ? input.attachments : existing.attachments ?? [],
  };
}

export const seMaterialRequestService = {
  async getMaterialRequests(engineerId, query = {}) {
    const { page, limit, skip } = parsePagination(query.page, query.limit);
    const { requests, total } = await repo.findRequests(engineerId, {
      projectId: query.projectId,
      status: query.status,
      urgency: query.urgency,
      skip,
      take: limit,
    });
    return { requests, total, page, limit, totalPages: Math.ceil(total / limit) };
  },

  async getMaterialRequestById(requestId, engineerId) {
    const request = await repo.findById(requestId, engineerId);
    if (!request) throw notFound("Material request not found or you are not authorized to view it.");
    return request;
  },

  async submitMaterialRequest(engineerId, body) {
    const input = normalizeMaterialRequestInput(body);

    // Must be assigned to the project, and the project must not be closed
    const project = await verifySEProjectAccess(input.projectId, engineerId, { requireWritable: true });

    const status = input.isDraft ? S.DRAFT : S.PENDING;
    const fields = buildRequestFields(input);
    const requestNumber = generateRequestNumber();

    const created = await repo.create(
      {
        requestNumber,
        projectId: project.id,
        requestedById: engineerId,
        status,
        ...fields,
        approvalHistory: [
          buildHistoryEntry({
            action: input.isDraft ? "DRAFT" : "SUBMITTED",
            actorName: "Site Engineer",
            actorId: engineerId,
            notes: input.isDraft ? "Saved as draft" : "Requisition submitted for Project Manager approval",
          }),
        ],
      },
      input.items
    );

    if (!input.isDraft) {
      await notify.toProjectManager({
        projectManagerId: project.projectManagerId,
        projectName: project.projectName,
        requestNumber,
        summary: fields.requestedMaterials,
      });
    }

    return created;
  },

  async updateMaterialRequest(requestId, engineerId, body) {
    const existing = await repo.findById(requestId, engineerId);
    if (!existing) throw notFound("Material request not found or you are not authorized to edit it.");

    if (!SE_EDITABLE_STATUSES.includes(existing.status)) {
      throw badRequest(
        `Cannot edit request with status ${existing.status}. Only ${SE_EDITABLE_STATUSES.join(", ")} can be updated.`
      );
    }

    await verifySEProjectAccess(existing.projectId, engineerId, { requireWritable: true });

    const input = normalizeMaterialRequestInput(body);
    const newStatus = input.isDraft ? S.DRAFT : S.PENDING;

    // A request sent to the PM must contain at least one item
    if (newStatus === S.PENDING && input.items.length === 0 && (existing.items?.length ?? 0) === 0) {
      throw badRequest("Add at least one material item before submitting the request.");
    }

    const action = input.isDraft ? "DRAFT_UPDATED" : existing.status === S.DRAFT ? "SUBMITTED" : "RESUBMITTED";
    const fields = buildRequestFields(input, existing);

    const updated = await repo.update({
      requestId,
      engineerId,
      allowedFrom: SE_EDITABLE_STATUSES,
      items: input.items,
      data: {
        ...fields,
        status: newStatus,
        approvalHistory: appendHistory(
          existing.approvalHistory,
          buildHistoryEntry({
            action,
            actorName: "Site Engineer",
            actorId: engineerId,
            notes: input.isDraft
              ? "Draft updated by Site Engineer"
              : action === "SUBMITTED"
                ? "Requisition submitted for Project Manager approval"
                : "Requisition updated and resubmitted for PM review",
          })
        ),
      },
    });

    if (newStatus === S.PENDING) {
      await notify.toProjectManager({
        projectManagerId: existing.project?.projectManagerId,
        projectName: existing.project?.projectName,
        requestNumber: existing.requestNumber,
        summary: fields.requestedMaterials,
        resubmitted: action === "RESUBMITTED",
      });
    }

    return updated;
  },

  async cancelMaterialRequest(requestId, engineerId, body = {}) {
    const existing = await repo.findById(requestId, engineerId);
    if (!existing) throw notFound("Material request not found or you are not authorized to cancel it.");

    if (!SE_CANCELLABLE_STATUSES.includes(existing.status)) {
      throw badRequest(
        `Cannot cancel request with status ${existing.status}. Only ${SE_CANCELLABLE_STATUSES.join(", ")} requests can be cancelled.`
      );
    }

    return repo.cancel({
      requestId,
      engineerId,
      allowedFrom: SE_CANCELLABLE_STATUSES,
      reason: body?.reason || "Cancelled by Site Engineer",
    });
  },
};