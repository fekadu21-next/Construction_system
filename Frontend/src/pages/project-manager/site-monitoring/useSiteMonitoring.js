import { useCallback, useMemo, useState } from "react";
import { useProjectContext } from "../../../contexts/ProjectContext.jsx";
import { useAsyncData } from "../../../hooks/useAsyncData.js";
import { useServiceAction } from "../../../hooks/useServiceAction.js";
import { useToast } from "../../../hooks/useToast.js";
import { projectManagerService } from "../../../services/project-manager/projectManagerService.js";
import { pmKeys, pmScopes } from "../../../lib/queryKeys.js";

const listOf = (value) => (Array.isArray(value) ? value : []);

export function useSiteMonitoring() {
  const { selectedProjectId } = useProjectContext();
  const [activeTab, setActiveTab] = useState("daily");
  const [reportFilter, setReportFilter] = useState("ALL");
  const [issueCatFilter, setIssueCatFilter] = useState("ALL");
  const [issueStatusFilter, setIssueStatusFilter] = useState("ALL");

  const fetchTab = useCallback(async () => {
    if (!selectedProjectId) {
      return { success: true, data: { items: [], alerts: [], progress: null } };
    }
    if (activeTab === "daily") {
      const res = await projectManagerService.getDailyActivities({ projectId: selectedProjectId });
      return res?.success
        ? { success: true, data: { items: listOf(res.data?.activities) } }
        : res;
    }
    if (activeTab === "reports") {
      const res = await projectManagerService.getProgressReports({ projectId: selectedProjectId });
      return res?.success ? { success: true, data: { items: listOf(res.data?.reports) } } : res;
    }
    if (activeTab === "issues") {
      const res = await projectManagerService.getMonitoringIssues(selectedProjectId);
      return res?.success ? { success: true, data: { items: listOf(res.data?.issues) } } : res;
    }
    const [schedule, alerts] = await Promise.all([
      projectManagerService.getScheduleMonitoring(selectedProjectId),
      projectManagerService.getMonitoringAlerts(selectedProjectId),
    ]);
    return {
      success: schedule.success,
      error: schedule.error,
      data: { progress: schedule.data || null, alerts: listOf(alerts.data?.alerts || alerts.data) },
    };
  }, [activeTab, selectedProjectId]);

  const query = useAsyncData(fetchTab, "Failed to load site monitoring data.", {
    cacheKey: pmKeys.monitoring(selectedProjectId, activeTab),
    enabled: Boolean(selectedProjectId),
  });

  const { toast, show, dismiss } = useToast();
  const { run, busy } = useServiceAction({
    toast: show,
    onDone: query.reload,
    invalidate: [pmScopes.monitoring, pmScopes.dashboard],
  });

  const items = query.data?.items || [];
  const alerts = query.data?.alerts || [];
  const progress = query.data?.progress || null;

  const reports = useMemo(
    () => (reportFilter === "ALL" ? items : items.filter((row) => row.reportType === reportFilter)),
    [items, reportFilter]
  );

  const issues = useMemo(
    () =>
      items.filter((row) => {
        if (issueCatFilter !== "ALL" && row.category !== issueCatFilter) return false;
        if (issueStatusFilter !== "ALL" && row.status !== issueStatusFilter) return false;
        return true;
      }),
    [items, issueCatFilter, issueStatusFilter]
  );

  const reviewReport = (report, { decision, comments }) =>
    run(
      () =>
        projectManagerService.reviewProgressReport(report.id, {
          reviewStatus: decision,
          reviewComments: comments,
          decision,
        }),
      {
        success: decision === "APPROVED" ? "Report approved." : "Revision requested from the site engineer.",
        failure: "Failed to review the report.",
      }
    );

  const updateIssue = (issue, values) =>
    run(() => projectManagerService.updateMonitoringIssue(selectedProjectId, issue.id, values), {
      success: "Issue updated.",
      failure: "Failed to update the issue.",
    });

  return {
    selectedProjectId,
    activeTab,
    setActiveTab,
    reportFilter,
    setReportFilter,
    issueCatFilter,
    setIssueCatFilter,
    issueStatusFilter,
    setIssueStatusFilter,
    query,
    items,
    reports,
    issues,
    alerts,
    progress,
    toast,
    dismissToast: dismiss,
    busy,
    reviewReport,
    updateIssue,
  };
}