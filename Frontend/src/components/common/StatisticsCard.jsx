import React from "react";
import { TrendingUp, TrendingDown } from "lucide-react";

/**
 * StatisticsCard Component
 * Displays key summary metrics in a clean, consistent, professional card
 * Subtle shadows, clear typography, dark navy / light workspace support
 */
export default function StatisticsCard({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
  trendLabel,
  color = "blue", // "blue", "emerald", "amber", "rose", "purple", "slate"
  onClick,
  active = false,
  className = "",
}) {
  const colorMap = {
    blue: {
      iconBg: "bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400 border-blue-100 dark:border-blue-900/50",
      activeRing: "ring-2 ring-blue-500",
    },
    emerald: {
      iconBg: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400 border-emerald-100 dark:border-emerald-900/50",
      activeRing: "ring-2 ring-emerald-500",
    },
    amber: {
      iconBg: "bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400 border-amber-100 dark:border-amber-900/50",
      activeRing: "ring-2 ring-amber-500",
    },
    rose: {
      iconBg: "bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400 border-rose-100 dark:border-rose-900/50",
      activeRing: "ring-2 ring-rose-500",
    },
    purple: {
      iconBg: "bg-purple-50 text-purple-600 dark:bg-purple-950/60 dark:text-purple-400 border-purple-100 dark:border-purple-900/50",
      activeRing: "ring-2 ring-purple-500",
    },
    slate: {
      iconBg: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700",
      activeRing: "ring-2 ring-slate-400",
    },
  };

  const currentTheme = colorMap[color] || colorMap.blue;

  return (
    <div
      onClick={onClick}
      className={`rounded-xl p-3.5 sm:p-4 border transition-all duration-150 ${
        onClick ? "cursor-pointer hover:border-blue-400 hover:shadow-xs" : ""
      } ${
        active ? currentTheme.activeRing : ""
      } bg-white dark:bg-[#0f1d36] border-slate-200/80 dark:border-slate-800/80 shadow-xs ${className}`}
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 leading-tight">
            {title}
          </p>
          <div className="mt-1 flex items-baseline gap-1.5 flex-wrap">
            <span className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {value}
            </span>
          </div>
          {(subtitle || trendLabel) && (
            <div className="mt-1 flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 leading-tight">
              {trend === "up" && (
                <span className="inline-flex items-center text-emerald-600 dark:text-emerald-400 font-bold shrink-0">
                  <TrendingUp className="w-3.5 h-3.5 mr-0.5" />
                </span>
              )}
              {trend === "down" && (
                <span className="inline-flex items-center text-rose-600 dark:text-rose-400 font-bold shrink-0">
                  <TrendingDown className="w-3.5 h-3.5 mr-0.5" />
                </span>
              )}
              <span>{trendLabel || subtitle}</span>
            </div>
          )}
        </div>

        {Icon && (
          <div
            className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 border ${currentTheme.iconBg}`}
          >
            <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
        )}
      </div>
    </div>
  );
}
