import { useEffect, useState } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import { siteEngineerService } from "../../../services/siteEngineerService.js";
import Pagination, { usePagination } from "../../common/Pagination.jsx";

const STATUS_STYLES = {
  PENDING: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900",
  PARTIALLY_APPROVED:
    "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-900",
  APPROVED:
    "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900",
  REJECTED: "bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-900",
};

const TYPE_STYLES = {
  MATERIAL: "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300",
  WORKFORCE: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
  EQUIPMENT: "bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300",
};

const formatQty = (value) => Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });

export default function ResourceRequestsList({ activityId, isDark, refreshToken = 0 }) {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalPages,
    paginatedItems: pagedRequests,
  } = usePagination(requests, {
    initialPageSize: 5,
    resetKey: `${activityId}|${refreshToken}`,
  });

  useEffect(() => {
    let active = true;
    siteEngineerService.getActivityResourceRequests(activityId).then((result) => {
      if (!active) return;
      if (result.success) {
        setRequests(result.data || []);
        setError("");
      } else {
        setError(result.error);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [activityId, refreshToken]);

  if (loading && requests.length === 0) {
    return (
      <div className="flex items-center justify-center py-6 text-xs text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin mr-2" /> Loading resource requests...
      </div>
    );
  }

  if (error) {
    return <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">{error}</p>;
  }

  if (requests.length === 0) {
    return (
      <p className="text-xs text-slate-500">
        No resource requests for this activity. Use Request resources to ask for material, workforce or equipment.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {pagedRequests.map((request) => (
        <div
          key={request.id}
          className={`p-3 rounded-xl border ${isDark ? "border-slate-800 bg-slate-900/40" : "border-slate-200 bg-white"}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] font-bold text-slate-800 dark:text-slate-100">
                {request.requestNumber}
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                  STATUS_STYLES[request.status] || "bg-slate-100 text-slate-600 border-slate-200"
                }`}
              >
                {request.status.replaceAll("_", " ")}
              </span>
            </div>
            <span className="text-[10px] text-slate-400">
              {request.createdAt ? new Date(request.createdAt).toLocaleDateString() : ""}
            </span>
          </div>

          <div className="mt-1.5 space-y-1">
            {(request.items || []).map((item) => (
              <div key={item.id} className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className={`px-1.5 py-0.5 rounded text-[9px] font-black ${TYPE_STYLES[item.type] || ""}`}>
                  {item.type}
                </span>
                <span className="font-bold text-slate-700 dark:text-slate-200">{item.resourceName}</span>
                <span className="text-slate-500">
                  requested {formatQty(item.requestedQuantity)} {item.unit}
                </span>
                {item.approvedQuantity !== null && (
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                    · approved {formatQty(item.approvedQuantity)} {item.unit}
                  </span>
                )}
              </div>
            ))}
          </div>

          {request.reason && <p className="text-[11px] text-slate-500 italic mt-1">&ldquo;{request.reason}&rdquo;</p>}
          {request.reviewNotes && (
            <p className="text-[11px] text-amber-700 dark:text-amber-300 mt-1 flex items-start gap-1">
              <AlertTriangle className="w-3 h-3 mt-0.5" /> PM note: {request.reviewNotes}
            </p>
          )}
        </div>
      ))}

      {requests.length > 0 && (
        <Pagination
          page={page}
          totalPages={totalPages}
          totalItems={requests.length}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          itemLabel="requests"
          isDark={isDark}
        />
      )}
    </div>
  );
}
