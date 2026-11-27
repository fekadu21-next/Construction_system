// features/progress-reports/components/ReportDrawer.jsx
import React from "react";
import { DetailDrawer, DetailGrid, DetailSection, StatusBadge } from "../../../components/common/index.js";
import { formatDate } from "../../../lib/format.js";

export default function ReportDrawer({ report, onClose, actions }) {
  return (
    <DetailDrawer
      isOpen={Boolean(report)}
      onClose={onClose}
      title={report?.title ?? "Progress report"}
      subtitle={`Project: ${report?.projectName ?? "—"}`}
      badge={report && <StatusBadge status={report.status} />}
      actions={actions}
    >
      {report && (
        <>
          <DetailGrid
            items={[
              { label: "Submitted by", value: report.submittedBy },
              { label: "Submitted on", value: formatDate(report.submittedOn) },
            ]}
          />
          <DetailSection title="Work completed">{report.completedWork || "No details provided."}</DetailSection>
          {report.issues && (
            <DetailSection title="Issues or delays reported" tone="warning">
              {report.issues}
            </DetailSection>
          )}
        </>
      )}
    </DetailDrawer>
  );
}