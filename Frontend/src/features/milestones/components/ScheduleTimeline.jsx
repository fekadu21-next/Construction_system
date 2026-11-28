import React, { useMemo } from "react";
import { CalendarRange } from "lucide-react";
import { EmptyState, SURFACE } from "../../../components/common/index.js";
import { toUtcMs, todayLocal } from "../../../lib/dates.js";
import { formatDate } from "../../../lib/format.js";
import { isActivityOverdue } from "../../../lib/schedule.js";

const DAY = 86_400_000;
const LABEL_COL = "grid grid-cols-[14rem_1fr] items-center";
const MONTH = new Intl.DateTimeFormat(undefined, { month: "short", year: "2-digit", timeZone: "UTC" });

const BAR = {
  done: ["bg-emerald-200 dark:bg-emerald-950", "bg-emerald-500"],
  late: ["bg-rose-200 dark:bg-rose-950", "bg-rose-500"],
  review: ["bg-amber-200 dark:bg-amber-950", "bg-amber-500"],
  active: ["bg-blue-200 dark:bg-blue-950", "bg-blue-600"],
};
const barTone = (a) =>
  a.stage === "COMPLETED" ? BAR.done : isActivityOverdue(a) ? BAR.late : a.stage === "UNDER_REVIEW" ? BAR.review : BAR.active;
const DIAMOND = { COMPLETED: "bg-emerald-500", BEHIND_SCHEDULE: "bg-rose-500", PENDING_VERIFICATION: "bg-amber-500" };

function buildAxis(milestones, activities) {
  const today = toUtcMs(todayLocal());
  const stamps = [
    today,
    ...milestones.map((m) => toUtcMs(m.dueDate)),
    ...activities.flatMap((a) => [toUtcMs(a.startDate), toUtcMs(a.dueDate)]),
  ].filter(Boolean);
  const min = Math.min(...stamps) - 3 * DAY;
  const max = Math.max(...stamps) + 4 * DAY;
  const pct = (ms) => ((ms - min) / (max - min)) * 100;

  const months = [];
  const first = new Date(min);
  let cursor = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 1));
  while (cursor.getTime() < max) {
    months.push(cursor.getTime());
    cursor = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 1));
  }
  return { pct, months, today };
}

function Track({ axis, children }) {
  return (
    <div className="relative h-9">
      {axis.months.map((m) => (
        <span key={m} aria-hidden="true" className="absolute inset-y-0 w-px bg-slate-100 dark:bg-slate-800" style={{ left: `${axis.pct(m)}%` }} />
      ))}
      <span aria-hidden="true" className="absolute inset-y-0 w-px bg-rose-400/80" style={{ left: `${axis.pct(axis.today + DAY / 2)}%` }} />
      {children}
    </div>
  );
}

function MilestoneRow({ milestone: m, axis, onOpen }) {
  return (
    <div className={`${LABEL_COL} border-b border-slate-200/80 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-900/40`}>
      <button type="button" onClick={() => onOpen(m)} className="truncate px-3 py-2 text-left text-xs font-bold text-slate-900 hover:text-blue-600 dark:text-white dark:hover:text-cyan-400">
        {m.name}
      </button>
      <Track axis={axis}>
        {m.dueDate && (
          <span
            title={`${m.name} · target ${formatDate(m.dueDate)}`}
            className={`absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-sm ${DIAMOND[m.effectiveStatus] ?? "bg-blue-600"}`}
            style={{ left: `${axis.pct(toUtcMs(m.dueDate) + DAY / 2)}%` }}
          />
        )}
      </Track>
    </div>
  );
}

function ActivityRow({ activity: a, axis, onOpen }) {
  const start = toUtcMs(a.startDate) ?? toUtcMs(a.dueDate);
  const [trackTone, fillTone] = barTone(a);
  let bar = null;
  if (start != null) {
    const left = axis.pct(start);
    const width = Math.max(axis.pct((toUtcMs(a.dueDate) ?? start) + DAY) - left, 1.2);
    const label = `${a.name} · ${a.assigneeName || "Unassigned"} · ${a.progress}% · due ${formatDate(a.dueDate)}`;
    bar = (
      <button
        type="button"
        onClick={() => onOpen(a)}
        title={label}
        aria-label={label}
        className={`absolute top-1/2 h-4 -translate-y-1/2 overflow-hidden rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${trackTone}`}
        style={{ left: `${left}%`, width: `${width}%` }}
      >
        <span className={`block h-full ${fillTone}`} style={{ width: `${a.progress}%` }} />
      </button>
    );
  }
  return (
    <div className={`${LABEL_COL} border-b border-slate-100 dark:border-slate-800/60`}>
      <p className="truncate py-2 pl-7 pr-3 text-xs text-slate-600 dark:text-slate-300">{a.name}</p>
      <Track axis={axis}>{bar}</Track>
    </div>
  );
}

export default function ScheduleTimeline({ milestones, activities, onOpenMilestone, onOpenActivity }) {
  const model = useMemo(() => {
    if (milestones.length === 0 && activities.length === 0) return null;
    const known = new Set(milestones.map((m) => m.id));
    return {
      axis: buildAxis(milestones, activities),
      groups: milestones.map((m) => ({ milestone: m, items: activities.filter((a) => a.milestoneId === m.id) })),
      loose: activities.filter((a) => !known.has(a.milestoneId)),
    };
  }, [milestones, activities]);

  if (!model) {
    return (
      <div className={SURFACE}>
        <EmptyState tone="neutral" icon={CalendarRange} title="Nothing scheduled yet" description="Add a milestone and its activities to see them on the timeline." />
      </div>
    );
  }

  const { axis, groups, loose } = model;
  return (
    <div className={`${SURFACE} overflow-hidden`}>
      <div className="overflow-x-auto custom-scrollbar">
        <div className="min-w-[760px]">
          <div className={`${LABEL_COL} border-b border-slate-200/80 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-900/50`}>
            <p className="px-3 py-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Schedule</p>
            <div className="relative h-8">
              {axis.months.map((m) => (
                <span key={m} className="absolute top-2 -translate-x-1/2 text-xs font-semibold text-slate-500 dark:text-slate-400" style={{ left: `${axis.pct(m)}%` }}>
                  {MONTH.format(m)}
                </span>
              ))}
            </div>
          </div>

          {groups.map(({ milestone, items }) => (
            <React.Fragment key={milestone.id}>
              <MilestoneRow milestone={milestone} axis={axis} onOpen={onOpenMilestone} />
              {items.map((a) => (
                <ActivityRow key={a.id} activity={a} axis={axis} onOpen={onOpenActivity} />
              ))}
            </React.Fragment>
          ))}
          {loose.length > 0 && (
            <>
              <p className="border-b border-slate-200/80 bg-slate-50/60 px-3 py-2 text-xs font-bold text-slate-500 dark:border-slate-800 dark:bg-slate-900/40">No milestone</p>
              {loose.map((a) => (
                <ActivityRow key={a.id} activity={a} axis={axis} onOpen={onOpenActivity} />
              ))}
            </>
          )}
        </div>
      </div>

      <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-200/80 px-3 py-2 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
        <li className="flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rotate-45 bg-blue-600" /> Milestone target</li>
        <li className="flex items-center gap-1.5"><i className="inline-block h-2 w-4 rounded bg-blue-600" /> In progress</li>
        <li className="flex items-center gap-1.5"><i className="inline-block h-2 w-4 rounded bg-amber-500" /> In review</li>
        <li className="flex items-center gap-1.5"><i className="inline-block h-2 w-4 rounded bg-emerald-500" /> Completed</li>
        <li className="flex items-center gap-1.5"><i className="inline-block h-2 w-4 rounded bg-rose-500" /> Overdue</li>
        <li className="flex items-center gap-1.5"><i className="inline-block h-3 w-px bg-rose-400" /> Today</li>
      </ul>
    </div>
  );
}