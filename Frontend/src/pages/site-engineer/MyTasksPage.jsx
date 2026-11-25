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
  Activity,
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
  DetailDrawer,
  FormField,
} from "../../components/common/index.js";

export default function MyTasksPage() {
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  // Filters
  const [filterProject, setFilterProject] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [filterPriority, setFilterPriority] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Modals & Drawer
  const [activeTask, setActiveTask] = useState(null);
  const [isUpdateModalOpen, setIsUpdateModalOpen] = useState(false);
  const [isBlockModalOpen, setIsBlockModalOpen] = useState(false);
  const [isSubmitReviewModalOpen, setIsSubmitReviewModalOpen] = useState(false);
  const [isDetailDrawerOpen, setIsDetailDrawerOpen] = useState(false);
  const [taskHistory, setTaskHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Form States for Progress Update
  const [progressVal, setProgressVal] = useState(0);
  const [notesVal, setNotesVal] = useState("");
  const [workRemainingVal, setWorkRemainingVal] = useState("");
  const [issuesVal, setIssuesVal] = useState("");
  const [updateDateVal, setUpdateDateVal] = useState(new Date().toISOString().split("T")[0]);
  const [submitting, setSubmitting] = useState(false);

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
          status: filterStatus === "ALL" ? "" : filterStatus,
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
        status: filterStatus === "ALL" ? "" : filterStatus,
        priority: filterPriority === "ALL" ? "" : filterPriority,
        search: searchQuery,
      });
      if (taskRes.success) {
        setTasks(taskRes.data?.tasks || taskRes.data || []);
        showToast("Task records synchronized with Project Manager schedule.");
      }
    } finally {
      setRefreshing(false);
    }
  };

  // KPIs
  const kpis = useMemo(() => {
    const total = tasks.length;
    const pending = tasks.filter((t) => t.status === "PENDING").length;
    const inProgress = tasks.filter((t) => t.status === "IN_PROGRESS").length;
    const underReview = tasks.filter((t) => t.status === "UNDER_REVIEW").length;
    const completed = tasks.filter((t) => t.status === "COMPLETED").length;
    const blocked = tasks.filter((t) => t.status === "BLOCKED").length;
    return { total, pending, inProgress, underReview, completed, blocked };
  }, [tasks]);

  // Open Details Drawer
  const handleOpenDetails = async (task) => {
    setActiveTask(task);
    setIsDetailDrawerOpen(true);
    setHistoryLoading(true);
    try {
      const res = await siteEngineerService.getTaskHistory(task.id);
      if (res.success) {
        setTaskHistory(res.data?.history || res.data || []);
      } else {
        setTaskHistory([]);
      }
    } catch {
      setTaskHistory([]);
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
        completionNotes: "Task officially initiated on site by Site Engineer",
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
    setUpdateDateVal(new Date().toISOString().split("T")[0]);
    setIsUpdateModalOpen(true);
  };

  // Submit Progress Update
  const handleSubmitProgressUpdate = async (e) => {
    e.preventDefault();
    if (!activeTask) return;

    if (progressVal < (activeTask.progressPercent || 0)) {
      showToast("Reported progress cannot decrease below current progress.", "error");
      return;
    }

    setSubmitting(true);
    try {
      const res = await siteEngineerService.updateTaskProgress(activeTask.id, {
        progressPercent: Number(progressVal),
        status: progressVal >= 100 ? "UNDER_REVIEW" : "IN_PROGRESS",
        completionNotes: notesVal.trim() || undefined,
        delayReason: workRemainingVal.trim() || undefined,
        issues: issuesVal.trim() || undefined,
      });

      if (res.success) {
        showToast(
          progressVal >= 100
            ? "Task reached 100% and was submitted for PM Review!"
            : "Task progress successfully updated."
        );
        setIsUpdateModalOpen(false);
        await loadInitialData();
      } else {
        showToast(res.error || "Failed to update task progress", "error");
      }
    } catch (err) {
      showToast(err.message || "Error saving progress", "error");
    } finally {
      setSubmitting(false);
    }
  };

  // Open Report Blocker Modal
  const handleOpenBlockModal = (task) => {
    setActiveTask(task);
    setIssuesVal(task.issues || "");
    setWorkRemainingVal("Awaiting materials/clearance from site team");
    setIsBlockModalOpen(true);
  };

  const handleSubmitBlocked = async (e) => {
    e.preventDefault();
    if (!activeTask) return;
    setSubmitting(true);
    try {
      const res = await siteEngineerService.updateTaskProgress(activeTask.id, {
        status: "BLOCKED",
        issues: issuesVal || "Site activity blocked",
        delayReason: workRemainingVal,
      });
      if (res.success) {
        showToast(`Task marked as BLOCKED and Project Manager notified.`, "warning");
        setIsBlockModalOpen(false);
        await loadInitialData();
      } else {
        showToast(res.error || "Failed to report blocker", "error");
      }
    } catch (err) {
      showToast(err.message || "Error reporting blocker", "error");
    } finally {
      setSubmitting(false);
    }
  };

  // Submit for PM Review Modal
  const handleOpenSubmitReviewModal = (task) => {
    setActiveTask(task);
    setProgressVal(100);
    setNotesVal(task.completionNotes || "All physical works completed and inspected per specifications.");
    setIsSubmitReviewModalOpen(true);
  };

  const handleSubmitForReview = async (e) => {
    e.preventDefault();
    if (!activeTask) return;
    setSubmitting(true);
    try {
      const res = await siteEngineerService.updateTaskProgress(activeTask.id, {
        status: "UNDER_REVIEW",
        progressPercent: 100,
        completionNotes: notesVal.trim() || "Work completed and submitted for review.",
      });
      if (res.success) {
        showToast(`Task submitted for PM inspection and sign-off.`);
        setIsSubmitReviewModalOpen(false);
        await loadInitialData();
      } else {
        showToast(res.error || "Failed to submit for review", "error");
      }
    } catch (err) {
      showToast(err.message || "Error submitting review", "error");
    } finally {
      setSubmitting(false);
    }
  };

  // Table Columns Definition
  const taskColumns = [
    {
      header: "Task Code & Title",
      accessor: "taskName",
      render: (task) => (
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">
              #{task.id?.slice(-5) || "TASK"}
            </span>
            <span className="font-medium text-slate-900 dark:text-white">
              {task.taskName}
            </span>
          </div>
          {task.taskDescription && (
            <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
              {task.taskDescription}
            </p>
          )}
        </div>
      ),
    },
    {
      header: "Project",
      accessor: "project",
      render: (task) => (
        <div className="flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300">
          <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="font-medium truncate max-w-[150px]">
            {task.project?.projectName || "Assigned Project"}
          </span>
        </div>
      ),
    },
    {
      header: "Activity",
      accessor: "scheduleActivity",
      render: (task) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {task.scheduleActivity?.activityName || task.activityName || "General Execution"}
        </span>
      ),
    },
    {
      header: "Priority",
      accessor: "priority",
      render: (task) => <StatusBadge status={task.priority} type="priority" />,
    },
    {
      header: "Dates",
      accessor: "dates",
      render: (task) => {
        const start = task.startDate ? new Date(task.startDate).toLocaleDateString() : "-";
        const due = task.endDate ? new Date(task.endDate).toLocaleDateString() : "-";
        const isOverdue = task.endDate && new Date(task.endDate) < new Date() && task.status !== "COMPLETED";

        return (
          <div className="text-xs">
            <div className="text-slate-600 dark:text-slate-400">{start} → {due}</div>
            {isOverdue && (
              <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-0.5 mt-0.5">
                <AlertCircle className="w-3 h-3" /> Overdue
              </span>
            )}
          </div>
        );
      },
    },
    {
      header: "Progress",
      accessor: "progressPercent",
      render: (task) => {
        const pct = task.progressPercent || 0;
        return (
          <div className="w-28 space-y-1">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
              <span>{pct}%</span>
            </div>
            <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-1.5 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  pct >= 100
                    ? "bg-emerald-500"
                    : pct >= 50
                    ? "bg-blue-600"
                    : "bg-amber-500"
                }`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      },
    },
    {
      header: "Status",
      accessor: "status",
      render: (task) => <StatusBadge status={task.status} type="task" />,
    },
    {
      header: "Actions",
      align: "right",
      render: (task) => (
        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          <button
            onClick={() => handleOpenDetails(task)}
            title="View Details"
            className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 rounded-lg transition-colors"
          >
            <Eye className="w-4 h-4" />
          </button>

          {task.status === "PENDING" && (
            <button
              onClick={() => handleQuickStart(task)}
              title="Start Task"
              className="p-1.5 text-blue-600 hover:text-blue-800 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/50 rounded-lg transition-colors"
            >
              <Play className="w-4 h-4" />
            </button>
          )}

          {task.status !== "COMPLETED" && (
            <button
              onClick={() => handleOpenUpdateModal(task)}
              title="Update Progress"
              className="p-1.5 text-emerald-600 hover:text-emerald-800 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/50 rounded-lg transition-colors"
            >
              <TrendingUp className="w-4 h-4" />
            </button>
          )}

          {task.status !== "COMPLETED" && task.status !== "BLOCKED" && (
            <button
              onClick={() => handleOpenBlockModal(task)}
              title="Report Blocker"
              className="p-1.5 text-rose-600 hover:text-rose-800 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50 rounded-lg transition-colors"
            >
              <AlertTriangle className="w-4 h-4" />
            </button>
          )}

          {(task.progressPercent >= 100 || task.status === "IN_PROGRESS") && task.status !== "COMPLETED" && task.status !== "UNDER_REVIEW" && (
            <button
              onClick={() => handleOpenSubmitReviewModal(task)}
              title="Submit for PM Review"
              className="p-1.5 text-purple-600 hover:text-purple-800 hover:bg-purple-50 dark:text-purple-400 dark:hover:bg-purple-950/50 rounded-lg transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Toast Alert */}
      {toastMessage && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-lg border text-sm flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2 ${
            toastMessage.type === "error"
              ? "bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/90 dark:border-rose-800 dark:text-rose-200"
              : toastMessage.type === "warning"
              ? "bg-amber-50 border-amber-200 text-amber-800 dark:bg-amber-950/90 dark:border-amber-800 dark:text-amber-200"
              : "bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/90 dark:border-emerald-800 dark:text-emerald-200"
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toastMessage.msg}</span>
        </div>
      )}

      {/* Header */}
      <PageHeader
        breadcrumb="Site Engineer / Tasks"
        title="My Tasks & Assignments"
        subtitle="Manage and report execution progress for your assigned construction activities."
        primaryAction={
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="flex items-center gap-2 px-3.5 py-2 text-sm font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700 shadow-sm transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
            Sync Tasks
          </button>
        }
      />

      {/* 6 Statistics Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <StatisticsCard
          title="Total Tasks"
          value={kpis.total}
          icon={CheckSquare}
          color="blue"
          onClick={() => setFilterStatus("ALL")}
          selected={filterStatus === "ALL"}
        />
        <StatisticsCard
          title="Pending"
          value={kpis.pending}
          icon={Clock}
          color="slate"
          onClick={() => setFilterStatus("PENDING")}
          selected={filterStatus === "PENDING"}
        />
        <StatisticsCard
          title="In Progress"
          value={kpis.inProgress}
          icon={Play}
          color="blue"
          onClick={() => setFilterStatus("IN_PROGRESS")}
          selected={filterStatus === "IN_PROGRESS"}
        />
        <StatisticsCard
          title="Under Review"
          value={kpis.underReview}
          icon={Send}
          color="purple"
          onClick={() => setFilterStatus("UNDER_REVIEW")}
          selected={filterStatus === "UNDER_REVIEW"}
        />
        <StatisticsCard
          title="Completed"
          value={kpis.completed}
          icon={CheckCircle2}
          color="emerald"
          onClick={() => setFilterStatus("COMPLETED")}
          selected={filterStatus === "COMPLETED"}
        />
        <StatisticsCard
          title="Blocked"
          value={kpis.blocked}
          icon={AlertTriangle}
          color="rose"
          onClick={() => setFilterStatus("BLOCKED")}
          selected={filterStatus === "BLOCKED"}
        />
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 bg-white dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700/80 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={filterProject}
            onChange={(e) => setFilterProject(e.target.value)}
            className="px-3 py-2 text-xs font-medium bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="ALL">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.projectName}
              </option>
            ))}
          </select>

          <select
            value={filterPriority}
            onChange={(e) => setFilterPriority(e.target.value)}
            className="px-3 py-2 text-xs font-medium bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="ALL">All Priorities</option>
            <option value="URGENT">Urgent</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>
        </div>

        <div className="text-xs text-slate-500 dark:text-slate-400">
          Showing <span className="font-semibold text-slate-900 dark:text-white">{tasks.length}</span> assigned tasks
        </div>
      </div>

      {/* Tasks Table */}
      <DataTable
        columns={taskColumns}
        data={tasks}
        loading={loading}
        searchable={true}
        searchPlaceholder="Search task title, description, activity..."
        onRowClick={(task) => handleOpenDetails(task)}
        emptyMessage="No assigned tasks found matching your criteria."
      />

      {/* MODAL 1: Update Task Progress */}
      {isUpdateModalOpen && activeTask && (
        <CreateEditModal
          isOpen={isUpdateModalOpen}
          onClose={() => setIsUpdateModalOpen(false)}
          title={`Update Progress: ${activeTask.taskName}`}
          subtitle={`Current progress: ${activeTask.progressPercent || 0}%. Submit latest site execution metrics.`}
          onSubmit={handleSubmitProgressUpdate}
          submitLabel="Save Progress Update"
          loading={submitting}
        >
          <div className="space-y-4">
            <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Project:</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {activeTask.project?.projectName || "Assigned Project"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Scheduled Activity:</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {activeTask.scheduleActivity?.activityName || "Site Works"}
                </span>
              </div>
            </div>

            <FormField label="Progress Percentage (%)" required>
              <div className="space-y-2">
                <div className="flex items-center gap-4">
                  <input
                    type="range"
                    min={activeTask.progressPercent || 0}
                    max={100}
                    value={progressVal}
                    onChange={(e) => setProgressVal(Number(e.target.value))}
                    className="w-full accent-blue-600"
                  />
                  <div className="w-16 text-center font-bold text-base px-2 py-1 bg-slate-100 dark:bg-slate-800 rounded-lg text-blue-600 dark:text-blue-400">
                    {progressVal}%
                  </div>
                </div>
                <p className="text-[11px] text-slate-500">
                  Note: Progress cannot decrease below current value ({activeTask.progressPercent || 0}%).
                </p>
              </div>
            </FormField>

            <FormField label="Work Completed Description" required>
              <textarea
                value={notesVal}
                onChange={(e) => setNotesVal(e.target.value)}
                placeholder="Describe actual construction work performed on site..."
                rows={3}
                required
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </FormField>

            <FormField label="Remaining Work / Estimated Finish">
              <input
                type="text"
                value={workRemainingVal}
                onChange={(e) => setWorkRemainingVal(e.target.value)}
                placeholder="e.g. Curing process and inspection remaining"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </FormField>

            <FormField label="Identified Site Issues or Blockers (Optional)">
              <input
                type="text"
                value={issuesVal}
                onChange={(e) => setIssuesVal(e.target.value)}
                placeholder="e.g. Inclement weather or minor inspection delay"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </FormField>

            <FormField label="Update Date">
              <input
                type="date"
                value={updateDateVal}
                onChange={(e) => setUpdateDateVal(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </FormField>
          </div>
        </CreateEditModal>
      )}

      {/* MODAL 2: Report Blocker */}
      {isBlockModalOpen && activeTask && (
        <CreateEditModal
          isOpen={isBlockModalOpen}
          onClose={() => setIsBlockModalOpen(false)}
          title={`Report Blocker: ${activeTask.taskName}`}
          subtitle="Flag critical roadblocks preventing site team from executing this task."
          onSubmit={handleSubmitBlocked}
          submitLabel="Flag Task as Blocked"
          submitVariant="danger"
          loading={submitting}
        >
          <div className="space-y-4">
            <div className="p-3 bg-rose-50 dark:bg-rose-950/40 rounded-xl border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200">
              <p className="font-semibold flex items-center gap-1.5 mb-1">
                <AlertCircle className="w-4 h-4 text-rose-600" />
                Project Manager Notification
              </p>
              Flagging this task will mark its status as BLOCKED and notify the Project Manager immediately.
            </div>

            <FormField label="Blocker Reason / Issue Details" required>
              <textarea
                value={issuesVal}
                onChange={(e) => setIssuesVal(e.target.value)}
                placeholder="Provide detailed explanation of the obstacle (e.g., equipment breakdown, delayed material delivery, severe weather)..."
                rows={4}
                required
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </FormField>

            <FormField label="Proposed Action or Requirement">
              <input
                type="text"
                value={workRemainingVal}
                onChange={(e) => setWorkRemainingVal(e.target.value)}
                placeholder="e.g. Urgent delivery of 40mm rebar needed"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </FormField>
          </div>
        </CreateEditModal>
      )}

      {/* MODAL 3: Submit for PM Review */}
      {isSubmitReviewModalOpen && activeTask && (
        <CreateEditModal
          isOpen={isSubmitReviewModalOpen}
          onClose={() => setIsSubmitReviewModalOpen(false)}
          title={`Submit for PM Review: ${activeTask.taskName}`}
          subtitle="Confirm completion of on-site works and submit for Project Manager inspection."
          onSubmit={handleSubmitForReview}
          submitLabel="Submit for Review"
          submitVariant="primary"
          loading={submitting}
        >
          <div className="space-y-4">
            <div className="p-3 bg-purple-50 dark:bg-purple-950/40 rounded-xl border border-purple-200 dark:border-purple-800 text-xs text-purple-800 dark:text-purple-200">
              <p className="font-semibold flex items-center gap-1.5 mb-1">
                <Send className="w-4 h-4 text-purple-600" />
                Completion Verification
              </p>
              Submitting will set progress to 100% and notify the Project Manager to review and approve the task.
            </div>

            <FormField label="Completion Summary & Handover Notes" required>
              <textarea
                value={notesVal}
                onChange={(e) => setNotesVal(e.target.value)}
                placeholder="State verified quality metrics, inspection records, and final handover notes..."
                rows={4}
                required
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </FormField>
          </div>
        </CreateEditModal>
      )}

      {/* Task Details Drawer */}
      <DetailDrawer
        isOpen={isDetailDrawerOpen}
        onClose={() => setIsDetailDrawerOpen(false)}
        title={activeTask ? activeTask.taskName : "Task Details"}
        subtitle={activeTask?.project?.projectName || "Assigned Task Details"}
        width="max-w-2xl"
      >
        {activeTask && (
          <div className="space-y-6">
            {/* Status & Priority Overview */}
            <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700">
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400 block mb-1">Current Status</span>
                <StatusBadge status={activeTask.status} type="task" />
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400 block mb-1">Priority</span>
                <StatusBadge status={activeTask.priority} type="priority" />
              </div>
              <div className="text-right">
                <span className="text-xs text-slate-500 dark:text-slate-400 block mb-1">Progress</span>
                <span className="font-bold text-lg text-blue-600 dark:text-blue-400">
                  {activeTask.progressPercent || 0}%
                </span>
              </div>
            </div>

            {/* General Specs */}
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div className="p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
                <span className="text-slate-500 dark:text-slate-400 block">Project</span>
                <span className="font-semibold text-slate-900 dark:text-white mt-1 block">
                  {activeTask.project?.projectName || "Assigned Project"}
                </span>
              </div>
              <div className="p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
                <span className="text-slate-500 dark:text-slate-400 block">Scheduled Activity</span>
                <span className="font-semibold text-slate-900 dark:text-white mt-1 block">
                  {activeTask.scheduleActivity?.activityName || "General Construction"}
                </span>
              </div>
              <div className="p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
                <span className="text-slate-500 dark:text-slate-400 block">Start Date</span>
                <span className="font-semibold text-slate-900 dark:text-white mt-1 block">
                  {activeTask.startDate ? new Date(activeTask.startDate).toLocaleDateString() : "Not specified"}
                </span>
              </div>
              <div className="p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
                <span className="text-slate-500 dark:text-slate-400 block">Target Completion Date</span>
                <span className="font-semibold text-slate-900 dark:text-white mt-1 block">
                  {activeTask.endDate ? new Date(activeTask.endDate).toLocaleDateString() : "Not specified"}
                </span>
              </div>
            </div>

            {/* Description */}
            {activeTask.taskDescription && (
              <div className="p-4 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
                <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
                  Task Scope & Instructions
                </h4>
                <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                  {activeTask.taskDescription}
                </p>
              </div>
            )}

            {/* PM Feedback / Review Notes */}
            {activeTask.reviewNotes && (
              <div className="p-4 bg-purple-50 dark:bg-purple-950/40 rounded-xl border border-purple-200 dark:border-purple-800">
                <h4 className="text-xs font-semibold text-purple-800 dark:text-purple-300 uppercase tracking-wider mb-1">
                  Project Manager Review Feedback
                </h4>
                <p className="text-sm text-purple-900 dark:text-purple-200">
                  {activeTask.reviewNotes}
                </p>
              </div>
            )}

            {/* Progress Update History / Audit Trail */}
            <div className="space-y-3">
              <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <History className="w-4 h-4" />
                Progress Update History
              </h4>

              {historyLoading ? (
                <div className="py-6 text-center text-xs text-slate-500">Loading history records...</div>
              ) : taskHistory.length === 0 ? (
                <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-lg border border-slate-200 dark:border-slate-700 text-center text-xs text-slate-500">
                  No progress history logs recorded yet.
                </div>
              ) : (
                <div className="space-y-2">
                  {taskHistory.map((item, idx) => (
                    <div
                      key={item.id || idx}
                      className="p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 text-xs space-y-1"
                    >
                      <div className="flex justify-between items-center">
                        <span className="font-semibold text-blue-600 dark:text-blue-400">
                          {item.progressPercent}% Achieved
                        </span>
                        <span className="text-slate-400">
                          {item.createdAt ? new Date(item.createdAt).toLocaleString() : ""}
                        </span>
                      </div>
                      {item.completionNotes && (
                        <p className="text-slate-700 dark:text-slate-300">{item.completionNotes}</p>
                      )}
                      {item.issues && (
                        <p className="text-rose-600 dark:text-rose-400 font-medium">Issue: {item.issues}</p>
                      )}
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
