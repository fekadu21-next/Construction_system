import React from "react";
import { AlertOctagon, Ban, Building2, Clock, Eye } from "lucide-react";
import { Button, StatusBadge } from "../../../components/common/index.js";
import { formatDate } from "../../../lib/format.js";

export function inventoryColumns({ onView, onLogUsage, onReportBreakdown }) {
  return [
    {
      key: "equipmentName",
      label: "Code & equipment",
      render: (eq) => (
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">
              {eq.equipmentCode || `#EQ-${eq.id?.slice(-5)}`}
            </span>
            <span className="font-medium text-slate-900 dark:text-white">{eq.equipmentName || eq.name}</span>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">{eq.category || eq.equipmentType || "General equipment"}</div>
        </div>
      ),
    },
    { key: "ownership", label: "Ownership", render: (eq) => <span className="text-xs font-semibold">{eq.ownership || "Company owned"}</span> },
    {
      key: "project",
      label: "Current project",
      render: (eq) => (
        <div className="flex items-center gap-1.5 text-xs">
          <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
          <span className="font-medium truncate max-w-[140px]">{eq.project?.projectName || "Assigned site"}</span>
        </div>
      ),
    },
    { key: "status", label: "Status", render: (eq) => <StatusBadge status={eq.status} /> },
    { key: "condition", label: "Condition", render: (eq) => <StatusBadge status={eq.condition || "GOOD"} /> },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (eq) => (
        <div className="flex items-center justify-end gap-1.5" onClick={(event) => event.stopPropagation()}>
          <Button variant="ghost" size="sm" icon={Eye} onClick={() => onView(eq)} aria-label={`View ${eq.equipmentName || eq.name}`} />
          <Button variant="ghost" size="sm" icon={Clock} onClick={() => onLogUsage(eq)} aria-label="Log usage" />
          <Button
            variant="ghost"
            size="sm"
            icon={AlertOctagon}
            onClick={() => onReportBreakdown(eq)}
            className="text-rose-600 dark:text-rose-400"
            aria-label="Report breakdown"
          />
        </div>
      ),
    },
  ];
}

export function requestColumns({ onView, onCancel }) {
  return [
    {
      key: "requestNumber",
      label: "Request #",
      render: (req) => (
        <div>
          <span className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400">
            {req.requestNumber || `#REQ-${req.id?.slice(-5)}`}
          </span>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">{formatDate(req.createdAt)}</div>
        </div>
      ),
    },
    {
      key: "equipmentName",
      label: "Equipment required",
      render: (req) => (
        <div className="text-xs">
          <span className="font-semibold text-slate-900 dark:text-white">{req.equipmentName}</span>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Qty: {req.quantity} • {req.equipmentType}
          </div>
        </div>
      ),
    },
    {
      key: "startDate",
      label: "Required dates",
      render: (req) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {formatDate(req.startDate)} → {formatDate(req.endDate)}
        </span>
      ),
    },
    { key: "priority", label: "Priority", render: (req) => <StatusBadge status={req.priority} /> },
    { key: "status", label: "Status", render: (req) => <StatusBadge status={req.status} /> },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (req) => (
        <div className="flex items-center justify-end gap-1.5" onClick={(event) => event.stopPropagation()}>
          <Button variant="ghost" size="sm" icon={Eye} onClick={() => onView(req)} aria-label={`View ${req.requestNumber}`} />
          {(req.status === "PENDING" || req.status === "SUBMITTED") && (
            <Button
              variant="ghost"
              size="sm"
              icon={Ban}
              onClick={() => onCancel(req)}
              className="text-rose-600 dark:text-rose-400"
              aria-label="Cancel request"
            />
          )}
        </div>
      ),
    },
  ];
}

export const usageColumns = [
  { key: "activityDate", label: "Date", render: (u) => <span className="text-xs font-medium">{formatDate(u.activityDate)}</span> },
  { key: "equipment", label: "Equipment", render: (u) => <span className="text-xs font-semibold">{u.equipment?.equipmentName || u.equipmentName || "Machinery"}</span> },
  { key: "operatingHours", label: "Operating hours", render: (u) => <span className="text-xs font-bold text-blue-600 dark:text-blue-400">{u.operatingHours} hrs</span> },
  { key: "fuelConsumedLiters", label: "Fuel consumed", render: (u) => <span className="text-xs">{u.fuelConsumedLiters ? `${u.fuelConsumedLiters} L` : "—"}</span> },
  { key: "operatorName", label: "Operator", render: (u) => <span className="text-xs text-slate-600 dark:text-slate-400">{u.operatorName || "Designated operator"}</span> },
];