import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CalendarDays,
  FileBarChart2,
  Info,
  RefreshCw,
  Search,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { projectManagerService } from "../../services/projectManagerService.js";
import ReportsHeader from "../../components/project-manager/reports/ReportsHeader.jsx";
import ReportFilters from "../../components/project-manager/reports/ReportFilters.jsx";
import ReportKpiCards from "../../components/project-manager/reports/ReportKpiCards.jsx";
import ReportCharts from "../../components/project-manager/reports/ReportCharts.jsx";
import ReportTables from "../../components/project-manager/reports/ReportTables.jsx";
import {
  exportProjectReportToExcel,
  exportProjectReportToPDF,
} from "../../utils/projectReportExport.js";

const DEFAULT_FILTERS = {
  reportType: "PROJECT_PROGRESS",
  startDate: "",
  endDate: "",
  activityId: "",
  resourceType: "ALL",
};

function Panel({ isDark, className = "", children }) {
  return (
    <div
      className={`rounded-2xl border p-5 ${
        isDark
          ? "bg-[#0d1c33] border-slate-800"
          : "bg-white border-slate-200/80 shadow-xs"
      } ${className}`}
    >
      {children}
    </div>
  );
}

function ReportsSkeleton({ isDark }) {
  const block = isDark
    ? "bg-[#0d1c33] border-slate-800"
    : "bg-white border-slate-200/80";
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 auto-rows-fr">
        {[1, 2, 3, 4].map((item) => (
          <div
            key={item}
            className={`p-4 rounded-2xl border h-full min-h-[126px] animate-pulse ${block}`}
          />
        ))}
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
        <div className={`xl:col-span-3 rounded-2xl border h-72 animate-pulse ${block}`} />
        <div className={`xl:col-span-2 rounded-2xl border h-72 animate-pulse ${block}`} />
      </div>
      <div className={`rounded-2xl border h-64 animate-pulse ${block}`} />
    </div>
  );
}

function StateMessage({ isDark, icon: Icon, title, description, action }) {
  return (
    <div
      className={`p-9 rounded-2xl border text-center ${
        isDark
          ? "bg-[#0d1c33] border-slate-800"
          : "bg-white border-slate-200/80 shadow-xs"
      }`}
    >
      <div className="h-11 w-11 mx-auto rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mb-3">
        <Icon className="w-5 h-5" />
      </div>
      <h2 className="text-sm font-bold text-slate-900 dark:text-white">{title}</h2>
      {description ? (
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}

async function fetchAssignedProjects() {
  const res = await projectManagerService.getProjects({
    limit: 100,
    sortBy: "createdAt",
    sortOrder: "desc",
  });
  if (!res?.success) {
    throw new Error(res?.error || res?.message || "Unable to load your assigned projects.");
  }
  return res.data?.projects || [];
}

export default function ReportsAnalyticsPage() {
  const { isDark } = useTheme();

  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [projectsError, setProjectsError] = useState("");

  const [options, setOptions] = useState(null);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [optionsError, setOptionsError] = useState("");

  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [validationError, setValidationError] = useState("");

  const [report, setReport] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [reportError, setReportError] = useState("");

  const requestSeq = useRef(0);
  const optionSeq = useRef(0);

  const buildDefaultFilters = useCallback((optionData) => {
    return {
      reportType: DEFAULT_FILTERS.reportType,
      startDate: optionData?.defaultRange?.startDate || "",
      endDate: optionData?.defaultRange?.endDate || "",
      activityId: "",
      resourceType: DEFAULT_FILTERS.resourceType,
    };
  }, []);

  const runGenerate = useCallback(async (projectId, nextFilters) => {
    if (!projectId) return;
    const seq = ++requestSeq.current;
    setGenerating(true);
    setReportError("");
    setValidationError("");

    const params = {
      projectId,
      reportType: nextFilters.reportType,
      startDate: nextFilters.startDate,
      endDate: nextFilters.endDate,
    };
    if (nextFilters.activityId) params.activityId = nextFilters.activityId;
    if (nextFilters.reportType === "RESOURCE") {
      params.resourceType = nextFilters.resourceType || "ALL";
    }

    const res = await projectManagerService.generateProjectReport(params);
    if (seq !== requestSeq.current) return;

    if (res?.success && res.data) {
      setReport(res.data);
    } else {
      setReportError(res?.error || "Unable to generate the report.");
    }
    setGenerating(false);
  }, []);

  // Initial project list
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const list = await fetchAssignedProjects();
        if (!active) return;
        setProjects(list);
        setSelectedProjectId((current) =>
          list.some((project) => project.id === current) ? current : list[0]?.id || ""
        );
      } catch (err) {
        if (active) {
          setProjectsError(err.message || "Unable to load your assigned projects.");
        }
      } finally {
        if (active) setLoadingProjects(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Load filter options and default report whenever the project changes
  useEffect(() => {
    if (!selectedProjectId) return undefined;
    let active = true;
    const seq = ++optionSeq.current;
    requestSeq.current += 1;

    setOptions(null);
    setOptionsError("");
    setReport(null);
    setReportError("");
    setValidationError("");
    setLoadingOptions(true);
    setGenerating(true);

    (async () => {
      const res = await projectManagerService.getReportOptions({
        projectId: selectedProjectId,
      });
      if (!active || seq !== optionSeq.current) return;

      if (!res?.success || !res.data) {
        setOptionsError(res?.error || "Unable to load report filters for this project.");
        setLoadingOptions(false);
        setGenerating(false);
        return;
      }

      const nextFilters = buildDefaultFilters(res.data);
      setOptions(res.data);
      setFilters(nextFilters);
      setLoadingOptions(false);
      await runGenerate(selectedProjectId, nextFilters);
    })();

    return () => {
      active = false;
    };
  }, [selectedProjectId, buildDefaultFilters, runGenerate]);

  const handleSelectProject = (projectId) => {
    if (!projectId || projectId === selectedProjectId) return;
    setSelectedProjectId(projectId);
  };

  const handleFilterChange = (key, value) => {
    setValidationError("");
    setFilters((current) => ({ ...current, [key]: value }));
  };

  const validateFilters = (nextFilters = filters) => {
    if (!nextFilters.startDate || !nextFilters.endDate) {
      return "Start date and end date are required.";
    }
    if (nextFilters.startDate > nextFilters.endDate) {
      return "Start date must be on or before end date.";
    }
    return "";
  };

  const handleGenerate = async () => {
    const validation = validateFilters(filters);
    if (validation) {
      setValidationError(validation);
      return;
    }
    await runGenerate(selectedProjectId, filters);
  };

  const handleReset = async () => {
    if (!options?.defaultRange) {
      await handleRetryOptions();
      return;
    }
    const defaultFilters = buildDefaultFilters(options);
    setFilters(defaultFilters);
    setValidationError("");
    await runGenerate(selectedProjectId, defaultFilters);
  };

  const handleRetryOptions = async () => {
    if (!selectedProjectId) return;
    const seq = ++optionSeq.current;
    requestSeq.current += 1;
    setOptionsError("");
    setLoadingOptions(true);
    setGenerating(true);
    const res = await projectManagerService.getReportOptions({
      projectId: selectedProjectId,
    });
    if (seq !== optionSeq.current) return;
    if (!res?.success || !res.data) {
      setOptionsError(res?.error || "Unable to load report filters for this project.");
      setLoadingOptions(false);
      setGenerating(false);
      return;
    }
    const nextFilters = buildDefaultFilters(res.data);
    setOptions(res.data);
    setFilters(nextFilters);
    setLoadingOptions(false);
    await runGenerate(selectedProjectId, nextFilters);
  };

  const canExport = Boolean(report) && !generating;
  const currency = report?.meta?.currency || report?.meta?.project?.currency || options?.currency || "ETB";
  const meta = report?.meta;

  const appliedSummary = meta
    ? [
        {
          label: "Project",
          value: meta.project?.name || meta.project?.projectName || "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â",
        },
        { label: "Report Type", value: meta.reportTypeLabel || meta.reportType },
        {
          label: "Reporting Period",
          value: meta.period?.label || `${meta.period?.startDate} ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œ ${meta.period?.endDate}`,
        },
        {
          label: "Activity",
          value: meta.appliedFilters?.activityName || "All Activities",
        },
        ...(meta.reportType === "RESOURCE"
          ? [
              {
                label: "Resource",
                value: meta.appliedFilters?.resourceTypeLabel || "All Resources",
              },
            ]
          : []),
        {
          label: "Generated",
          value: meta.generatedAt
            ? new Date(meta.generatedAt).toLocaleString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
                hour: "numeric",
                minute: "2-digit",
              })
            : "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â",
        },
      ]
    : [];

  const showBlockingLoader = loadingProjects || loadingOptions || (generating && !report);
  const noProjects = !loadingProjects && projects.length === 0 && !projectsError;

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-16">
      <ReportsHeader
        projects={projects}
        selectedProjectId={selectedProjectId}
        onSelectProject={handleSelectProject}
        onExportPDF={() => exportProjectReportToPDF(report)}
        onExportExcel={() => exportProjectReportToExcel(report)}
        canExport={canExport}
        isDark={isDark}
      />

      {projectsError ? (
        <StateMessage
          isDark={isDark}
          icon={AlertTriangle}
          title="Unable to load projects"
          description={projectsError}
          action={
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-white text-xs font-bold bg-teal-600 hover:bg-teal-700"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry
            </button>
          }
        />
      ) : noProjects ? (
        <StateMessage
          isDark={isDark}
          icon={FileBarChart2}
          title="No assigned projects"
          description="You do not have any assigned projects yet. Reports will become available once a project is assigned to you."
        />
      ) : (
        <>
          {report ? (
            <div className={generating ? "opacity-60 transition-opacity" : "transition-opacity"}>
              <ReportKpiCards kpis={report.kpis || []} />
            </div>
          ) : showBlockingLoader ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 auto-rows-fr">
              {[1, 2, 3, 4].map((item) => (
                <div
                  key={item}
                  className={`p-4 rounded-2xl border h-full min-h-[126px] animate-pulse ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"
                  }`}
                />
              ))}
            </div>
          ) : null}

          <ReportFilters
            filters={filters}
            activities={options?.activities || []}
            onChange={handleFilterChange}
            onGenerate={handleGenerate}
            onReset={handleReset}
            onExportPDF={() => exportProjectReportToPDF(report)}
            onExportExcel={() => exportProjectReportToExcel(report)}
            canExport={canExport}
            loadingOptions={loadingOptions}
            generating={generating}
            validationError={validationError}
            isDark={isDark}
          />

          {optionsError ? (
            <StateMessage
              isDark={isDark}
              icon={AlertTriangle}
              title="Unable to load report filters"
              description={optionsError}
              action={
                <button
                  type="button"
                  onClick={handleRetryOptions}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-white text-xs font-bold bg-teal-600 hover:bg-teal-700"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Retry
                </button>
              }
            />
          ) : showBlockingLoader ? (
            <ReportsSkeleton isDark={isDark} />
          ) : (
            <>
              {reportError ? (
                <div className="flex items-start gap-3 rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-4 py-3">
                  <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 mt-0.5 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-rose-700 dark:text-rose-300">
                      Report generation failed
                    </p>
                    <p className="text-xs font-medium text-rose-600 dark:text-rose-400 mt-0.5">
                      {reportError}
                      {report
                        ? " Showing the last successfully generated report."
                        : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleGenerate}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-300 dark:border-rose-800 text-[11px] font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/50 shrink-0"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Retry
                  </button>
                </div>
              ) : null}

              {report ? (
                <>
                  <div
                    className={`rounded-2xl border px-4 py-3 ${
                      isDark
                        ? "bg-[#0d1c33] border-slate-800"
                        : "bg-white border-slate-200/80 shadow-xs"
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wide text-teal-600 dark:text-teal-400">
                        <CalendarDays className="w-3.5 h-3.5" />
                        Applied Report
                      </span>
                      {appliedSummary.map((item) => (
                        <div key={item.label} className="min-w-0">
                          <p className="text-[9px] font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                            {item.label}
                          </p>
                          <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate max-w-[220px]">
                            {item.value || "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â"}
                          </p>
                        </div>
                      ))}
                      {generating ? (
                        <span className="ml-auto inline-flex items-center gap-1.5 text-[11px] font-bold text-teal-600 dark:text-teal-400">
                          <span className="w-3 h-3 border-2 border-teal-500/30 border-t-teal-500 rounded-full animate-spin" />
                          Updating report...
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {report.empty ? (
                    <StateMessage
                      isDark={isDark}
                      icon={Search}
                      title="No data found for the selected filters."
                      description="Try adjusting the report type, reporting period, activity, or resource filter, then generate the report again."
                    />
                  ) : (
                    <>
                      <ReportCharts
                        charts={report.charts}
                        currency={currency}
                        isDark={isDark}
                      />

                      <ReportTables
                        tables={report.tables || []}
                        currency={currency}
                        isDark={isDark}
                      />

                      {(report.notes || []).length > 0 ? (
                        <Panel isDark={isDark}>
                          <div className="flex items-center gap-2 mb-2">
                            <Info className="w-4 h-4 text-teal-500" />
                            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                              Report Notes & Definitions
                            </h2>
                          </div>
                          <ul className="space-y-1.5">
                            {report.notes.map((note, index) => (
                              <li
                                key={`${note}-${index}`}
                                className="flex items-start gap-2 text-xs font-medium text-slate-600 dark:text-slate-300"
                              >
                                <span className="mt-1.5 w-1 h-1 rounded-full bg-slate-400 shrink-0" />
                                <span>{note}</span>
                              </li>
                            ))}
                          </ul>
                          <p className="mt-3 pt-3 border-t border-slate-200/80 dark:border-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            Reports are read-only snapshots. Site reports and work logs are managed on the Site Reports page, and budget changes are managed on the Budget page.
                          </p>
                        </Panel>
                      ) : null}
                    </>
                  )}
                </>
              ) : !reportError ? (
                <StateMessage
                  isDark={isDark}
                  icon={FileBarChart2}
                  title="No report generated yet"
                  description="Choose a report type, reporting period, and optional filters, then select Generate Report."
                />
              ) : (
                <StateMessage
                  isDark={isDark}
                  icon={AlertTriangle}
                  title="Unable to generate report"
                  description={reportError}
                  action={
                    <button
                      type="button"
                      onClick={handleGenerate}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-white text-xs font-bold bg-teal-600 hover:bg-teal-700"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Retry
                    </button>
                  }
                />
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
