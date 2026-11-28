import React from "react";
import { Plus, ShieldCheck } from "lucide-react";
import {
  Button,
  DetailDrawer,
  DetailGrid,
  DetailSection,
  ProgressBar,
  StatusBadge,
} from "../../../components/common/index.js";
import { daysLate } from "../../../lib/dates.js";
import { formatDate } from "../../../lib/format.js";

export default function MilestoneDrawer({ milestone, activities, onClose, onAddActivity, onVerify }) {
  const done = activities.filter((a) => a.stage === "COMPLETED").length;
  const late = milestone?.effectiveStatus === "BEHIND_SCHEDULE" ? daysLate(milestone.dueDate) : 0;
  const toVerify = milestone?.effectiveStatus === "PENDING_VERIFICATION";

  return (
    <DetailDrawer
      isOpen={Boolean(milestone)}
      onClose={onClose}
      title={milestone?.name ?? "Milestone"}
      subtitle={milestone ? `Target date: ${formatDate(milestone.dueDate)}` : undefined}
      badge={milestone && <StatusBadge status={milestone.effectiveStatus} />}
      actions={
        milestone && (
          <>
            <Button variant="outline" icon={Plus} onClick={() => onAddActivity(milestone)}>
              Add activity
            </Button>
            {toVerify && (
              <Button variant="success" icon={ShieldCheck} onClick={() => onVerify(milestone)}>
                Verify completion
              </Button>
            )}
          </>
        )
      }
    >
      {milestone && (
        <>
          <DetailGrid
            items={[
              { label: "Priority", value: <StatusBadge status={milestone.priority} size="sm" /> },
              { label: "Target date", value: late ? `${formatDate(milestone.dueDate)} (${late} days late)` : formatDate(milestone.dueDate) },
              { label: "Progress", value: `${milestone.progress}%` },
              { label: "Activities", value: activities.length ? `${done} of ${activities.length} done` : "None yet" },
            ]}
          />
          <ProgressBar value={milestone.progress} label={`${milestone.name} progress`} />

          {milestone.criteria && <DetailSection title="Completion criteria">{milestone.criteria}</DetailSection>}
          {milestone.description && <DetailSection title="Scope">{milestone.description}</DetailSection>}
          {toVerify && milestone.reportNotes && (
            <DetailSection title="Completion report from the site" tone="info">
              {milestone.reportNotes}
            </DetailSection>
          )}

          <section>
            <h5 className="mb-2 text-xs font-bold text-slate-900 dark:text-white">Activities ({activities.length})</h5>
            {activities.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 p-3 text-center text-xs text-slate-400 dark:border-slate-800">
                No activities under this milestone yet.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {activities.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200/80 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-800 dark:text-slate-200">{a.name}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {a.assigneeName || "Unassigned"} · Due {formatDate(a.dueDate)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <StatusBadge status={a.stage} size="sm" />
                      <span className="w-9 text-right font-mono text-xs font-bold text-blue-600 dark:text-cyan-400">{a.progress}%</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </DetailDrawer>
  );
}