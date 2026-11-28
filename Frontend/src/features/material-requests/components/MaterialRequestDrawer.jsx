// features/material-requests/components/MaterialRequestDrawer.jsx (replace)
import React from "react";
import { DetailDrawer, DetailGrid, DetailSection, StatusBadge } from "../../../components/common/index.js";
import { formatDate, formatETB } from "../../../lib/format.js";

const FEEDBACK_STATUSES = new Set(["CHANGES_REQUESTED", "REJECTED"]);

export default function MaterialRequestDrawer({ request, onClose, actions, showRequester = false }) {
  const summary = request
    ? [
        showRequester && { label: "Requested by", value: request.requestedBy },
        { label: "Submitted", value: formatDate(request.submittedOn) },
        { label: "Required by", value: request.requiredBy ? formatDate(request.requiredBy) : "ASAP" },
        { label: "Priority", value: request.urgency ? <StatusBadge status={request.urgency} size="sm" /> : "—" },
        request.deliveryLocation && { label: "Delivery location", value: request.deliveryLocation },
        request.estimatedCost != null && { label: "Estimated cost", value: formatETB(request.estimatedCost) },
      ].filter(Boolean)
    : [];

  return (
    <DetailDrawer
      isOpen={Boolean(request)}
      onClose={onClose}
      title={`Requisition #${request?.number ?? ""}`}
      subtitle={`Project: ${request?.projectName ?? "—"}`}
      badge={request && <StatusBadge status={request.status} />}
      actions={actions}
    >
      {request && (
        <>
          <DetailGrid items={summary} />

          <DetailSection title={`Material items (${request.items.length})`} tone="card">
            {request.items.length === 0 ? (
              request.summary || "No items listed."
            ) : (
              <ul className="space-y-2.5">
                {request.items.map((item, index) => (
                  <li key={item.id ?? index} className="flex items-start justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block font-semibold text-slate-900 dark:text-white">{item.name}</span>
                      {item.purpose && (
                        <span className="block text-xs text-slate-500 dark:text-slate-400">{item.purpose}</span>
                      )}
                    </span>
                    <span className="shrink-0 text-right font-mono">
                      <span className="block text-blue-600 dark:text-cyan-400">
                        {item.quantity} {item.unit}
                      </span>
                      {item.approvedQuantity != null && (
                        <span className="block text-xs text-emerald-600 dark:text-emerald-400">
                          Approved {item.approvedQuantity} {item.unit}
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </DetailSection>

          {request.justification && <DetailSection title="Justification">{request.justification}</DetailSection>}
          {request.reviewNotes && (
            <DetailSection
              title="Project manager review notes"
              tone={FEEDBACK_STATUSES.has(request.status) ? "warning" : "info"}
            >
              {request.reviewNotes}
            </DetailSection>
          )}
        </>
      )}
    </DetailDrawer>
  );
}