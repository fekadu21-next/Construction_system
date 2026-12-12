import { Link } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Package,
} from "lucide-react";

export default function OverviewNeedsAttention({
  isDark,
  pendingWorkLogs = 0,
  pendingMaterialRequests = 0,
}) {
  const items = [
    {
      key: "logs",
      caption: "Work logs to review",
      hint: "Approve or return daily site logs",
      count: pendingWorkLogs,
      to: "/project-manager/schedule?reviews=1",
      icon: ClipboardList,
      tone: "text-amber-600 dark:text-amber-400 bg-amber-500/10",
    },
    {
      key: "materials",
      caption: "Material requests",
      hint: "Pending your approval",
      count: pendingMaterialRequests,
      to: "/project-manager/materials",
      icon: Package,
      tone: "text-blue-600 dark:text-blue-400 bg-blue-500/10",
    },
  ];

  const total = pendingWorkLogs + pendingMaterialRequests;

  return (
    <div
      className={`p-4 rounded-2xl border ${
        isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
      }`}
    >
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <ClipboardCheck className="w-4 h-4 text-slate-400" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Needs your attention</h2>
          {total > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[10px] font-black">
              {total}
            </span>
          )}
        </div>
      </div>

      {total === 0 ? (
        <div className="flex items-center gap-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="w-4 h-4" />
          You are all caught up. No pending reviews or approvals.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.key}
                to={item.to}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl border transition-colors ${
                  item.count > 0
                    ? isDark
                      ? "border-slate-700 hover:border-slate-500 bg-slate-900/40"
                      : "border-slate-200 hover:border-slate-300 bg-slate-50/60"
                    : isDark
                    ? "border-slate-800 opacity-60"
                    : "border-slate-100 opacity-60"
                }`}
              >
                <span className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${item.tone}`}>
                  <Icon className="w-4 h-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold text-slate-800 dark:text-slate-100 truncate">
                    {item.caption}
                  </p>
                  <p className="text-[10px] text-slate-400 truncate">{item.hint}</p>
                </div>
                <span className="text-base font-black tabular-nums text-slate-900 dark:text-white">
                  {item.count}
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
