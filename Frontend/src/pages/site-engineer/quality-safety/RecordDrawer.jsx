import React from "react";
import { DetailDrawer, DetailGrid, DetailSection, StatusBadge } from "../../../components/common/index.js";
import { formatDate } from "../../../lib/format.js";

export default function RecordDrawer({ record, onClose }) {
  if (!record) return null;
  const { type, data } = record;
  const inspection = type === "inspection";

  return (
    <DetailDrawer isOpen onClose={onClose} title={data?.title || "Record details"}>
      <div className="space-y-4">
        <DetailGrid
          items={
            inspection
              ? [
                  { label: "Reference", value: <span className="font-mono">{data.inspectionNumber || "—"}</span> },
                  { label: "Type", value: <StatusBadge status={data.inspectionType || "ROUTINE"} /> },
                  { label: "Result", value: <StatusBadge status={data.status || "PENDING"} /> },
                  { label: "Date", value: formatDate(data.inspectedDate) },
                  { label: "Inspector", value: data.inspector?.fullName || data.createdBy?.fullName || "—" },
                  { label: "Corrective action", value: data.correctiveActionRequired ? "Required" : "Not required" },
                ]
              : [
                  { label: "Category", value: <StatusBadge status={data.category || "OTHER"} /> },
                  { label: "Severity", value: <StatusBadge status={data.severity || "MEDIUM"} /> },
                  { label: "Status", value: <StatusBadge status={data.status || "OPEN"} /> },
                  { label: "Location", value: data.location || "—" },
                  { label: "Date", value: formatDate(data.incidentDate) },
                ]
          }
        />

        <DetailSection title={inspection ? "Findings" : "Description"}>
          {(inspection ? data.findings : data.description) || "—"}
        </DetailSection>

        {!inspection && data.pmDecision && <DetailSection title="PM decision" tone="info">{data.pmDecision}</DetailSection>}
        {!inspection && data.correctiveAction && (
          <DetailSection title="Corrective action" tone="warning">{data.correctiveAction}</DetailSection>
        )}
      </div>
    </DetailDrawer>
  );
}