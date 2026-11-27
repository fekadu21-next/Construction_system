import { Calendar } from "lucide-react";
import { EmptyState, SectionCard, StatusBadge } from "../../../components/common/index.js";
import { formatDate } from "../../../lib/format.js";

export default function MilestonesCard({ milestones }) {
  return (
    <SectionCard
      title="Upcoming milestones"
      icon={Calendar}
      footerLink={{ to: "/project-manager/schedule", label: "Schedule and milestones" }}
    >
      {milestones.length === 0 ? (
        <EmptyState tone="neutral" icon={Calendar} title="No upcoming milestones" />
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {milestones.slice(0, 3).map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-slate-900 dark:text-white">{m.name}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {m.projectName} · Due {formatDate(m.dueDate)}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <StatusBadge status={m.status} size="sm" />
                <p className="mt-1 text-xs font-bold text-slate-600 dark:text-slate-400">{m.progress}%</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  );
}