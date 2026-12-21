import { Link } from "react-router-dom";
import { ArrowRight, Calendar, Clock } from "lucide-react";
import { formatDate } from "../../../utils/pmHelpers.js";

export default function UpcomingMilestonesCard({ milestones = [], isDark }) {
  return (
    <div
      className={`p-6 rounded-2xl border ${
        isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-sm"
      }`}
    >
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-blue-600 dark:text-cyan-400" />
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Upcoming Milestones</h2>
          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-cyan-300">
            {milestones.length}
          </span>
        </div>
        <Link
          to="/project-manager/schedule"
          className="text-xs font-bold text-blue-600 dark:text-cyan-400 hover:underline flex items-center gap-1"
        >
          <span>All milestones</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {milestones.length === 0 ? (
        <div className="p-8 text-center text-slate-500 dark:text-slate-400">
          <Calendar className="w-9 h-9 mx-auto text-slate-400 mb-2 opacity-70" />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-300">No upcoming milestones</p>
          <p className="text-xs text-slate-400 mt-0.5">All scheduled upcoming milestones are clear.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {milestones.map((milestone) => (
            <div
              key={milestone.id}
              className={`p-4 rounded-xl border transition-all ${
                isDark ? "bg-slate-900/60 border-slate-800" : "bg-slate-50/80 border-slate-200/70"
              } hover:border-blue-500/40`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">{milestone.milestoneName}</p>
                  <p className="text-xs text-blue-600 dark:text-cyan-400 font-semibold mt-1">
                    {milestone.projectName}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    Due: <span className="font-semibold">{formatDate(milestone.dueDate)}</span> • In charge:{" "}
                    {milestone.assignedEngineer}
                  </p>
                </div>

                <span className="px-2.5 py-1 rounded-full text-xs font-bold shrink-0 bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                  Upcoming
                </span>
              </div>

              <div className="mt-3 flex items-center gap-3">
                <div className="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-blue-600"
                    style={{ width: `${milestone.progressPercent || 0}%` }}
                  />
                </div>
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400 shrink-0">
                  {milestone.progressPercent || 0}%
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
