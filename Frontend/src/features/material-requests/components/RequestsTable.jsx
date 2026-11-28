// features/material-requests/components/RequestsTable.jsx
import React from "react";
import { DataTable } from "../../../components/common/index.js";
import { STATUS_FILTER_OPTIONS, URGENCY_FILTER_OPTIONS } from "../constants.js";
import { buildRequestColumns } from "./requestColumns.jsx";

const SEARCH_FIELDS = ["number", "summary", "projectName", "requestedBy"];

export default function RequestsTable({
  list, // the object returned by useMaterialRequestList
  projects,
  onOpen,
  renderActions,
  showRequester = false,
  emptyText = "No requisitions yet.",
}) {
  const { filters, visible, requests, query } = list;

  const filterDefs = [
    {
      id: "project",
      label: "Project",
      value: filters.projectId || "ALL",
      options: [
        { value: "ALL", label: "All projects" },
        ...projects.map((p) => ({ value: p.id, label: p.projectName ?? p.name })),
      ],
      onChange: (value) => list.setProjectId(value === "ALL" ? "" : value),
    },
    { id: "status", label: "Status", value: filters.statusGroup, options: STATUS_FILTER_OPTIONS, onChange: list.setStatusGroup },
    { id: "urgency", label: "Priority", value: filters.urgency, options: URGENCY_FILTER_OPTIONS, onChange: list.setUrgency },
  ];

  return (
    // Old rows stay visible, slightly dimmed, while a new project's data loads.
    <div aria-busy={query.loading} className={`transition-opacity ${query.loading ? "opacity-60" : ""}`}>
      <DataTable
        title="Requisitions"
        columns={buildRequestColumns({ showRequester, renderActions })}
        data={visible}
        searchPlaceholder="Search by number, material, project..."
        searchFields={SEARCH_FIELDS}
        filters={filterDefs}
        onRowClick={onOpen}
        defaultSortKey="submittedOn"
        defaultSortDir="desc"
        emptyTitle="No requisitions found"
        emptyDescription={requests.length === 0 ? emptyText : "Try a different filter or search."}
      />
    </div>
  );
}