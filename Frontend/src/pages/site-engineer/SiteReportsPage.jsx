import { useState, useEffect, useMemo, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import {
  ClipboardList,
  Plus,
  Calendar,
  Building2,
  Layers,
  CheckCircle2,
  Clock,
  FileText,
  Eye,
  Edit2,
  RefreshCw,
  Search,
  Filter,
  X,
  FileCheck2,
  TrendingUp,
  Sparkles,
  AlertTriangle,
  Send,
  Users,
  Wrench,
  Package,
  ShieldAlert,
} from "lucide-react";
import { siteEngineerService } from "../../services/site-engineer/siteEngineerService.js";
import {
  PageHeader,
  StatisticsCard,
  DataTable,
  StatusBadge,
  CreateEditModal,
  DetailDrawer,
  FormField,
  Tabs,
} from "../../components/common/index.js";

export default function SiteReportsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get("tab") || "daily"; // "daily" | "weekly" | "monthly"

  const [activeTab, setActiveTab] = useState(
    initialTab === "weekly" || initialTab === "monthly" ? initialTab : "daily"
  );
  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  // TAB 1: Daily Activities States
  const [activities, setActivities] = useState([]);
  const [dailyStatusFilter, setDailyStatusFilter] = useState("ALL");
  const [dailySearchQuery, setDailySearchQuery] = useState("");
  const [isDailyModalOpen, setIsDailyModalOpen] = useState(false);
  const [viewingActivity, setViewingActivity] = useState(null);
  const [editingActivityId, setEditingActivityId] = useState(null);
  const [submittingDaily, setSubmittingDaily] = useState(false);
  const [dailyFormError, setDailyFormError] = useState("");

  // Daily Form State
  const [dailyForm, setDailyForm] = useState({
    projectId: "",
    activityDate: new Date().toISOString().split("T")[0],
    taskId: "",
    activityDescription: "",
    workCompleted: "",
    progressAchieved: 0,
    laborCount: "",
    equipmentUsed: "",
    materialsUsed: "",
    weatherConditions: "Clear, 24°C",
    safetyObservations: "Full PPE compliance observed, zero incidents",
    issues: "",
    delayReason: "",
    notes: "",
  });

  // Eligible activities for dropdown (only accepted/in progress for this SE on selected project)
  const [eligibleActivities, setEligibleActivities] = useState([]);

  // TAB 2 & 3: Progress Reports (Weekly & Monthly)
  const [reports, setReports] = useState([]);
  const [reportReviewFilter, setReportReviewFilter] = useState("ALL");
  const [isGenerateModalOpen, setIsGenerateModalOpen] = useState(false);
  const [generateReportType, setGenerateReportType] = useState("WEEKLY"); // "WEEKLY" | "MONTHLY"
  const [viewingReport, setViewingReport] = useState(null);
  const [generatingSummary, setGeneratingSummary] = useState(false);
  const [submittingReport, setSubmittingReport] = useState(false);
  const [generateFormError, setGenerateFormError] = useState("");

  // Report Generator Form
  const [reportDateRange, setReportDateRange] = useState({
    startDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
    endDate: new Date().toISOString().split("T")[0],
  });
  const [reportFormData, setReportFormData] = useState({
    reportTitle: "",
    workCompleted: "",
    reportedProgress: "0%",
    issuesOrDelays: "",
    weatherConditions: "",
    laborCount: 0,
    equipmentActive: "",
    photosAttached: 0,
  });

  const showToast = (msg, type = "success") => {
    setToastMessage({ msg, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Sync tab with URL
  useEffect(() => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("tab", activeTab);
      if (selectedProjectId) next.set("projectId", selectedProjectId);
      return next;
    });
  }, [activeTab, selectedProjectId, setSearchParams]);

  // Initial Load of Projects
  useEffect(() => {
    const loadProjects = async () => {
      try {
        const projRes = await siteEngineerService.getProjects();
        if (projRes && projRes.success) {
          const list = projRes.data?.projects || projRes.data || [];
          setProjects(list);
          if (!selectedProjectId && list.length > 0) {
            setSelectedProjectId(list[0].id);
          }
        }
      } catch (err) {
        console.error("Failed to load projects:", err);
      }
    };
    loadProjects();
  }, []);

  // Fetch Data based on active tab and selected project
  const fetchData = useCallback(
    async (isInitial = false) => {
      if (!selectedProjectId) {
        setLoading(false);
        return;
      }

      if (isInitial) setLoading(true);
      else setRefreshing(true);

      try {
        if (activeTab === "daily") {
          const res = await siteEngineerService.getActivities({
            projectId: selectedProjectId,
            status: dailyStatusFilter === "ALL" ? "" : dailyStatusFilter,
            search: dailySearchQuery,
          });
          if (res && res.success) {
            setActivities(res.data?.activities || res.data || []);
          } else {
            setActivities([]);
          }
        } else {
          // Weekly or Monthly Reports
          const res = await siteEngineerService.getProgressReports({
            projectId: selectedProjectId,
            reviewStatus: reportReviewFilter === "ALL" ? "" : reportReviewFilter,
          });
          if (res && res.success) {
            setReports(res.data?.reports || res.data || []);
          } else {
            setReports([]);
          }
        }
      } catch (err) {
        console.error("Error fetching site reports data:", err);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [selectedProjectId, activeTab, dailyStatusFilter, dailySearchQuery, reportReviewFilter]
  );

  useEffect(() => {
    if (selectedProjectId) {
      fetchData(true);
    }
  }, [selectedProjectId, activeTab, fetchData]);

  // Load eligible activities for daily report dropdown
  const loadEligibleActivities = useCallback(async (projId) => {
    if (!projId) {
      setEligibleActivities([]);
      return;
    }
    try {
      const res = await siteEngineerService.getProjectTasks(projId);
      if (res && res.success) {
        setEligibleActivities(res.data?.tasks || res.data || []);
      } else {
        setEligibleActivities([]);
      }
    } catch {
      setEligibleActivities([]);
    }
  }, []);

  useEffect(() => {
    if (selectedProjectId) {
      loadEligibleActivities(selectedProjectId);
    }
  }, [selectedProjectId, loadEligibleActivities]);

  // Current selected project
  const currentProject = useMemo(() => {
    return projects.find((p) => p.id === selectedProjectId) || null;
  }, [projects, selectedProjectId]);

  // Reusable Tabs configuration
  const tabs = [
    { id: "daily", label: "Daily Site Activities" },
    { id: "weekly", label: "Weekly Reports" },
    { id: "monthly", label: "Monthly Reports" },
  ];

  // TAB 2 & 3: Reports filtered by type (Weekly vs Monthly)
  const weeklyReports = useMemo(() => {
    return reports.filter((r) => {
      const title = (r.reportTitle || "").toUpperCase();
      return !title.includes("MONTHLY") && !title.includes("MONTH");
    });
  }, [reports]);

  const monthlyReports = useMemo(() => {
    return reports.filter((r) => {
      const title = (r.reportTitle || "").toUpperCase();
      return title.includes("MONTHLY") || title.includes("MONTH");
    });
  }, [reports]);

  // Tab counts
  const tabCounts = useMemo(() => ({
    daily: activities.length,
    weekly: weeklyReports.length,
    monthly: monthlyReports.length,
  }), [activities, weeklyReports, monthlyReports]);

  // Max 4 KPI Cards for Daily Tab
  const dailyKpis = useMemo(() => {
    const total = activities.length;
    const submitted = activities.filter((a) => a.status === "SUBMITTED").length;
    const draft = activities.filter((a) => a.status === "DRAFT").length;
    const todayStr = new Date().toISOString().split("T")[0];
    const todayLogged = activities.some((a) => String(a.activityDate).split("T")[0] === todayStr);

    return [
      { title: "Total Site Logs", value: total, icon: ClipboardList, color: "blue" },
      { title: "Submitted to PM", value: submitted, icon: CheckCircle2, color: "emerald" },
      { title: "Draft Logs", value: draft, icon: Clock, color: "amber" },
      {
        title: "Today's Field Diary",
        value: todayLogged ? "Recorded" : "Pending",
        icon: todayLogged ? CheckCircle2 : AlertTriangle,
        color: todayLogged ? "emerald" : "amber",
      },
    ];
  }, [activities]);

  // Max 4 KPI Cards for Weekly Tab
  const weeklyKpis = useMemo(() => {
    const total = weeklyReports.length;
    const reviewed = weeklyReports.filter((r) => r.reviewStatus === "REVIEWED").length;
    const pending = weeklyReports.filter((r) => r.reviewStatus === "PENDING_REVIEW").length;
    const flagged = weeklyReports.filter((r) => r.reviewStatus === "FLAGGED").length;

    return [
      { title: "Total Weekly Reports", value: total, icon: FileText, color: "blue" },
      { title: "Reviewed / Approved", value: reviewed, icon: CheckCircle2, color: "emerald" },
      { title: "Pending PM Review", value: pending, icon: Clock, color: "amber" },
      { title: "Revision Flagged", value: flagged, icon: AlertTriangle, color: flagged > 0 ? "rose" : "slate" },
    ];
  }, [weeklyReports]);

  // Max 4 KPI Cards for Monthly Tab
  const monthlyKpis = useMemo(() => {
    const total = monthlyReports.length;
    const reviewed = monthlyReports.filter((r) => r.reviewStatus === "REVIEWED").length;
    const pending = monthlyReports.filter((r) => r.reviewStatus === "PENDING_REVIEW").length;
    const flagged = monthlyReports.filter((r) => r.reviewStatus === "FLAGGED").length;

    return [
      { title: "Total Monthly Reports", value: total, icon: FileCheck2, color: "blue" },
      { title: "Reviewed / Approved", value: reviewed, icon: CheckCircle2, color: "emerald" },
      { title: "Pending PM Review", value: pending, icon: Clock, color: "amber" },
      { title: "Revision Flagged", value: flagged, icon: AlertTriangle, color: flagged > 0 ? "rose" : "slate" },
    ];
  }, [monthlyReports]);

  // Filtered Daily Activities by search
  const filteredActivities = useMemo(() => {
    return activities.filter((act) => {
      if (dailySearchQuery.trim()) {
        const q = dailySearchQuery.toLowerCase();
        const desc = (act.activityDescription || "").toLowerCase();
        const work = (act.workCompleted || "").toLowerCase();
        const mat = (act.materialsUsed || "").toLowerCase();
        const eq = (act.equipmentUsed || "").toLowerCase();
        const task = (act.task?.taskName || "").toLowerCase();
        if (!desc.includes(q) && !work.includes(q) && !mat.includes(q) && !eq.includes(q) && !task.includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [activities, dailySearchQuery]);

  // Open New Daily Report Modal
  const openNewDailyModal = () => {
    setEditingActivityId(null);
    setDailyFormError("");
    setDailyForm({
      projectId: selectedProjectId,
      activityDate: new Date().toISOString().split("T")[0],
      taskId: "",
      activityDescription: "",
      workCompleted: "",
      progressAchieved: 0,
      laborCount: "",
      equipmentUsed: "",
      materialsUsed: "",
      weatherConditions: "Clear, 24°C",
      safetyObservations: "Full PPE compliance observed, zero incidents",
      issues: "",
      delayReason: "",
      notes: "",
    });
    setIsDailyModalOpen(true);
  };

  // Open Edit Daily Report Modal
  const openEditDailyModal = (act) => {
    setEditingActivityId(act.id);
    setDailyFormError("");
    setDailyForm({
      projectId: act.projectId || selectedProjectId,
      activityDate: act.activityDate ? String(act.activityDate).split("T")[0] : new Date().toISOString().split("T")[0],
      taskId: act.taskId || "",
      activityDescription: act.activityDescription || "",
      workCompleted: act.workCompleted || "",
      progressAchieved: act.progressAchieved || 0,
      laborCount: act.laborCount || "",
      equipmentUsed: act.equipmentUsed || "",
      materialsUsed: act.materialsUsed || "",
      weatherConditions: act.weatherConditions || "Clear",
      safetyObservations: act.safetyObservations || "PPE observed",
      issues: act.issues || "",
      delayReason: act.delayReason || "",
      notes: act.notes || "",
    });
    setIsDailyModalOpen(true);
  };

  // Handle Activity Selection in Daily Form (Auto-populate)
  const handleSelectActivityInDailyForm = (taskId) => {
    const selectedTask = eligibleActivities.find((t) => t.id === taskId);
    setDailyForm((prev) => ({
      ...prev,
      taskId,
      progressAchieved: selectedTask ? selectedTask.progressPercent || 0 : prev.progressAchieved,
      activityDescription:
        prev.activityDescription || (selectedTask ? `Execution of ${selectedTask.taskName}` : ""),
    }));
  };

  // Submit Daily Activity
  const handleSaveDailyActivity = async (isDraft = false) => {
    setDailyFormError("");
    const projId = dailyForm.projectId || selectedProjectId;

    if (!projId) {
      setDailyFormError("Please select a project.");
      return;
    }
    if (!dailyForm.workCompleted.trim()) {
      setDailyFormError("Work completed summary is required.");
      return;
    }

    setSubmittingDaily(true);
    try {
      const payload = {
        projectId: projId,
        activityDate: dailyForm.activityDate,
        taskId: dailyForm.taskId || undefined,
        activityDescription:
          dailyForm.activityDescription.trim() ||
          (dailyForm.taskId
            ? `Execution of assigned activity`
            : "General site operation"),
        workCompleted: dailyForm.workCompleted.trim(),
        progressAchieved: Number(dailyForm.progressAchieved || 0),
        laborCount: dailyForm.laborCount ? Number(dailyForm.laborCount) : 0,
        equipmentUsed: dailyForm.equipmentUsed ? dailyForm.equipmentUsed.trim() : undefined,
        materialsUsed: dailyForm.materialsUsed ? dailyForm.materialsUsed.trim() : undefined,
        weatherConditions: dailyForm.weatherConditions.trim() || undefined,
        safetyObservations: dailyForm.safetyObservations.trim() || undefined,
        issues: dailyForm.issues.trim() || undefined,
        delayReason: dailyForm.delayReason.trim() || undefined,
        notes: dailyForm.notes.trim() || undefined,
        status: isDraft ? "DRAFT" : "SUBMITTED",
      };

      let res;
      if (editingActivityId) {
        res = await siteEngineerService.updateActivity(editingActivityId, payload);
      } else {
        res = await siteEngineerService.createActivity(payload);
      }

      if (res && res.success) {
        showToast(
          isDraft
            ? "Daily activity saved as draft."
            : "Daily activity submitted and linked progress updated."
        );
        setIsDailyModalOpen(false);
        // Refresh without full page reload
        await fetchData(false);
      } else {
        setDailyFormError(res.error || "Failed to record daily site activity.");
      }
    } catch (err) {
      setDailyFormError(err.message || "Error saving daily activity.");
    } finally {
      setSubmittingDaily(false);
    }
  };

  // Open Generate Weekly / Monthly Report Modal
  const openGenerateReportModal = async (type = "WEEKLY") => {
    setGenerateReportType(type);
    setGenerateFormError("");

    const end = new Date();
    const start = new Date();
    if (type === "WEEKLY") {
      start.setDate(end.getDate() - 7);
    } else {
      start.setDate(1); // 1st day of month
    }

    const startStr = start.toISOString().split("T")[0];
    const endStr = end.toISOString().split("T")[0];

    setReportDateRange({ startDate: startStr, endDate: endStr });
    setIsGenerateModalOpen(true);
    await triggerAutoAggregation(type, startStr, endStr);
  };

  // Trigger backend summary generation
  const triggerAutoAggregation = async (type, startDate, endDate) => {
    if (!selectedProjectId) return;
    setGeneratingSummary(true);
    setGenerateFormError("");
    try {
      const res = await siteEngineerService.getProgressReportSummary({
        projectId: selectedProjectId,
        startDate,
        endDate,
        reportType: type,
      });

      if (res && res.success && res.data) {
        const d = res.data;
        const periodTitle =
          type === "WEEKLY"
            ? `Weekly Progress Report (${startDate} to ${endDate})`
            : `Monthly Progress Report — ${new Date(startDate).toLocaleString("default", {
                month: "long",
                year: "numeric",
              })}`;

        setReportFormData({
          reportTitle: periodTitle,
          workCompleted: d.workCompletedSummary || "",
          reportedProgress: d.reportedProgress || "0%",
          issuesOrDelays: d.issuesOrDelays || "No critical roadblocks or safety incidents encountered.",
          weatherConditions: d.weatherConditions || "Normal site conditions",
          laborCount: d.stats?.averageLaborCount || 0,
          equipmentActive: d.equipmentActive || "Site equipment operational",
          photosAttached: 1,
        });
      }
    } catch (err) {
      console.error("Failed to generate summary:", err);
      setGenerateFormError("Could not aggregate summary records automatically.");
    } finally {
      setGeneratingSummary(false);
    }
  };

  // Submit Generated Report to PM
  const handleSubmitGeneratedReport = async (e) => {
    if (e) e.preventDefault();
    setGenerateFormError("");

    if (!selectedProjectId) {
      setGenerateFormError("Please select a project.");
      return;
    }
    if (!reportFormData.reportTitle.trim()) {
      setGenerateFormError("Report title is required.");
      return;
    }
    if (!reportFormData.workCompleted.trim()) {
      setGenerateFormError("Work completed summary is required.");
      return;
    }

    setSubmittingReport(true);
    try {
      const payload = {
        projectId: selectedProjectId,
        reportTitle: reportFormData.reportTitle.trim(),
        workCompleted: reportFormData.workCompleted.trim(),
        reportedProgress: reportFormData.reportedProgress.trim(),
        issuesOrDelays: reportFormData.issuesOrDelays.trim() || undefined,
        weatherConditions: reportFormData.weatherConditions.trim() || undefined,
        laborCount: Number(reportFormData.laborCount || 0),
        equipmentActive: reportFormData.equipmentActive.trim() || undefined,
        photosAttached: Number(reportFormData.photosAttached || 0),
      };

      const res = await siteEngineerService.submitProgressReport(payload);
      if (res && res.success) {
        showToast(
          `${generateReportType === "WEEKLY" ? "Weekly" : "Monthly"} Report submitted to Project Manager.`
        );
        setIsGenerateModalOpen(false);
        await fetchData(false);
      } else {
        setGenerateFormError(res.error || "Failed to submit report.");
      }
    } catch (err) {
      setGenerateFormError(err.message || "Error submitting progress report.");
    } finally {
      setSubmittingReport(false);
    }
  };

  // TAB 1: Columns for Daily Site Activities (10 columns as specified)
  const dailyColumns = [
    {
      key: "activityDate",
      label: "Date",
      sortable: true,
      render: (row) => (
        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
          {row.activityDate ? String(row.activityDate).split("T")[0] : "—"}
        </span>
      ),
    },
    {
      key: "project",
      label: "Project",
      render: (row) => (
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          {row.project?.projectName || currentProject?.projectName || "—"}
        </span>
      ),
    },
    {
      key: "task",
      label: "Related Activity",
      render: (row) => (
        <span className="text-xs font-semibold text-blue-600 dark:text-cyan-400 line-clamp-1">
          {row.task?.taskName || row.scheduleActivity?.taskName || <span className="text-slate-400 font-normal">—</span>}
        </span>
      ),
    },
    {
      key: "workCompleted",
      label: "Work Completed",
      render: (row) => (
        <div className="max-w-xs text-xs text-slate-800 dark:text-slate-200 line-clamp-2">
          {row.workCompleted}
        </div>
      ),
    },
    {
      key: "progressAchieved",
      label: "Daily Progress",
      render: (row) => (
        <span className="text-xs font-bold text-blue-600 dark:text-cyan-400">
          {row.progressAchieved ?? 0}%
        </span>
      ),
    },
    {
      key: "laborCount",
      label: "Labor",
      render: (row) => (
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          {row.laborCount ? `${row.laborCount} Workers` : "—"}
        </span>
      ),
    },
    {
      key: "materialsUsed",
      label: "Materials Used",
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400 line-clamp-1 max-w-[120px] block">
          {row.materialsUsed || "—"}
        </span>
      ),
    },
    {
      key: "equipmentUsed",
      label: "Equipment Used",
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400 line-clamp-1 max-w-[120px] block">
          {row.equipmentUsed || "—"}
        </span>
      ),
    },
    {
      key: "issues",
      label: "Issues / Delays",
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400 line-clamp-1">
          {row.issues || row.delayReason || "—"}
        </span>
      ),
    },
    {
      key: "submittedBy",
      label: "Submitted By",
      render: (row) => (
        <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
          {row.siteEngineer?.fullName || "Site Engineer"}
        </span>
      ),
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => (
        <div className="flex items-center justify-end gap-1">
          <button
            onClick={() => setViewingActivity(row)}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="View Details"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => openEditDailyModal(row)}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="Edit Daily Log"
          >
            <Edit2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
  ];

  // TAB 2 & 3: Columns for Weekly and Monthly Reports
  const reportColumns = [
    {
      key: "reportTitle",
      label: "Report Title & Period",
      sortable: true,
      render: (row) => (
        <div className="max-w-xs">
          <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5 text-blue-600 dark:text-cyan-400 shrink-0" />
            <span className="truncate">{row.reportTitle}</span>
          </div>
          <div className="text-[11px] text-slate-500 line-clamp-1">{row.workCompleted}</div>
        </div>
      ),
    },
    {
      key: "project",
      label: "Project",
      render: (row) => (
        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
          {row.project?.projectName || currentProject?.projectName || "—"}
        </span>
      ),
    },
    {
      key: "reportedProgress",
      label: "Progress Summary",
      render: (row) => (
        <span className="text-xs font-bold text-blue-600 dark:text-cyan-400">
          {row.reportedProgress}
        </span>
      ),
    },
    {
      key: "resources",
      label: "Resources Active",
      render: (row) => (
        <div className="text-xs text-slate-600 dark:text-slate-400">
          <div>{row.laborCount ? `${row.laborCount} Workers` : "Standard crew"}</div>
          <div className="text-[10px] text-slate-400 line-clamp-1">{row.equipmentActive || "Equipment active"}</div>
        </div>
      ),
    },
    {
      key: "createdAt",
      label: "Submitted",
      sortable: true,
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {row.createdAt ? new Date(row.createdAt).toLocaleDateString() : "—"}
        </span>
      ),
    },
    {
      key: "reviewStatus",
      label: "Status",
      render: (row) => <StatusBadge status={row.reviewStatus} />,
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => (
        <button
          onClick={() => setViewingReport(row)}
          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center gap-1 text-xs font-bold"
          title="View Executive Report Details"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>View</span>
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-4 pb-12">
      {/* Toast Feedback */}
      {toastMessage && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-xl shadow-xl text-xs font-bold text-white transition-all ${
            toastMessage.type === "error" ? "bg-rose-600" : "bg-emerald-600"
          }`}
        >
          {toastMessage.type === "error" ? (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>{toastMessage.msg}</span>
        </div>
      )}

      {/* Header */}
      <PageHeader
        title="Site Reports"
        actions={
          <div className="flex items-center gap-2">
            {/* Project Selector */}
            <select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-slate-200"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.projectName} ({p.projectCode})
                </option>
              ))}
            </select>

            <button
              onClick={() => fetchData(false)}
              disabled={loading || refreshing}
              className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              title="Refresh report records"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
            </button>

            {/* Contextual Action Button */}
            {activeTab === "daily" && (
              <button
                onClick={openNewDailyModal}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-all shadow-sm"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Daily Log</span>
              </button>
            )}

            {activeTab === "weekly" && (
              <button
                onClick={() => openGenerateReportModal("WEEKLY")}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-all shadow-sm"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Generate Weekly Report</span>
              </button>
            )}

            {activeTab === "monthly" && (
              <button
                onClick={() => openGenerateReportModal("MONTHLY")}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-all shadow-sm"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Generate Monthly Report</span>
              </button>
            )}
          </div>
        }
      />

      {/* Max 4 KPI Cards per Tab */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {(activeTab === "daily" ? dailyKpis : activeTab === "weekly" ? weeklyKpis : monthlyKpis).map(
          (kpi, idx) => (
            <StatisticsCard
              key={idx}
              title={kpi.title}
              value={kpi.value}
              icon={kpi.icon}
              color={kpi.color}
            />
          )
        )}
      </div>

      {/* Standard Reusable Tabs */}
      <Tabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={setActiveTab}
        counts={tabCounts}
      />

      {/* TAB A: Daily Site Activities Table */}
      {activeTab === "daily" && (
        <DataTable
          columns={dailyColumns}
          data={filteredActivities}
          loading={loading}
          searchPlaceholder="Search daily site diary records..."
          searchFields={["workCompleted", "activityDescription", "materialsUsed", "equipmentUsed", "task.taskName"]}
          emptyTitle="No daily site logs found"
          emptyDescription="Daily site activities serve as the operational diary and progress driver. Click 'New Daily Log' to record work performed."
          filters={[
            {
              id: "status",
              label: "Status",
              value: dailyStatusFilter,
              options: [
                { value: "ALL", label: "All Records" },
                { value: "SUBMITTED", label: "Submitted" },
                { value: "DRAFT", label: "Draft" },
              ],
              onChange: setDailyStatusFilter,
            },
          ]}
        />
      )}

      {/* TAB B: Weekly Reports Table */}
      {activeTab === "weekly" && (
        <DataTable
          columns={reportColumns}
          data={weeklyReports}
          loading={loading}
          searchPlaceholder="Search weekly reports..."
          searchFields={["reportTitle", "workCompleted"]}
          emptyTitle="No weekly reports found"
          emptyDescription="Weekly reports aggregate daily records for the week. Click 'Generate Weekly Report' to compile one."
          filters={[
            {
              id: "reviewStatus",
              label: "Review Status",
              value: reportReviewFilter,
              options: [
                { value: "ALL", label: "All Review Statuses" },
                { value: "PENDING_REVIEW", label: "Pending PM Review" },
                { value: "REVIEWED", label: "Reviewed / Approved" },
                { value: "FLAGGED", label: "Revision Flagged" },
              ],
              onChange: setReportReviewFilter,
            },
          ]}
        />
      )}

      {/* TAB C: Monthly Reports Table */}
      {activeTab === "monthly" && (
        <DataTable
          columns={reportColumns}
          data={monthlyReports}
          loading={loading}
          searchPlaceholder="Search monthly reports..."
          searchFields={["reportTitle", "workCompleted"]}
          emptyTitle="No monthly reports found"
          emptyDescription="Monthly reports synthesize physical progress and milestone accomplishments. Click 'Generate Monthly Report' to compile one."
          filters={[
            {
              id: "reviewStatus",
              label: "Review Status",
              value: reportReviewFilter,
              options: [
                { value: "ALL", label: "All Review Statuses" },
                { value: "PENDING_REVIEW", label: "Pending PM Review" },
                { value: "REVIEWED", label: "Reviewed / Approved" },
                { value: "FLAGGED", label: "Revision Flagged" },
              ],
              onChange: setReportReviewFilter,
            },
          ]}
        />
      )}

      {/* Modal: Create / Edit Daily Report */}
      <CreateEditModal
        isOpen={isDailyModalOpen}
        onClose={() => setIsDailyModalOpen(false)}
        title={editingActivityId ? "Edit Daily Site Report" : "Create Daily Site Report"}
        submitLabel={editingActivityId ? "Save Changes" : "Submit Daily Report"}
        submitting={submittingDaily}
        onSubmit={() => handleSaveDailyActivity(false)}
        maxWidth="max-w-2xl"
      >
        <div className="space-y-4">
          {dailyFormError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-semibold">
              {dailyFormError}
            </div>
          )}

          {/* Section: Basic Information */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">1. Basic Information</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField label="Project" required>
                <select
                  value={dailyForm.projectId || selectedProjectId}
                  onChange={(e) => {
                    setDailyForm((prev) => ({ ...prev, projectId: e.target.value, taskId: "" }));
                    loadEligibleActivities(e.target.value);
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.projectName} ({p.projectCode})
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Report Date" required>
                <input
                  type="date"
                  value={dailyForm.activityDate}
                  onChange={(e) => setDailyForm((prev) => ({ ...prev, activityDate: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField label="Related Activity (Optional)">
                <select
                  value={dailyForm.taskId}
                  onChange={(e) => handleSelectActivityInDailyForm(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
                >
                  <option value="">None (Independent site diary event)</option>
                  {eligibleActivities.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.taskName} ({t.progressPercent || 0}% current progress)
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Weather Conditions">
                <input
                  type="text"
                  value={dailyForm.weatherConditions}
                  onChange={(e) => setDailyForm((prev) => ({ ...prev, weatherConditions: e.target.value }))}
                  placeholder="e.g. Clear, 24°C, normal site temperature"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </FormField>
            </div>
          </div>

          {/* Section: Work Details */}
          <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">2. Work Details & Progress</h4>

            <FormField label="Work Performed Today" required>
              <textarea
                rows={3}
                value={dailyForm.workCompleted}
                onChange={(e) => setDailyForm((prev) => ({ ...prev, workCompleted: e.target.value }))}
                placeholder="Detail exact physical accomplishments: dimensions excavated, rebar tied, formwork set..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </FormField>

            <FormField label={`Current Cumulative Progress: ${dailyForm.progressAchieved}%`}>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={dailyForm.progressAchieved}
                  onChange={(e) => setDailyForm((prev) => ({ ...prev, progressAchieved: Number(e.target.value) }))}
                  className="flex-1 accent-blue-600"
                />
                <span className="w-12 text-center text-xs font-black text-blue-600 dark:text-cyan-400">
                  {dailyForm.progressAchieved}%
                </span>
              </div>
            </FormField>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <FormField label="Labor Count">
                <input
                  type="number"
                  min="0"
                  value={dailyForm.laborCount}
                  onChange={(e) => setDailyForm((prev) => ({ ...prev, laborCount: e.target.value }))}
                  placeholder="Workers on site"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </FormField>

              <FormField label="Equipment Used">
                <input
                  type="text"
                  value={dailyForm.equipmentUsed}
                  onChange={(e) => setDailyForm((prev) => ({ ...prev, equipmentUsed: e.target.value }))}
                  placeholder="e.g. CAT 320, Mixer"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </FormField>

              <FormField label="Materials Consumed">
                <input
                  type="text"
                  value={dailyForm.materialsUsed}
                  onChange={(e) => setDailyForm((prev) => ({ ...prev, materialsUsed: e.target.value }))}
                  placeholder="e.g. 35 bags cement"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </FormField>
            </div>

            <FormField label="Safety Observations & PPE Compliance">
              <input
                type="text"
                value={dailyForm.safetyObservations}
                onChange={(e) => setDailyForm((prev) => ({ ...prev, safetyObservations: e.target.value }))}
                placeholder="e.g. Full PPE compliance observed, morning safety briefing conducted"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </FormField>

            <FormField label="Issues, Delays & Reasons (Optional)">
              <textarea
                rows={2}
                value={dailyForm.issues}
                onChange={(e) => setDailyForm((prev) => ({ ...prev, issues: e.target.value }))}
                placeholder="Material shortage, power outage, heavy rain, or subgrade conditions..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </FormField>
          </div>
        </div>
      </CreateEditModal>

      {/* Modal: Auto-Generate Weekly / Monthly Report */}
      <CreateEditModal
        isOpen={isGenerateModalOpen}
        onClose={() => setIsGenerateModalOpen(false)}
        title={
          generateReportType === "WEEKLY"
            ? "Generate & Submit Weekly Progress Report"
            : "Generate & Submit Monthly Progress Report"
        }
        submitLabel="Submit Report to Project Manager"
        submitting={submittingReport || generatingSummary}
        onSubmit={handleSubmitGeneratedReport}
        maxWidth="max-w-2xl"
      >
        <div className="space-y-4">
          {generateFormError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-semibold">
              {generateFormError}
            </div>
          )}

          <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 text-blue-900 dark:text-blue-200 text-xs flex items-center justify-between">
            <div>
              <span className="font-bold">Period Range: </span>
              <span>
                {reportDateRange.startDate} to {reportDateRange.endDate}
              </span>
            </div>
            {generatingSummary && (
              <span className="inline-flex items-center gap-1 font-bold text-blue-600 dark:text-cyan-400">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Aggregating...
              </span>
            )}
          </div>

          <FormField label="Report Title" required>
            <input
              type="text"
              value={reportFormData.reportTitle}
              onChange={(e) => setReportFormData((prev) => ({ ...prev, reportTitle: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
            />
          </FormField>

          <FormField label="Summary of Work Completed (Auto-compiled from Daily Logs)" required>
            <textarea
              rows={4}
              value={reportFormData.workCompleted}
              onChange={(e) => setReportFormData((prev) => ({ ...prev, workCompleted: e.target.value }))}
              placeholder="Review or add summary observations..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Overall Progress Achieved (%)">
              <input
                type="text"
                value={reportFormData.reportedProgress}
                onChange={(e) => setReportFormData((prev) => ({ ...prev, reportedProgress: e.target.value }))}
                placeholder="e.g. 35%"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
              />
            </FormField>

            <FormField label="Average Daily Labor Count">
              <input
                type="number"
                min="0"
                value={reportFormData.laborCount}
                onChange={(e) => setReportFormData((prev) => ({ ...prev, laborCount: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </FormField>
          </div>

          <FormField label="Delays, Roadblocks & Issues Encountered">
            <textarea
              rows={2}
              value={reportFormData.issuesOrDelays}
              onChange={(e) => setReportFormData((prev) => ({ ...prev, issuesOrDelays: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>
        </div>
      </CreateEditModal>

      {/* Drawer: Daily Activity Details */}
      <DetailDrawer
        isOpen={Boolean(viewingActivity)}
        onClose={() => setViewingActivity(null)}
        title="Daily Site Diary Record"
        subtitle={`Date: ${viewingActivity?.activityDate ? String(viewingActivity.activityDate).split("T")[0] : "—"}`}
      >
        {viewingActivity && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
              <div>
                <div className="text-[10px] text-slate-500">Project</div>
                <div className="font-bold text-slate-800 dark:text-slate-200">
                  {viewingActivity.project?.projectName || currentProject?.projectName}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">Daily Progress</div>
                <div className="font-bold text-blue-600 dark:text-cyan-400">
                  {viewingActivity.progressAchieved ?? 0}%
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">Related Activity</div>
                <div className="font-bold text-slate-800 dark:text-slate-200">
                  {viewingActivity.task?.taskName || viewingActivity.scheduleActivity?.taskName || "Independent Diary"}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">Labor on Site</div>
                <div className="font-semibold text-slate-700 dark:text-slate-300">
                  {viewingActivity.laborCount ? `${viewingActivity.laborCount} Workers` : "—"}
                </div>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-1">
              <div className="font-bold text-slate-800 dark:text-slate-200">Work Completed</div>
              <p className="text-slate-600 dark:text-slate-400 whitespace-pre-wrap">
                {viewingActivity.workCompleted}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
              <div>
                <div className="font-bold text-slate-700 dark:text-slate-300">Equipment Used</div>
                <p className="text-slate-500">{viewingActivity.equipmentUsed || "—"}</p>
              </div>
              <div>
                <div className="font-bold text-slate-700 dark:text-slate-300">Materials Used</div>
                <p className="text-slate-500">{viewingActivity.materialsUsed || "—"}</p>
              </div>
            </div>

            {viewingActivity.issues && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200 space-y-1">
                <div className="font-bold">Issues & Delays</div>
                <p>{viewingActivity.issues}</p>
              </div>
            )}
          </div>
        )}
      </DetailDrawer>

      {/* Drawer: Executive Progress Report Preview */}
      <DetailDrawer
        isOpen={Boolean(viewingReport)}
        onClose={() => setViewingReport(null)}
        title={viewingReport?.reportTitle || "Progress Report Details"}
        subtitle={`Submitted: ${viewingReport?.createdAt ? new Date(viewingReport.createdAt).toLocaleDateString() : "—"}`}
      >
        {viewingReport && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
              <div>
                <div className="text-[10px] text-slate-500">Review Status</div>
                <StatusBadge status={viewingReport.reviewStatus} />
              </div>
              <div>
                <div className="text-[10px] text-slate-500 text-right">Progress</div>
                <div className="font-bold text-blue-600 dark:text-cyan-400 text-right">
                  {viewingReport.reportedProgress}
                </div>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-1">
              <div className="font-bold text-slate-800 dark:text-slate-200">Executive Summary of Accomplishments</div>
              <p className="text-slate-600 dark:text-slate-400 whitespace-pre-wrap">{viewingReport.workCompleted}</p>
            </div>

            {viewingReport.reviewerNotes && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-amber-900 dark:text-amber-200 space-y-1">
                <div className="font-bold">Project Manager Review Comments</div>
                <p>{viewingReport.reviewerNotes}</p>
              </div>
            )}
          </div>
        )}
      </DetailDrawer>
    </div>
  );
}
