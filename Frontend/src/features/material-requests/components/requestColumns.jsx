// features/material-requests/components/requestColumns.jsx
import React from "react";
import { StatusBadge } from "../../../components/common/index.js";
import { formatDate } from "../../../lib/format.js";
import { quantitySummary } from "../utils.js";

/** renderActions(request) returns the row's buttons. showRequester adds the "Requested by" column. */
export function buildRequestColumns({ showRequester, renderActions }) {
  return [
    {
      key: "number",
      label: "Request",
      sortKey: "submittedOn",
      render: (r) => (
        <div>
          <p className="font-mono text-xs font-bold text-blue-600 dark:text-cyan-400">#{r.number}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">{formatDate(r.submittedOn)}</p>
        </div>
      ),
    },
    {
      key: "materials",
      label: "Materials",
      sortKey: "summary",
      render: (r) => {
        const more = r.items.length - 1;
        return (
          <div className="min-w-0">
            <p className="max-w-[16rem] truncate font-bold text-slate-900 dark:text-white">
              {r.items[0]?.name ?? (r.summary || "Materials")}
            </p>
            {more > 0 && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                +{more} more {more === 1 ? "item" : "items"}
              </p>
            )}
          </div>
        );
      },
    },
    { key: "projectName", label: "Project", sortKey: "projectName" },
    ...(showRequester ? [{ key: "requestedBy", label: "Requested by", sortKey: "requestedBy" }] : []),
    {
      key: "quantity",
      label: "Quantity",
      render: (r) => {
        const approved = quantitySummary(r.items, "approvedQuantity");
        return (
          <div className="font-mono">
            <p className="font-bold text-slate-900 dark:text-white">{quantitySummary(r.items, "quantity") ?? "—"}</p>
            {approved && <p className="text-xs text-emerald-600 dark:text-emerald-400">Approved: {approved}</p>}
          </div>
        );
      },
    },
    { key: "requiredBy", label: "Required by", sortKey: "requiredBy", render: (r) => formatDate(r.requiredBy) },
    { key: "urgency", label: "Priority", render: (r) => <StatusBadge status={r.urgency} size="sm" /> },
    { key: "status", label: "Status", sortKey: "status", render: (r) => <StatusBadge status={r.status} /> },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (r) => <div className="ml-auto flex items-center justify-end gap-1.5">{renderActions(r)}</div>,
    },
  ];
}