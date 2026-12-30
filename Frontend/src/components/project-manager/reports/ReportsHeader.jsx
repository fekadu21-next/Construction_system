import {
  Building2,
  FileBarChart2,
  FileSpreadsheet,
  FileText,
} from "lucide-react";

function ExportButton({ icon: Icon, label, onClick, disabled, tone }) {
  const tones = {
    pdf: "border-rose-200 text-rose-600 hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-300 dark:hover:bg-rose-950/40",
    excel:
      "border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-900/60 dark:text-emerald-300 dark:hover:bg-emerald-950/40",
  };
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={
        disabled
          ? "Generate a report successfully to enable export"
          : `Export ${label}`
      }
      className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border bg-white dark:bg-slate-900/80 text-xs font-bold shadow-xs transition-colors disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-white dark:disabled:hover:bg-slate-900/80 ${
        tones[tone] || tones.pdf
      }`}
    >
      <Icon className="w-3.5 h-3.5" />
      <span>{label}</span>
    </button>
  );
}

export default function ReportsHeader({
  projects = [],
  selectedProjectId,
  onSelectProject,
  onExportPDF,
  onExportExcel,
  canExport = false,
  isDark,
}) {
  const hasProjects = projects.length > 0;

  return (
    <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
      <div className="flex items-center gap-2.5">
        <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-orange-500 to-amber-500 text-white flex items-center justify-center shadow-sm shadow-orange-500/30">
          <FileBarChart2 className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Reports
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Analyze project performance.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
          <select
            value={selectedProjectId || ""}
            onChange={(event) => onSelectProject(event.target.value)}
            disabled={!hasProjects}
            aria-label="Select project"
            className={`appearance-none w-full sm:w-72 pl-9 pr-8 py-2.5 rounded-xl border text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500/30 disabled:opacity-60 ${
              isDark
                ? "bg-slate-900/80 border-slate-700 text-white"
                : "bg-white border-slate-200 text-slate-800 shadow-xs"
            }`}
          >
            {hasProjects ? (
              projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.projectName || project.name} Ã¢â‚¬â€{" "}
                  {project.projectCode || project.code || ""}
                </option>
              ))
            ) : (
              <option value="">No projects assigned</option>
            )}
          </select>
          <svg
            className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2.5}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
          </svg>
        </div>

        <ExportButton
          icon={FileText}
          label="Export PDF"
          onClick={onExportPDF}
          disabled={!canExport}
          tone="pdf"
        />
        <ExportButton
          icon={FileSpreadsheet}
          label="Export Excel"
          onClick={onExportExcel}
          disabled={!canExport}
          tone="excel"
        />
      </div>
    </div>
  );
}
