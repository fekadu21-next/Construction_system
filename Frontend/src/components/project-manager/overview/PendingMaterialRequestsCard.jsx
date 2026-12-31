import { Link } from "react-router-dom";
import { ArrowRight, Package, ClipboardCheck } from "lucide-react";
import { formatCurrency, formatDate } from "../../../utils/pmHelpers.js";
import Pagination, { usePagination } from "../../common/Pagination.jsx";

const URGENCY_STYLES = {
  Critical: "bg-rose-500 text-white",
  High: "bg-amber-500 text-white",
  Medium: "bg-teal-500 text-white",
  Low: "bg-slate-500 text-white",
};

export default function PendingMaterialRequestsCard({ requests = [], isDark }) {
  const pagination = usePagination(requests, {
    initialPageSize: 5,
    resetKey: requests.map((r) => r.id).join(","),
  });

  return (
    <div
      id="material-requests-section"
      className={`p-6 rounded-2xl border ${
        isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-sm"
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Package className="w-5 h-5 text-teal-600 dark:text-cyan-400" />
            <span>Pending Material Requests</span>
            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
              {requests.length}
            </span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Additional material requests raised by Site Engineers. Open the related activity to approve quantities.
          </p>
        </div>

        <Link
          to="/project-manager/materials"
          className="text-xs sm:text-sm font-bold text-teal-600 dark:text-cyan-400 hover:underline flex items-center gap-1"
        >
          <span>Manage Materials</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {requests.length === 0 ? (
        <div className="p-8 text-center text-slate-500">
          <ClipboardCheck className="w-10 h-10 mx-auto text-emerald-500 mb-2 opacity-80" />
          <p className="text-sm font-bold mt-2 text-slate-700 dark:text-slate-300">
            All material requisitions have been processed!
          </p>
          <p className="text-xs text-slate-400 mt-0.5">No pending items requiring Project Manager sign-off.</p>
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
                    <th className="px-4 py-3.5">Request #</th>
                    <th className="px-4 py-3.5">Project</th>
                    <th className="px-4 py-3.5">Materials</th>
                    <th className="px-4 py-3.5">Requester</th>
                    <th className="px-4 py-3.5">Date</th>
                    <th className="px-4 py-3.5 text-right">Est. Value</th>
                    <th className="px-4 py-3.5">Urgency</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {pagination.paginatedItems.map((req) => {
                    const reviewPath = req.activityId
                      ? `/project-manager/activities?activityId=${req.activityId}`
                      : "/project-manager/materials";
                    const urgencyStyle = URGENCY_STYLES[req.urgency] || URGENCY_STYLES.Medium;
                    return (
                      <tr
                        key={req.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="px-4 py-4 align-top">
                          <span className="font-mono text-[11px] font-bold px-2.5 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 whitespace-nowrap">
                            {req.requestNumber}
                          </span>
                        </td>
                        <td className="px-4 py-4 align-top">
                          <p className="font-bold text-slate-900 dark:text-white line-clamp-1 max-w-[160px]">
                            {req.projectName}
                          </p>
                        </td>
                        <td className="px-4 py-4 align-top">
                          <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 max-w-[180px] flex items-center gap-1.5">
                            <Package className="w-3 h-3 text-slate-400 shrink-0 mt-0.5" />
                            <span>{req.requestedMaterials}</span>
                          </p>
                        </td>
                        <td className="px-4 py-4 align-top">
                          <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-1 max-w-[140px]">
                            {req.requestingEngineer || req.requestingSiteEngineer || req.siteEngineer || "Unassigned"}
                          </p>
                        </td>
                        <td className="px-4 py-4 align-top whitespace-nowrap">
                          <p className="text-xs font-semibold text-slate-900 dark:text-white">
                            {formatDate(req.requestDate)}
                          </p>
                        </td>
                        <td className="px-4 py-4 align-top text-right whitespace-nowrap">
                          <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                            {formatCurrency(req.totalEstimatedCost)}
                          </span>
                        </td>
                        <td className="px-4 py-4 align-top">
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${urgencyStyle}`}>
                            {req.urgency}
                          </span>
                        </td>
                        <td className="px-4 py-4 align-top">
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                            PENDING
                          </span>
                        </td>
                        <td className="px-4 py-4 align-top text-right">
                          <Link
                            to={reviewPath}
                            className="px-3 py-1.5 rounded-xl border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-[11px] font-bold transition-all inline-flex items-center gap-1"
                          >
                            <ClipboardCheck className="w-3 h-3" />
                            <span>Review</span>
                          </Link>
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
            itemLabel="requests"
            isDark={isDark}
          />
        </>
      )}
    </div>
  );
}
