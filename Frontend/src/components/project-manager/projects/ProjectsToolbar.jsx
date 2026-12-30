import { RefreshCw, Search, X, LayoutGrid, List } from "lucide-react";

export default function ProjectsToolbar({
  search,
  onSearch,
  activeStatus,
  onClearFilters,
  filteredCount,
  totalCount,
  onRefresh,
  loading,
  isDark,
  view,
  onViewToggle,
}) {
  const hasFilters = Boolean(search) || activeStatus !== "ALL";

  return (
    <div
      className={`p-4 sm:p-5 rounded-2xl border ${
        isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
          <span>
            Showing <strong className="text-slate-900 dark:text-white">{filteredCount}</strong> of{" "}
            <strong className="text-slate-900 dark:text-white">{totalCount}</strong> projects
          </span>
          {hasFilters && (
            <button
              type="button"
              onClick={onClearFilters}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-cyan-300 text-[11px] font-bold hover:underline"
            >
              <X className="w-3 h-3" />
              Clear filters
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-3.5 h-3.5" />
            <input
              type="text"
              placeholder="Search by code, name, location or engineer..."
              value={search}
              onChange={(e) => onSearch(e.target.value)}
              className={`w-full pl-8 pr-3 py-2 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-teal-500/30 ${
                isDark
                  ? "bg-slate-900/80 border-slate-700 text-white placeholder-slate-500"
                  : "bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400"
              }`}
            />
          </div>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            title="Refresh projects"
            className={`p-2 rounded-xl border transition-colors ${
              isDark
                ? "border-slate-700 text-slate-300 hover:bg-slate-800"
                : "border-slate-200 text-slate-500 hover:bg-slate-100"
            } ${loading ? "opacity-50 cursor-not-allowed" : ""}`}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
          <div
            className={`flex items-center gap-1 rounded-xl border p-0.5 transition-colors ${
              isDark
                ? "border-slate-700 bg-slate-900/50"
                : "border-slate-200 bg-slate-50"
            }`}
          >
            <button
              type="button"
              onClick={() => onViewToggle("list")}
              aria-pressed={view === "list"}
              title="List view"
              className={`p-2 rounded-lg text-slate-500 transition-colors ${
                view === "list"
                  ? isDark
                    ? "bg-teal-600 text-white"
                    : "bg-teal-100 text-teal-700"
                  : isDark
                    ? "text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                    : "text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              }`}
            >
              <List className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onViewToggle("grid")}
              aria-pressed={view === "grid"}
              title="Grid view"
              className={`p-2 rounded-lg text-slate-500 transition-colors ${
                view === "grid"
                  ? isDark
                    ? "bg-teal-600 text-white"
                    : "bg-teal-100 text-teal-700"
                  : isDark
                    ? "text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                    : "text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
