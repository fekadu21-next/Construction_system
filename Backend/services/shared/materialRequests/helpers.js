import { randomUUID } from "node:crypto";

export const generateRequestNumber = () =>
  `MR-${new Date().getFullYear()}-${randomUUID().slice(0, 8).toUpperCase()}`;

export function parsePagination(page, limit, { defaultLimit = 10, maxLimit = 100 } = {}) {
  const p = Math.max(1, parseInt(page, 10) || 1);
  const l = Math.max(1, Math.min(maxLimit, parseInt(limit, 10) || defaultLimit));
  return { page: p, limit: l, skip: (p - 1) * l };
}

export const trimOrNull = (value) =>
  typeof value === "string" && value.trim() ? value.trim() : null;

const toNumberOrNull = (value) => {
  const n = Number(value);
  return value !== undefined && value !== null && value !== "" && Number.isFinite(n) ? n : null;
};

/* ---------- History ---------- */

export const buildHistoryEntry = ({ action, actorName, actorId, notes, ...extra }) => ({
  action,
  actorName,
  actorId,
  timestamp: new Date().toISOString(),
  notes,
  ...extra,
});

export const appendHistory = (existing, ...entries) => [
  ...(Array.isArray(existing) ? existing : []),
  ...entries,
];

/* ---------- Items ---------- */

function toItem(it) {
  return {
    itemName: String(it.itemName ?? "").trim(),
    quantity: Number(it.quantity) || 1,
    unit: String(it.unit || "PCS").trim(),
    category: it.category ? String(it.category).trim() : null,
    materialId: it.materialId || null,
    estimatedUnitCost: it.estimatedUnitCost ? Number(it.estimatedUnitCost) : null,
  };
}

function normalizeItems(body) {
  if (Array.isArray(body.items) && body.items.length > 0) return body.items.map(toItem);

  // Legacy single-material payload
  const name = String(body.materialName || body.requestedMaterials || "").trim();
  if (!name) return [];

  const quantity = Number(body.quantity) || 1;
  const totalHint = toNumberOrNull(body.totalEstimatedCost);
  return [
    toItem({
      itemName: name,
      quantity,
      unit: body.unit || "Lot",
      category: body.category,
      materialId: body.materialId,
      estimatedUnitCost: body.estimatedUnitCost || (totalHint ? totalHint / quantity : null),
    }),
  ];
}

export const buildItemsSummary = (items) =>
  items.map((it) => `${it.quantity} ${it.unit} ${it.itemName}`).join(", ");

export const calcTotalCost = (items) =>
  items.reduce((sum, it) => sum + (it.estimatedUnitCost ? it.estimatedUnitCost * it.quantity : 0), 0);

/**
 * Single place that understands every alias the frontend may send
 * (priority/urgency, reason/justification, relatedActivity/activityId...).
 * Fields that were not sent stay `undefined` so updates can keep existing values.
 */
export function normalizeMaterialRequestInput(body = {}) {
  return {
    projectId: body.projectId,
    isDraft: body.isDraft === true || body.status === "DRAFT",
    items: normalizeItems(body),
    totalEstimatedCost: toNumberOrNull(body.totalEstimatedCost),
    urgency: body.urgency ?? body.priority,
    category: body.category,
    requiredDate: body.requiredDate,
    activityId: body.activityId ?? body.relatedActivity,
    milestoneId: body.milestoneId ?? body.relatedMilestone,
    justification: body.justification ?? body.reason,
    deliveryLocation: body.deliveryLocation,
    attachments: body.attachments,
  };
}