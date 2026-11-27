// pages/project-manager/dashboard/DecisionRows.jsx
import React from "react";
import { Eye } from "lucide-react";
import { Button, StatusBadge } from "../../../components/common/index.js";
import { formatDate } from "../../../lib/format.js";

export function RequestRow({ request, busy, onView, onApprove, onModify, onReject }) {
  return (
    <li className="space-y-2.5 p-4 transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-bold text-blue-600 dark:text-cyan-400">#{request.number}</span>
            <span className="text-sm font-bold text-slate-900 dark:text-white">{request.projectName}</span>
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            By {request.requestedBy} · Needed by {request.requiredBy ? formatDate(request.requiredBy) : "ASAP"}
          </p>
        </div>
        <StatusBadge status={request.urgency} size="sm" />
      </div>

      <div className="rounded-lg border border-slate-200/60 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-900/60">
        <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
          {request.summary || "No item summary."}
        </p>
        {request.justification && (
          <p className="mt-1 text-xs italic text-slate-500 dark:text-slate-400">“{request.justification}”</p>
        )}
      </div>

      <div className="flex items-center justify-between gap-2">
        <Button variant="ghost" size="sm" icon={Eye} onClick={onView}>
          Details
        </Button>
        <div className="flex items-center gap-2">
          <Button variant="outline-danger" size="sm" onClick={onReject}>
            Reject
          </Button>
          <Button variant="outline" size="sm" onClick={onModify}>
            Modify
          </Button>
          <Button size="sm" disabled={busy} onClick={onApprove}>
            Approve
          </Button>
        </div>
      </div>
    </li>
  );
}

export function ReportRow({ report, onView, onReview }) {
  return (
    <li className="space-y-2.5 p-4 transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-bold text-slate-900 dark:text-white">{report.title}</p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {report.projectName} · {report.submittedBy} · {formatDate(report.submittedOn)}
          </p>
        </div>
        <StatusBadge status={report.status} size="sm" />
      </div>

      <p className="line-clamp-2 rounded-lg border border-slate-200/60 bg-slate-50 p-2.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300">
        {report.completedWork || "No details provided."}
      </p>

      <div className="flex items-center justify-between gap-2">
        <Button variant="ghost" size="sm" icon={Eye} onClick={onView}>
          Full report
        </Button>
        <Button size="sm" onClick={onReview}>
          Review
        </Button>
      </div>
    </li>
  );
}