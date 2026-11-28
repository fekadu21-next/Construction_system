import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AlertTriangle, CheckCircle2, ClipboardList, Clock, FileCheck2, FileText } from "lucide-react";
import { useProjectContext } from "../../../contexts/ProjectContext.jsx";
import { useAsyncData } from "../../../hooks/useAsyncData.js";
import { useServiceAction } from "../../../hooks/useServiceAction.js";
import { useToast } from "../../../hooks/useToast.js";
import { siteEngineerService } from "../../../services/site-engineer/siteEngineerService.js";
import { seKeys, seScopes } from "../../../lib/queryKeys.js";
import { dateOnly, todayLocal } from "../../../lib/dates.js";

export function useSiteReports() {
  const { projects, selectedProjectId: ctxProjectId } = useProjectContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get("tab") || "daily";
  const activeTab = rawTab === "weekly" || rawTab === "monthly" ? rawTab : "daily";

  const [selectedProjectId, setSelectedProjectId] = useState(
    () => searchParams.get("projectId") || ctxProjectId || ""
  );
  const [dailyStatusFilter, setDailyStatusFilter] = useState("ALL");
  const [dailySearchQuery, setDailySearchQuery] = useState("");
  const [reportReviewFilter, setReportReviewFilter] = useState("ALL");
  const [eligibleActivities, setEligibleActivities] = useState([]);

  useEffect(() => {
    if (!selectedProjectId && projects.length > 0) {
      setSelectedProjectId(ctxProjectId || projects[0].id);
    }
  }, [projects, ctxProjectId, selectedProjectId]);

  const setActiveTab = useCallback(
    (tab) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set("tab", tab);
          if (selectedProjectId) next.set("projectId", selectedProjectId);
          return next;
        },
        { replace: true }
      );
    },
    [selectedProjectId, setSearchParams]
  );

  const fetchTab = useCallback(async () => {
    if (activeTab === "daily") {
      const res = await siteEngineerService.getActivities({
        projectId: selectedProjectId,
        status: dailyStatusFilter === "ALL" ? "" : dailyStatusFilter,
        search: dailySearchQuery,
      });
      return res?.success ? { success: true, data: { items: res.data?.activities || res.data || [] } } : res;
    }
    const res = await siteEngineerService.getProgressReports({
      projectId: selectedProjectId,
      reviewStatus: reportReviewFilter === "ALL" ? "" : reportReviewFilter,
    });
    return res?.success ? { success: true, data: { items: res.data?.reports || res.data || [] } } : res;
  }, [activeTab, selectedProjectId, dailyStatusFilter, dailySearchQuery, reportReviewFilter]);

  const cacheKey = seKeys.reports(selectedProjectId, activeTab, dailyStatusFilter, dailySearchQuery, reportReviewFilter);

  const query = useAsyncData(fetchTab, "Failed to load site reports.", {
    cacheKey,
    enabled: Boolean(selectedProjectId),
  });

  const { toast, show, dismiss } = useToast();
  const { run, busy } = useServiceAction({
    toast: show,
    onDone: query.reload,
    invalidate: [seScopes.reports, seScopes.dashboard],
  });

  const loadEligibleActivities = useCallback(async (projId) => {
    if (!projId) {
      setEligibleActivities([]);
      return;
    }
    try {
      const res = await siteEngineerService.getProjectTasks(projId);
      setEligibleActivities(res?.success ? res.data?.tasks || res.data || [] : []);
    } catch {
      setEligibleActivities([]);
    }
  }, []);

  useEffect(() => {
    if (selectedProjectId) loadEligibleActivities(selectedProjectId);
  }, [selectedProjectId, loadEligibleActivities]);

  const items = query.data?.items || [];
  const activities = activeTab === "daily" ? items : [];
  const reports = activeTab !== "daily" ? items : [];

  const weeklyReports = useMemo(
    () =>
      reports.filter((r) => {
        const title = (r.reportTitle || "").toUpperCase();
        return !title.includes("MONTHLY") && !title.includes("MONTH");
      }),
    [reports]
  );

  const monthlyReports = useMemo(
    () =>
      reports.filter((r) => {
        const title = (r.reportTitle || "").toUpperCase();
        return title.includes("MONTHLY") || title.includes("MONTH");
      }),
    [reports]
  );

  const filteredActivities = useMemo(() => {
    if (!dailySearchQuery.trim()) return activities;
    const q = dailySearchQuery.toLowerCase();
    return activities.filter((act) =>
      [act.activityDescription, act.workCompleted, act.materialsUsed, act.equipmentUsed, act.task?.taskName]
        .filter(Boolean)
        .some((v) => v.toLowerCase().includes(q))
    );
  }, [activities, dailySearchQuery]);

  const kpis = useMemo(() => {
    if (activeTab === "daily") {
      const todayStr = todayLocal();
      const todayLogged = activities.some((a) => dateOnly(a.activityDate) === todayStr);
      return [
        { title: "Total Site Logs", value: activities.length, icon: ClipboardList, color: "blue" },
        { title: "Submitted to PM", value: activities.filter((a) => a.status === "SUBMITTED").length, icon: CheckCircle2, color: "emerald" },
        { title: "Draft Logs", value: activities.filter((a) => a.status === "DRAFT").length, icon: Clock, color: "amber" },
        {
          title: "Today's Field Diary",
          value: todayLogged ? "Recorded" : "Pending",
          icon: todayLogged ? CheckCircle2 : AlertTriangle,
          color: todayLogged ? "emerald" : "amber",
        },
      ];
    }
    const list = activeTab === "weekly" ? weeklyReports : monthlyReports;
    const flagged = list.filter((r) => r.reviewStatus === "FLAGGED").length;
    return [
      { title: activeTab === "weekly" ? "Total Weekly Reports" : "Total Monthly Reports", value: list.length, icon: activeTab === "weekly" ? FileText : FileCheck2, color: "blue" },
      { title: "Reviewed / Approved", value: list.filter((r) => r.reviewStatus === "REVIEWED").length, icon: CheckCircle2, color: "emerald" },
      { title: "Pending PM Review", value: list.filter((r) => r.reviewStatus === "PENDING_REVIEW").length, icon: Clock, color: "amber" },
      { title: "Revision Flagged", value: flagged, icon: AlertTriangle, color: flagged > 0 ? "rose" : "slate" },
    ];
  }, [activeTab, activities, weeklyReports, monthlyReports]);

  const saveDailyActivity = (editingId, payload, isDraft) =>
    run(
      () => (editingId ? siteEngineerService.updateActivity(editingId, payload) : siteEngineerService.createActivity(payload)),
      {
        success: isDraft ? "Daily activity saved as draft." : "Daily activity submitted and linked progress updated.",
        failure: "Failed to record daily site activity.",
      }
    );

  const submitProgressReport = (type, payload) =>
    run(() => siteEngineerService.submitProgressReport(payload), {
      success: `${type === "WEEKLY" ? "Weekly" : "Monthly"} Report submitted to Project Manager.`,
      failure: "Failed to submit progress report.",
    });

  return {
    projects,
    selectedProjectId,
    setSelectedProjectId,
    currentProject: projects.find((p) => p.id === selectedProjectId) || null,
    activeTab,
    setActiveTab,
    dailyStatusFilter,
    setDailyStatusFilter,
    dailySearchQuery,
    setDailySearchQuery,
    reportReviewFilter,
    setReportReviewFilter,
    eligibleActivities,
    loadEligibleActivities,
    filteredActivities,
    weeklyReports,
    monthlyReports,
    kpis,
    query,
    toast,
    dismissToast: dismiss,
    busy,
    saveDailyActivity,
    submitProgressReport,
  };
}
