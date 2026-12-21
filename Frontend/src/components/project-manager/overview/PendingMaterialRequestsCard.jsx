import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2, ClipboardCheck, Package } from "lucide-react";
import { formatCurrency, formatDate } from "../../../utils/pmHelpers.js";

export default function PendingMaterialRequestsCard({ requests = [], isDark }) {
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
            <Package className="w-5 h-5 text-blue-600 dark:text-cyan-400" />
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
          className="text-xs sm:text-sm font-bold text-blue-600 dark:text-cyan-400 hover:underline flex items-center gap-1"
        >
          <span>Manage Materials</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="space-y-3.5">
        {requests.length === 0 ? (
          <div className="p-8 text-center text-slate-500">
            <CheckCircle2 className="w-10 h-10 mx-auto text-emerald-500 mb-2 opacity-80" />
            <p className="text-sm font-bold mt-2 text-slate-700 dark:text-slate-300">
              All material requisitions have been processed!
            </p>
            <p className="text-xs text-slate-400 mt-0.5">No pending items requiring Project Manager sign-off.</p>
          </div>
        ) : (
          requests.map((req) => {
            const reviewPath = req.activityId
              ? `/project-manager/activities?activityId=${req.activityId}`
              : "/project-manager/materials";
            return (
              <div
                key={req.id}
                className={`p-5 rounded-2xl border transition-all ${
                  isDark ? "bg-slate-900/60 border-slate-800" : "bg-slate-50/70 border-slate-200/80"
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-lg bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-cyan-300 border border-blue-200 dark:border-blue-800">
                        {req.requestNumber}
                      </span>
                      <span className="text-sm font-extrabold text-slate-900 dark:text-white">{req.projectName}</span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                          req.urgency === "Critical"
                            ? "bg-rose-500 text-white"
                            : req.urgency === "High"
                            ? "bg-amber-500 text-white"
                            : "bg-blue-500 text-white"
                        }`}
                      >
                        {req.urgency} Urgency
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                        PENDING
                      </span>
                    </div>

                    <p className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200 leading-snug flex items-center gap-1.5">
                      <Package className="w-4 h-4 text-slate-500 shrink-0" />
                      <span>{req.requestedMaterials}</span>
                    </p>

                    <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
                      <span>
                        Requester:{" "}
                        <strong className="text-slate-700 dark:text-slate-200">
                          {req.requestingEngineer || req.requestingSiteEngineer || req.siteEngineer}
                        </strong>
                      </span>
                      <span>•</span>
                      <span>Date: {formatDate(req.requestDate)}</span>
                      <span>•</span>
                      <span>
                        Estimated Value:{" "}
                        <strong className="text-emerald-600 dark:text-emerald-400 font-bold">
                          {formatCurrency(req.totalEstimatedCost)}
                        </strong>
                      </span>
                    </div>

                    {req.justification && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 italic bg-white/50 dark:bg-slate-950/30 px-3 py-1.5 rounded-lg border border-slate-200/40 dark:border-slate-800/60 mt-1">
                        &ldquo;{req.justification}&rdquo;
                      </p>
                    )}
                  </div>

                  <div className="shrink-0">
                    <Link
                      to={reviewPath}
                      className="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs font-bold shadow-sm shadow-emerald-600/30 transition-all transform active:scale-95 inline-flex items-center gap-1.5"
                    >
                      <ClipboardCheck className="w-3.5 h-3.5" />
                      <span>Review in Activity</span>
                    </Link>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
