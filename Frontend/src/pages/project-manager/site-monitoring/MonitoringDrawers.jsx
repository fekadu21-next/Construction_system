import React from "react";
import { DetailDrawer, DetailGrid, DetailSection, StatusBadge } from "../../../components/common/index.js";
import { formatDate } from "../../../lib/format.js";

export function RecordDrawer({ record, onClose }) {
  const summary = record?.summaryData;
  return (
    <DetailDrawer
      isOpen={Boolean(record)}
      onClose={onClose}
      title={record?.reportTitle || `Daily record · ${formatDate(record?.activityDate)}`}
      subtitle={record?.siteEngineer?.fullName ? `Reported by ${record.siteEngineer.fullName}` : undefined}
      badge={record?.reviewStatus ? <StatusBadge status={record.reviewStatus} /> : undefined}
    >
      {record && (
        <div className="space-y-3">
          <DetailGrid
            items={[
              { label: "Report type", value: record.reportType },
              { label: "Weather", value: record.weather },
              { label: "Site conditions", value: record.siteConditions },
              { label: "Review status", value: record.reviewStatus },
            ]}
          />
          {record.workCompleted && <DetailSection title="Work completed">{record.workCompleted}</DetailSection>}
          {record.issuesOrDelays && <DetailSection title="Issues / delays" tone="warning">{record.issuesOrDelays}</DetailSection>}
          {record.recommendations && <DetailSection title="Recommendations">{record.recommendations}</DetailSection>}
          {record.reviewComments && <DetailSection title="Review comments" tone="info">{record.reviewComments}</DetailSection>}
          {summary && (
            <DetailGrid
              items={[
                { label: "Daily records", value: summary.dailyRecordsCount },
                { label: "Labor hours", value: summary.totalLaborHours },
                { label: "Equipment hours", value: summary.totalEquipmentHours },
                { label: "Materials consumed", value: summary.materialsConsumedCount },
                { label: "Incidents", value: summary.incidentsCount },
                { label: "Avg. progress", value: summary.averageActivityProgress != null ? `${summary.averageActivityProgress}%` : "—" },
              ]}
            />
          )}
        </div>
      )}
    </DetailDrawer>
  );
}

export function IssueDrawer({ issue, onClose }) {
  return (
    <DetailDrawer
      isOpen={Boolean(issue)}
      onClose={onClose}
      title={issue?.title}
      subtitle={issue?.reportedBy?.fullName ? `Reported by ${issue.reportedBy.fullName}` : undefined}
      badge={<StatusBadge status={issue?.status || "OPEN"} />}
    >
      {issue && (
        <div className="space-y-3">
          <DetailGrid
            items={[
              { label: "Category", value: issue.category },
              { label: "Severity", value: issue.severity },
              { label: "Date", value: formatDate(issue.incidentDate) },
              { label: "Location", value: issue.location },
            ]}
          />
          <DetailSection title="Description">{issue.description || "—"}</DetailSection>
          {issue.pmDecision && <DetailSection title="PM decision" tone="info">{issue.pmDecision}</DetailSection>}
          {issue.correctiveAction && <DetailSection title="Corrective action" tone="warning">{issue.correctiveAction}</DetailSection>}
          {issue.resolution && <DetailSection title="Resolution">{issue.resolution}</DetailSection>}
        </div>
      )}
    </DetailDrawer>
  );
}