import { Link } from "react-router-dom";
import { ArrowRight, Calendar } from "lucide-react";
import { formatDate } from "../../../utils/pmHelpers.js";
import Pagination, { usePagination } from "../../common/Pagination.jsx";

const STATUS_STYLES = {
  UPCOMING: "bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300",
  IN_PROGRESS: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  ON_HOLD: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  COMPLETED: "bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300",
  DELAYED: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300",
  BEHIND_SCHEDULE: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300",
};

export default function UpcomingMilestonesCard({ milestones = [], isDark }) {
  const pagination = usePagination(milestones, {
    initialPageSize: 5,
    resetKey: milestones.map((m) => m.id).join(","),
  });

  return (
    <div
      className={`p-6 rounded-2xl border ${
        isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-sm"
      }`}
    >
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-teal-600 dark:text-cyan-400" />
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Upcoming Milestones</h2>
          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-cyan-300">
            {milestones.length}
          </span>
        </div>
        <Link
          to="/project-manager/schedule"
          className="text-xs font-bold text-teal-600 dark:text-cyan-400 hover:underline flex items-center gap-1"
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
        <>
          <div
            className={`rounded-xl border overflow-hidden ${
              isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
            }`}
          >
            <div className="overflow-x-auto [scrollbar-width:thin]">
              <table className="w-full text-left text-sm min-w-full">
                <thead
                  className={`text-[11px] font-bold uppercase tracking-wider ${
                    isDark ? "bg-slate-900/60 text-slate-400" : "bg-slate-50 text-slate-500"
                  } border-b border-slate-200 dark:border-slate-800`}
                >
                  <tr>
                    <th className="px-4 py-3.5">Milestone</th>
                    <th className="px-4 py-3.5">Project</th>
                    <th className="px-4 py-3.5">Due</th>
                    <th className="px-4 py-3.5">In charge</th>
                    <th className="px-4 py-3.5">Progress</th>
                    <th className="px-4 py-3.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {pagination.paginatedItems.map((milestone) => {
                    const statusLabel = milestone.status || "UPCOMING";
                    const style = STATUS_STYLES[statusLabel] || STATUS_STYLES.UPCOMING;
                    return (
                      <tr
                        key={milestone.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="px-4 py-4 align-top">
                          <p className="font-bold text-slate-900 dark:text-white line-clamp-1 max-w-[160px]">
                            {milestone.milestoneName}
                          </p>
                        </td>
                        <td className="px-4 py-4 align-top">
                          <p className="text-xs text-teal-600 dark:text-cyan-400 font-semibold line-clamp-1 max-w-[150px]">
                            {milestone.projectName}
                          </p>
                        </td>
                        <td className="px-4 py-4 align-top whitespace-nowrap">
                          <p className="text-xs font-semibold text-slate-900 dark:text-white">
                            {formatDate(milestone.dueDate)}
                          </p>
                        </td>
                        <td className="px-4 py-4 align-top">
                          <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-1 max-w-[140px]">
                            {milestone.assignedEngineer || "Unassigned"}
                          </p>
                        </td>
                        <td className="px-4 py-4 align-top min-w-[140px]">
                          <div className="flex items-center justify-between text-xs font-bold mb-1">
                            <span className="text-slate-900 dark:text-white">
                              {milestone.progressPercent || 0}%
                            </span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-teal-600"
                              style={{ width: `${milestone.progressPercent || 0}%` }}
                            />
                          </div>
                        </td>
                        <td className="px-4 py-4 align-top">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold ${style}`}
                          >
                            {statusLabel.replace("_", " ")}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            totalItems={pagination.totalItems}
            pageSize={pagination.pageSize}
            onPageChange={pagination.setPage}
            onPageSizeChange={pagination.setPageSize}
            itemLabel="milestones"
            isDark={isDark}
          />
        </>
      )}
    </div>
  );
}
