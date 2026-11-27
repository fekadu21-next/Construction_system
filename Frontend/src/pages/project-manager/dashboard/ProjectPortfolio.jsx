// pages/project-manager/dashboard/ProjectPortfolio.jsx
import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Calendar, Eye } from "lucide-react";
import { Button, DataTable, ProgressBar, StatusBadge } from "../../../components/common/index.js";
import PMViewProjectModal from "../../../components/project/PMViewProjectModal.jsx";
import { formatDate, formatETBk } from "../../../lib/format.js";
import { getProjectHealth, isDelayed } from "../../../lib/projectHealth.js";

const SEARCH_FIELDS = ["name", "code", "location", "siteEngineer.fullName"];
const STATUS_OPTIONS = [
  { value: "ALL", label: "All statuses" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "DELAYED", label: "Delayed" },
  { value: "ON_HOLD", label: "On hold" },
  { value: "PLANNED", label: "Planned" },
  { value: "COMPLETED", label: "Completed" },
];

export default function ProjectPortfolio({ projects }) {
  const navigate = useNavigate();
  const [status, setStatus] = useState("ALL");
  const [selected, setSelected] = useState(null);

  const rows = useMemo(
    () =>
      projects
        .map((p) => ({ ...p, health: getProjectHealth(p) }))
        .filter((p) => status === "ALL" || (status === "DELAYED" ? isDelayed(p) : p.status === status)),
    [projects, status]
  );

  const columns = [
    {
      key: "name",
      label: "Project",
      sortKey: "name",
      render: (p) => (
        <>
          <p className="line-clamp-1 font-bold text-slate-900 dark:text-white">{p.name}</p>
          <p className="line-clamp-1 font-mono text-xs text-blue-600 dark:text-cyan-400">
            {p.code} · {p.location || "Location not set"}
          </p>
        </>
      ),
    },
    {
      key: "engineer",
      label: "Lead site engineer",
      sortKey: "siteEngineer.fullName",
      render: (p) => (
        <>
          <p className="line-clamp-1 font-semibold text-slate-800 dark:text-slate-200">
            {p.siteEngineer?.fullName ?? "Unassigned"}
          </p>
          {p.siteEngineer?.phone && <p className="line-clamp-1 text-xs text-slate-400">{p.siteEngineer.phone}</p>}
        </>
      ),
    },
    { key: "endDate", label: "Completion", sortKey: "endDate", render: (p) => formatDate(p.endDate) },
    {
      key: "progress",
      label: "Progress",
      sortKey: "completionPercent",
      width: "9rem",
      render: (p) => (
        <div className="space-y-1">
          <span className="font-mono text-xs font-bold">{p.completionPercent}%</span>
          <ProgressBar
            value={p.completionPercent}
            tone={p.health.severity === "critical" ? "danger" : undefined}
            label={`${p.name} progress`}
          />
        </div>
      ),
    },
    {
      key: "budget",
      label: "Budget used",
      sortKey: "health.utilization",
      width: "9rem",
      render: (p) => {
        const used = p.health.utilization;
        return (
          <div className="space-y-1">
            <div className="flex justify-between font-mono text-xs font-bold">
              <span>{Math.round(used)}%</span>
              <span className="font-normal text-slate-400">{formatETBk(p.actualExpenditure)}</span>
            </div>
            <ProgressBar value={used} tone={used > 100 ? "danger" : used >= 90 ? "warning" : "success"} label={`${p.name} budget used`} />
          </div>
        );
      },
    },
    { key: "status", label: "Status", sortKey: "status", render: (p) => <StatusBadge status={p.status} /> },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (p) => (
        <div className="ml-auto flex items-center gap-1.5">
          <Button variant="outline" size="sm" icon={Eye} aria-label={`View ${p.name}`} onClick={() => setSelected(p)} />
          <Button
            variant="outline"
            size="sm"
            icon={Calendar}
            aria-label={`Open schedule for ${p.name}`}
            onClick={() => navigate(`/project-manager/schedule?projectId=${p.id}`)}
          />
        </div>
      ),
    },
  ];

  return (
    <>
      <DataTable
        title="Project portfolio"
        columns={columns}
        data={rows}
        searchPlaceholder="Search projects..."
        searchFields={SEARCH_FIELDS}
        filters={[{ id: "status", label: "Status", value: status, options: STATUS_OPTIONS, onChange: setStatus }]}
        emptyTitle="No matching projects"
        emptyDescription="Try a different search or status filter."
      />
      <PMViewProjectModal isOpen={Boolean(selected)} onClose={() => setSelected(null)} project={selected?.raw ?? null} />
    </>
  );
}