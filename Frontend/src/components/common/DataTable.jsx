import React, { useMemo, useState } from "react";
import {
  Search,
  X,
  ChevronUp,
  ChevronDown,
  ChevronsUpDown,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  AlertCircle,
  FolderOpen,
} from "lucide-react";
import { SURFACE } from "./surface.js";

const NO_FIELDS = [];
const NO_FILTERS = [];
const ALIGN = { left: "text-left", center: "text-center", right: "text-right" };
const JUSTIFY = { left: "justify-start", center: "justify-center", right: "justify-end" };
const INTERACTIVE = "button, a, input, select, textarea, label";

const getByPath = (obj, path) =>
  path.split(".").reduce((acc, part) => (acc == null ? undefined : acc[part]), obj);

const includesQuery = (value, q) =>
  (typeof value === "string" || typeof value === "number") && String(value).toLowerCase().includes(q);

function matchesQuery(item, q, fields) {
  if (fields.length > 0) return fields.some((f) => includesQuery(getByPath(item, f), q));
  return Object.values(item).some((val) =>
    val && typeof val === "object"
      ? Object.values(val).some((nested) => includesQuery(nested, q))
      : includesQuery(val, q)
  );
}

function compareValues(a, b) {
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (a instanceof Date && b instanceof Date) return a.getTime() - b.getTime();
  return String(a).localeCompare(String(b), undefined, { numeric: true });
}

function EmptyOrError({ icon: Icon, tone, title, text, children }) {
  return (
    <div className="flex flex-col items-center justify-center max-w-sm mx-auto text-center">
      <div className={`w-8 h-8 rounded-full flex items-center justify-center mb-2 ${tone}`}>
        <Icon className="w-4 h-4" aria-hidden="true" />
      </div>
      <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">{title}</h4>
      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{text}</p>
      {children}
    </div>
  );
}

/**
 * DataTable
 * Client-side search, sort and pagination with loading, empty and error states.
 * columns: [{ key, label, sortKey?, sortable?, width?, align?, render?(item, index), headerClassName?, cellClassName? }]
 */
export default function DataTable({
  title,
  subtitle,
  columns = [],
  data = [],
  loading = false,
  error = null,
  onRetry,
  onRefresh,
  searchPlaceholder = "Search records...",
  searchFields = NO_FIELDS,
  filters = NO_FILTERS, // [{ id, label, value, options: [{ value, label }], onChange }]
  actions,
  onRowClick,
  emptyTitle = "No records found",
  emptyDescription = "There are no records matching your current criteria.",
  defaultSortKey = null,
  defaultSortDir = "asc",
  pageSizeOptions = [10, 25, 50, 100],
  defaultPageSize = 10,
  rowClassName,
  keyExtractor = (item, idx) => item.id ?? idx,
  hideToolbar = false,
  hidePagination = false,
  className = "",
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [sortKey, setSortKey] = useState(defaultSortKey);
  const [sortDir, setSortDir] = useState(defaultSortDir);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(defaultPageSize);

  const resetPage = () => setCurrentPage(1);

  const searchedData = useMemo(() => {
    if (!Array.isArray(data)) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return data;
    return data.filter((item) => matchesQuery(item, q, searchFields));
  }, [data, searchQuery, searchFields]);

  const sortedData = useMemo(() => {
    if (!sortKey) return searchedData;
    return [...searchedData].sort((a, b) => {
      const va = getByPath(a, sortKey);
      const vb = getByPath(b, sortKey);
      if (va == null && vb == null) return 0;
      if (va == null) return 1;
      if (vb == null) return -1;
      const result = compareValues(va, vb);
      return sortDir === "asc" ? result : -result;
    });
  }, [searchedData, sortKey, sortDir]);

  const totalEntries = sortedData.length;
  const totalPages = Math.max(1, Math.ceil(totalEntries / pageSize));
  const page = Math.min(Math.max(1, currentPage), totalPages);
  const firstIndex = (page - 1) * pageSize;

  const visibleRows = useMemo(
    () => (hidePagination ? sortedData : sortedData.slice(firstIndex, firstIndex + pageSize)),
    [sortedData, firstIndex, pageSize, hidePagination]
  );

  // asc -> desc -> unsorted
  const handleSort = (key) => {
    if (sortKey !== key) {
      setSortKey(key);
      setSortDir("asc");
    } else if (sortDir === "asc") {
      setSortDir("desc");
    } else {
      setSortKey(null);
      setSortDir("asc");
    }
  };

  const handleRowClick = (e, item) => {
    if (!onRowClick || e.target.closest(INTERACTIVE)) return;
    onRowClick(item);
  };

  const showRows = !loading && !error && visibleRows.length > 0;
  const showEmpty = !loading && !error && visibleRows.length === 0;
  const showToolbarHeader = !hideToolbar || title || actions;

  return (
    <div className={`${SURFACE} flex flex-col overflow-hidden ${className}`}>
      {showToolbarHeader && (
        <div className="p-3 sm:p-4 border-b border-slate-200/80 dark:border-slate-800 space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <div>
              <div className="flex items-center gap-2">
                {title && (
                  <h3 className="text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-white">
                    {title}
                  </h3>
                )}
                {!loading && (
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                    {totalEntries} {totalEntries === 1 ? "record" : "records"}
                  </span>
                )}
              </div>
              {subtitle && (
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 font-medium">{subtitle}</p>
              )}
            </div>

            {actions && <div className="flex items-center gap-2 shrink-0 flex-wrap">{actions}</div>}
          </div>

          {!hideToolbar && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="relative flex-1 min-w-[200px] max-w-md">
                <Search
                  aria-hidden="true"
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 dark:text-slate-500"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    resetPage();
                  }}
                  placeholder={searchPlaceholder}
                  aria-label={searchPlaceholder}
                  className="w-full pl-8 pr-7 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/60 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-colors"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      resetPage();
                    }}
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0">
                {filters.map((filter) => (
                  <select
                    key={filter.id}
                    value={filter.value}
                    aria-label={filter.label}
                    onChange={(e) => {
                      filter.onChange(e.target.value);
                      resetPage();
                    }}
                    className="shrink-0 text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                  >
                    {filter.label && (
                      <option disabled value="">
                        {filter.label}
                      </option>
                    )}
                    {filter.options.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                ))}

                {onRefresh && (
                  <button
                    type="button"
                    onClick={onRefresh}
                    disabled={loading}
                    aria-label="Refresh data"
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors shrink-0"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="flex-1 overflow-x-auto custom-scrollbar">
        <table className="w-full text-left border-collapse min-w-[700px]">
          <thead>
            <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/50">
              {columns.map((col) => {
                const align = col.align ?? "left";
                const isSortable = col.sortable !== false && Boolean(col.sortKey);
                const isSorted = isSortable && sortKey === col.sortKey;
                const label = (
                  <span className={`inline-flex items-center gap-1.5 ${JUSTIFY[align]}`}>
                    <span>{col.label}</span>
                    {isSortable && (
                      <span className="shrink-0 text-slate-400 dark:text-slate-500" aria-hidden="true">
                        {isSorted ? (
                          sortDir === "asc" ? (
                            <ChevronUp className="w-3.5 h-3.5 text-blue-600 dark:text-cyan-400" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5 text-blue-600 dark:text-cyan-400" />
                          )
                        ) : (
                          <ChevronsUpDown className="w-3 h-3 opacity-60" />
                        )}
                      </span>
                    )}
                  </span>
                );

                return (
                  <th
                    key={col.key}
                    scope="col"
                    style={{ width: col.width }}
                    aria-sort={isSorted ? (sortDir === "asc" ? "ascending" : "descending") : undefined}
                    className={`py-2 px-3 sm:py-2.5 sm:px-3.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 select-none ${ALIGN[align]} ${
                      col.headerClassName || ""
                    }`}
                  >
                    {isSortable ? (
                      <button
                        type="button"
                        onClick={() => handleSort(col.sortKey)}
                        className="w-full uppercase tracking-wider font-bold hover:text-slate-800 dark:hover:text-slate-200 focus:outline-none focus-visible:text-blue-600"
                      >
                        {label}
                      </button>
                    ) : (
                      label
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
            {loading &&
              Array.from({ length: 5 }).map((_, r) => (
                <tr key={`skeleton-${r}`} className="animate-pulse">
                  {columns.map((col, c) => (
                    <td key={col.key} className="py-2.5 px-3 sm:px-3.5">
                      <div
                        className="h-3.5 bg-slate-200 dark:bg-slate-800 rounded"
                        style={{ width: `${Math.max(40, ((c % 3) + 1) * 28)}%` }}
                      />
                    </td>
                  ))}
                </tr>
              ))}

            {!loading && error && (
              <tr>
                <td colSpan={columns.length} className="py-8 px-4">
                  <EmptyOrError
                    icon={AlertCircle}
                    tone="bg-rose-50 dark:bg-rose-950/50 text-rose-500"
                    title="Error Loading Data"
                    text={error}
                  >
                    {onRetry && (
                      <button
                        type="button"
                        onClick={onRetry}
                        className="mt-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white transition-colors"
                      >
                        <RefreshCw className="w-3 h-3" aria-hidden="true" />
                        Retry
                      </button>
                    )}
                  </EmptyOrError>
                </td>
              </tr>
            )}

            {showEmpty && (
              <tr>
                <td colSpan={columns.length} className="py-8 px-4">
                  <EmptyOrError
                    icon={FolderOpen}
                    tone="bg-slate-100 dark:bg-slate-800 text-slate-400"
                    title={emptyTitle}
                    text={searchQuery ? `No records matching "${searchQuery}".` : emptyDescription}
                  >
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery("");
                          resetPage();
                        }}
                        className="mt-2 text-xs font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
                      >
                        Clear search
                      </button>
                    )}
                  </EmptyOrError>
                </td>
              </tr>
            )}

            {showRows &&
              visibleRows.map((item, rowIdx) => {
                const clickable = Boolean(onRowClick);
                const extra = typeof rowClassName === "function" ? rowClassName(item, rowIdx) : rowClassName || "";

                return (
                  <tr
                    key={keyExtractor(item, rowIdx)}
                    onClick={(e) => handleRowClick(e, item)}
                    onKeyDown={(e) => {
                      if (clickable && e.key === "Enter" && e.target === e.currentTarget) onRowClick(item);
                    }}
                    tabIndex={clickable ? 0 : undefined}
                    className={`transition-colors focus:outline-none focus-visible:bg-slate-50 dark:focus-visible:bg-slate-800/60 ${
                      clickable
                        ? "cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60"
                        : "hover:bg-slate-50/60 dark:hover:bg-slate-900/30"
                    } ${extra}`}
                  >
                    {columns.map((col) => {
                      const value = getByPath(item, col.key);
                      const content = col.render
                        ? col.render(item, firstIndex + rowIdx)
                        : value !== undefined && value !== null
                        ? String(value)
                        : "—";
                      const wrapper =
                        col.key === "actions" ? "flex items-center" : col.render ? "" : "line-clamp-2";

                      return (
                        <td
                          key={col.key}
                          className={`py-2 px-3 sm:py-2.5 sm:px-3.5 text-xs font-medium text-slate-700 dark:text-slate-300 align-middle ${
                            ALIGN[col.align ?? "left"]
                          } ${col.cellClassName || ""}`}
                        >
                          <div className={wrapper}>{content}</div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>

      {!hidePagination && !loading && !error && totalEntries > 0 && (
        <div className="px-4 py-3 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <span>
              Showing <strong className="font-semibold text-slate-700 dark:text-slate-200">{firstIndex + 1}</strong>{" "}
              to{" "}
              <strong className="font-semibold text-slate-700 dark:text-slate-200">
                {Math.min(totalEntries, page * pageSize)}
              </strong>{" "}
              of <strong className="font-semibold text-slate-700 dark:text-slate-200">{totalEntries}</strong> entries
            </span>

            <div className="hidden sm:flex items-center gap-1.5 ml-2 border-l border-slate-200 dark:border-slate-700 pl-3">
              <label htmlFor="datatable-page-size">Show</label>
              <select
                id="datatable-page-size"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  resetPage();
                }}
                className="py-1 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                {pageSizeOptions.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setCurrentPage(page - 1)}
                disabled={page === 1}
                aria-label="Previous page"
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-2 font-semibold text-slate-700 dark:text-slate-200">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setCurrentPage(page + 1)}
                disabled={page === totalPages}
                aria-label="Next page"
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}