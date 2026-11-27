// pages/site-engineer/dashboard/SiteAlerts.jsx
import React from "react";
import { AlertCircle } from "lucide-react";
import { AlertCard, Button, CountPill, EmptyState, SectionCard, StatusBadge } from "../../../components/common/index.js";

const MAX_ITEMS = 4;

export default function SiteAlerts({ alerts, onEditTask, onViewRequest }) {
  const hidden = alerts.length - MAX_ITEMS;

  return (
    <SectionCard
      title="Site alerts and feedback"
      icon={AlertCircle}
      iconClassName="text-amber-500"
      badge={alerts.length > 0 && <CountPill tone="amber">{alerts.length}</CountPill>}
      padded={alerts.length > 0}
    >
      {alerts.length === 0 ? (
        <EmptyState title="No alerts" description="No overdue tasks or rejected requisitions." />
      ) : (
        <div className="space-y-2.5">
          {alerts.slice(0, MAX_ITEMS).map((alert) => (
            <AlertCard
              key={alert.id}
              severity={alert.severity}
              title={alert.title}
              message={alert.message}
              badge={<StatusBadge status={alert.badge} size="sm" />}
              meta={alert.project}
              action={
                <Button
                  variant="link"
                  size="sm"
                  onClick={() =>
                    alert.action.kind === "task" ? onEditTask(alert.action.task) : onViewRequest(alert.action.request)
                  }
                >
                  {alert.action.label} →
                </Button>
              }
            />
          ))}
          {hidden > 0 && (
            <p className="pt-1 text-center text-xs text-slate-500 dark:text-slate-400">
              +{hidden} more {hidden === 1 ? "alert" : "alerts"}
            </p>
          )}
        </div>
      )}
    </SectionCard>
  );
}