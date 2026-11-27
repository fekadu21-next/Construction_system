import React from "react";

/**
 * Tabs
 * tabs: [{ id | key, label, icon?, count?, disabled? }]
 */
export default function Tabs({
  tabs = [],
  activeTab,
  onChange,
  className = "",
  size = "md", // "sm" | "md"
  label,
}) {
  if (!tabs || tabs.length === 0) return null;

  const padding = size === "sm" ? "px-3 py-1.5" : "px-3.5 py-2";

  return (
    <div
      role="tablist"
      aria-label={label}
      className={`flex items-center gap-1.5 overflow-x-auto no-scrollbar p-1 bg-slate-100 dark:bg-slate-900/90 rounded-xl border border-slate-200/90 dark:border-slate-800 select-none ${className}`}
    >
      {tabs.map((tab) => {
        const id = tab.id ?? tab.key;
        const isActive = activeTab === id;
        const Icon = tab.icon;
        const hasCount = tab.count !== undefined && tab.count !== null;

        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={isActive}
            disabled={tab.disabled}
            onClick={() => onChange?.(id)}
            className={`inline-flex items-center gap-2 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 border transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 disabled:opacity-50 disabled:cursor-not-allowed ${padding} ${
              isActive
                ? "bg-white dark:bg-slate-800 text-blue-600 dark:text-cyan-400 shadow-xs border-slate-200/90 dark:border-slate-700"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-800/60 border-transparent"
            }`}
          >
            {Icon && (
              <Icon
                aria-hidden="true"
                className={`w-3.5 h-3.5 shrink-0 ${
                  isActive ? "text-blue-600 dark:text-cyan-400" : "text-slate-400 dark:text-slate-500"
                }`}
              />
            )}
            <span>{tab.label}</span>
            {hasCount && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold border ${
                  isActive
                    ? "bg-blue-50 text-blue-600 dark:bg-cyan-950/80 dark:text-cyan-300 border-blue-200 dark:border-cyan-800"
                    : "bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border-transparent"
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