// pages/project-manager/dashboard/AttentionProjects.jsx
import React from "react";
import { ShieldAlert } from "lucide-react";
import { AlertCard, Button, CountPill, EmptyState, SectionCard, StatusBadge } from "../../../components/common/index.js";
import { formatDate, formatETB } from "../../../lib/format.js";

const MAX_ITEMS = 4;

function describe({ project, health }) {
  const schedule = `/project-manager/schedule?projectId=${project.id}`;
  switch (health.type) {
    case "OVER_BUDGET":
      return {
        message: `Spent ${formatETB(project.actualExpenditure)} of ${formatETB(project.plannedBudget)} (${Math.round(health.utilization)}%).`,
        action: { label: "View budget", to: "/project-manager/budget" },
      };
    case "DELAYED":
      return { message: `Behind schedule. Target completion was ${formatDate(project.endDate)}.`, action: { label: "View schedule", to: schedule } };
    case "BUDGET_WARNING":
      return {
        message: `${Math.round(health.utilization)}% of the planned budget is already spent.`,
        action: { label: "View budget", to: "/project-manager/budget" },
      };
    default:
      return { message: "Project is on hold. Field operations are paused.", action: { label: "View schedule", to: schedule } };
  }
}

export default function AttentionProjects({ items }) {
  const hidden = items.length - MAX_ITEMS;

  return (
    <SectionCard
      title="Projects needing attention"
      icon={ShieldAlert}
      iconClassName="text-rose-500"
      badge={items.length > 0 && <CountPill tone="rose">{items.length}</CountPill>}
      padded={items.length > 0}
      footerLink={hidden > 0 ? { to: "/project-manager/projects", label: `View all ${items.length} flagged projects` } : undefined}
    >
      {items.length === 0 ? (
        <EmptyState title="All projects are healthy" description="Nothing is delayed, over budget or on hold." />
      ) : (
        <div className="space-y-2.5">
          {items.slice(0, MAX_ITEMS).map((item) => {
            const { message, action } = describe(item);
            return (
              <AlertCard
                key={item.project.id}
                severity={item.health.severity}
                title={item.project.name}
                subtitle={`${item.project.code} · Lead: ${item.project.siteEngineer?.fullName ?? "Unassigned"}`}
                message={message}
                badge={<StatusBadge status={item.health.type} size="sm" />}
                action={
                  <Button to={action.to} variant="link" size="sm">
                    {action.label} →
                  </Button>
                }
              />
            );
          })}
        </div>
      )}
    </SectionCard>
  );
}