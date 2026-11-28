import React from "react";
import { AlertTriangle, Calendar, CheckCircle2, ClipboardList, TrendingUp } from "lucide-react";
import { EmptyState, ProgressBar, StatGrid, StatusBadge } from "../../../components/common/index.js";
import { formatDate } from "../../../lib/format.js";

function Alerts({ alerts }) {
  if (alerts.length === 0) return null;
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">Monitoring alerts</h3>
      {alerts.map((alert, index) => {
        const high = alert.severity === "HIGH";
        return (
          <div
            key={`${alert.type}-${index}`}
            className={`flex items-start gap-3 rounded-xl border px-4 py-3 ${
              high
                ? "border-rose-200 bg-rose-50 dark:border-rose-900/60 dark:bg-rose-950/30"
                : "border-amber-200 bg-amber-50 dark:border-amber-900/60 dark:bg-amber-950/30"
            }`}
          >
            <AlertTriangle className={`mt-0.5 h-4 w-4 shrink-0 ${high ? "text-rose-500" : "text-amber-500"}`} aria-hidden="true" />
            <div>
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                {alert.type?.replace(/_/g, " ") || "Alert"}
              </span>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">{alert.message}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function ProgressTab({ progress, alerts, loading }) {
  if (loading) {
    return <div className="h-40 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />;
  }

  if (!progress) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <EmptyState
          tone="neutral"
          icon={TrendingUp}
          title="No progress data yet"
          description="Create milestones and activities in the schedule first, then progress will appear here."
        />
      </div>
    );
  }

  const milestones = progress.milestones || [];
  const overdue = progress.overdueItems || [];
  const cards = [
    { title: "Milestones", value: milestones.length, icon: Calendar, color: "blue" },
    { title: "Activities", value: progress.totalActivities || 0, icon: ClipboardList, color: "blue" },
    { title: "Completed", value: progress.completedActivities || 0, icon: CheckCircle2, color: "emerald" },
    { title: "Overdue", value: progress.overdueActivities || 0, icon: AlertTriangle, color: progress.overdueActivities > 0 ? "rose" : "slate" },
  ];

  return (
    <div className="space-y-5">
      <Alerts alerts={alerts} />
      <StatGrid items={cards} />

      {milestones.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-4 text-sm font-bold text-slate-800 dark:text-slate-200">Milestone progress</h3>
          <div className="space-y-3">
            {milestones.map((milestone) => {
              const pct = Math.min(100, milestone.progressPercent || 0);
              return (
                <div key={milestone.id} className="flex items-center gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-bold text-slate-700 dark:text-slate-200">
                        {milestone.milestoneName}
                      </span>
                      <StatusBadge status={milestone.status || "PENDING"} />
                    </div>
                    <ProgressBar value={pct} label={`${milestone.milestoneName} progress`} />
                  </div>
                  <span className="w-10 text-right text-xs font-bold text-slate-600 dark:text-slate-300">{pct}%</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {overdue.length > 0 && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 dark:border-rose-900/60 dark:bg-rose-950/20">
          <h3 className="mb-3 text-sm font-bold text-rose-700 dark:text-rose-300">Overdue activities</h3>
          <div className="space-y-2">
            {overdue.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-3 text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-200">{item.taskName || item.name}</span>
                <span className="shrink-0 text-rose-600 dark:text-rose-400">Due {formatDate(item.dueDate)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}