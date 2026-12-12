import { ClipboardList, UserPlus } from "lucide-react";
import { formatDate } from "../../../utils/pmHelpers.js";

const STATUS_TABS = ["ALL", "PENDING", "APPROVED", "REJECTED"];

const STATUS_STYLES = {
  PENDING: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  APPROVED: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  REJECTED: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300",
};

export default function SiteEngineerRequestsPanel({
  requests = [],
  counts = {},
  statusFilter = "ALL",
  onStatusChange,
  onRequestEngineer,
  loading,
  isDark,
}) {
  return (
    <div
      className={`p-6 rounded-2xl border ${
        isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-sm"
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-blue-600 dark:text-cyan-400" />
            <span>Site Engineer Requests</span>
            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-cyan-300">
              {counts.ALL || 0}
            </span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Track additional Site Engineer requests submitted to the General Manager.
          </p>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => onStatusChange(tab)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
                statusFilter === tab
                  ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm shadow-blue-600/30"
                  : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              {tab} ({counts[tab] || 0})
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="text-center py-10 text-slate-500">
          <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
          <span className="text-xs font-semibold">Loading requests...</span>
        </div>
      ) : requests.length === 0 ? (
        <div className="p-8 text-center text-slate-500 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
          <UserPlus className="w-9 h-9 mx-auto text-slate-400 mb-2 opacity-70" />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-300">No requests in this category</p>
          <p className="text-xs text-slate-400 mt-0.5">
            Use the Request action on a project to ask the General Manager for more Site Engineers.
          </p>
          <button
            type="button"
            onClick={onRequestEngineer}
            className="mt-3 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold shadow-sm inline-flex items-center gap-1.5"
          >
            <UserPlus className="w-3.5 h-3.5" />
            New Request
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto [scrollbar-width:thin]">
          <table className="w-full text-left text-sm min-w-[980px]">
            <thead
              className={`text-[11px] font-bold uppercase tracking-wider ${
                isDark ? "bg-slate-900/60 text-slate-400" : "bg-slate-50 text-slate-500"
              } border-y border-slate-200 dark:border-slate-800`}
            >
              <tr>
                <th className="px-4 py-3">Request #</th>
                <th className="px-4 py-3">Project</th>
                <th className="px-4 py-3 text-center">Engineers</th>
                <th className="px-4 py-3">Required Skills</th>
                <th className="px-4 py-3">Reason</th>
                <th className="px-4 py-3">Submitted</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">GM Review</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {requests.map((req) => (
                <tr key={req.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                  <td className="px-4 py-3 align-top">
                    <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 whitespace-nowrap">
                      {req.requestNumber}
                    </span>
                  </td>
                  <td className="px-4 py-3 align-top">
                    <p className="text-xs font-bold text-slate-900 dark:text-white max-w-[190px]">
                      {req.projectName}
                    </p>
                    {req.projectCode && (
                      <p className="text-[10px] text-slate-400 font-mono mt-0.5">{req.projectCode}</p>
                    )}
                  </td>
                  <td className="px-4 py-3 align-top text-center">
                    <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-cyan-300 text-xs font-black">
                      {req.numberOfEngineers}
                    </span>
                  </td>
                  <td className="px-4 py-3 align-top">
                    <p className="text-xs text-slate-700 dark:text-slate-300 max-w-[180px]">{req.requiredSkills}</p>
                  </td>
                  <td className="px-4 py-3 align-top">
                    <p className="text-xs text-slate-600 dark:text-slate-400 max-w-[220px] line-clamp-2">
                      {req.reason}
                    </p>
                  </td>
                  <td className="px-4 py-3 align-top whitespace-nowrap">
                    <span className="text-xs text-slate-600 dark:text-slate-300">
                      {formatDate(req.createdAt)}
                    </span>
                  </td>
                  <td className="px-4 py-3 align-top">
                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        STATUS_STYLES[req.status] || STATUS_STYLES.PENDING
                      }`}
                    >
                      {req.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 align-top">
                    {req.reviewNotes || req.reviewedByName ? (
                      <div className="max-w-[200px]">
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2">
                          {req.reviewNotes || "Reviewed"}
                        </p>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          {req.reviewedByName || "General Manager"}
                          {req.reviewedAt ? ` • ${formatDate(req.reviewedAt)}` : ""}
                        </p>
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-400 italic">Awaiting decision</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
