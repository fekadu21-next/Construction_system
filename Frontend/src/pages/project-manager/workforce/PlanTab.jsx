import React from "react";
import { DataTable } from "../../../components/common/index.js";

export default function PlanTab({ plannedLabor, workers, loading }) {
  const columns = [
    { key: "name", label: "Trade / category", render: (row) => <span className="font-bold">{row.name}</span> },
    {
      key: "plannedQuantity",
      label: "Planned",
      render: (row) => `${Number(row.plannedQuantity || 0).toLocaleString()} ${row.unit || ""}`.trim(),
    },
    {
      key: "actualAssigned",
      label: "Assigned",
      render: (row) => {
        const assigned = workers.filter(
          (worker) => (worker.trade || "").toLowerCase() === (row.name || "").toLowerCase()
        ).length;
        const planned = Number(row.plannedQuantity || 0);
        return (
          <span className={`font-bold ${assigned < planned ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400"}`}>
            {assigned} {assigned < planned ? `(short ${planned - assigned})` : "(met)"}
          </span>
        );
      },
    },
    {
      key: "expectedDuration",
      label: "Duration",
      render: (row) => (row.expectedDuration ? `${row.expectedDuration} ${row.durationUnit || "days"}` : "—"),
    },
    {
      key: "estimatedTotalCost",
      label: "Estimated cost",
      render: (row) => `${Number(row.estimatedTotalCost || 0).toLocaleString()} ETB`,
    },
  ];

  return (
    <DataTable
      title="Planned workforce"
      subtitle="Labor baseline from the Phase 1 resource plan, compared with current assignments."
      columns={columns}
      data={plannedLabor}
      loading={loading}
      hideToolbar
      emptyTitle="No labor planned"
      emptyDescription="Add labor items in Planning & Budget → Resource plan for the selected project."
    />
  );
}