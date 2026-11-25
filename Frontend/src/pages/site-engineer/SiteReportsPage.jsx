import { useState, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import {
  ClipboardList,
  Plus,
  Calendar,
  Building2,
  Layers,
  CheckSquare,
  AlertTriangle,
  Clock,
  CheckCircle2,
  FileText,
  Eye,
  Trash2,
  Send,
  Save,
  Sun,
  ShieldCheck,
  Wrench,
  Package,
  Users,
  Image as ImageIcon,
  Edit2,
  RefreshCw,
  Search,
  Filter,
  X,
  FileCheck2,
  TrendingUp,
  Download,
  Printer,
  Sparkles,
} from "lucide-react";
import { siteEngineerService } from "../../services/site-engineer/siteEngineerService.js";
import {
  PageHeader,
  StatisticsCard,
  DataTable,
  StatusBadge,
  CreateEditModal,
  FormField,
} from "../../components/common/index.js";

export default function SiteReportsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get("tab") || "daily"; // "daily" | "weekly" | "monthly"

  const [activeTab, setActiveTab] = useState(initialTab);
  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [loading, setLoading] = useState(true);
  const [toastMessage, setToastMessage] = useState(null);

  // TAB 1: Daily Activities States
  const [activities, setActivities] = useState([]);
  const [dailyStatusFilter, setDailyStatusFilter] = useState("ALL");
  const [dailySearchQuery, setDailySearchQuery] = useState("");
  const [isDailyModalOpen, setIsDailyModalOpen] = useState(false);
  const [isViewDailyModalOpen, setIsViewDailyModalOpen] = useState(false);
  const [viewingActivity, setViewingActivity] = useState(null);
  const [editingActivityId, setEditingActivityId] = useState(null);
  const [submittingDaily, setSubmittingDaily] = useState(false);

  // Daily Form (5 Clean Sections)
  const [dailyFormTab, setDailyFormTab] = useState("general"); // 'general' | 'work' | 'resources' | 'conditions' | 'notes'
  const [dailyForm, setDailyForm] = useState({
    activityDate: new Date().toISOString().split("T")[0],
    scheduleActivityId: "",
    taskId: "",
    activityDescription: "",
    workCompleted: "",
    progressAchieved: 0,
    laborCount: "",
    equipmentUsed: "",
    materialsUsed: "",
    weatherConditions: "Clear, normal site temperature",
    safetyObservations: "Full PPE observed, zero incidents",
    issues: "",
    delayReason: "",
    notes: "",
  });
  const [dailyFormDropdowns, setDailyFormDropdowns] = useState({
    scheduleActivities: [],
    tasks: [],
  });

  // TAB 2 & 3: Progress Reports (Weekly & Monthly)
  const [reports, setReports] = useState([]);
  const [reportReviewFilter, setReportReviewFilter] = useState("ALL");
  const [isGenerateModalOpen, setIsGenerateModalOpen] = useState(false);
  const [generateReportType, setGenerateReportType] = useState("WEEKLY"); // "WEEKLY" | "MONTHLY"
  const [viewingReport, setViewingReport] = useState(null);
  const [generatingSummary, setGeneratingSummary] = useState(false);
  const [submittingReport, setSubmittingReport] = useState(false);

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
  const [reportStatsSummary, setReportStatsSummary] = useState(null);
  const [isPreviewActive, setIsPreviewActive] = useState(false);

  const showToast = (msg, type = "success") => {
    setToastMessage({ msg, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Sync tab with URL
  useEffect(() => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("tab", activeTab);
      return next;
    });
  }, [activeTab]);

  // Initial Load of Projects
  useEffect(() => {
    const loadProjects = async () => {
      try {
        const projRes = await siteEngineerService.getProjects();
        if (projRes.success) {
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
  const fetchData = async () => {
    if (!selectedProjectId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      if (activeTab === "daily") {
        const res = await siteEngineerService.getActivities({
          projectId: selectedProjectId,
          status: dailyStatusFilter === "ALL" ? "" : dailyStatusFilter,
          search: dailySearchQuery,
        });
        if (res.success) {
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
        if (res.success) {
          setReports(res.data?.reports || res.data || []);
        } else {
          setReports([]);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [selectedProjectId, activeTab, dailyStatusFilter, reportReviewFilter]);

  // Current selected project
  const currentProject = useMemo(() => {
    return projects.find((p) => p.id === selectedProjectId) || null;
  }, [projects, selectedProjectId]);

  // TAB 1: Summary Statistics for Daily Activities
  const dailyKpis = useMemo(() => {
    const total = activities.length;
    const submitted = activities.filter((a) => a.status === "SUBMITTED").length;
    const draft = activities.filter((a) => a.status === "DRAFT").length;
    const todayStr = new Date().toISOString().split("T")[0];
    const todayLogged = activities.some((a) => String(a.activityDate).split("T")[0] === todayStr);

    return { total, submitted, draft, todayLogged };
  }, [activities]);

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

  // Filtered Daily Activities
  const filteredActivities = useMemo(() => {
    return activities.filter((act) => {
      if (dailySearchQuery.trim()) {
        const q = dailySearchQuery.toLowerCase();
        const desc = (act.activityDescription || "").toLowerCase();
        const work = (act.workCompleted || "").toLowerCase();
        const mat = (act.materialsUsed || "").toLowerCase();
        const eq = (act.equipmentUsed || "").toLowerCase();
        if (!desc.includes(q) && !work.includes(q) && !mat.includes(q) && !eq.includes(q)) return false;
      }
      return true;
    });
  }, [activities, dailySearchQuery]);

  // Load dropdowns for daily modal
  const openNewDailyModal = async () => {
    setEditingActivityId(null);
    setDailyFormTab("general");
    setDailyForm({
      activityDate: new Date().toISOString().split("T")[0],
      scheduleActivityId: "",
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

    if (selectedProjectId) {
      try {
        const [schedRes, taskRes] = await Promise.all([
          siteEngineerService.getScheduleActivities(selectedProjectId),
          siteEngineerService.getProjectTasks(selectedProjectId),
        ]);
        setDailyFormDropdowns({
          scheduleActivities: schedRes.data?.activities || schedRes.data || [],
          tasks: taskRes.data?.tasks || taskRes.data || [],
        });
      } catch (err) {
        console.error("Failed to load daily form options:", err);
      }
    }
    setIsDailyModalOpen(true);
  };

  const openEditDailyModal = async (act) => {
    setEditingActivityId(act.id);
    setDailyFormTab("general");
    setDailyForm({
      activityDate: act.activityDate ? String(act.activityDate).split("T")[0] : new Date().toISOString().split("T")[0],
      scheduleActivityId: act.scheduleActivityId || "",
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

    if (selectedProjectId) {
      try {
        const [schedRes, taskRes] = await Promise.all([
          siteEngineerService.getScheduleActivities(selectedProjectId),
          siteEngineerService.getProjectTasks(selectedProjectId),
        ]);
        setDailyFormDropdowns({
          scheduleActivities: schedRes.data?.activities || schedRes.data || [],
          tasks: taskRes.data?.tasks || taskRes.data || [],
        });
      } catch (err) {
        console.error("Failed to load daily form options:", err);
      }
    }
    setIsDailyModalOpen(true);
  };

  // Submit Daily Activity (Draft vs Submit)
  const handleSaveDailyActivity = async (isDraft = false) => {
    if (!selectedProjectId) {
      showToast("Please select a valid project.", "error");
      return;
    }
    if (!dailyForm.activityDescription.trim()) {
      showToast("Activity description is required.", "error");
      return;
    }
    if (!dailyForm.workCompleted.trim()) {
      showToast("Summary of work completed is required.", "error");
      return;
    }

    setSubmittingDaily(true);
    try {
      const payload = {
        projectId: selectedProjectId,
        activityDate: dailyForm.activityDate,
        scheduleActivityId: dailyForm.scheduleActivityId || undefined,
        taskId: dailyForm.taskId || undefined,
        activityDescription: dailyForm.activityDescription.trim(),
        workCompleted: dailyForm.workCompleted.trim(),
        progressAchieved: Number(dailyForm.progressAchieved || 0),
        laborCount: dailyForm.laborCount ? Number(dailyForm.laborCount) : undefined,
        equipmentUsed: dailyForm.equipmentUsed.trim() || undefined,
        materialsUsed: dailyForm.materialsUsed.trim() || undefined,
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

      if (res.success) {
        showToast(
          isDraft
            ? "Daily activity saved as draft."
            : "Daily activity submitted successfully to Project Manager."
        );
        setIsDailyModalOpen(false);
        await fetchData();
      } else {
        showToast(res.error || "Failed to record daily site activity.", "error");
      }
    } catch (err) {
      showToast(err.message || "Error saving daily activity.", "error");
    } finally {
      setSubmittingDaily(false);
    }
  };

  // Auto-Generate Weekly / Monthly Report Modal
  const openGenerateReportModal = async (type = "WEEKLY") => {
    setGenerateReportType(type);
    setIsPreviewActive(false);

    // Default dates
    const end = new Date();
    const start = new Date();
    if (type === "WEEKLY") {
      start.setDate(end.getDate() - 7);
    } else {
      start.setDate(1); // 1st day of current month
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
    try {
      const res = await siteEngineerService.getProgressReportSummary({
        projectId: selectedProjectId,
        startDate,
        endDate,
        reportType: type,
      });

      if (res.success && res.data) {
        const d = res.data;
        const periodTitle =
          type === "WEEKLY"
            ? `Weekly Progress Report — (${startDate} to ${endDate})`
            : `Monthly Progress Report — ${new Date(startDate).toLocaleString("default", {
                month: "long",
                year: "numeric",
              })}`;

        setReportFormData({
          reportTitle: periodTitle,
          workCompleted: d.workCompletedSummary || "",
          reportedProgress: d.reportedProgress || "0%",
          issuesOrDelays: d.issuesOrDelays || "No critical delays or safety incidents reported.",
          weatherConditions: d.weatherConditions || "Normal site conditions",
          laborCount: d.stats?.averageLaborCount || 0,
          equipmentActive: d.equipmentActive || "Standard equipment operational",
          photosAttached: 1,
        });

        setReportStatsSummary(d.stats);
      }
    } catch (err) {
      console.error("Failed to generate summary:", err);
    } finally {
      setGeneratingSummary(false);
    }
  };

  // Submit Generated Report to PM
  const handleSubmitGeneratedReport = async () => {
    if (!selectedProjectId) {
      showToast("Please select a project.", "error");
      return;
    }
    if (!reportFormData.reportTitle.trim()) {
      showToast("Report title is required.", "error");
      return;
    }
    if (!reportFormData.workCompleted.trim()) {
      showToast("Work completed summary is required.", "error");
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
      if (res.success) {
        showToast(`${generateReportType === "WEEKLY" ? "Weekly" : "Monthly"} Report submitted to Project Manager.`);
        setIsGenerateModalOpen(false);
        await fetchData();
      } else {
        showToast(res.error || "Failed to submit report.", "error");
      }
    } catch (err) {
      showToast(err.message || "Error submitting progress report.", "error");
    } finally {
      setSubmittingReport(false);
    }
  };

  // TAB 1: Columns for Daily Activities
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
      key: "workDescription",
      label: "Work Performed",
      render: (row) => (
        <div className="max-w-xs">
          <div className="font-bold text-slate-900 dark:text-white line-clamp-1">
            {row.activityDescription}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
            {row.workCompleted}
          </div>
        </div>
      ),
    },
    {
      key: "scheduleActivity",
      label: "Linked Activity",
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {row.scheduleActivity?.taskName || row.task?.taskName || <span className="text-slate-400">—</span>}
        </span>
      ),
    },
    {
      key: "progressAchieved",
      label: "Progress",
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
      key: "equipmentUsed",
      label: "Equipment",
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400 truncate max-w-[120px] block">
          {row.equipmentUsed || "—"}
        </span>
      ),
    },
    {
      key: "materialsUsed",
      label: "Materials",
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400 truncate max-w-[120px] block">
          {row.materialsUsed || "—"}
        </span>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (row) => (
        <span
          className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
            row.status === "SUBMITTED"
              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
              : "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
          }`}
        >
          {row.status === "SUBMITTED" ? "Submitted" : "Draft"}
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
            onClick={() => {
              setViewingActivity(row);
              setIsViewDailyModalOpen(true);
            }}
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

  // TAB 2 & 3: Columns for Progress Reports
  const reportColumns = [
    {
      key: "reportTitle",
      label: "Report Title",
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
          {row.project?.projectName || currentProject?.projectName}
        </span>
      ),
    },
    {
      key: "reportedProgress",
      label: "Progress Reported",
      render: (row) => (
        <span className="text-xs font-bold text-blue-600 dark:text-cyan-400">
          {row.reportedProgress}
        </span>
      ),
    },
    {
      key: "createdAt",
      label: "Submitted Date",
      sortable: true,
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {row.createdAt ? new Date(row.createdAt).toLocaleDateString() : "—"}
        </span>
      ),
    },
    {
      key: "reviewStatus",
      label: "Review Status",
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
          title="View Executive Report Preview"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>Preview</span>
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Page Header */}
      <PageHeader
        title="Site Reports"
        subtitle="Consolidated field reporting: daily construction diary, auto-generated weekly & monthly summaries"
        actions={
          <div className="flex items-center gap-2.5">
            {/* Project Selector */}
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 hidden sm:inline">
                Project:
              </span>
              <select
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                className="text-xs font-bold px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.projectName} ({p.projectCode})
                  </option>
                ))}
              </select>
            </div>

            {/* Contextual Action Button */}
            {activeTab === "daily" && (
              <button
                onClick={openNewDailyModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-all shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Daily Log</span>
              </button>
            )}

            {activeTab === "weekly" && (
              <button
                onClick={() => openGenerateReportModal("WEEKLY")}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-all shadow-xs"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Generate Weekly Report</span>
              </button>
            )}

            {activeTab === "monthly" && (
              <button
                onClick={() => openGenerateReportModal("MONTHLY")}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-all shadow-xs"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Generate Monthly Report</span>
              </button>
            )}
          </div>
        }
      />

      {/* Toast Feedback */}
      {toastMessage && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-bold flex items-center justify-between ${
            toastMessage.type === "error"
              ? "bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-800"
              : "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800"
          }`}
        >
          <span>{toastMessage.msg}</span>
          <button onClick={() => setToastMessage(null)} className="text-xs underline ml-3">
            Dismiss
          </button>
        </div>
      )}

      {/* Three Primary Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800">
        <button
          onClick={() => setActiveTab("daily")}
          className={`pb-3 px-3 text-xs font-bold tracking-tight transition-all border-b-2 flex items-center gap-1.5 ${
            activeTab === "daily"
              ? "border-blue-600 text-blue-600 dark:text-cyan-400"
              : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          }`}
        >
          <ClipboardList className="w-4 h-4" />
          <span>1. Daily Activities ({activities.length})</span>
        </button>

        <button
          onClick={() => setActiveTab("weekly")}
          className={`pb-3 px-3 text-xs font-bold tracking-tight transition-all border-b-2 flex items-center gap-1.5 ${
            activeTab === "weekly"
              ? "border-blue-600 text-blue-600 dark:text-cyan-400"
              : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>2. Weekly Reports ({weeklyReports.length})</span>
        </button>

        <button
          onClick={() => setActiveTab("monthly")}
          className={`pb-3 px-3 text-xs font-bold tracking-tight transition-all border-b-2 flex items-center gap-1.5 ${
            activeTab === "monthly"
              ? "border-blue-600 text-blue-600 dark:text-cyan-400"
              : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          }`}
        >
          <FileCheck2 className="w-4 h-4" />
          <span>3. Monthly Reports ({monthlyReports.length})</span>
        </button>
      </div>

      {/* ============================================================== */}
      {/* TAB 1: DAILY ACTIVITIES (SITE DIARY) */}
      {/* ============================================================== */}
      {activeTab === "daily" && (
        <div className="space-y-4">
          {/* Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
            <StatisticsCard
              title="Total Site Logs"
              value={dailyKpis.total}
              icon={ClipboardList}
              variant="default"
            />
            <StatisticsCard
              title="Submitted to PM"
              value={dailyKpis.submitted}
              icon={CheckCircle2}
              variant="success"
            />
            <StatisticsCard
              title="Draft Logs"
              value={dailyKpis.draft}
              icon={Clock}
              variant="warning"
            />
            <StatisticsCard
              title="Today's Log Status"
              value={dailyKpis.todayLogged ? "Recorded" : "Pending"}
              icon={Sun}
              variant={dailyKpis.todayLogged ? "info" : "danger"}
            />
          </div>

          {/* Filters Bar */}
          <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={dailySearchQuery}
                onChange={(e) => setDailySearchQuery(e.target.value)}
                placeholder="Search daily site activities by description or material..."
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-800 dark:text-slate-200"
              />
            </div>

            <select
              value={dailyStatusFilter}
              onChange={(e) => setDailyStatusFilter(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-medium"
            >
              <option value="ALL">All Statuses</option>
              <option value="SUBMITTED">Submitted</option>
              <option value="DRAFT">Draft</option>
            </select>

            {(dailySearchQuery || dailyStatusFilter !== "ALL") && (
              <button
                onClick={() => {
                  setDailySearchQuery("");
                  setDailyStatusFilter("ALL");
                }}
                className="text-xs px-2 py-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 font-medium flex items-center gap-1"
              >
                <X className="w-3 h-3" />
                Reset
              </button>
            )}
          </div>

          {/* Daily Activities Table */}
          <DataTable
            title="Daily Construction Site Diary"
            subtitle={`Daily logs of site operations, labor, materials, and weather for ${currentProject?.projectName}`}
            columns={dailyColumns}
            data={filteredActivities}
            loading={loading}
            onRetry={fetchData}
          />
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 2: WEEKLY REPORTS */}
      {/* ============================================================== */}
      {activeTab === "weekly" && (
        <div className="space-y-4">
          {/* Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <StatisticsCard
              title="Total Weekly Reports"
              value={weeklyReports.length}
              icon={FileText}
              variant="default"
            />
            <StatisticsCard
              title="PM Reviewed"
              value={weeklyReports.filter((r) => r.reviewStatus === "REVIEWED").length}
              icon={CheckCircle2}
              variant="success"
            />
            <StatisticsCard
              title="Pending PM Review"
              value={weeklyReports.filter((r) => r.reviewStatus === "PENDING_REVIEW").length}
              icon={Clock}
              variant="warning"
            />
          </div>

          {/* Weekly Reports Table */}
          <DataTable
            title="Weekly Progress Reports"
            subtitle="Synthesized weekly execution summaries submitted to Project Management"
            columns={reportColumns}
            data={weeklyReports}
            loading={loading}
            onRetry={fetchData}
          />
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 3: MONTHLY REPORTS */}
      {/* ============================================================== */}
      {activeTab === "monthly" && (
        <div className="space-y-4">
          {/* Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <StatisticsCard
              title="Total Monthly Reports"
              value={monthlyReports.length}
              icon={FileCheck2}
              variant="default"
            />
            <StatisticsCard
              title="PM Reviewed"
              value={monthlyReports.filter((r) => r.reviewStatus === "REVIEWED").length}
              icon={CheckCircle2}
              variant="success"
            />
            <StatisticsCard
              title="Pending PM Review"
              value={monthlyReports.filter((r) => r.reviewStatus === "PENDING_REVIEW").length}
              icon={Clock}
              variant="warning"
            />
          </div>

          {/* Monthly Reports Table */}
          <DataTable
            title="Monthly Project Progress Reports"
            subtitle="Comprehensive monthly milestones, workforce, material consumption, and look-ahead plans"
            columns={reportColumns}
            data={monthlyReports}
            loading={loading}
            onRetry={fetchData}
          />
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 1: ADD / EDIT DAILY SITE ACTIVITY (5 CLEAN SECTIONS) */}
      {/* ============================================================== */}
      {isDailyModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden">
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {editingActivityId ? "Edit Daily Site Activity" : "Record Daily Site Activity"}
                </h3>
                <p className="text-xs text-slate-500">Project: {currentProject?.projectName}</p>
              </div>
              <button
                onClick={() => setIsDailyModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 5 Form Subtabs */}
            <div className="px-6 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2 overflow-x-auto">
              {[
                { id: "general", label: "1. Info & Links" },
                { id: "work", label: "2. Work Performed" },
                { id: "resources", label: "3. Labor & Materials" },
                { id: "conditions", label: "4. Site Conditions" },
                { id: "notes", label: "5. Remarks" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setDailyFormTab(tab.id)}
                  className={`py-2 px-3 text-xs font-bold border-b-2 transition-all whitespace-nowrap ${
                    dailyFormTab === tab.id
                      ? "border-blue-600 text-blue-600 dark:text-cyan-400"
                      : "border-transparent text-slate-400 hover:text-slate-700"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Body */}
            <div className="p-6 overflow-y-auto flex-1 space-y-4">
              {/* Section 1: General Info */}
              {dailyFormTab === "general" && (
                <div className="space-y-4">
                  <FormField label="Activity Date" required>
                    <input
                      type="date"
                      value={dailyForm.activityDate}
                      onChange={(e) => setDailyForm((prev) => ({ ...prev, activityDate: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                    />
                  </FormField>

                  <FormField label="Linked Schedule Activity (Optional)">
                    <select
                      value={dailyForm.scheduleActivityId}
                      onChange={(e) => setDailyForm((prev) => ({ ...prev, scheduleActivityId: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
                    >
                      <option value="">None (Independent site diary entry)</option>
                      {dailyFormDropdowns.scheduleActivities.map((act) => (
                        <option key={act.id} value={act.id}>
                          {act.taskName || act.name}
                        </option>
                      ))}
                    </select>
                  </FormField>

                  <FormField label="Linked Actionable Task (Optional)">
                    <select
                      value={dailyForm.taskId}
                      onChange={(e) => setDailyForm((prev) => ({ ...prev, taskId: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
                    >
                      <option value="">None (General site activity)</option>
                      {dailyFormDropdowns.tasks.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.taskName} ({t.status})
                        </option>
                      ))}
                    </select>
                  </FormField>
                </div>
              )}

              {/* Section 2: Work Performed */}
              {dailyFormTab === "work" && (
                <div className="space-y-4">
                  <FormField label="Activity Headline / Title" required>
                    <input
                      type="text"
                      value={dailyForm.activityDescription}
                      onChange={(e) => setDailyForm((prev) => ({ ...prev, activityDescription: e.target.value }))}
                      placeholder="e.g. Completed foundation concrete pour for Grid 4-8"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                    />
                  </FormField>

                  <FormField label="Detailed Summary of Work Completed" required>
                    <textarea
                      rows={4}
                      value={dailyForm.workCompleted}
                      onChange={(e) => setDailyForm((prev) => ({ ...prev, workCompleted: e.target.value }))}
                      placeholder="Detailed physical accomplishments: structural elements placed, tests run, curing applied..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                  </FormField>

                  <FormField label={`Estimated Progress Achieved Today: ${dailyForm.progressAchieved}%`}>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      step="5"
                      value={dailyForm.progressAchieved}
                      onChange={(e) => setDailyForm((prev) => ({ ...prev, progressAchieved: Number(e.target.value) }))}
                      className="w-full accent-blue-600"
                    />
                  </FormField>
                </div>
              )}

              {/* Section 3: Workforce & Resources */}
              {dailyFormTab === "resources" && (
                <div className="space-y-4">
                  <FormField label="Labor Count on Site (Workers / Tradesmen)">
                    <input
                      type="number"
                      min="0"
                      value={dailyForm.laborCount}
                      onChange={(e) => setDailyForm((prev) => ({ ...prev, laborCount: e.target.value }))}
                      placeholder="e.g. 18"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                  </FormField>

                  <FormField label="Equipment Operational on Site">
                    <input
                      type="text"
                      value={dailyForm.equipmentUsed}
                      onChange={(e) => setDailyForm((prev) => ({ ...prev, equipmentUsed: e.target.value }))}
                      placeholder="e.g. Excavator CAT 320 (6h), Concrete Mixer (4h), Crane (2h)"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                  </FormField>

                  <FormField label="Materials Consumed / Delivered">
                    <textarea
                      rows={3}
                      value={dailyForm.materialsUsed}
                      onChange={(e) => setDailyForm((prev) => ({ ...prev, materialsUsed: e.target.value }))}
                      placeholder="e.g. 45 bags Portland Cement, 1.5 tons Rebar 16mm, 12m³ Sand"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                  </FormField>
                </div>
              )}

              {/* Section 4: Site Conditions & Safety */}
              {dailyFormTab === "conditions" && (
                <div className="space-y-4">
                  <FormField label="Weather & Environmental Conditions">
                    <input
                      type="text"
                      value={dailyForm.weatherConditions}
                      onChange={(e) => setDailyForm((prev) => ({ ...prev, weatherConditions: e.target.value }))}
                      placeholder="e.g. Sunny and dry, 26°C, wind light"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                  </FormField>

                  <FormField label="Safety Observations & PPE Compliance">
                    <input
                      type="text"
                      value={dailyForm.safetyObservations}
                      onChange={(e) => setDailyForm((prev) => ({ ...prev, safetyObservations: e.target.value }))}
                      placeholder="e.g. Mandatory morning toolbox talk conducted; 100% PPE adherence"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                  </FormField>

                  <FormField label="Issues Encountered / Site Delays (Optional)">
                    <textarea
                      rows={2}
                      value={dailyForm.issues}
                      onChange={(e) => setDailyForm((prev) => ({ ...prev, issues: e.target.value }))}
                      placeholder="Briefly state roadblocks or supplier delays encountered..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                  </FormField>
                </div>
              )}

              {/* Section 5: Remarks */}
              {dailyFormTab === "notes" && (
                <div className="space-y-4">
                  <FormField label="General Engineer Remarks / Tomorrow's Plan">
                    <textarea
                      rows={4}
                      value={dailyForm.notes}
                      onChange={(e) => setDailyForm((prev) => ({ ...prev, notes: e.target.value }))}
                      placeholder="Any additional instructions or plan for the following morning..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                  </FormField>
                </div>
              )}
            </div>

            {/* Footer with Draft vs Submit */}
            <div className="px-6 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setIsDailyModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200"
              >
                Cancel
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={submittingDaily}
                  onClick={() => handleSaveDailyActivity(true)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 flex items-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save as Draft</span>
                </button>

                <button
                  type="button"
                  disabled={submittingDaily}
                  onClick={() => handleSaveDailyActivity(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-xs flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Submit to PM</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 2: AUTO-GENERATE WEEKLY / MONTHLY REPORT */}
      {/* ============================================================== */}
      {isGenerateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-blue-600 dark:text-cyan-400" />
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Auto-Generate {generateReportType === "WEEKLY" ? "Weekly" : "Monthly"} Progress Report
                  </h3>
                  <p className="text-xs text-slate-500">
                    Aggregated directly from your recorded daily activities and task progress
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsGenerateModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Date Range & Fetch Controls */}
            <div className="p-4 bg-slate-50 dark:bg-slate-800/40 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-700 dark:text-slate-300">Period:</span>
                <input
                  type="date"
                  value={reportDateRange.startDate}
                  onChange={(e) => setReportDateRange((prev) => ({ ...prev, startDate: e.target.value }))}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
                />
                <span className="text-slate-400">to</span>
                <input
                  type="date"
                  value={reportDateRange.endDate}
                  onChange={(e) => setReportDateRange((prev) => ({ ...prev, endDate: e.target.value }))}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
                />
                <button
                  type="button"
                  disabled={generatingSummary}
                  onClick={() =>
                    triggerAutoAggregation(generateReportType, reportDateRange.startDate, reportDateRange.endDate)
                  }
                  className="px-3 py-1 rounded-lg bg-blue-600 text-white font-bold hover:bg-blue-700 flex items-center gap-1"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${generatingSummary ? "animate-spin" : ""}`} />
                  <span>Re-Aggregate</span>
                </button>
              </div>

              {/* Mode Toggle: Edit vs Preview */}
              <div className="flex items-center gap-1 bg-slate-200 dark:bg-slate-700 p-0.5 rounded-xl">
                <button
                  type="button"
                  onClick={() => setIsPreviewActive(false)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                    !isPreviewActive ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs" : "text-slate-500"
                  }`}
                >
                  Edit Summary
                </button>
                <button
                  type="button"
                  onClick={() => setIsPreviewActive(true)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                    isPreviewActive ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs" : "text-slate-500"
                  }`}
                >
                  Preview Layout
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="p-6 overflow-y-auto flex-1 space-y-4">
              {generatingSummary ? (
                <div className="py-12 text-center space-y-2">
                  <RefreshCw className="w-6 h-6 animate-spin text-blue-600 mx-auto" />
                  <p className="text-xs text-slate-500 font-medium">
                    Aggregating daily activities, labor counts, equipment, and material metrics...
                  </p>
                </div>
              ) : isPreviewActive ? (
                /* Formal Printable Report Preview */
                <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-700 space-y-5 text-xs text-slate-800 dark:text-slate-200">
                  <div className="border-b border-slate-200 dark:border-slate-700 pb-3 flex justify-between items-start">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-blue-600 dark:text-cyan-400 tracking-wider">
                        Executive Site Report
                      </span>
                      <h2 className="text-base font-bold text-slate-900 dark:text-white">
                        {reportFormData.reportTitle}
                      </h2>
                      <span className="text-slate-500">
                        Project: {currentProject?.projectName} ({currentProject?.projectCode})
                      </span>
                    </div>
                    <div className="text-right text-[11px] text-slate-400">
                      <div>Generated on: {new Date().toLocaleDateString()}</div>
                      <div>
                        Period: {reportDateRange.startDate} to {reportDateRange.endDate}
                      </div>
                    </div>
                  </div>

                  {/* High level KPI Row */}
                  <div className="grid grid-cols-4 gap-3 p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 text-center">
                    <div>
                      <span className="text-[10px] text-slate-400 block">Reported Progress</span>
                      <span className="font-bold text-blue-600 dark:text-cyan-400 text-sm">
                        {reportFormData.reportedProgress}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">Average Workforce</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200 text-sm">
                        {reportFormData.laborCount} Workers
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">Activities Logged</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200 text-sm">
                        {reportStatsSummary?.activitiesLogged || 0} Days
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">Completed Tasks</span>
                      <span className="font-bold text-emerald-600 text-sm">
                        {reportStatsSummary?.completedTasksCount || 0}
                      </span>
                    </div>
                  </div>

                  {/* Summary of Work Completed */}
                  <div>
                    <h4 className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px] mb-1.5">
                      1. Executive Summary of Work Completed
                    </h4>
                    <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 whitespace-pre-line leading-relaxed">
                      {reportFormData.workCompleted}
                    </div>
                  </div>

                  {/* Resources & Equipment */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <h4 className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px] mb-1">
                        2. Key Equipment Deployed
                      </h4>
                      <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800">
                        {reportFormData.equipmentActive || "None specified"}
                      </div>
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px] mb-1">
                        3. Weather & Environmental Log
                      </h4>
                      <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800">
                        {reportFormData.weatherConditions || "Normal"}
                      </div>
                    </div>
                  </div>

                  {/* Roadblocks & Corrective Actions */}
                  <div>
                    <h4 className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px] mb-1">
                      4. Roadblocks & Corrective Actions
                    </h4>
                    <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 whitespace-pre-line">
                      {reportFormData.issuesOrDelays}
                    </div>
                  </div>
                </div>
              ) : (
                /* Editable Form Mode */
                <div className="space-y-4">
                  <FormField label="Report Title" required>
                    <input
                      type="text"
                      value={reportFormData.reportTitle}
                      onChange={(e) => setReportFormData((prev) => ({ ...prev, reportTitle: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                    />
                  </FormField>

                  <FormField label="Work Completed Summary (Auto-Synthesized from Daily Activities)" required>
                    <textarea
                      rows={5}
                      value={reportFormData.workCompleted}
                      onChange={(e) => setReportFormData((prev) => ({ ...prev, workCompleted: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs leading-relaxed font-mono"
                    />
                  </FormField>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <FormField label="Reported Progress Percentage">
                      <input
                        type="text"
                        value={reportFormData.reportedProgress}
                        onChange={(e) =>
                          setReportFormData((prev) => ({ ...prev, reportedProgress: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                      />
                    </FormField>

                    <FormField label="Average Daily Workforce (Workers)">
                      <input
                        type="number"
                        value={reportFormData.laborCount}
                        onChange={(e) =>
                          setReportFormData((prev) => ({ ...prev, laborCount: Number(e.target.value) }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                      />
                    </FormField>
                  </div>

                  <FormField label="Active Equipment List">
                    <input
                      type="text"
                      value={reportFormData.equipmentActive}
                      onChange={(e) =>
                        setReportFormData((prev) => ({ ...prev, equipmentActive: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                  </FormField>

                  <FormField label="Roadblocks, Delay Reasons & Corrective Measures">
                    <textarea
                      rows={3}
                      value={reportFormData.issuesOrDelays}
                      onChange={(e) =>
                        setReportFormData((prev) => ({ ...prev, issuesOrDelays: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                  </FormField>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-6 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setIsGenerateModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={submittingReport || generatingSummary}
                onClick={handleSubmitGeneratedReport}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-xs flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Submit to Project Manager</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 3: VIEW DAILY ACTIVITY DETAILS */}
      {/* ============================================================== */}
      {isViewDailyModalOpen && viewingActivity && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-xl max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Daily Site Diary Entry</h3>
                <p className="text-xs text-slate-500">
                  {viewingActivity.activityDate ? String(viewingActivity.activityDate).split("T")[0] : ""} •{" "}
                  {currentProject?.projectName}
                </p>
              </div>
              <button
                onClick={() => setIsViewDailyModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                <span className="font-bold text-slate-900 dark:text-white block">
                  {viewingActivity.activityDescription}
                </span>
                <p className="text-slate-600 dark:text-slate-300 whitespace-pre-line leading-relaxed">
                  {viewingActivity.workCompleted}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-400 block text-[11px]">Labor Force</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {viewingActivity.laborCount ? `${viewingActivity.laborCount} Workers` : "None logged"}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-400 block text-[11px]">Progress Achieved</span>
                  <span className="font-bold text-blue-600 dark:text-cyan-400">
                    {viewingActivity.progressAchieved ?? 0}%
                  </span>
                </div>
              </div>

              {viewingActivity.equipmentUsed && (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-400 block text-[11px]">Equipment Operational</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {viewingActivity.equipmentUsed}
                  </span>
                </div>
              )}

              {viewingActivity.materialsUsed && (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-400 block text-[11px]">Materials Consumed</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {viewingActivity.materialsUsed}
                  </span>
                </div>
              )}

              {viewingActivity.issues && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-800 dark:text-rose-200">
                  <span className="font-bold block mb-0.5">Reported Roadblocks / Delays:</span>
                  <span>{viewingActivity.issues}</span>
                </div>
              )}
            </div>

            <div className="px-6 py-3 border-t border-slate-100 dark:border-slate-800 flex justify-end">
              <button
                onClick={() => setIsViewDailyModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 4: VIEW REPORT PREVIEW */}
      {/* ============================================================== */}
      {viewingReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {viewingReport.reportTitle}
                </h3>
                <p className="text-xs text-slate-500">
                  Submitted {new Date(viewingReport.createdAt).toLocaleDateString()}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={viewingReport.reviewStatus} />
                <button
                  onClick={() => setViewingReport(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-4 text-xs text-slate-800 dark:text-slate-200">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1">
                <span className="font-bold text-slate-400 uppercase tracking-wider text-[10px] block">
                  Reported Progress
                </span>
                <span className="font-bold text-blue-600 dark:text-cyan-400 text-sm">
                  {viewingReport.reportedProgress}
                </span>
              </div>

              <div>
                <h4 className="font-bold uppercase tracking-wider text-[11px] text-slate-400 mb-1">
                  Summary of Work Completed
                </h4>
                <div className="p-3.5 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700 whitespace-pre-line leading-relaxed">
                  {viewingReport.workCompleted}
                </div>
              </div>

              {viewingReport.equipmentActive && (
                <div>
                  <h4 className="font-bold uppercase tracking-wider text-[11px] text-slate-400 mb-1">
                    Equipment Operational
                  </h4>
                  <div className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700">
                    {viewingReport.equipmentActive}
                  </div>
                </div>
              )}

              {viewingReport.issuesOrDelays && (
                <div>
                  <h4 className="font-bold uppercase tracking-wider text-[11px] text-slate-400 mb-1">
                    Issues & Delays
                  </h4>
                  <div className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700 whitespace-pre-line">
                    {viewingReport.issuesOrDelays}
                  </div>
                </div>
              )}

              {viewingReport.reviewerNotes && (
                <div className="p-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 text-blue-900 dark:text-blue-200">
                  <span className="font-bold block mb-1">Project Manager Review Notes:</span>
                  <p>{viewingReport.reviewerNotes}</p>
                </div>
              )}
            </div>

            <div className="px-6 py-3 border-t border-slate-100 dark:border-slate-800 flex justify-end">
              <button
                onClick={() => setViewingReport(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
