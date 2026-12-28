/**
 * Shared equipment request workflow helpers.
 *
 * The database keeps the legacy procurement status values (PM_APPROVED,
 * ALLOCATED, PARTIALLY_ALLOCATED, DELIVERED, CONFIRMED, IN_USE, RETURNED,
 * COMPLETED, ...) so Procurement keeps working. The UI shows one normalized
 * workflow label:
 *   Requested -> Approved / Partially Approved -> Procurement Processing ->
 *   Delivered -> Confirmed -> In Use -> Returned
 */

const num = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const toArray = (value) => (Array.isArray(value) ? value : []);

export function effectiveApprovedQuantity(row = {}) {
  const quantity = Math.max(0, Math.round(num(row.quantity)));
  const approved = Math.max(0, Math.round(num(row.approvedQuantity)));
  if (approved > 0) return Math.min(quantity || approved, approved);
  const status = String(row.status || "").toUpperCase();
  if (
    ["PM_APPROVED", "APPROVED", "ALLOCATED", "PARTIALLY_ALLOCATED", "DELIVERED", "PARTIALLY_RECEIVED", "CONFIRMED", "IN_USE", "RETURNED", "COMPLETED"].includes(
      status
    )
  ) {
    return quantity;
  }
  return 0;
}

export function effectiveDeliveredQuantity(row = {}) {
  const delivered = Math.max(0, Math.round(num(row.deliveredQuantity)));
  if (delivered > 0) return delivered;
  const status = String(row.status || "").toUpperCase();
  if (["DELIVERED", "PARTIALLY_RECEIVED", "CONFIRMED", "IN_USE", "RETURNED"].includes(status)) {
    return effectiveApprovedQuantity(row) || Math.round(num(row.quantity));
  }
  return 0;
}

export function deriveWorkflowStatus(row = {}) {
  const status = String(row.status || "").toUpperCase();
  const quantity = Math.round(num(row.quantity));
  const approved = effectiveApprovedQuantity(row);
  const received = Math.round(num(row.receivedQuantity));

  if (status === "CANCELLED") return "Cancelled";
  if (status === "REJECTED") return "Rejected";
  if (status === "RETURNED") return "Returned";

  if (status === "PENDING" || status === "PENDING_PM" || !status) return "Requested";

  if (status === "PM_APPROVED" || status === "APPROVED") {
    if (approved > 0 && quantity > 0 && approved < quantity) return "Partially Approved";
    return "Approved";
  }

  if (status === "PARTIALLY_ALLOCATED" || status === "ALLOCATED") return "Procurement Processing";

  if (status === "DELIVERED" || status === "PARTIALLY_RECEIVED") {
    if (approved > 0 && received >= approved) return "Confirmed";
    return "Delivered";
  }

  if (status === "CONFIRMED") {
    if (approved > 0 && received > 0 && received < approved) return "Delivered";
    return "Confirmed";
  }

  if (status === "IN_USE") return "In Use";
  if (status === "COMPLETED") return received > 0 ? "In Use" : "Procurement Processing";

  return status
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function historyList(value) {
  return toArray(value);
}

export function mapEquipmentRequestRow(row, extra = {}) {
  if (!row) return row;
  const quantity = Math.max(0, Math.round(num(row.quantity)));
  const approvedQuantity = effectiveApprovedQuantity(row);
  const deliveredQuantity = effectiveDeliveredQuantity(row);
  const receivedQuantity = Math.max(0, Math.round(num(row.receivedQuantity)));
  const workflowStatus = deriveWorkflowStatus(row);
  const history = historyList(row.approvalHistory);
  const allocatedCount = history.filter((entry) => ["ALLOCATED", "RENTED", "COMPLETED"].includes(entry.decision)).length;

  return {
    ...row,
    quantity,
    approvedQuantity,
    deliveredQuantity,
    receivedQuantity,
    remainingToReceive: Math.max(0, (approvedQuantity || deliveredQuantity || quantity) - receivedQuantity),
    rentalRate: row.rentalRate === null || row.rentalRate === undefined ? null : num(row.rentalRate),
    workflowStatus,
    allocatedCount,
    approvalHistory: history,
    ...extra,
  };
}
