import { useState, useEffect, useMemo } from "react";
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
  History,
  Send,
  RefreshCw,
  FileText,
  Search,
  Filter,
  X,
  User,
  Phone,
  Mail,
  ShieldAlert,
  ArrowRight,
  TrendingUp,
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

export default function SEMyTasksPage() {
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  // Filters
  const [filterProject, setFilterProject] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [filterPriority, setFilterPriority] = useState("ALL");
  const [filterMilestone, setFilterMilestone] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Modals & Drawers
  const [activeTask, setActiveTask] = useState(null);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [isUpdateModalOpen, setIsUpdateModalOpen] = useState(false);
  const [isSubmitReviewModalOpen, setIsSubmitReviewModalOpen] = useState(false);
  const [taskHistory, setTaskHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Form States for Progress Update
  const [progressVal, setProgressVal] = useState(0);
  const [notesVal, setNotesVal] = useState("");
  const [workRemainingVal, setWorkRemainingVal] = useState("");
  const [issuesVal, setIssuesVal] = useState("");
  const [submitForReviewCheck, setSubmitForReviewCheck] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState("");

  const showToast = (msg, type = "success") => {
    setToastMessage({ msg, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  useEffect(() => {
    loadInitialData();
  }, [filterProject, filterStatus, filterPriority]);

  const loadInitialData = async () => {
    setLoading(true);
    try {
      const [projRes, taskRes] = await Promise.all([
        siteEngineerService.getProjects(),
        siteEngineerService.getTasks({
          projectId: filterProject === "ALL" ? "" : filterProject,
          status: filterStatus === "ALL" || filterStatus === "OVERDUE" ? "" : filterStatus,
          priority: filterPriority === "ALL" ? "" : filterPriority,
          search: searchQuery,
        }),
      ]);

      if (projRes.success) {
        setProjects(projRes.data?.projects || projRes.data || []);
      }
      if (taskRes.success) {
        setTasks(taskRes.data?.tasks || taskRes.data || []);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const taskRes = await siteEngineerService.getTasks({
        projectId: filterProject === "ALL" ? "" : filterProject,
        status: filterStatus === "ALL" || filterStatus === "OVERDUE" ? "" : filterStatus,
        priority: filterPriority === "ALL" ? "" : filterPriority,
        search: searchQuery,
      });
      if (taskRes.success) {
        setTasks(taskRes.data?.tasks || taskRes.data || []);
        showToast("Task records synchronized with backend schedule.");
      }
    } finally {
      setRefreshing(false);
    }
  };

  // Summary KPIs
  const summaryKpis = useMemo(() => {
    const total = tasks.length;
    let notStarted = 0;
    let inProgress = 0;
    let underReview = 0;
    let overdue = 0;
    const now = new Date();

    tasks.forEach((t) => {
      const st = String(t.status).toUpperCase();
      if (st === "PENDING" || st === "NOT_STARTED") notStarted++;
      else if (st === "IN_PROGRESS") inProgress++;
      else if (st === "UNDER_REVIEW") underReview++;

      if (st !== "COMPLETED" && st !== "CANCELLED" && t.dueDate && new Date(t.dueDate) < now) {
        overdue++;
      }
    });

    return { total, notStarted, inProgress, underReview, overdue };
  }, [tasks]);

  // Unique milestones for filter
  const milestoneOptions = useMemo(() => {
    const map = new Map();
    tasks.forEach((t) => {
      if (t.milestone?.id && t.milestone?.milestoneName) {
        map.set(t.milestone.id, t.milestone.milestoneName);
      }
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [tasks]);

  // Filtered Tasks
  const filteredTasks = useMemo(() => {
    const now = new Date();
    return tasks.filter((t) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const name = (t.taskName || "").toLowerCase();
        const desc = (t.description || "").toLowerCase();
        if (!name.includes(q) && !desc.includes(q)) return false;
      }
      if (filterStatus !== "ALL") {
        if (filterStatus === "OVERDUE") {
          const isOverdue =
            t.status !== "COMPLETED" && t.status !== "CANCELLED" && t.dueDate && new Date(t.dueDate) < now;
          if (!isOverdue) return false;
        } else if (filterStatus === "NOT_STARTED") {
          if (t.status !== "PENDING" && t.status !== "NOT_STARTED") return false;
        } else {
          if (t.status !== filterStatus) return false;
        }
      }
      if (filterPriority !== "ALL") {
        if (t.priority !== filterPriority) return false;
      }
      if (filterMilestone !== "ALL") {
        if (t.milestoneId !== filterMilestone) return false;
      }
      return true;
    });
  }, [tasks, searchQuery, filterStatus, filterPriority, filterMilestone]);

  // Open Task View Modal
  const handleOpenViewModal = async (task) => {
    setActiveTask(task);
    setIsViewModalOpen(true);
    setHistoryLoading(true);
    try {
      const res = await siteEngineerService.getTaskHistory(task.id);
      if (res.success) {
        setTaskHistory(res.data?.history || res.data || []);
      } else {
        setTaskHistory(task.progressUpdates || []);
      }
    } catch {
      setTaskHistory(task.progressUpdates || []);
    } finally {
      setHistoryLoading(false);
    }
  };

  // Quick Start Task Action
  const handleQuickStart = async (task) => {
    try {
      const res = await siteEngineerService.updateTaskProgress(task.id, {
        status: "IN_PROGRESS",
        progressPercent: task.progressPercent > 0 ? task.progressPercent : 5,
        completionNotes: "Task initiated on site by Site Engineer",
      });
      if (res.success) {
        showToast(`Task "${task.taskName}" started.`);
        await loadInitialData();
      } else {
        showToast(res.error || "Failed to start task", "error");
      }
    } catch (err) {
      showToast(err.message || "Error starting task", "error");
    }
  };

  // Open Update Progress Modal
  const handleOpenUpdateModal = (task) => {
    setActiveTask(task);
    setProgressVal(task.progressPercent || 0);
    setNotesVal(task.completionNotes || "");
    setWorkRemainingVal("");
    setIssuesVal(task.issues || "");
    setSubmitForReviewCheck(false);
    setModalError("");
    setIsUpdateModalOpen(true);
  };

  // Submit Progress Update
  const handleSubmitProgressUpdate = async (e) => {
    e.preventDefault();
    if (!activeTask) return;
    setModalError("");

    const currentPct = activeTask.progressPercent || 0;
    const newPct = Number(progressVal);

    if (newPct < currentPct && !notesVal.trim()) {
      setModalError("Explanation in notes is required if progress percentage is decreased.");
      return;
    }

    if (!notesVal.trim() && newPct === currentPct && !issuesVal.trim()) {
      setModalError("Please provide progress notes or reported site issues.");
      return;
    }

    setSubmitting(true);
    try {
      const isSubmittingForReview = submitForReviewCheck || newPct >= 100;
      const res = await siteEngineerService.updateTaskProgress(activeTask.id, {
        progressPercent: newPct,
        status: isSubmittingForReview ? "UNDER_REVIEW" : newPct > 0 ? "IN_PROGRESS" : activeTask.status,
        submitForReview: isSubmittingForReview,
        completionNotes: notesVal.trim() || undefined,
        delayReason: workRemainingVal.trim() || undefined,
        issues: issuesVal.trim() || undefined,
      });

      if (res.success) {
        showToast(
          isSubmittingForReview
            ? "Task reached 100% and was submitted for Project Manager review!"
            : "Task progress recorded successfully."
        );
        setIsUpdateModalOpen(false);
        await loadInitialData();
      } else {
        setModalError(res.error || "Failed to update task progress.");
      }
    } catch (err) {
      setModalError(err.message || "Error saving progress.");
    } finally {
      setSubmitting(false);
    }
  };

  // Open Submit for Review Modal
  const handleOpenSubmitReviewModal = (task) => {
    setActiveTask(task);
    setProgressVal(100);
    setNotesVal(task.completionNotes || "All physical works and QA inspections complete per specifications.");
    setModalError("");
    setIsSubmitReviewModalOpen(true);
  };

  // Handle Submit for Review Execution
  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!activeTask) return;
    setModalError("");

    if (!notesVal.trim()) {
      setModalError("Mandatory completion notes are required for PM verification signoff.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await siteEngineerService.updateTaskProgress(activeTask.id, {
        progressPercent: 100,
        status: "UNDER_REVIEW",
        submitForReview: true,
        completionNotes: notesVal.trim(),
      });

      if (res.success) {
        showToast("Task submitted for Project Manager completion inspection.");
        setIsSubmitReviewModalOpen(false);
        await loadInitialData();
      } else {
        setModalError(res.error || "Failed to submit task for review.");
      }
    } catch (err) {
      setModalError(err.message || "Error submitting task for review.");
    } finally {
      setSubmitting(false);
    }
  };

  // Table Columns
  const columns = [
    {
      key: "taskName",
      label: "Task Title",
      sortable: true,
      render: (row) => (
        <div className="max-w-xs">
          <div className="font-bold text-slate-900 dark:text-white">{row.taskName}</div>
          {row.description && (
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{row.description}</div>
          )}
        </div>
      ),
    },
    {
      key: "project",
      label: "Project",
      render: (row) => (
        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
          {row.project?.projectName || "Assigned Project"}
        </span>
      ),
    },
    {
      key: "activity",
      label: "Schedule Activity",
      render: (row) => {
        const act = row.parentTask?.taskName || row.scheduleActivity?.taskName;
        return (
          <span className="text-xs text-slate-700 dark:text-slate-300">
            {act || <span className="text-slate-400">—</span>}
          </span>
        );
      },
    },
    {
      key: "milestone",
      label: "Milestone",
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {row.milestone?.milestoneName || <span className="text-slate-400">—</span>}
        </span>
      ),
    },
    {
      key: "priority",
      label: "Priority",
      sortable: true,
      render: (row) => <StatusBadge status={row.priority} size="sm" />,
    },
    {
      key: "startDate",
      label: "Start Date",
      sortable: true,
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {row.startDate ? String(row.startDate).split("T")[0] : "—"}
        </span>
      ),
    },
    {
      key: "dueDate",
      label: "Due Date",
      sortable: true,
      render: (row) => {
        const now = new Date();
        const isOverdue =
          row.status !== "COMPLETED" && row.status !== "CANCELLED" && row.dueDate && new Date(row.dueDate) < now;
        return (
          <span
            className={`text-xs font-medium ${
              isOverdue ? "text-rose-600 dark:text-rose-400 font-bold" : "text-slate-600 dark:text-slate-400"
            }`}
          >
            {row.dueDate ? String(row.dueDate).split("T")[0] : "—"}
          </span>
        );
      },
    },
    {
      key: "progressPercent",
      label: "Progress",
      sortable: true,
      render: (row) => {
        const pct = row.progressPercent ?? 0;
        return (
          <div className="w-20 space-y-1">
            <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300">{pct}%</div>
            <div className="h-1.5 w-full bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  pct >= 100 ? "bg-emerald-500" : pct > 0 ? "bg-blue-600" : "bg-slate-300"
                }`}
                style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
              />
            </div>
          </div>
        );
      },
    },
    {
      key: "status",
      label: "Status",
      sortable: true,
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => (
        <div className="flex items-center justify-end gap-1.5">
          <button
            onClick={() => handleOpenViewModal(row)}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="View Full Task Details & Technical Instructions"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>

          {/* Quick Start if Pending */}
          {row.status === "PENDING" && (
            <button
              onClick={() => handleQuickStart(row)}
              className="px-2 py-1 rounded-lg text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-colors shadow-xs flex items-center gap-1"
              title="Start Task"
            >
              <Play className="w-3 h-3" />
              <span>Start</span>
            </button>
          )}

          {/* Update Progress if In Progress or Blocked */}
          {(row.status === "IN_PROGRESS" || row.status === "BLOCKED" || row.status === "PENDING") && (
            <button
              onClick={() => handleOpenUpdateModal(row)}
              className="px-2.5 py-1 rounded-lg text-xs font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
              title="Update Progress % and Notes"
            >
              Update
            </button>
          )}

          {/* Submit for Review if In Progress */}
          {row.status === "IN_PROGRESS" && (
            <button
              onClick={() => handleOpenSubmitReviewModal(row)}
              className="px-2 py-1 rounded-lg text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 transition-colors flex items-center gap-1"
              title="Submit for Project Manager Review"
            >
              <Send className="w-3 h-3" />
              <span>Review</span>
            </button>
          )}

          {row.status === "UNDER_REVIEW" && (
            <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-900/60 px-2 py-0.5 rounded-lg">
              Under PM Review
            </span>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Page Header */}
      <PageHeader
        title="My Tasks"
        subtitle="Personal field task board, execution tracking, and completion sign-off submissions"
        actions={
          <div className="flex items-center gap-2">
            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="Refresh Task Board"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
            </button>
          </div>
        }
      />

      {/* Toast Feedback */}
      {toastMessage && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-bold flex items-center justify-between ${
            toastMessage.type === "error"
              ? "bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-800"
              : toastMessage.type === "warning"
              ? "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-800"
              : "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800"
          }`}
        >
          <span>{toastMessage.msg}</span>
          <button onClick={() => setToastMessage(null)} className="text-xs underline ml-3">
            Dismiss
          </button>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        <StatisticsCard
          title="Assigned Tasks"
          value={summaryKpis.total}
          icon={CheckSquare}
          variant="default"
        />
        <StatisticsCard
          title="Not Started"
          value={summaryKpis.notStarted}
          icon={Clock}
          variant="secondary"
        />
        <StatisticsCard
          title="In Progress"
          value={summaryKpis.inProgress}
          icon={Clock}
          variant="primary"
        />
        <StatisticsCard
          title="Submitted for Review"
          value={summaryKpis.underReview}
          icon={CheckSquare}
          variant="warning"
        />
        <StatisticsCard
          title="Overdue"
          value={summaryKpis.overdue}
          icon={AlertTriangle}
          variant="danger"
        />
      </div>

      {/* Filters Bar */}
      <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search your assigned tasks..."
            className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-800 dark:text-slate-200"
          />
        </div>

        {/* Project Filter */}
        <select
          value={filterProject}
          onChange={(e) => setFilterProject(e.target.value)}
          className="text-xs px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-medium max-w-[180px]"
        >
          <option value="ALL">All Assigned Projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.projectName}
            </option>
          ))}
        </select>

        {/* Status Filter */}
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="text-xs px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-medium"
        >
          <option value="ALL">All Statuses</option>
          <option value="NOT_STARTED">Not Started</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="UNDER_REVIEW">Submitted for Review</option>
          <option value="COMPLETED">Completed</option>
          <option value="OVERDUE">Overdue</option>
        </select>

        {/* Priority Filter */}
        <select
          value={filterPriority}
          onChange={(e) => setFilterPriority(e.target.value)}
          className="text-xs px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-medium"
        >
          <option value="ALL">All Priorities</option>
          <option value="LOW">Low</option>
          <option value="MEDIUM">Medium</option>
          <option value="HIGH">High</option>
          <option value="URGENT">Urgent</option>
        </select>

        {/* Milestone Filter */}
        <select
          value={filterMilestone}
          onChange={(e) => setFilterMilestone(e.target.value)}
          className="text-xs px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-medium max-w-[180px]"
        >
          <option value="ALL">All Milestones</option>
          {milestoneOptions.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>

        {(searchQuery ||
          filterProject !== "ALL" ||
          filterStatus !== "ALL" ||
          filterPriority !== "ALL" ||
          filterMilestone !== "ALL") && (
          <button
            onClick={() => {
              setSearchQuery("");
              setFilterProject("ALL");
              setFilterStatus("ALL");
              setFilterPriority("ALL");
              setFilterMilestone("ALL");
            }}
            className="text-xs px-2 py-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 font-medium flex items-center gap-1"
          >
            <X className="w-3 h-3" />
            Reset
          </button>
        )}
      </div>

      {/* Main Tasks Table */}
      <DataTable
        title="My Assigned Construction Tasks"
        subtitle="Actionable work items assigned to you by Project Managers"
        columns={columns}
        data={filteredTasks}
        loading={loading}
        onRetry={loadInitialData}
      />

      {/* Centered View Task Modal with Technical Instructions & PM Contact */}
      {isViewModalOpen && activeTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">{activeTask.taskName}</h3>
                <p className="text-xs text-slate-500">
                  Project: {activeTask.project?.projectName} ({activeTask.project?.projectCode})
                </p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={activeTask.status} />
                <button
                  onClick={() => setIsViewModalOpen(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="p-6 space-y-4">
              {/* Revision Request Banner if returned by PM */}
              {(activeTask.reviewDecision === "REVISION_REQUESTED" ||
                (activeTask.status === "IN_PROGRESS" && activeTask.reviewNotes)) && (
                <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 text-xs space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-amber-900 dark:text-amber-200">
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                    <span>Project Manager Revision Requested</span>
                  </div>
                  <p className="text-amber-800 dark:text-amber-300 leading-relaxed font-medium">
                    {activeTask.reviewNotes || "Please address feedback comments before resubmitting for completion."}
                  </p>
                  {activeTask.reviewedAt && (
                    <span className="text-[10px] text-amber-600 dark:text-amber-400 block pt-1">
                      Requested on {new Date(activeTask.reviewedAt).toLocaleDateString()}
                    </span>
                  )}
                </div>
              )}

              {/* Progress & Priority */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Current Progress: {activeTask.progressPercent ?? 0}%
                  </span>
                  <StatusBadge status={activeTask.priority || "MEDIUM"} size="sm" />
                </div>
                <div className="h-2 w-full bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 rounded-full"
                    style={{ width: `${Math.min(100, Math.max(0, activeTask.progressPercent || 0))}%` }}
                  />
                </div>
              </div>

              {/* Context Details Grid */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-400 block mb-0.5 text-[11px]">Schedule Activity & Milestone</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200 block">
                    {activeTask.parentTask?.taskName || "Independent Task"}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {activeTask.milestone?.milestoneName || "No Milestone Link"}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-400 block mb-0.5 text-[11px]">Timeline</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200 block">
                    {activeTask.startDate ? String(activeTask.startDate).split("T")[0] : "—"} to{" "}
                    {activeTask.dueDate ? String(activeTask.dueDate).split("T")[0] : "—"}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {activeTask.estimatedDuration ? `${activeTask.estimatedDuration} Days planned` : "On schedule"}
                  </span>
                </div>
              </div>

              {/* Project Manager Contact Info */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                  Project Manager Contact
                </span>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center">
                      {(activeTask.project?.projectManager?.fullName || "P").charAt(0)}
                    </div>
                    <div>
                      <span className="font-bold text-slate-800 dark:text-slate-200 block">
                        {activeTask.project?.projectManager?.fullName || "Project Manager"}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {activeTask.project?.projectManager?.email || "pm@company.com"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Technical Instructions */}
              <div>
                <h4 className="text-xs font-bold text-blue-700 dark:text-cyan-400 uppercase tracking-wider mb-1">
                  Technical Instructions & Specifications
                </h4>
                <div className="text-xs text-blue-900 dark:text-blue-200 bg-blue-50/60 dark:bg-blue-950/30 p-3.5 rounded-xl border border-blue-100 dark:border-blue-900/40 leading-relaxed">
                  {activeTask.instructions ||
                    activeTask.description ||
                    "Execute work in compliance with approved drawings, standard specs, and safety regulations."}
                </div>
              </div>

              {/* Previous Progress Updates */}
              <div>
                <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-blue-600" />
                  <span>Previous Progress Updates</span>
                </h4>
                {historyLoading ? (
                  <p className="text-xs text-slate-400">Loading update history...</p>
                ) : taskHistory.length > 0 ? (
                  <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                    {taskHistory.map((up, idx) => (
                      <div
                        key={up.id || idx}
                        className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs bg-slate-50/50 dark:bg-slate-800/30 flex items-start justify-between"
                      >
                        <div>
                          <div className="font-semibold text-slate-800 dark:text-slate-200">
                            {up.notes || "Progress update recorded"}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {up.createdAt ? new Date(up.createdAt).toLocaleDateString() : ""}
                          </div>
                        </div>
                        <span className="font-bold text-blue-600 dark:text-cyan-400">{up.progressPercent}%</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 italic">No progress logs recorded yet.</p>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
              {activeTask.status !== "UNDER_REVIEW" && activeTask.status !== "COMPLETED" ? (
                <button
                  onClick={() => {
                    setIsViewModalOpen(false);
                    handleOpenUpdateModal(activeTask);
                  }}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-colors shadow-xs"
                >
                  Update Progress
                </button>
              ) : (
                <div />
              )}

              <button
                onClick={() => setIsViewModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Update Progress Modal */}
      {isUpdateModalOpen && activeTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-lg">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Record Progress Update</h3>
              <button
                onClick={() => setIsUpdateModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitProgressUpdate} className="p-6 space-y-4">
              {modalError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-semibold">
                  {modalError}
                </div>
              )}

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs">
                <span className="font-bold text-slate-900 dark:text-white block">{activeTask.taskName}</span>
                <span className="text-slate-500">Current Progress: {activeTask.progressPercent ?? 0}%</span>
              </div>

              {/* Progress Percentage Slider & Number */}
              <FormField label={`New Progress: ${progressVal}%`} required>
                <div className="space-y-2">
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    value={progressVal}
                    onChange={(e) => setProgressVal(Number(e.target.value))}
                    className="w-full accent-blue-600"
                  />
                  <div className="flex justify-between text-[10px] text-slate-400 font-bold">
                    <span>0% (Not Started)</span>
                    <span>50% (Halfway)</span>
                    <span>100% (Complete)</span>
                  </div>
                </div>
              </FormField>

              {/* Work Completed */}
              <FormField label="Work Completed Today / Cumulative Notes" required>
                <textarea
                  rows={2}
                  value={notesVal}
                  onChange={(e) => setNotesVal(e.target.value)}
                  placeholder="Describe physical work accomplished on site..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </FormField>

              {/* Remaining Work */}
              <FormField label="Remaining Work Description (Optional)">
                <textarea
                  rows={2}
                  value={workRemainingVal}
                  onChange={(e) => setWorkRemainingVal(e.target.value)}
                  placeholder="Work scope remaining before full completion..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </FormField>

              {/* Blockers & Issues */}
              <FormField label="Site Roadblocks or Delays (Optional)">
                <input
                  type="text"
                  value={issuesVal}
                  onChange={(e) => setIssuesVal(e.target.value)}
                  placeholder="Material shortage, weather delay, coordination issue..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </FormField>

              {/* Submit for PM review toggle */}
              <div className="p-3 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/60 flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-blue-900 dark:text-blue-200 block">
                    Submit for Project Manager Review
                  </span>
                  <span className="text-[11px] text-blue-700 dark:text-blue-300">
                    Sets progress to 100% and transfers task for PM verification.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={submitForReviewCheck || progressVal >= 100}
                  onChange={(e) => {
                    setSubmitForReviewCheck(e.target.checked);
                    if (e.target.checked) setProgressVal(100);
                  }}
                  className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsUpdateModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-all shadow-xs"
                >
                  {submitting ? "Saving..." : "Save Progress Update"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Submit for Review Modal */}
      {isSubmitReviewModalOpen && activeTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-lg">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Send className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Submit for PM Review</h3>
              </div>
              <button
                onClick={() => setIsSubmitReviewModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitReview} className="p-6 space-y-4">
              {modalError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-semibold">
                  {modalError}
                </div>
              )}

              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs space-y-1">
                <span className="font-bold text-slate-900 dark:text-white">{activeTask.taskName}</span>
                <span className="text-slate-500 block">Project: {activeTask.project?.projectName}</span>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 pt-1">
                  Submitting will mark this task as <strong>100% Complete</strong> and transfer it to the Project Manager
                  for QA/QC verification and sign-off.
                </p>
              </div>

              <FormField label="Mandatory Completion & Inspection Notes" required>
                <textarea
                  rows={3}
                  value={notesVal}
                  onChange={(e) => setNotesVal(e.target.value)}
                  placeholder="Confirm completion criteria, test results, or inspection notes for the Project Manager..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
                />
              </FormField>

              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 text-amber-800 dark:text-amber-200 text-[11px] space-y-0.5">
                <span className="font-bold">Role-Based Policy:</span> Site Engineers cannot self-approve tasks. Once
                submitted, the Project Manager will inspect deliverables and approve completion or request revisions.
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsSubmitReviewModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition-all shadow-xs"
                >
                  {submitting ? "Submitting..." : "Submit for Final Approval"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
