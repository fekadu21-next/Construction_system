import { useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  FileSearch,
  Search,
  Table2,
} from "lucide-react";
import {
  formatReportValue,
  statusBadgeClass,
} from "../../../utils/projectReportFormat.js";

const PAGE_SIZE = 8;

const NUMERIC_TYPES = new Set([
  "currency",
  "percent",
  "percentDiff",
  "number",
  "integer",
  "days",
  "hours",
]);

function ReportTable({
  table,
  currency,
  isDark,
}) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const rows = table.rows || [];
  const columns = table.columns || [];

  useEffect(() => {
    setPage(1);
  }, [rows]);

  const formattedRows = useMemo(
    () =>
      rows.map((row, index) => {
        const cells = columns.map((column) => ({
          key: column.key,
          display: formatReportValue(column, row[column.key], row, currency),
        }));
        return {
          row,
          index,
          cells,
          searchBlob: cells
            .map((cell) => String(cell.display ?? ""))
            .join(" ")
            .toLowerCase(),
        };
      }),
    [rows, columns, currency]
  );

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return formattedRows;
    return formattedRows.filter((entry) => entry.searchBlob.includes(query));
  }, [formattedRows, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const visibleRows = filtered.slice(startIndex, startIndex + PAGE_SIZE);
  const rangeStart = filtered.length === 0 ? 0 : startIndex + 1;
  const rangeEnd = Math.min(filtered.length, startIndex + PAGE_SIZE);

  const handleSearch = (value) => {
    setSearch(value);
    setPage(1);
  };

  const alignClass = (type) =>
    NUMERIC_TYPES.has(type) ? "text-right" : "text-left";

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2 min-w-0">
          <Table2 className="w-4 h-4 text-teal-500 shrink-0" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
            {table.title || "Details"}
          </h2>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 shrink-0">
            {rows.length} {rows.length === 1 ? "row" : "rows"}
          </span>
        </div>

        {rows.length > 0 ? (
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(event) => handleSearch(event.target.value)}
              placeholder="Search details..."
              aria-label={`Search ${table.title || "details"}`}
              className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500/30 ${
                isDark
                  ? "bg-slate-900/80 border-slate-700 text-slate-100 placeholder:text-slate-500"
                  : "bg-white border-slate-200 text-slate-800 placeholder:text-slate-400 shadow-xs"
              }`}
            />
          </div>
        ) : null}
      </div>

      {rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center text-center py-10 rounded-xl border border-dashed border-slate-200 dark:border-slate-700">
          <FileSearch className="w-6 h-6 text-slate-400 mb-2" />
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            No data found for the selected filters.
          </p>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-slate-200/80 dark:border-slate-800">
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr
                  className={`border-b ${
                    isDark
                      ? "bg-slate-900/60 border-slate-800"
                      : "bg-slate-50 border-slate-200/80"
                  }`}
                >
                  {columns.map((column) => (
                    <th
                      key={column.key}
                      scope="col"
                      className={`px-3.5 py-2.5 text-[10px] font-black uppercase tracking-wide text-slate-500 dark:text-slate-400 whitespace-nowrap ${alignClass(
                        column.type
                      )}`}
                    >
                      {column.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visibleRows.map(({ row, index, cells }) => (
                  <tr
                    key={row.id || `${table.id}-${index}`}
                    className={`border-b last:border-b-0 transition-colors ${
                      isDark
                        ? "border-slate-800/80 hover:bg-slate-800/30"
                        : "border-slate-100 hover:bg-slate-50/70"
                    }`}
                  >
                    {columns.map((column, cellIndex) => {
                      const cell = cells[cellIndex];
                      const value = row[column.key];
                      if (column.type === "status") {
                        return (
                          <td
                            key={column.key}
                            className="px-3.5 py-2.5 whitespace-nowrap"
                          >
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${statusBadgeClass(
                                row.statusKey,
                                value
                              )}`}
                            >
                              {cell.display}
                            </span>
                          </td>
                        );
                      }

                      let valueClass = "text-slate-700 dark:text-slate-200";
                      if (column.type === "percentDiff") {
                        const numeric = Number(value) || 0;
                        if (numeric > 0.05) {
                          valueClass =
                            "text-emerald-600 dark:text-emerald-400 font-bold";
                        } else if (numeric < -0.05) {
                          valueClass =
                            "text-rose-600 dark:text-rose-400 font-bold";
                        } else {
                          valueClass = "text-slate-500 dark:text-slate-400";
                        }
                      } else if (column.type === "currency") {
                        const numeric = Number(value) || 0;
                        if (
                          column.key === "remainingBalance" &&
                          numeric < 0
                        ) {
                          valueClass =
                            "text-rose-600 dark:text-rose-400 font-bold";
                        } else if (column.key === "actualExpense") {
                          valueClass = "text-slate-900 dark:text-white font-bold";
                        }
                      } else if (
                        column.type === "percent" &&
                        column.key === "utilization"
                      ) {
                        const numeric = Number(value) || 0;
                        valueClass =
                          numeric > 100
                            ? "text-rose-600 dark:text-rose-400 font-bold"
                            : numeric >= 80
                              ? "text-amber-600 dark:text-amber-400 font-bold"
                              : "text-slate-700 dark:text-slate-200";
                      }

                      return (
                        <td
                          key={column.key}
                          className={`px-3.5 py-2.5 text-xs whitespace-nowrap tabular-nums ${alignClass(
                            column.type
                          )} ${valueClass}`}
                        >
                          {cell.display}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {filtered.length === 0 ? (
            <p className="mt-4 text-center text-xs font-semibold text-slate-500 dark:text-slate-400">
              No matching rows for &ldquo;{search}&rdquo;.
            </p>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-4">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Showing {rangeStart}ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Å“{rangeEnd} of {filtered.length}{" "}
                {filtered.length === 1 ? "entry" : "entries"}
                {search.trim() ? ` (filtered from ${rows.length})` : ""}
              </p>
              {totalPages > 1 ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                    disabled={safePage <= 1}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                      isDark
                        ? "border-slate-700 bg-slate-900/80 text-slate-200 hover:bg-slate-800"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 shadow-xs"
                    }`}
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Prev</span>
                  </button>
                  <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 tabular-nums px-1">
                    Page {safePage} of {totalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setPage((current) => Math.min(totalPages, current + 1))
                    }
                    disabled={safePage >= totalPages}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                      isDark
                        ? "border-slate-700 bg-slate-900/80 text-slate-200 hover:bg-slate-800"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 shadow-xs"
                    }`}
                  >
                    <span>Next</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : null}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function ReportTables({
  tables = [],
  currency = "ETB",
  isDark,
}) {
  if (!tables.length) return null;

  return (
    <div
      className={`rounded-2xl border p-5 space-y-6 ${
        isDark
          ? "bg-[#0d1c33] border-slate-800"
          : "bg-white border-slate-200/80 shadow-xs"
      }`}
    >
      {tables.map((table) => (
        <div
          key={table.id}
          className="[&:not(:first-child)]:pt-6 [&:not(:first-child)]:border-t [&:not(:first-child)]:border-slate-200/80 dark:[&:not(:first-child)]:border-slate-800"
        >
          <ReportTable table={table} currency={currency} isDark={isDark} />
        </div>
      ))}
    </div>
  );
}
