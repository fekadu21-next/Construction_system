import { AlertTriangle, Clock, Package, UserPlus } from "lucide-react";
import Pagination, { usePagination } from "../../common/Pagination.jsx";

const STATUS_STYLES = {
  PENDING: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900",
  PARTIALLY_APPROVED: "bg-teal-100 text-teal-800 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-900",
  APPROVED: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900",
  REJECTED: "bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-900",
  CHANGES_REQUESTED: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900",
  FULFILLED: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900",
  CANCELLED: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
};

const ACTIONABLE = new Set(["PENDING", "PARTIALLY_APPROVED", "CHANGES_REQUESTED"]);

const formatDate = (value) => {
  if (!value) return "â€”";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "â€”" : date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
};

export default function WorkforceRequestsTab({ isDark, requests, onDecision, onRequestFromHr }) {
  const items = requests || [];
  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalPages,
    paginatedItems,
  } = usePagination(items, {
    initialPageSize: 5,
    resetKey: `${items.length}|${items[0]?.id || ""}`,
  });
  const mutedText = isDark ? "text-slate-400" : "text-slate-500";
  const headClass = `text-[10px] font-black uppercase tracking-wide ${mutedText}`;

  return (
    <div className="space-y-4">
      <div className={`rounded-2xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${isDark ? "bg-slate-900/60 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
        <div className="flex items-center gap-2">
          <Package className="w-4 h-4 text-slate-400" />
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            {items.length} request{items.length === 1 ? "" : "s"} Â· {items.filter((r) => ACTIONABLE.has(r.status)).length} awaiting action
          </p>
        </div>
        {onRequestFromHr && (
          <button
            type="button"
            onClick={() => onRequestFromHr("")}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-teal-600 text-white hover:bg-teal-700"
          >
            <UserPlus className="w-3.5 h-3.5" /> Request worker from HR
          </button>
        )}
      </div>

      <div className={`rounded-2xl border overflow-hidden ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}>
        <div className="px-5 py-4 border-b border-slate-200/70 dark:border-slate-800">
          <h2 className="text-sm font-black tracking-tight">Workforce requests</h2>
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Approve Site Engineer workforce requests to forward them to HR, or request additional workers directly from HR.
          </p>
        </div>

        {items.length === 0 ? (
          <div className="p-10 text-center">
            <Clock className={`w-6 h-6 mx-auto ${mutedText}`} />
            <p className="text-sm font-bold mt-2">No workforce requests</p>
            <p className={`text-xs ${mutedText} mt-1`}>Requests raised by Site Engineers will appear here.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className={`border-b ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                  <th className={`px-5 py-2.5 ${headClass}`}>Request</th>
                  <th className={`px-3 py-2.5 ${headClass}`}>Activity</th>
                  <th className={`px-3 py-2.5 ${headClass}`}>Requested by</th>
                  <th className={`px-3 py-2.5 ${headClass}`}>Items</th>
                  <th className={`px-3 py-2.5 ${headClass}`}>Priority</th>
                  <th className={`px-3 py-2.5 ${headClass}`}>Status</th>
                  <th className={`px-3 py-2.5 ${headClass}`}>Date</th>
                  <th className={`px-5 py-2.5 ${headClass} text-right`}>Action</th>
                </tr>
              </thead>
              <tbody>
                {paginatedItems.map((request) => (
                  <tr key={request.id} className={`border-b last:border-0 ${isDark ? "border-slate-800/70" : "border-slate-100"}`}>
                    <td className="px-5 py-3">
                      <p className="font-mono text-[11px] font-bold">{request.requestNumber}</p>
                    </td>
                    <td className="px-3 py-3 text-xs font-semibold">
                      <p className="max-w-[200px] truncate">{request.activityTitle || "Project request"}</p>
                    </td>
                    <td className="px-3 py-3 text-xs font-semibold">{request.requestedByName || "â€”"}</td>
                    <td className="px-3 py-3 text-xs">
                      <p className="font-bold tabular-nums">{request.items?.length || 0}</p>
                    </td>
                    <td className="px-3 py-3 text-xs font-semibold">{request.priority || "NORMAL"}</td>
                    <td className="px-3 py-3">
                      <span className={`inline-block px-2 py-0.5 rounded-full border text-[9px] font-black uppercase tracking-wide ${STATUS_STYLES[request.status] || "bg-slate-100 text-slate-600 border-slate-200"}`}>
                        {request.status.replaceAll("_", " ")}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-[11px] font-semibold text-slate-500 whitespace-nowrap">{formatDate(request.createdAt)}</td>
                    <td className="px-5 py-3 text-right">
                      {ACTIONABLE.has(request.status) ? (
                        <button
                          onClick={() => onDecision(request)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-bold bg-teal-600 text-white hover:bg-teal-700"
                        >
                          Review &amp; Send to HR <AlertTriangle className="w-3 h-3" />
                        </button>
                      ) : ["APPROVED", "PARTIALLY_APPROVED"].includes(request.status) ? (
                        request.hrStatus === "APPROVED" ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wide bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
                            HR Approved ({request.hrAssignedCount}/{request.hrApprovedCount})
                          </span>
                        ) : request.hrStatus === "PARTIALLY_ASSIGNED" ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wide bg-teal-500/10 text-teal-600 dark:text-teal-400 border border-teal-500/25">
                            HR Partial ({request.hrAssignedCount}/{request.hrApprovedCount})
                          </span>
                        ) : (
                          <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400">Sent to HR (Pending)</span>
                        )
                      ) : (
                        <span className="text-[11px] font-semibold text-slate-400">â€”</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {items.length > 0 && (
          <div className="px-4 border-t border-slate-200/70 dark:border-slate-800">
            <Pagination
              page={page}
              totalPages={totalPages}
              totalItems={items.length}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
              itemLabel="workforce requests"
              isDark={isDark}
            />
          </div>
        )}
      </div>
    </div>
  );
}
