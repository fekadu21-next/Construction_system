import React from "react";

/**
 * Tabs Component
 * Standardized, high-contrast tab bar for Construction Management System:
 * - Distinct active-tab state with solid background, border, and accent color
 * - Highly readable inactive tabs with hover state
 * - Optional badge counts and icons
 * - Responsive horizontal scrolling on smaller screens
 */
export default function Tabs({
  tabs = [],
  activeTab,
  onChange,
  className = "",
  size = "md", // "sm" | "md"
}) {
  if (!tabs || tabs.length === 0) return null;

  return (
    <div
      className={`flex items-center gap-1.5 overflow-x-auto p-1 bg-slate-100 dark:bg-slate-900/90 rounded-xl border border-slate-200/90 dark:border-slate-800 scrollbar-none select-none ${className}`}
      role="tablist"
    >
      {tabs.map((tab) => {
        const id = tab.id !== undefined ? tab.id : tab.key;
        const isActive = activeTab === id;
        const Icon = tab.icon;

        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange && onChange(id)}
            className={`inline-flex items-center gap-2 rounded-lg font-bold transition-all whitespace-nowrap shrink-0 ${
              size === "sm" ? "px-3 py-1.5 text-xs" : "px-3.5 py-2 text-xs"
            } ${
              isActive
                ? "bg-white dark:bg-slate-800 text-blue-600 dark:text-cyan-400 shadow-xs border border-slate-200/90 dark:border-slate-700"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-800/60 border border-transparent"
            }`}
          >
            {Icon && (
              <Icon
                className={`w-3.5 h-3.5 shrink-0 ${
                  isActive
                    ? "text-blue-600 dark:text-cyan-400"
                    : "text-slate-400 dark:text-slate-500"
                }`}
              />
            )}
            <span>{tab.label}</span>
            {tab.count !== undefined && tab.count !== null && (
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                  isActive
                    ? "bg-blue-50 text-blue-600 dark:bg-cyan-950/80 dark:text-cyan-300 border border-blue-200 dark:border-cyan-800"
                    : "bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
