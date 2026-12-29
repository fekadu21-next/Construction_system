import { AlertCircle, FileBarChart2, FileSpreadsheet, FileText, Filter, RotateCcw } from "lucide-react";

const REPORT_TYPES = [
  { value: "PROJECT_PROGRESS", label: "Project Progress" },
  { value: "ACTIVITY", label: "Activity" },
  { value: "RESOURCE", label: "Resource" },
  { value: "FINANCIAL", label: "Financial" },
];

const RESOURCE_TYPES = [
  { value: "ALL", label: "All Resources" },
  { value: "MATERIAL", label: "Material" },
  { value: "EQUIPMENT", label: "Equipment" },
  { value: "WORKFORCE", label: "Workforce" },
];

export default function ReportFilters({
  filters,
  activities = [],
  onChange,
  onGenerate,
  onReset,
  onExportPDF,
  onExportExcel,
  canExport = false,
  loadingOptions = false,
  generating = false,
  validationError = "",
  isDark,
}) {
  const inputBase = `w-full rounded-xl border px-3 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/30 disabled:opacity-60 ${
    isDark
      ? "bg-slate-900/80 border-slate-700 text-slate-100"
      : "bg-white border-slate-200 text-slate-800 shadow-xs"
  }`;
  const labelClass =
    "block text-[10px] font-black uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5";
  const isResource = filters.reportType === "RESOURCE";

  return (
    <div
      className={`rounded-2xl border p-5 ${
        isDark
          ? "bg-[#0d1c33] border-slate-800"
          : "bg-white border-slate-200/80 shadow-xs"
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-blue-500" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Report Filters
          </h2>
        </div>
        <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
          Applied filters update the KPIs, charts, and details table together.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <div>
          <label htmlFor="report-type" className={labelClass}>
            Report Type
          </label>
          <select
            id="report-type"
            value={filters.reportType}
            onChange={(event) => onChange("reportType", event.target.value)}
            disabled={generating}
            className={inputBase}
          >
            {REPORT_TYPES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="report-start-date" className={labelClass}>
            Start Date <span className="text-rose-500">*</span>
          </label>
          <input
            id="report-start-date"
            type="date"
            value={filters.startDate || ""}
            onChange={(event) => onChange("startDate", event.target.value)}
            disabled={generating}
            required
            className={inputBase}
          />
        </div>

        <div>
          <label htmlFor="report-end-date" className={labelClass}>
            End Date <span className="text-rose-500">*</span>
          </label>
          <input
            id="report-end-date"
            type="date"
            value={filters.endDate || ""}
            onChange={(event) => onChange("endDate", event.target.value)}
            disabled={generating}
            required
            className={inputBase}
          />
        </div>

        <div>
          <label htmlFor="report-activity" className={labelClass}>
            Activity
          </label>
          <select
            id="report-activity"
            value={filters.activityId || ""}
            onChange={(event) => onChange("activityId", event.target.value)}
            disabled={generating || loadingOptions}
            className={inputBase}
          >
            <option value="">All Activities</option>
            {activities.map((activity) => (
              <option key={activity.id} value={activity.id}>
                {activity.title}
              </option>
            ))}
          </select>
        </div>

        {isResource ? (
          <div>
            <label htmlFor="report-resource-type" className={labelClass}>
              Resource Type
            </label>
            <select
              id="report-resource-type"
              value={filters.resourceType || "ALL"}
              onChange={(event) => onChange("resourceType", event.target.value)}
              disabled={generating}
              className={inputBase}
            >
              {RESOURCE_TYPES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="hidden xl:block" aria-hidden="true" />
        )}
      </div>

      {validationError ? (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2.5">
          <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 mt-0.5 shrink-0" />
          <p className="text-xs font-semibold text-rose-700 dark:text-rose-300">
            {validationError}
          </p>
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onGenerate}
            disabled={generating || loadingOptions}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-white text-xs font-bold bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 shadow-sm shadow-orange-500/25 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {generating ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                <span>Generating Report...</span>
              </>
            ) : (
              <>
                <FileBarChart2 className="w-3.5 h-3.5" />
                <span>Generate Report</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onReset}
            disabled={generating || loadingOptions}
            className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border text-xs font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
              isDark
                ? "bg-slate-900/80 border-slate-700 text-slate-200 hover:bg-slate-800"
                : "bg-white border-slate-200 text-slate-700 shadow-xs hover:bg-slate-50"
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>

        {(onExportPDF || onExportExcel) && (
          <div className="flex flex-wrap items-center gap-2">
            {onExportPDF && (
              <button
                type="button"
                onClick={onExportPDF}
                disabled={!canExport}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-slate-900/80 text-rose-600 dark:text-rose-300 text-xs font-bold hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Export PDF</span>
              </button>
            )}
            {onExportExcel && (
              <button
                type="button"
                onClick={onExportExcel}
                disabled={!canExport}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-white dark:bg-slate-900/80 text-emerald-700 dark:text-emerald-300 text-xs font-bold hover:bg-emerald-50 dark:hover:bg-emerald-950/40 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Export Excel</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
