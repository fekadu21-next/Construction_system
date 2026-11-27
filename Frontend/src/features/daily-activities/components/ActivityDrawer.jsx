// features/daily-activities/components/ActivityDrawer.jsx
import React from "react";
import { DetailDrawer, DetailGrid, DetailSection, StatusBadge } from "../../../components/common/index.js";
import { formatDate } from "../../../lib/format.js";

export default function ActivityDrawer({ activity, onClose }) {
  return (
    <DetailDrawer
      isOpen={Boolean(activity)}
      onClose={onClose}
      title={activity?.title ?? "Site activity"}
      subtitle={`Date: ${formatDate(activity?.date)}`}
      badge={activity && <StatusBadge status={activity.status} />}
    >
      {activity && (
        <>
          <DetailGrid
            items={[
              { label: "Project", value: activity.projectName },
              { label: "Labor", value: activity.laborCount != null ? `${activity.laborCount} workers` : "—" },
              { label: "Weather", value: activity.weather || "—" },
              { label: "Progress achieved", value: `${activity.progress}%` },
            ]}
          />
          <DetailSection title="Work completed">{activity.workCompleted || "No details provided."}</DetailSection>
        </>
      )}
    </DetailDrawer>
  );
}