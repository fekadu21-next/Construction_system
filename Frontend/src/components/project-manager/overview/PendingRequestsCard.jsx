import { Link } from "react-router-dom";
import { ArrowRight, ClipboardCheck, Package, Truck, Users } from "lucide-react";
import { formatDate } from "../../../utils/pmHelpers.js";
import Pagination, { usePagination } from "../../common/Pagination.jsx";

const URGENCY_STYLES = {
  Critical: "bg-rose-500 text-white",
  High: "bg-amber-500 text-white",
  Medium: "bg-teal-500 text-white",
  Low: "bg-slate-500 text-white",
};

const TYPE_META = {
  MATERIAL: {
    label: "Material",
    icon: Package,
    badge: "bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-300",
    rowIcon: "text-teal-600 dark:text-teal-400",
  },
  EQUIPMENT: {
    label: "Equipment",
    icon: Truck,
    badge: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
    rowIcon: "text-amber-600 dark:text-amber-400",
  },
  WORKFORCE: {
    label: "Workforce",
    icon: Users,
    badge: "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300",
    rowIcon: "text-indigo-600 dark:text-indigo-400",
  },
};

const STATUS_STYLES = {
  PENDING: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  PENDING_PM: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
};

function getTypeMeta(type) {
  return TYPE_META[String(type || "MATERIAL").toUpperCase()] || TYPE_META.MATERIAL;
}

function getReviewPath(req) {
  if (req.reviewPath) return req.reviewPath;
  const projectQuery = req.projectId ? `&projectId=${req.projectId}` : "";
  if (req.type === "EQUIPMENT") return `/project-manager/equipment?tab=requests${projectQuery}`;
  if (req.type === "WORKFORCE") return `/project-manager/workforce?tab=requests${projectQuery}`;
  if (req.activityId) return `/project-manager/activities?activityId=${req.activityId}`;
  return `/project-manager/materials?tab=requests${projectQuery}`;
}

export default function PendingRequestsCard({ requests = [], isDark }) {
  const pagination = usePagination(requests, {
    initialPageSize: 5,
    resetKey: requests.map((r) => `${r.type || "MATERIAL"}:${r.id}`).join(","),
  });

  return (
    <div
      id="pending-requests-section"
      className={`p-6 rounded-2xl border ${
        isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-sm"
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ClipboardCheck className="w-5 h-5 text-teal-600 dark:text-cyan-400" />
            <span>Pending Requests</span>
            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
              {requests.length}
            </span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Newly submitted material, equipment and workforce requests awaiting your review, newest first.
          </p>
        </div>
      </div>

      {requests.length === 0 ? (
        <div className="p-8 text-center text-slate-500">
          <ClipboardCheck className="w-10 h-10 mx-auto text-emerald-500 mb-2 opacity-80" />
          <p className="text-sm font-bold mt-2 text-slate-700 dark:text-slate-300">
            All requests have been processed!
          </p>
          <p className="text-xs text-slate-400 mt-0.5">
            No new material, equipment or workforce requests require Project Manager sign-off.
          </p>
        </div>
      ) : (
        <>
          <div
            className={`rounded-xl border overflow-hidden ${
              isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
            }`}
          >
            <div className="overflow-x-auto [scrollbar-width:thin]">
              <table className="w-full text-left text-sm min-w-[980px]">
                <thead
                  className={`text-[11px] font-bold uppercase tracking-wider ${
                    isDark ? "bg-slate-900/60 text-slate-400" : "bg-slate-50 text-slate-500"
                  } border-b border-slate-200 dark:border-slate-800`}
                >
                  <tr>
                    <th className="px-4 py-3.5">Type</th>
                    <th className="px-4 py-3.5">Request #</th>
                    <th className="px-4 py-3.5">Project</th>
                    <th className="px-4 py-3.5">Request Details</th>
                    <th className="px-4 py-3.5">Requester</th>
                    <th className="px-4 py-3.5">Date</th>
                    <th className="px-4 py-3.5">Urgency</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {pagination.paginatedItems.map((req) => {
                    const typeMeta = getTypeMeta(req.type);
                    const TypeIcon = typeMeta.icon;
                    const urgencyStyle = URGENCY_STYLES[req.urgency] || URGENCY_STYLES.Medium;
                    const summary =
                      req.summary ||
                      req.requestedMaterials ||
                      (req.equipmentName ? `${req.quantity} × ${req.equipmentName}` : "") ||
                      req.detail ||
                      "Request";
                    return (
                      <tr
                        key={`${req.type || "MATERIAL"}-${req.id}`}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="px-4 py-4 align-top">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${typeMeta.badge}`}
                          >
                            <TypeIcon className="w-3 h-3" />
                            {typeMeta.label}
                          </span>
                        </td>
                        <td className="px-4 py-4 align-top">
                          <span className="font-mono text-[11px] font-bold px-2.5 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 whitespace-nowrap">
                            {req.requestNumber}
                          </span>
                        </td>
                        <td className="px-4 py-4 align-top">
                          <p className="font-bold text-slate-900 dark:text-white line-clamp-1 max-w-[160px]">
                            {req.projectName}
                          </p>
                          {req.projectCode && (
                            <p className="text-[10px] font-semibold text-slate-400 mt-0.5">{req.projectCode}</p>
                          )}
                        </td>
                        <td className="px-4 py-4 align-top">
                          <div
                            className="flex items-start gap-1.5 max-w-[240px]"
                            title={[summary, req.detail].filter(Boolean).join(" — ")}
                          >
                            <TypeIcon className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${typeMeta.rowIcon}`} />
                            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 line-clamp-2 leading-4">
                              {summary}
                              {req.detail ? (
                                <span className="font-normal text-slate-400"> — {req.detail}</span>
                              ) : null}
                            </p>
                          </div>
                        </td>
                        <td className="px-4 py-4 align-top">
                          <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-1 max-w-[140px]">
                            {req.requesterName ||
                              req.requestingEngineer ||
                              req.requestingSiteEngineer ||
                              req.siteEngineer ||
                              "Unassigned"}
                          </p>
                        </td>
                        <td className="px-4 py-4 align-top whitespace-nowrap">
                          <p className="text-xs font-semibold text-slate-900 dark:text-white">
                            {formatDate(req.requestDate)}
                          </p>
                        </td>
                        <td className="px-4 py-4 align-top">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${urgencyStyle}`}
                          >
                            {req.urgency || "Medium"}
                          </span>
                        </td>
                        <td className="px-4 py-4 align-top">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-bold whitespace-nowrap ${
                              STATUS_STYLES[req.status] ||
                              "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                            }`}
                          >
                            {req.statusLabel || req.status}
                          </span>
                        </td>
                        <td className="px-4 py-4 align-top text-right">
                          <Link
                            to={getReviewPath(req)}
                            className="px-3 py-1.5 rounded-xl border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-[11px] font-bold transition-all inline-flex items-center gap-1"
                          >
                            <ClipboardCheck className="w-3 h-3" />
                            <span>Review</span>
                            <ArrowRight className="w-3 h-3" />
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
