import { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  CheckSquare,
  Clock,
  AlertTriangle,
  Building2,
  CheckCircle2,
  Play,
  AlertCircle,
  Eye,
  Calendar,
  Layers,
  Send,
  RefreshCw,
  Search,
  Filter,
  X,
  User,
  ShieldAlert,
  ArrowRight,
  TrendingUp,
  FileText,
  RotateCcw,
  Check,
  ClipboardList,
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

export default function SEMyActivitiesPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get("tab") || "pending";

  const [activeTab, setActiveTab] = useState(initialTab);
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);

  // Filters
  const [filterProject, setFilterProject] = useState("ALL");
  const [filterPriority, setFilterPriority] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Modals & Drawers
  const [activeActivity, setActiveActivity] = useState(null);
  const [isViewDrawerOpen, setIsViewDrawerOpen] = useState(false);
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [isSubmitReviewModalOpen, setIsSubmitReviewModalOpen] = useState(false);
  const [reviewNotes, setReviewNotes] = useState("");
  const [isRecordWorkModalOpen, setIsRecordWorkModalOpen] = useState(false);
  const [activityHistory, setActivityHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Quick Daily Work Form
  const [workForm, setWorkForm] = useState({
    activityDate: new Date().toISOString().split("T")[0],
    workCompleted: "",
    progressAchieved: 0,
    laborCount: "",
    equipmentUsed: "",
    materialsUsed: "",
    weatherConditions: "Clear",
    safetyObservations: "PPE observed, no incidents",
    issues: "",
  });
  const [submittingWork, setSubmittingWork] = useState(false);
  const [formError, setFormError] = useState("");

  const showToast = (msg, type = "success") => {
    setToastMessage({ msg, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Sync tab with URL query parameter
  useEffect(() => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("tab", activeTab);
      return next;
    });
  }, [activeTab, setSearchParams]);

  const loadData = useCallback(async (isInitial = false) => {
    if (isInitial) setLoading(true);
    try {
      const [projRes, taskRes] = await Promise.all([
        siteEngineerService.getProjects(),
        siteEngineerService.getTasks({
          projectId: filterProject === "ALL" ? "" : filterProject,
          priority: filterPriority === "ALL" ? "" : filterPriority,
        }),
      ]);

      if (projRes && projRes.success) {
        setProjects(projRes.data?.projects || projRes.data || []);
      }
      if (taskRes && taskRes.success) {
        setTasks(taskRes.data?.tasks || taskRes.data || []);
      }
    } catch (err) {
      console.error("Failed to load activity records:", err);
      showToast("Error synchronizing activity records.", "error");
    } finally {
      setLoading(false);
    }
  }, [filterProject, filterPriority]);

  useEffect(() => {
    loadData(true);
  }, [loadData]);

  // Tab definitions
  const tabs = [
    { id: "pending", label: "Pending Acceptance" },
    { id: "in_progress", label: "Accepted / In Progress" },
    { id: "under_review", label: "Submitted for Review" },
    { id: "revision_requested", label: "Revision Requested" },
    { id: "completed", label: "Completed" },
  ];

  // Partition activities into their workflow categories
  const categorizedActivities = useMemo(() => {
    const pending = [];
    const inProgress = [];
    const underReview = [];
    const revisionRequested = [];
    const completed = [];

    const now = new Date();

    tasks.forEach((t) => {
      const st = String(t.status || "").toUpperCase();
      const dec = String(t.reviewDecision || "").toUpperCase();
      const isOverdue =
        st !== "COMPLETED" && st !== "CANCELLED" && t.dueDate && new Date(t.dueDate) < now;

      const enriched = { ...t, isOverdue };

      if (st === "COMPLETED") {
        completed.push(enriched);
      } else if (dec === "REVISION_REQUESTED") {
        revisionRequested.push(enriched);
      } else if (st === "UNDER_REVIEW") {
        underReview.push(enriched);
      } else if (st === "PENDING" && dec !== "ACCEPTED" && dec !== "REJECTED") {
        pending.push(enriched);
      } else {
        // Accepted, In Progress, or Started
        inProgress.push(enriched);
      }
    });

    return { pending, inProgress, underReview, revisionRequested, completed };
  }, [tasks]);

  // Tab counts
  const tabCounts = useMemo(() => ({
    pending: categorizedActivities.pending.length,
    in_progress: categorizedActivities.inProgress.length,
    under_review: categorizedActivities.underReview.length,
    revision_requested: categorizedActivities.revisionRequested.length,
    completed: categorizedActivities.completed.length,
  }), [categorizedActivities]);

  // Filter current tab data by search
  const currentTabData = useMemo(() => {
    let list = [];
    if (activeTab === "pending") list = categorizedActivities.pending;
    else if (activeTab === "in_progress") list = categorizedActivities.inProgress;
    else if (activeTab === "under_review") list = categorizedActivities.underReview;
    else if (activeTab === "revision_requested") list = categorizedActivities.revisionRequested;
    else if (activeTab === "completed") list = categorizedActivities.completed;

    if (!searchQuery.trim()) return list;

    const q = searchQuery.toLowerCase().trim();
    return list.filter((t) => {
      const name = (t.taskName || "").toLowerCase();
      const project = (t.project?.projectName || "").toLowerCase();
      const milestone = (t.milestone?.milestoneName || "").toLowerCase();
      return name.includes(q) || project.includes(q) || milestone.includes(q);
    });
  }, [activeTab, categorizedActivities, searchQuery]);

  // Max 4 KPI summary cards
  const summaryKpis = useMemo(() => {
    const total = tasks.length;
    const pendingAcceptance = categorizedActivities.pending.length;
    const activeWorking = categorizedActivities.inProgress.length;
    let overdueCount = 0;
    const now = new Date();

    tasks.forEach((t) => {
      const st = String(t.status || "").toUpperCase();
      if (st !== "COMPLETED" && st !== "CANCELLED" && t.dueDate && new Date(t.dueDate) < now) {
        overdueCount++;
      }
    });

    return [
      {
        title: "Total Assigned",
        value: total,
        icon: Layers,
        color: "blue",
      },
      {
        title: "Pending Acceptance",
        value: pendingAcceptance,
        icon: Clock,
        color: "amber",
      },
      {
        title: "In Progress",
        value: activeWorking,
        icon: TrendingUp,
        color: "emerald",
      },
      {
        title: "Overdue Activities",
        value: overdueCount,
        icon: AlertTriangle,
        color: overdueCount > 0 ? "rose" : "slate",
      },
    ];
  }, [tasks, categorizedActivities]);

  // View Activity Drawer
  const handleOpenViewDrawer = async (activity) => {
    setActiveActivity(activity);
    setIsViewDrawerOpen(true);
    setHistoryLoading(true);
    try {
      const res = await siteEngineerService.getTaskProgressHistory(activity.id);
      if (res && res.success) {
        setActivityHistory(res.data?.history || res.data || []);
      } else {
        setActivityHistory(activity.progressUpdates || []);
      }
    } catch {
      setActivityHistory(activity.progressUpdates || []);
    } finally {
      setHistoryLoading(false);
    }
  };

  // SE Action: Accept Activity
  const handleAccept = async (activity) => {
    setActionLoadingId(activity.id);
    try {
      const res = await siteEngineerService.acceptActivity(activity.id);
      if (res && res.success) {
        showToast(`Activity "${activity.taskName}" accepted.`);
        // Update local state without full reload
        setTasks((prev) =>
          prev.map((t) =>
            t.id === activity.id
              ? { ...t, reviewDecision: "ACCEPTED" }
              : t
          )
        );
      } else {
        showToast(res.error || "Failed to accept activity.", "error");
      }
    } catch (err) {
      showToast(err.message || "Error accepting activity.", "error");
    } finally {
      setActionLoadingId(null);
    }
  };

  // SE Action: Open Reject Modal
  const handleOpenReject = (activity) => {
    setActiveActivity(activity);
    setRejectionReason("");
    setFormError("");
    setIsRejectModalOpen(true);
  };

  // SE Action: Submit Rejection with Reason
  const handleSubmitReject = async (e) => {
    if (e) e.preventDefault();
    if (!rejectionReason.trim()) {
      setFormError("A reason is required to reject an activity assignment.");
      return;
    }

    setActionLoadingId(activeActivity.id);
    try {
      const res = await siteEngineerService.rejectActivity(activeActivity.id, rejectionReason.trim());
      if (res && res.success) {
        showToast(`Activity rejected and Project Manager notified.`);
        setIsRejectModalOpen(false);
        setTasks((prev) =>
          prev.map((t) =>
            t.id === activeActivity.id
              ? { ...t, reviewDecision: "REJECTED", reviewNotes: rejectionReason.trim() }
              : t
          )
        );
      } else {
        setFormError(res.error || "Failed to submit rejection.");
      }
    } catch (err) {
      setFormError(err.message || "Error submitting rejection.");
    } finally {
      setActionLoadingId(null);
    }
  };

  // SE Action: Start Activity (records actual start date)
  const handleStartActivity = async (activity) => {
    setActionLoadingId(activity.id);
    try {
      const res = await siteEngineerService.startActivity(activity.id);
      if (res && res.success) {
        showToast(`Activity "${activity.taskName}" started. Start date recorded.`);
        setTasks((prev) =>
          prev.map((t) =>
            t.id === activity.id
              ? { ...t, status: "IN_PROGRESS", actualStartDate: new Date().toISOString() }
              : t
          )
        );
      } else {
        showToast(res.error || "Failed to start activity.", "error");
      }
    } catch (err) {
      showToast(err.message || "Error starting activity.", "error");
    } finally {
      setActionLoadingId(null);
    }
  };

  // SE Action: Continue Work on Revision Requested
  const handleContinueWork = async (activity) => {
    setActionLoadingId(activity.id);
    try {
      const res = await siteEngineerService.continueActivity(activity.id);
      if (res && res.success) {
        showToast(`Resumed work on "${activity.taskName}".`);
        setTasks((prev) =>
          prev.map((t) =>
            t.id === activity.id
              ? { ...t, status: "IN_PROGRESS", reviewDecision: "ACCEPTED" }
              : t
          )
        );
      } else {
        showToast(res.error || "Failed to resume work.", "error");
      }
    } catch (err) {
      showToast(err.message || "Error resuming work.", "error");
    } finally {
      setActionLoadingId(null);
    }
  };

  // SE Action: Open Quick Daily Work Modal
  const handleOpenRecordDailyWork = (activity) => {
    setActiveActivity(activity);
    setWorkForm({
      activityDate: new Date().toISOString().split("T")[0],
      workCompleted: "",
      progressAchieved: activity.progressPercent || 0,
      laborCount: "",
      equipmentUsed: "",
      materialsUsed: "",
      weatherConditions: "Clear",
      safetyObservations: "Full PPE observed, zero incidents",
      issues: "",
    });
    setFormError("");
    setIsRecordWorkModalOpen(true);
  };

  // SE Action: Submit Quick Daily Report for Activity
  const handleSubmitDailyWork = async (e) => {
    if (e) e.preventDefault();
    if (!workForm.workCompleted.trim()) {
      setFormError("Summary of work performed today is required.");
      return;
    }

    setSubmittingWork(true);
    setFormError("");
    try {
      const payload = {
        projectId: activeActivity.projectId,
        taskId: activeActivity.id,
        activityDate: workForm.activityDate,
        activityDescription: `Execution of ${activeActivity.taskName}`,
        workCompleted: workForm.workCompleted.trim(),
        progressAchieved: Number(workForm.progressAchieved || 0),
        laborCount: workForm.laborCount ? Number(workForm.laborCount) : 0,
        equipmentUsed: workForm.equipmentUsed ? workForm.equipmentUsed.trim() : undefined,
        materialsUsed: workForm.materialsUsed ? workForm.materialsUsed.trim() : undefined,
        weatherConditions: workForm.weatherConditions.trim(),
        safetyObservations: workForm.safetyObservations.trim(),
        issues: workForm.issues ? workForm.issues.trim() : undefined,
        status: "SUBMITTED",
      };

      const res = await siteEngineerService.createActivity(payload);
      if (res && res.success) {
        showToast("Daily work recorded and activity progress updated.");
        setIsRecordWorkModalOpen(false);
        // Update local activity state
        setTasks((prev) =>
          prev.map((t) =>
            t.id === activeActivity.id
              ? {
                  ...t,
                  progressPercent: Number(workForm.progressAchieved || 0),
                  status: t.status === "PENDING" ? "IN_PROGRESS" : t.status,
                  actualStartDate: t.actualStartDate || new Date().toISOString(),
                }
              : t
          )
        );
      } else {
        setFormError(res.error || "Failed to record daily work.");
      }
    } catch (err) {
      setFormError(err.message || "Error recording daily work.");
    } finally {
      setSubmittingWork(false);
    }
  };

  // SE Action: Open Submit For Review Modal
  const handleOpenSubmitReview = (activity) => {
    setActiveActivity(activity);
    setReviewNotes("");
    setFormError("");
    setIsSubmitReviewModalOpen(true);
  };

  // SE Action: Submit Activity for Completion Review
  const handleSubmitReview = async (e) => {
    if (e) e.preventDefault();
    setActionLoadingId(activeActivity.id);
    setFormError("");
    try {
      const res = await siteEngineerService.updateTaskProgress(activeActivity.id, {
        submitForReview: true,
        status: "UNDER_REVIEW",
        completionNotes: reviewNotes.trim() || "Work complete, ready for Project Manager verification",
      });

      if (res && res.success) {
        showToast(`Activity submitted for Project Manager review.`);
        setIsSubmitReviewModalOpen(false);
        setTasks((prev) =>
          prev.map((t) =>
            t.id === activeActivity.id
              ? {
                  ...t,
                  status: "UNDER_REVIEW",
                  reviewDecision: null,
                  submittedForReviewAt: new Date().toISOString(),
                }
              : t
          )
        );
      } else {
        setFormError(res.error || "Failed to submit for review.");
      }
    } catch (err) {
      setFormError(err.message || "Error submitting for review.");
    } finally {
      setActionLoadingId(null);
    }
  };

  // Table Columns
  const columns = [
    {
      key: "taskName",
      label: "Activity Name",
      sortable: true,
      render: (row) => (
        <div className="max-w-xs">
          <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white line-clamp-1">
            <span>{row.taskName}</span>
            {row.isOverdue && (
              <span className="shrink-0 text-[10px] font-black uppercase tracking-wider px-1.5 py-0.2 rounded bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                Overdue
              </span>
            )}
          </div>
          {row.milestone?.milestoneName && (
            <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
              Milestone: {row.milestone.milestoneName}
            </div>
          )}
        </div>
      ),
    },
    {
      key: "project",
      label: "Project",
      render: (row) => (
        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
          {row.project?.projectName || "—"}
        </span>
      ),
    },
    {
      key: "dates",
      label: "Schedule",
      render: (row) => (
        <div className="text-xs">
          <div className="font-semibold text-slate-700 dark:text-slate-300">
            Due: {row.dueDate ? String(row.dueDate).split("T")[0] : "—"}
          </div>
          <div className="text-[11px] text-slate-400 dark:text-slate-500">
            Start: {row.startDate ? String(row.startDate).split("T")[0] : "—"}
          </div>
        </div>
      ),
    },
    {
      key: "priority",
      label: "Priority",
      render: (row) => <StatusBadge status={row.priority} type="priority" />,
    },
    {
      key: "progress",
      label: "Progress",
      render: (row) => (
        <div className="w-28 space-y-1">
          <div className="flex justify-between text-[11px] font-bold text-slate-700 dark:text-slate-300">
            <span>{row.progressPercent ?? 0}%</span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                row.progressPercent >= 100
                  ? "bg-emerald-500"
                  : row.progressPercent >= 50
                  ? "bg-blue-600"
                  : "bg-cyan-500"
              }`}
              style={{ width: `${Math.min(100, row.progressPercent || 0)}%` }}
            />
          </div>
        </div>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (row) => {
        let label = row.status;
        let variant = "default";
        const st = String(row.status || "").toUpperCase();
        const dec = String(row.reviewDecision || "").toUpperCase();

        if (st === "COMPLETED") {
          label = "Completed";
          variant = "success";
        } else if (dec === "REVISION_REQUESTED") {
          label = "Revision Requested";
          variant = "warning";
        } else if (st === "UNDER_REVIEW") {
          label = "Under Review";
          variant = "info";
        } else if (dec === "ACCEPTED") {
          label = row.actualStartDate ? "In Progress" : "Accepted";
          variant = "primary";
        } else if (dec === "REJECTED") {
          label = "Rejected";
          variant = "danger";
        } else if (st === "PENDING") {
          label = "Pending Acceptance";
          variant = "warning";
        }

        return (
          <span
            className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
              variant === "success"
                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                : variant === "warning"
                ? "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                : variant === "danger"
                ? "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-800"
                : variant === "info"
                ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800"
                : "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800"
            }`}
          >
            {label}
          </span>
        );
      },
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => {
        const isActionLoading = actionLoadingId === row.id;
        const st = String(row.status || "").toUpperCase();
        const dec = String(row.reviewDecision || "").toUpperCase();

        return (
          <div className="flex items-center justify-end gap-1">
            {/* View Details always available */}
            <button
              onClick={() => handleOpenViewDrawer(row)}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="View Details"
            >
              <Eye className="w-3.5 h-3.5" />
            </button>

            {/* TAB: Pending Acceptance */}
            {activeTab === "pending" && (
              <>
                <button
                  onClick={() => handleAccept(row)}
                  disabled={isActionLoading}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50 transition-colors"
                  title="Accept Assignment"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Accept</span>
                </button>
                <button
                  onClick={() => handleOpenReject(row)}
                  disabled={isActionLoading}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-bold bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/50 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 disabled:opacity-50 transition-colors"
                  title="Reject Assignment"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Reject</span>
                </button>
              </>
            )}

            {/* TAB: Accepted / In Progress */}
            {activeTab === "in_progress" && (
              <>
                {!row.actualStartDate && (
                  <button
                    onClick={() => handleStartActivity(row)}
                    disabled={isActionLoading}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50 transition-colors"
                    title="Start Activity Execution"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Start</span>
                  </button>
                )}

                <button
                  onClick={() => handleOpenRecordDailyWork(row)}
                  disabled={isActionLoading}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-bold bg-cyan-50 hover:bg-cyan-100 dark:bg-cyan-950/50 dark:hover:bg-cyan-900/50 text-cyan-800 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800 disabled:opacity-50 transition-colors"
                  title="Record Daily Site Work"
                >
                  <ClipboardList className="w-3.5 h-3.5" />
                  <span>Log Work</span>
                </button>

                <button
                  onClick={() => handleOpenSubmitReview(row)}
                  disabled={isActionLoading}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-bold bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 disabled:opacity-50 transition-colors"
                  title="Submit for PM Review"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Submit</span>
                </button>
              </>
            )}

            {/* TAB: Revision Requested */}
            {activeTab === "revision_requested" && (
              <button
                onClick={() => handleContinueWork(row)}
                disabled={isActionLoading}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white disabled:opacity-50 transition-colors"
                title="Acknowledge comments and continue activity work"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Continue Work</span>
              </button>
            )}
          </div>
        );
      },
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
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>{toastMessage.msg}</span>
        </div>
      )}

      {/* Page Header */}
      <PageHeader
        title="My Activities"
        actions={
          <div className="flex items-center gap-2">
            <button
              onClick={() => loadData(false)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
          </div>
        }
      />

      {/* KPI Cards (Max 4 with full visible text) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {summaryKpis.map((kpi, idx) => (
          <StatisticsCard
            key={idx}
            title={kpi.title}
            value={kpi.value}
            icon={kpi.icon}
            color={kpi.color}
          />
        ))}
      </div>

      {/* Standard Reusable Tabs */}
      <Tabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={setActiveTab}
        counts={tabCounts}
      />

      {/* Activity Table */}
      <DataTable
        columns={columns}
        data={currentTabData}
        loading={loading}
        searchPlaceholder="Search activities, projects, milestones..."
        searchFields={["taskName", "project.projectName", "milestone.milestoneName"]}
        emptyTitle={
          activeTab === "pending"
            ? "No pending activity assignments"
            : activeTab === "in_progress"
            ? "No active activities in progress"
            : activeTab === "under_review"
            ? "No activities currently under PM review"
            : activeTab === "revision_requested"
            ? "No activities with revision requested"
            : "No completed activities found"
        }
        emptyDescription="All activities matching your current tab criteria will be listed here."
        filters={[
          {
            id: "project",
            label: "Project",
            value: filterProject,
            options: [
              { value: "ALL", label: "All Assigned Projects" },
              ...projects.map((p) => ({ value: p.id, label: p.projectName })),
            ],
            onChange: setFilterProject,
          },
          {
            id: "priority",
            label: "Priority",
            value: filterPriority,
            options: [
              { value: "ALL", label: "All Priorities" },
              { value: "URGENT", label: "Urgent" },
              { value: "HIGH", label: "High" },
              { value: "MEDIUM", label: "Medium" },
              { value: "LOW", label: "Low" },
            ],
            onChange: setFilterPriority,
          },
        ]}
      />

      {/* Modal: Reject Activity Assignment */}
      <CreateEditModal
        isOpen={isRejectModalOpen}
        onClose={() => setIsRejectModalOpen(false)}
        title="Reject Activity Assignment"
        submitLabel="Confirm Rejection"
        submitting={actionLoadingId === activeActivity?.id}
        onSubmit={handleSubmitReject}
        maxWidth="max-w-lg"
      >
        <div className="space-y-3.5">
          {formError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-semibold">
              {formError}
            </div>
          )}

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-xs">
            <span className="font-bold text-slate-800 dark:text-slate-200">Activity: </span>
            <span className="text-slate-600 dark:text-slate-400">{activeActivity?.taskName}</span>
          </div>

          <FormField label="Rejection Reason" required>
            <textarea
              rows={4}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="State clear technical, logistical, or schedule reason for rejecting this assignment. The Project Manager will be notified."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
          </FormField>
        </div>
      </CreateEditModal>

      {/* Modal: Submit Activity for PM Completion Review */}
      <CreateEditModal
        isOpen={isSubmitReviewModalOpen}
        onClose={() => setIsSubmitReviewModalOpen(false)}
        title="Submit Activity for PM Completion Review"
        submitLabel="Submit for Review"
        submitting={actionLoadingId === activeActivity?.id}
        onSubmit={handleSubmitReview}
        maxWidth="max-w-lg"
      >
        <div className="space-y-3.5">
          {formError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-semibold">
              {formError}
            </div>
          )}

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-xs space-y-1">
            <div>
              <span className="font-bold text-slate-800 dark:text-slate-200">Activity: </span>
              <span className="text-slate-600 dark:text-slate-400">{activeActivity?.taskName}</span>
            </div>
            <div>
              <span className="font-bold text-slate-800 dark:text-slate-200">Current Progress: </span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                {activeActivity?.progressPercent ?? 0}%
              </span>
            </div>
          </div>

          <FormField label="Completion Notes & Verification Evidence">
            <textarea
              rows={4}
              value={reviewNotes}
              onChange={(e) => setReviewNotes(e.target.value)}
              placeholder="Detail work completion, test certificates, and site signoffs for Project Manager verification..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
          </FormField>
        </div>
      </CreateEditModal>

      {/* Modal: Quick Record Daily Work on Activity */}
      <CreateEditModal
        isOpen={isRecordWorkModalOpen}
        onClose={() => setIsRecordWorkModalOpen(false)}
        title="Record Daily Site Work"
        submitLabel="Save & Update Progress"
        submitting={submittingWork}
        onSubmit={handleSubmitDailyWork}
        maxWidth="max-w-2xl"
      >
        <div className="space-y-3.5">
          {formError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-semibold">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Report Date" required>
              <input
                type="date"
                value={workForm.activityDate}
                onChange={(e) => setWorkForm((prev) => ({ ...prev, activityDate: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </FormField>

            <FormField label="Cumulative Progress Achieved (%)" required>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={workForm.progressAchieved}
                  onChange={(e) => setWorkForm((prev) => ({ ...prev, progressAchieved: Number(e.target.value) }))}
                  className="flex-1 accent-blue-600"
                />
                <span className="w-12 text-center text-xs font-black text-blue-600 dark:text-cyan-400">
                  {workForm.progressAchieved}%
                </span>
              </div>
            </FormField>
          </div>

          <FormField label="Work Completed Today" required>
            <textarea
              rows={3}
              value={workForm.workCompleted}
              onChange={(e) => setWorkForm((prev) => ({ ...prev, workCompleted: e.target.value }))}
              placeholder="State exact physical work completed today (e.g. 45m trench excavated, rebar fixed)..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <FormField label="Labor Count">
              <input
                type="number"
                min="0"
                value={workForm.laborCount}
                onChange={(e) => setWorkForm((prev) => ({ ...prev, laborCount: e.target.value }))}
                placeholder="Workers on site"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </FormField>

            <FormField label="Equipment Used">
              <input
                type="text"
                value={workForm.equipmentUsed}
                onChange={(e) => setWorkForm((prev) => ({ ...prev, equipmentUsed: e.target.value }))}
                placeholder="e.g. Excavator CAT-320"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </FormField>

            <FormField label="Materials Consumed">
              <input
                type="text"
                value={workForm.materialsUsed}
                onChange={(e) => setWorkForm((prev) => ({ ...prev, materialsUsed: e.target.value }))}
                placeholder="e.g. 20 bags cement"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </FormField>
          </div>

          <FormField label="Issues / Site Roadblocks (Optional)">
            <input
              type="text"
              value={workForm.issues}
              onChange={(e) => setWorkForm((prev) => ({ ...prev, issues: e.target.value }))}
              placeholder="Material delays, weather interruptions, equipment breakdown..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>
        </div>
      </CreateEditModal>

      {/* Drawer: Activity Details & Execution History */}
      <DetailDrawer
        isOpen={isViewDrawerOpen}
        onClose={() => setIsViewDrawerOpen(false)}
        title={activeActivity?.taskName || "Activity Details"}
        subtitle={`Project: ${activeActivity?.project?.projectName || "—"}`}
      >
        {activeActivity && (
          <div className="space-y-4 text-xs">
            {/* Status & Priority Badge */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-500">Status</div>
                <div className="text-xs font-bold text-slate-900 dark:text-white capitalize">
                  {activeActivity.status?.toLowerCase().replace(/_/g, " ")}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-500 text-right">Priority</div>
                <StatusBadge status={activeActivity.priority} type="priority" />
              </div>
            </div>

            {/* Schedule & Dates */}
            <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
              <div>
                <div className="text-[10px] text-slate-500">Planned Start</div>
                <div className="font-semibold text-slate-800 dark:text-slate-200">
                  {activeActivity.startDate ? String(activeActivity.startDate).split("T")[0] : "—"}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">Planned Due</div>
                <div className="font-semibold text-slate-800 dark:text-slate-200">
                  {activeActivity.dueDate ? String(activeActivity.dueDate).split("T")[0] : "—"}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">Actual Start</div>
                <div className="font-semibold text-slate-800 dark:text-slate-200">
                  {activeActivity.actualStartDate ? String(activeActivity.actualStartDate).split("T")[0] : "Not Started"}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">Completed Date</div>
                <div className="font-semibold text-slate-800 dark:text-slate-200">
                  {activeActivity.completedAt ? String(activeActivity.completedAt).split("T")[0] : "—"}
                </div>
              </div>
            </div>

            {/* Instructions / Description */}
            {(activeActivity.instructions || activeActivity.description) && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-1">
                <div className="font-bold text-slate-800 dark:text-slate-200">PM Instructions & Scope</div>
                <p className="text-slate-600 dark:text-slate-400 whitespace-pre-wrap">
                  {activeActivity.instructions || activeActivity.description}
                </p>
              </div>
            )}

            {/* PM Review Notes (if revision requested or approved) */}
            {activeActivity.reviewNotes && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-amber-900 dark:text-amber-200 space-y-1">
                <div className="font-bold">Project Manager Notes ({activeActivity.reviewDecision || "Review"})</div>
                <p className="text-xs">{activeActivity.reviewNotes}</p>
              </div>
            )}

            {/* Progress Audit Trail */}
            <div className="space-y-2">
              <div className="font-bold text-slate-800 dark:text-slate-200">Execution History</div>
              {historyLoading ? (
                <div className="py-4 text-center text-slate-400">Loading progress history...</div>
              ) : activityHistory.length === 0 ? (
                <div className="p-3 text-center text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                  No progress updates logged yet.
                </div>
              ) : (
                <div className="space-y-2">
                  {activityHistory.map((item, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-blue-600 dark:text-cyan-400">
                          {item.progressPercent}% Progress
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {item.createdAt ? new Date(item.createdAt).toLocaleDateString() : ""}
                        </span>
                      </div>
                      {item.notes && <p className="text-slate-600 dark:text-slate-400 text-xs">{item.notes}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </DetailDrawer>
    </div>
  );
}
