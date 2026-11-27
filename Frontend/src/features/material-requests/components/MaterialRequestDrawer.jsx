// features/material-requests/components/MaterialRequestDrawer.jsx   (used by PM and SE)
import React from "react";
import { DetailDrawer, DetailGrid, DetailSection, StatusBadge } from "../../../components/common/index.js";
import { formatDate } from "../../../lib/format.js";

export default function MaterialRequestDrawer({ request, onClose, actions, showRequester = false }) {
  const summary = request
    ? [
        showRequester && { label: "Requested by", value: request.requestedBy },
        { label: "Required by", value: request.requiredBy ? formatDate(request.requiredBy) : "ASAP" },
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

          <DetailSection title="Material items" tone="card">
            {request.items.length === 0 ? (
              request.summary || "No items listed."
            ) : (
              <ul className="space-y-1.5">
                {request.items.map((item) => (
                  <li key={item.id ?? item.name} className="flex justify-between gap-3 font-semibold">
                    <span className="text-slate-900 dark:text-white">{item.name}</span>
                    <span className="font-mono text-blue-600 dark:text-cyan-400">
                      {item.quantity} {item.unit}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </DetailSection>

          {request.justification && <DetailSection title="Field justification">{request.justification}</DetailSection>}
          {request.reviewNotes && (
            <DetailSection title="Project manager feedback" tone="warning">
              {request.reviewNotes}
            </DetailSection>
          )}
        </>
      )}
    </DetailDrawer>
  );
}