import React, { useState, useMemo } from "react";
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

/**
 * DataTable Component
 * Standard table display component meeting all Construction Management System requirements:
 * - Clear title and column headings
 * - Integrated search field
 * - Dropdown filters & date filters
 * - Column sorting
 * - Pagination with customizable page sizes
 * - Loading state skeleton
 * - Empty state with icon
 * - Error state with retry action
 * - Horizontally scrollable and mobile responsive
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
  searchFields = [], // array of string keys to search in each item
  filters = [], // array of { id, label, value, options: [{ value, label }], onChange }
  actions, // extra buttons in table header toolbar
  onRowClick,
  emptyTitle = "No records found",
  emptyDescription = "There are no records matching your current criteria.",
  defaultSortKey = null,
  defaultSortDir = "asc", // "asc" | "desc"
  pageSizeOptions = [10, 25, 50, 100],
  defaultPageSize = 10,
  rowClassName,
  keyExtractor = (item, idx) => item.id || idx,
  hideToolbar = false,
  hidePagination = false,
  className = "",
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [sortKey, setSortKey] = useState(defaultSortKey);
  const [sortDir, setSortDir] = useState(defaultSortDir);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(defaultPageSize);

  // Search filtering
  const searchedData = useMemo(() => {
    if (!data || !Array.isArray(data)) return [];
    if (!searchQuery.trim()) return data;

    const q = searchQuery.toLowerCase().trim();

    return data.filter((item) => {
      if (searchFields && searchFields.length > 0) {
        return searchFields.some((field) => {
          const val = field.split(".").reduce((acc, part) => acc && acc[part], item);
          return val !== undefined && val !== null && String(val).toLowerCase().includes(q);
        });
      }

      // Default: inspect all first-level string and numeric values
      return Object.values(item).some((val) => {
        if (typeof val === "string" || typeof val === "number") {
          return String(val).toLowerCase().includes(q);
        }
        if (typeof val === "object" && val !== null) {
          return Object.values(val).some(
            (nested) =>
              (typeof nested === "string" || typeof nested === "number") &&
              String(nested).toLowerCase().includes(q)
          );
        }
        return false;
      });
    });
  }, [data, searchQuery, searchFields]);

  // Sorting
  const sortedData = useMemo(() => {
    if (!sortKey) return searchedData;

    return [...searchedData].sort((a, b) => {
      const valA = sortKey.split(".").reduce((acc, part) => (acc ? acc[part] : undefined), a);
      const valB = sortKey.split(".").reduce((acc, part) => (acc ? acc[part] : undefined), b);

      if (valA === valB) return 0;
      if (valA === undefined || valA === null) return 1;
      if (valB === undefined || valB === null) return -1;

      let comparison = 0;
      if (typeof valA === "number" && typeof valB === "number") {
        comparison = valA - valB;
      } else if (valA instanceof Date && valB instanceof Date) {
        comparison = valA.getTime() - valB.getTime();
      } else {
        comparison = String(valA).localeCompare(String(valB), undefined, { numeric: true });
      }

      return sortDir === "asc" ? comparison : -comparison;
    });
  }, [searchedData, sortKey, sortDir]);

  // Pagination calculation
  const totalEntries = sortedData.length;
  const totalPages = Math.max(1, Math.ceil(totalEntries / pageSize));
  const validCurrentPage = Math.min(Math.max(1, currentPage), totalPages);

  const paginatedData = useMemo(() => {
    if (hidePagination) return sortedData;
    const startIdx = (validCurrentPage - 1) * pageSize;
    return sortedData.slice(startIdx, startIdx + pageSize);
  }, [sortedData, validCurrentPage, pageSize, hidePagination]);

  const handleSort = (columnKey) => {
    if (!columnKey) return;
    if (sortKey === columnKey) {
      if (sortDir === "asc") setSortDir("desc");
      else {
        setSortKey(null);
        setSortDir("asc");
      }
    } else {
      setSortKey(columnKey);
      setSortDir("asc");
    }
  };

  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= totalPages) {
      setCurrentPage(newPage);
    }
  };

  return (
    <div
      className={`bg-white dark:bg-[#0f1d36] rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col overflow-hidden ${className}`}
    >
      {/* Table Header & Toolbar */}
      {(!hideToolbar || title || actions) && (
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
                  <span className="text-[11px] font-semibold px-2 py-0.2 rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                    {totalEntries} {totalEntries === 1 ? "record" : "records"}
                  </span>
                )}
              </div>
              {subtitle && (
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 font-medium">
                  {subtitle}
                </p>
              )}
            </div>

            {actions && (
              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                {actions}
              </div>
            )}
          </div>

          {!hideToolbar && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              {/* Search Bar */}
              <div className="relative flex-1 min-w-[200px] max-w-md">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder={searchPlaceholder}
                  className="w-full pl-8 pr-7 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/60 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-colors"
                />
                {searchQuery && (
                  <button
                    onClick={() => {
                      setSearchQuery("");
                      setCurrentPage(1);
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                    title="Clear search"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              {/* Filters & Refresh */}
              <div className="flex items-center gap-2 overflow-x-auto pb-0.5 sm:pb-0">
                {filters &&
                  filters.map((filter) => (
                    <div key={filter.id} className="shrink-0">
                      <select
                        value={filter.value}
                        onChange={(e) => {
                          filter.onChange(e.target.value);
                          setCurrentPage(1);
                        }}
                        className="text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                        title={filter.label}
                      >
                        {filter.label && <option disabled value="">{filter.label}</option>}
                        {filter.options.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}

                {onRefresh && (
                  <button
                    onClick={onRefresh}
                    disabled={loading}
                    title="Refresh data"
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

      {/* Main Table Display */}
      <div className="flex-1 overflow-x-auto scrollbar-thin scrollbar-thumb-slate-300 dark:scrollbar-thumb-slate-700">
        <table className="w-full text-left border-collapse min-w-[700px]">
          <thead>
            <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/50">
              {columns.map((col) => {
                const isSortable = col.sortable !== false && col.sortKey;
                const isSorted = sortKey === (col.sortKey || col.key);

                return (
                  <th
                    key={col.key}
                    onClick={() => isSortable && handleSort(col.sortKey || col.key)}
                    style={{ width: col.width }}
                    className={`py-2 px-3 sm:py-2.5 sm:px-3.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 select-none ${
                      isSortable ? "cursor-pointer hover:text-slate-800 dark:hover:text-slate-200" : ""
                    } ${col.align === "right" ? "text-right" : col.align === "center" ? "text-center" : "text-left"} ${
                      col.headerClassName || ""
                    }`}
                  >
                    <div
                      className={`inline-flex items-center gap-1.5 ${
                        col.align === "right" ? "justify-end" : col.align === "center" ? "justify-center" : "justify-start"
                      }`}
                    >
                      <span>{col.label}</span>
                      {isSortable && (
                        <span className="text-slate-400 dark:text-slate-500 shrink-0">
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
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
            {/* Loading State */}
            {loading && (
              <>
                {Array.from({ length: 5 }).map((_, rIdx) => (
                  <tr key={`skel-${rIdx}`} className="animate-pulse">
                    {columns.map((col, cIdx) => (
                      <td key={`skel-c-${cIdx}`} className="py-2.5 px-3 sm:px-3.5">
                        <div
                          className="h-3.5 bg-slate-200 dark:bg-slate-800 rounded"
                          style={{ width: `${Math.max(40, (cIdx % 3 + 1) * 28)}%` }}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </>
            )}

            {/* Error State */}
            {!loading && error && (
              <tr>
                <td colSpan={columns.length} className="py-8 px-4 text-center">
                  <div className="flex flex-col items-center justify-center max-w-sm mx-auto text-center">
                    <div className="w-8 h-8 rounded-full bg-rose-50 dark:bg-rose-950/50 text-rose-500 flex items-center justify-center mb-2">
                      <AlertCircle className="w-4 h-4" />
                    </div>
                    <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      Error Loading Data
                    </h4>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {error}
                    </p>
                    {onRetry && (
                      <button
                        onClick={onRetry}
                        className="mt-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white transition-colors"
                      >
                        <RefreshCw className="w-3 h-3 mr-0.5" />
                        Retry
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            )}

            {/* Empty State */}
            {!loading && !error && paginatedData.length === 0 && (
              <tr>
                <td colSpan={columns.length} className="py-8 px-4 text-center">
                  <div className="flex flex-col items-center justify-center max-w-sm mx-auto text-center">
                    <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mb-2">
                      <FolderOpen className="w-4 h-4" />
                    </div>
                    <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      {emptyTitle}
                    </h4>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {searchQuery
                        ? `No records matching "${searchQuery}".`
                        : emptyDescription}
                    </p>
                    {searchQuery && (
                      <button
                        onClick={() => {
                          setSearchQuery("");
                          setCurrentPage(1);
                        }}
                        className="mt-2 text-xs font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
                      >
                        Clear search
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            )}

            {/* Data Rows */}
            {!loading &&
              !error &&
              paginatedData.map((item, rowIdx) => {
                const rowKey = keyExtractor(item, rowIdx);
                const isClickable = Boolean(onRowClick);

                return (
                  <tr
                    key={rowKey}
                    onClick={() => isClickable && onRowClick(item)}
                    className={`transition-colors ${
                      isClickable ? "cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-850/60" : "hover:bg-slate-50/60 dark:hover:bg-slate-900/30"
                    } ${typeof rowClassName === "function" ? rowClassName(item, rowIdx) : rowClassName || ""}`}
                  >
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={`py-2 px-3 sm:py-2.5 sm:px-3.5 text-xs font-medium text-slate-700 dark:text-slate-300 align-middle ${
                          col.align === "right" ? "text-right" : col.align === "center" ? "text-center" : "text-left"
                        } ${col.cellClassName || ""}`}
                      >
                        <div className={col.key === "actions" ? "flex items-center" : "line-clamp-2 max-h-11 overflow-hidden"}>
                          {col.render
                            ? col.render(item, (validCurrentPage - 1) * pageSize + rowIdx)
                            : item[col.key] !== undefined && item[col.key] !== null
                            ? String(item[col.key])
                            : "—"}
                        </div>
                      </td>
                    ))}
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>

      {/* Pagination Bar */}
      {!hidePagination && !loading && !error && totalEntries > 0 && (
        <div className="px-4 py-3 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <span>
              Showing{" "}
              <strong className="font-semibold text-slate-700 dark:text-slate-200">
                {Math.min(totalEntries, (validCurrentPage - 1) * pageSize + 1)}
              </strong>{" "}
              to{" "}
              <strong className="font-semibold text-slate-700 dark:text-slate-200">
                {Math.min(totalEntries, validCurrentPage * pageSize)}
              </strong>{" "}
              of{" "}
              <strong className="font-semibold text-slate-700 dark:text-slate-200">
                {totalEntries}
              </strong>{" "}
              entries
            </span>

            {/* Page Size Selector */}
            <div className="hidden sm:flex items-center gap-1.5 ml-2 border-l border-slate-200 dark:border-slate-700 pl-3">
              <span>Show</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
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

          {/* Page Navigation */}
          {totalPages > 1 && (
            <div className="flex items-center gap-1">
              <button
                onClick={() => handlePageChange(validCurrentPage - 1)}
                disabled={validCurrentPage === 1}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                title="Previous page"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <span className="px-2 font-semibold text-slate-700 dark:text-slate-200">
                Page {validCurrentPage} of {totalPages}
              </span>

              <button
                onClick={() => handlePageChange(validCurrentPage + 1)}
                disabled={validCurrentPage === totalPages}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                title="Next page"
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
