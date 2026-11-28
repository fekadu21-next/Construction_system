import { useCallback, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useProjectContext } from "../../../contexts/ProjectContext.jsx";
import { useAsyncData } from "../../../hooks/useAsyncData.js";
import { useServiceAction } from "../../../hooks/useServiceAction.js";
import { useToast } from "../../../hooks/useToast.js";
import { projectManagerService } from "../../../services/project-manager/projectManagerService.js";
import { reportExportHelper } from "../../../utils/reportExportHelper.js";
import { pmKeys, pmScopes } from "../../../lib/queryKeys.js";

const TABS = new Set(["overview", "progress", "materials", "workforce", "financial", "generated"]);

const TAB_FETCHERS = {
  overview: (p) => projectManagerService.getAnalyticsOverview(p),
  progress: (p) => projectManagerService.getProjectProgressAnalytics(p),
  materials: (p) => projectManagerService.getMaterialReportsAnalytics(p),
  workforce: (p) => projectManagerService.getWorkforceReportsAnalytics(p),
  financial: (p) => projectManagerService.getFinancialReportsAnalytics(p),
  generated: (p) => projectManagerService.getGeneratedReports(p),
};

export function useReportsAnalytics() {
  const { projects } = useProjectContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get("tab") || "overview";
  const activeTab = TABS.has(rawTab) ? rawTab : "overview";

  const setActiveTab = useCallback(
    (tab) => {
      setSearchParams({ tab });
    },
    [setSearchParams]
  );

  const [selectedDateRange, setSelectedDateRange] = useState("Last 6 Months");
  const [selectedProjectId, setSelectedProjectId] = useState("ALL");
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");

  const filterParams = useMemo(
    () => ({
      projectId: selectedProjectId,
      dateRange: selectedDateRange,
      startDate: customStartDate || undefined,
      endDate: customEndDate || undefined,
    }),
    [selectedProjectId, selectedDateRange, customStartDate, customEndDate]
  );

  const fetchTab = useCallback(() => {
    const fn = TAB_FETCHERS[activeTab] || TAB_FETCHERS.overview;
    return fn(filterParams);
  }, [activeTab, filterParams]);

  const cacheKey = pmKeys.reports({
    tab: activeTab,
    projectId: selectedProjectId,
    dateRange: selectedDateRange,
    customStartDate,
    customEndDate,
  });
  const query = useAsyncData(fetchTab, "Failed to load reports & analytics.", { cacheKey });

  const { toast, show, dismiss } = useToast();
  const { run, busy } = useServiceAction({
    toast: show,
    onDone: query.reload,
    invalidate: [pmScopes.reports],
  });

  const assignedProjects = useMemo(() => {
    const fromData = query.data?.projects;
    return Array.isArray(fromData) && fromData.length > 0 ? fromData : projects;
  }, [query.data, projects]);

  const currentProjectName = useMemo(() => {
    if (selectedProjectId === "ALL") return "All Projects";
    const found = assignedProjects.find((p) => p.id === selectedProjectId);
    return found ? found.name || found.projectName : "All Projects";
  }, [selectedProjectId, assignedProjects]);

  const createReport = (form) =>
    run(
      () =>
        projectManagerService.generateReport({
          ...form,
          projectId: form.projectId === "ALL" ? null : form.projectId,
          startDate: form.startDate || undefined,
          endDate: form.endDate || undefined,
        }),
      { success: "Report generated successfully!", failure: "Failed to generate report." }
    );

  const deleteReport = (reportId) =>
    run(() => projectManagerService.deleteGeneratedReport(reportId), {
      success: "Report deleted successfully.",
      failure: "Failed to delete report.",
    });

  const downloadReport = (report) => {
    if (report.fileFormat === "EXCEL") {
      reportExportHelper.exportToExcel(report, { projects: assignedProjects });
      show("success", `Exported ${report.title} to Excel (.csv)`);
    } else {
      reportExportHelper.exportToPDF(report);
      show("success", `Prepared ${report.title} for PDF printing`);
    }
  };

  return {
    activeTab,
    setActiveTab,
    selectedDateRange,
    setSelectedDateRange,
    selectedProjectId,
    setSelectedProjectId,
    customStartDate,
    setCustomStartDate,
    customEndDate,
    setCustomEndDate,
    assignedProjects,
    currentProjectName,
    query,
    toast,
    dismissToast: dismiss,
    busy,
    createReport,
    deleteReport,
    downloadReport,
  };
}
