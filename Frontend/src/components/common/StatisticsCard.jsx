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
      className={`rounded-xl p-4 sm:p-5 border transition-all duration-150 ${
        onClick ? "cursor-pointer hover:border-blue-400 hover:shadow-md" : ""
      } ${
        active ? currentTheme.activeRing : ""
      } bg-white dark:bg-[#0f1d36] border-slate-200/80 dark:border-slate-800/80 shadow-xs ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
            {title}
          </p>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
              {value}
            </span>
          </div>
          {(subtitle || trendLabel) && (
            <div className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              {trend === "up" && (
                <span className="inline-flex items-center text-emerald-600 dark:text-emerald-400 font-bold">
                  <TrendingUp className="w-3.5 h-3.5 mr-0.5" />
                </span>
              )}
              {trend === "down" && (
                <span className="inline-flex items-center text-rose-600 dark:text-rose-400 font-bold">
                  <TrendingDown className="w-3.5 h-3.5 mr-0.5" />
                </span>
              )}
              <span className="truncate">{trendLabel || subtitle}</span>
            </div>
          )}
        </div>

        {Icon && (
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border ${currentTheme.iconBg}`}
          >
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>
    </div>
  );
}
