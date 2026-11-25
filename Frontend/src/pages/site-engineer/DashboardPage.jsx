import React, { useState, useEffect, useMemo } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  HardHat,
  ListChecks,
  CheckCircle2,
  AlertTriangle,
  Package,
  FileText,
  Clock,
  Eye,
  Send,
  Calendar,
  ClipboardList,
  AlertCircle,
  ExternalLink,
  ArrowRight,
  Wrench,
  RefreshCw,
  Check,
  X,
  Filter,
} from "lucide-react";
import {
  PageHeader,
  StatisticsCard,
  StatusBadge,
  CreateEditModal,
  DetailDrawer,
  FormField,
} from "../../components/common/index.js";
import { siteEngineerService } from "../../services/site-engineer/siteEngineerService.js";

export default function SEDashboardPage() {
  const navigate = useNavigate();

  // Primary Data State
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Task Filter Tab: "ALL" | "PRIORITY" | "OVERDUE"
  const [taskFilter, setTaskFilter] = useState("ALL");

  // Activity & Requisition Feed Tab: "activities" | "materials"
  const [feedTab, setFeedTab] = useState("activities");

  // Interactive Modals & Drawers
  const [updateTaskModal, setUpdateTaskModal] = useState({
    isOpen: false,
    task: null,
    progressPercent: 0,
    status: "IN_PROGRESS",
    notes: "",
    issues: "",
  });
  const [submittingTaskUpdate, setSubmittingTaskUpdate] = useState(false);

  const [selectedTask, setSelectedTask] = useState(null);
  const [selectedActivity, setSelectedActivity] = useState(null);
  const [selectedRequest, setSelectedRequest] = useState(null);

  // Notification Toast
  const [feedback, setFeedback] = useState(null);

  const showFeedback = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  const fetchDashboardData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await siteEngineerService.getDashboardOverview();
      if (res && res.success) {
        setData(res.data);
      } else {
        setError(res?.error || "Failed to load site operations data.");
      }
    } catch {
      setError("Failed to communicate with site operations service.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  // Operational KPI Metrics
  const metrics = useMemo(() => {
    const s = data?.summaryMetrics || {};
    const tasks = data?.allTasks || data?.activeTasks || [];
    const activeCount =
      s.activeTasks ??
      s.activeTasksCount ??
      tasks.filter((t) => t.status === "IN_PROGRESS" || t.status === "PENDING").length;
    const completedCount =
      s.completedTasks ?? s.completedTasksCount ?? tasks.filter((t) => t.status === "COMPLETED").length;
    const overdueCount =
      s.overdueTasks ??
      s.overdueTasksCount ??
      tasks.filter((t) => (t.dueDate && new Date(t.dueDate) < new Date() && t.status !== "COMPLETED") || t.status === "BLOCKED").length;
    const pendingMatCount =
      s.pendingMaterialRequests ?? s.pendingRequestsCount ?? (data?.materialRequests || []).filter((r) => r.status === "PENDING").length;

    return {
      assignedProjects: s.assignedProjects ?? (data?.assignedProjects || []).length,
      activeTasks: activeCount,
      completedTasks: completedCount,
      overdueTasks: overdueCount,
      pendingRequests: pendingMatCount,
    };
  }, [data]);

  // Tasks Filtered for Daily Execution Focus
  const filteredTasks = useMemo(() => {
    const all = data?.activeTasks || (data?.allTasks || []).filter((t) => t.status !== "COMPLETED");
    const now = new Date();

    if (taskFilter === "OVERDUE") {
      return all.filter((t) => (t.dueDate && new Date(t.dueDate) < now) || t.status === "BLOCKED");
    }
    if (taskFilter === "PRIORITY") {
      return all.filter((t) => t.priority === "URGENT" || t.priority === "HIGH");
    }
    return all;
  }, [data, taskFilter]);

  // Site Alerts & Feedback
  const siteAlerts = useMemo(() => {
    const list = [];
    const now = new Date();

    // 1. Overdue or Blocked Tasks
    (data?.allTasks || data?.activeTasks || []).forEach((t) => {
      const isPastDue = t.dueDate && new Date(t.dueDate) < now && t.status !== "COMPLETED";
      if (t.status === "BLOCKED") {
        list.push({
          id: `task-blocked-${t.id}`,
          title: `Task Blocked: "${t.taskName}"`,
          project: t.project?.projectName || "Construction Project",
          type: "BLOCKED",
          badgeType: "BLOCKED",
          message: t.issues || "Encountered a site blocker requiring technical resolution.",
          actionText: "Update Status",
          onAction: () => {
            setUpdateTaskModal({
              isOpen: true,
              task: t,
              progressPercent: t.progressPercent || 0,
              status: t.status,
              notes: t.completionNotes || "",
              issues: t.issues || "",
            });
          },
        });
      } else if (isPastDue) {
        list.push({
          id: `task-overdue-${t.id}`,
          title: `Overdue Task: "${t.taskName}"`,
          project: t.project?.projectName || "Construction Project",
          type: "OVERDUE",
          badgeType: "OVERDUE",
          message: `Due on ${String(t.dueDate).split("T")[0]}. Requires immediate field progress.`,
          actionText: "Log Progress",
          onAction: () => {
            setUpdateTaskModal({
              isOpen: true,
              task: t,
              progressPercent: t.progressPercent || 0,
              status: t.status,
              notes: t.completionNotes || "",
              issues: t.issues || "",
            });
          },
        });
      }
    });

    // 2. Material Requests Needing Attention
    (data?.materialRequests || data?.recentMaterialRequests || []).forEach((r) => {
      if (r.status === "CHANGES_REQUESTED" || r.status === "REJECTED") {
        list.push({
          id: `mat-alert-${r.id}`,
          title: `Requisition #${r.requestNumber || r.id?.substring(0, 8)} ${r.status === "REJECTED" ? "Rejected" : "Needs Revision"}`,
          project: r.project?.projectName || "Construction Project",
          type: r.status,
          badgeType: r.status,
          message: r.reviewNotes || "PM provided feedback requiring modification.",
          actionText: "View Request",
          onAction: () => setSelectedRequest(r),
        });
      }
    });

    return list;
  }, [data]);

  // Handle Save Task Progress
  const handleSaveTaskProgress = async () => {
    const { task, progressPercent, status, notes, issues } = updateTaskModal;
    if (!task) return;

    const pct = parseInt(progressPercent, 10);
    if (isNaN(pct) || pct < 0 || pct > 100) {
      showFeedback("error", "Progress percentage must be between 0 and 100.");
      return;
    }

    setSubmittingTaskUpdate(true);
    try {
      const res = await siteEngineerService.updateTaskProgress(task.id, {
        progressPercent: pct,
        status: pct === 100 && status === "IN_PROGRESS" ? "UNDER_REVIEW" : status,
        notes: notes.trim() || undefined,
        issues: issues.trim() || undefined,
      });

      if (res && res.success) {
        showFeedback("success", "Task progress updated successfully.");
        setUpdateTaskModal({
          isOpen: false,
          task: null,
          progressPercent: 0,
          status: "IN_PROGRESS",
          notes: "",
          issues: "",
        });
        await fetchDashboardData();
      } else {
        showFeedback("error", res?.error || "Failed to update task progress.");
      }
    } catch {
      showFeedback("error", "An error occurred while updating task.");
    } finally {
      setSubmittingTaskUpdate(false);
    }
  };

  // Submit Task for PM Sign-off
  const handleSubmitTaskForSignoff = async (task) => {
    try {
      const res = await siteEngineerService.updateTaskProgress(task.id, {
        progressPercent: task.progressPercent || 100,
        status: "UNDER_REVIEW",
        notes: "Work completed at site and submitted for Project Manager verification.",
      });

      if (res && res.success) {
        showFeedback("success", "Task submitted to Project Manager for formal sign-off.");
        await fetchDashboardData();
      } else {
        showFeedback("error", res?.error || "Failed to submit task for sign-off.");
      }
    } catch {
      showFeedback("error", "An error occurred while submitting task.");
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Header */}
      <PageHeader
        title="Site Engineer Operations"
        subtitle="Daily site execution, active tasks, and field requisitions under your engineering supervision"
        badge={
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-cyan-400 border border-blue-200 dark:border-blue-900/60 font-bold">
            Field Operations
          </span>
        }
        actions={
          <button
            onClick={fetchDashboardData}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh Operations</span>
          </button>
        }
      />

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-bold flex items-center justify-between ${
            feedback.type === "success"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800"
              : "bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-800"
          }`}
        >
          <span>{feedback.message}</span>
          <button onClick={() => setFeedback(null)} className="text-xs underline ml-3">
            Dismiss
          </button>
        </div>
      )}

      {/* 4 Core Operational KPI Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatisticsCard
          title="Active Tasks"
          value={metrics.activeTasks}
          subtitle="In progress & assigned"
          icon={ListChecks}
          color="blue"
          onClick={() => navigate("/site-engineer/tasks")}
        />
        <StatisticsCard
          title="Overdue / Blocked"
          value={metrics.overdueTasks}
          subtitle="Needs immediate action"
          icon={AlertTriangle}
          color={metrics.overdueTasks > 0 ? "rose" : "slate"}
          onClick={() => {
            setTaskFilter("OVERDUE");
          }}
        />
        <StatisticsCard
          title="Material Requests"
          value={metrics.pendingRequests}
          subtitle="Awaiting PM review"
          icon={Package}
          color={metrics.pendingRequests > 0 ? "amber" : "slate"}
          onClick={() => navigate("/site-engineer/material-requests")}
        />
        <StatisticsCard
          title="Assigned Projects"
          value={metrics.assignedProjects}
          subtitle="Active project sites"
          icon={HardHat}
          color="emerald"
          onClick={() => navigate("/site-engineer/projects")}
        />
      </div>

      {/* Quick Actions Toolbar */}
      <div className="bg-white dark:bg-slate-800/90 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 p-4 shadow-xs">
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Field Execution Shortcuts
          </span>
          <span className="text-[11px] text-slate-400">Direct site workflows</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Link
            to="/site-engineer/daily-activities"
            className="group flex flex-col p-3 rounded-xl border border-blue-100 dark:border-blue-900/40 bg-blue-50/50 dark:bg-blue-950/30 hover:bg-blue-100/60 dark:hover:bg-blue-900/40 transition-colors"
          >
            <div className="flex items-center justify-between mb-1.5">
              <div className="p-2 rounded-lg bg-blue-600 text-white shadow-xs">
                <ClipboardList className="w-4 h-4" />
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-blue-500 opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
            <span className="font-bold text-xs text-slate-900 dark:text-white">
              Log Daily Activity
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Labor, machinery & work done
            </span>
          </Link>

          <Link
            to="/site-engineer/material-requests"
            className="group flex flex-col p-3 rounded-xl border border-amber-100 dark:border-amber-900/40 bg-amber-50/50 dark:bg-amber-950/30 hover:bg-amber-100/60 dark:hover:bg-amber-900/40 transition-colors"
          >
            <div className="flex items-center justify-between mb-1.5">
              <div className="p-2 rounded-lg bg-amber-600 text-white shadow-xs">
                <Package className="w-4 h-4" />
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-amber-500 opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
            <span className="font-bold text-xs text-slate-900 dark:text-white">
              Request Materials
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Submit site requisition
            </span>
          </Link>

          <Link
            to="/site-engineer/progress-reports"
            className="group flex flex-col p-3 rounded-xl border border-purple-100 dark:border-purple-900/40 bg-purple-50/50 dark:bg-purple-950/30 hover:bg-purple-100/60 dark:hover:bg-purple-900/40 transition-colors"
          >
            <div className="flex items-center justify-between mb-1.5">
              <div className="p-2 rounded-lg bg-purple-600 text-white shadow-xs">
                <FileText className="w-4 h-4" />
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-purple-500 opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
            <span className="font-bold text-xs text-slate-900 dark:text-white">
              Submit Progress Report
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              File periodic field report
            </span>
          </Link>

          <Link
            to="/site-engineer/equipment"
            className="group flex flex-col p-3 rounded-xl border border-emerald-100 dark:border-emerald-900/40 bg-emerald-50/50 dark:bg-emerald-950/30 hover:bg-emerald-100/60 dark:hover:bg-emerald-900/40 transition-colors"
          >
            <div className="flex items-center justify-between mb-1.5">
              <div className="p-2 rounded-lg bg-emerald-600 text-white shadow-xs">
                <Wrench className="w-4 h-4" />
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-emerald-500 opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
            <span className="font-bold text-xs text-slate-900 dark:text-white">
              Equipment & Plant
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Log hours, fuel & breakdowns
            </span>
          </Link>
        </div>
      </div>

      {/* Main Operations Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Today's Assigned Tasks (lg:col-span-7) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white dark:bg-slate-800/90 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 shadow-xs overflow-hidden">
            {/* Header with Filter Pills */}
            <div className="p-4 sm:p-5 border-b border-slate-200/70 dark:border-slate-700/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-extrabold text-base text-slate-900 dark:text-white flex items-center gap-2">
                  <span>Assigned Field Tasks</span>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-cyan-300 font-bold">
                    {filteredTasks.length}
                  </span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Tasks scheduled for site execution under your supervision
                </p>
              </div>

              {/* Filter Tabs */}
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-xl">
                <button
                  onClick={() => setTaskFilter("ALL")}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                    taskFilter === "ALL"
                      ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                  }`}
                >
                  All ({metrics.activeTasks})
                </button>
                <button
                  onClick={() => setTaskFilter("PRIORITY")}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                    taskFilter === "PRIORITY"
                      ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                  }`}
                >
                  High Priority
                </button>
                <button
                  onClick={() => setTaskFilter("OVERDUE")}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                    taskFilter === "OVERDUE"
                      ? "bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 shadow-xs"
                      : "text-slate-600 dark:text-slate-400 hover:text-rose-600"
                  }`}
                >
                  Overdue / Blocked ({metrics.overdueTasks})
                </button>
              </div>
            </div>

            {/* Task Cards List */}
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredTasks.length === 0 ? (
                <div className="p-8 text-center">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto mb-3">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                    No matching tasks found
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                    {taskFilter === "OVERDUE"
                      ? "All your assigned tasks are on track and within their target due dates!"
                      : "No active tasks in this category. Check the tasks page for complete assignments."}
                  </p>
                </div>
              ) : (
                filteredTasks.slice(0, 6).map((task) => {
                  const isOverdue =
                    task.dueDate &&
                    new Date(task.dueDate) < new Date() &&
                    task.status !== "COMPLETED";
                  const pct = task.progressPercent ?? 0;

                  return (
                    <div
                      key={task.id}
                      className="p-4 sm:p-5 hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-[11px] font-bold text-blue-600 dark:text-cyan-400">
                              {task.wbsCode || task.id?.substring(0, 8).toUpperCase()}
                            </span>
                            <span className="font-bold text-sm text-slate-900 dark:text-white">
                              {task.taskName}
                            </span>
                            {isOverdue && (
                              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400 border border-rose-200 dark:border-rose-900/60">
                                Overdue
                              </span>
                            )}
                          </div>
                          <span className="text-xs text-slate-500 dark:text-slate-400 block mt-0.5">
                            {task.project?.projectName || "Construction Project"}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <StatusBadge status={task.priority} size="sm" />
                          <StatusBadge status={task.status} size="sm" />
                        </div>
                      </div>

                      {/* Progress Bar & Details */}
                      <div className="space-y-1.5 my-3">
                        <div className="flex justify-between text-xs font-semibold text-slate-600 dark:text-slate-400">
                          <span>Target: {task.dueDate ? String(task.dueDate).split("T")[0] : "—"}</span>
                          <span className="font-mono font-bold text-slate-900 dark:text-white">
                            {pct}% Progress
                          </span>
                        </div>
                        <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              pct >= 100
                                ? "bg-emerald-500"
                                : pct >= 50
                                ? "bg-blue-600"
                                : isOverdue
                                ? "bg-rose-500"
                                : "bg-amber-500"
                            }`}
                            style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                          />
                        </div>
                      </div>

                      {/* Task Action Bar */}
                      <div className="flex items-center justify-between pt-1">
                        <button
                          onClick={() => setSelectedTask(task)}
                          className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View Specs</span>
                        </button>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={() =>
                              setUpdateTaskModal({
                                isOpen: true,
                                task,
                                progressPercent: task.progressPercent || 0,
                                status: task.status || "IN_PROGRESS",
                                notes: task.completionNotes || "",
                                issues: task.issues || "",
                              })
                            }
                            className="px-3 py-1.5 rounded-lg text-xs font-bold text-blue-600 dark:text-cyan-400 border border-blue-200 dark:border-blue-900/60 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
                          >
                            Update Progress
                          </button>
                          {task.status === "IN_PROGRESS" && (
                            <button
                              onClick={() => handleSubmitTaskForSignoff(task)}
                              className="px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-colors shadow-xs"
                            >
                              Ready for Sign-off
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Card Footer Link */}
            <div className="p-3.5 bg-slate-50/80 dark:bg-slate-900/50 border-t border-slate-200/70 dark:border-slate-700/70 text-center">
              <Link
                to="/site-engineer/tasks"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-cyan-400 hover:underline"
              >
                <span>View all assigned tasks in Task Manager</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>

        {/* Right Column: Site Alerts & Field Activity Feed (lg:col-span-5) */}
        <div className="lg:col-span-5 space-y-6">
          {/* 1. Important Site Alerts */}
          <div className="bg-white dark:bg-slate-800/90 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 p-5 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-500" />
                <span>Site Alerts & Feedback</span>
              </h3>
              {siteAlerts.length > 0 && (
                <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
                  {siteAlerts.length} Action Required
                </span>
              )}
            </div>

            {siteAlerts.length === 0 ? (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200/70 dark:border-slate-800 text-center">
                <Check className="w-5 h-5 text-emerald-500 mx-auto mb-1.5" />
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Site conditions optimal
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  No overdue tasks or rejected requisitions.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {siteAlerts.slice(0, 4).map((alert) => (
                  <div
                    key={alert.id}
                    className="p-3 rounded-xl border border-amber-200/80 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/20 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-bold text-xs text-slate-900 dark:text-white">
                        {alert.title}
                      </span>
                      <StatusBadge status={alert.badgeType} size="sm" />
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
                      {alert.message}
                    </p>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[10px] text-slate-400 font-medium">
                        {alert.project}
                      </span>
                      <button
                        onClick={alert.onAction}
                        className="text-xs font-bold text-blue-600 dark:text-cyan-400 hover:underline inline-flex items-center gap-1"
                      >
                        <span>{alert.actionText}</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 2. Recent Field Updates & Requisition Tracking */}
          <div className="bg-white dark:bg-slate-800/90 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 shadow-xs overflow-hidden">
            {/* Header Tabs */}
            <div className="p-4 border-b border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between">
              <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">
                Recent Site Updates
              </h3>
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg">
                <button
                  onClick={() => setFeedTab("activities")}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-bold transition-all ${
                    feedTab === "activities"
                      ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  Daily Logs
                </button>
                <button
                  onClick={() => setFeedTab("materials")}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-bold transition-all ${
                    feedTab === "materials"
                      ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  Materials
                </button>
              </div>
            </div>

            {/* List Content */}
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {feedTab === "activities" ? (
                (data?.recentActivities || []).length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    No daily site activities logged recently.
                  </div>
                ) : (
                  (data?.recentActivities || []).slice(0, 4).map((act) => (
                    <div
                      key={act.id}
                      className="p-3.5 hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-xs text-slate-900 dark:text-white truncate">
                          {act.task?.taskName || act.workCompleted?.substring(0, 35) || "Field Activity"}
                        </div>
                        <span className="text-[11px] text-slate-400 block mt-0.5">
                          {act.project?.projectName || "Construction Project"} •{" "}
                          {act.activityDate ? String(act.activityDate).split("T")[0] : "Recent"}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <StatusBadge status={act.status || "SUBMITTED"} size="sm" />
                        <button
                          onClick={() => setSelectedActivity(act)}
                          className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                          title="Inspect Activity"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )
              ) : (
                (data?.materialRequests || data?.recentMaterialRequests || []).length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    No material requests on record.
                  </div>
                ) : (
                  (data?.materialRequests || data?.recentMaterialRequests || []).slice(0, 4).map((req) => (
                    <div
                      key={req.id}
                      className="p-3.5 hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-xs text-slate-900 dark:text-white truncate">
                          #{req.requestNumber || req.id?.substring(0, 8)} •{" "}
                          {req.items?.[0]?.itemName || req.requestedMaterials || "Materials"}
                        </div>
                        <span className="text-[11px] text-slate-400 block mt-0.5">
                          {req.project?.projectName || "Construction Project"} •{" "}
                          {req.items?.[0] ? `${req.items[0].quantity} ${req.items[0].unit || "PCS"}` : "1 Batch"}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <StatusBadge status={req.status} size="sm" />
                        <button
                          onClick={() => setSelectedRequest(req)}
                          className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                          title="View Requisition"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )
              )}
            </div>

            {/* Footer Navigation */}
            <div className="p-3 bg-slate-50/80 dark:bg-slate-900/50 border-t border-slate-200/70 dark:border-slate-700/70 text-center">
              <Link
                to={feedTab === "activities" ? "/site-engineer/daily-activities" : "/site-engineer/material-requests"}
                className="text-xs font-bold text-blue-600 dark:text-cyan-400 hover:underline"
              >
                {feedTab === "activities" ? "Open Daily Activities Ledger →" : "Open Material Requisitions →"}
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Update Task Progress Modal */}
      <CreateEditModal
        isOpen={updateTaskModal.isOpen}
        onClose={() => setUpdateTaskModal((prev) => ({ ...prev, isOpen: false }))}
        title="Update Task Progress"
        subtitle={`Updating "${updateTaskModal.task?.taskName}"`}
        submitLabel="Save Progress"
        submitting={submittingTaskUpdate}
        onSubmit={handleSaveTaskProgress}
      >
        <div className="space-y-4">
          <FormField label="Current Progress Percentage (%)" required>
            <div className="space-y-1.5">
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={updateTaskModal.progressPercent}
                  onChange={(e) =>
                    setUpdateTaskModal((prev) => ({
                      ...prev,
                      progressPercent: parseInt(e.target.value, 10),
                    }))
                  }
                  className="flex-1 accent-blue-600"
                />
                <span className="font-mono text-sm font-black text-blue-600 dark:text-cyan-400 w-12 text-right">
                  {updateTaskModal.progressPercent}%
                </span>
              </div>
            </div>
          </FormField>

          <FormField label="Execution Status" required>
            <select
              value={updateTaskModal.status}
              onChange={(e) =>
                setUpdateTaskModal((prev) => ({ ...prev, status: e.target.value }))
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
            >
              <option value="IN_PROGRESS">IN_PROGRESS</option>
              <option value="UNDER_REVIEW">UNDER_REVIEW (Ready for PM Sign-off)</option>
              <option value="BLOCKED">BLOCKED (Encountered Site Blocker)</option>
            </select>
          </FormField>

          <FormField label="Work Completed Description">
            <textarea
              rows={3}
              value={updateTaskModal.notes}
              onChange={(e) =>
                setUpdateTaskModal((prev) => ({ ...prev, notes: e.target.value }))
              }
              placeholder="Detail construction work executed on site today..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>

          <FormField label="Site Issues or Delay Impediments (If Any)">
            <textarea
              rows={2}
              value={updateTaskModal.issues}
              onChange={(e) =>
                setUpdateTaskModal((prev) => ({ ...prev, issues: e.target.value }))
              }
              placeholder="Note any engineering bottlenecks, material delays, or weather disruptions..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>
        </div>
      </CreateEditModal>

      {/* Task Details Drawer */}
      <DetailDrawer
        isOpen={Boolean(selectedTask)}
        onClose={() => setSelectedTask(null)}
        title={selectedTask?.taskName || "Task Specifications"}
        subtitle={`WBS Code: ${selectedTask?.wbsCode || selectedTask?.id?.substring(0, 8)}`}
        badge={<StatusBadge status={selectedTask?.status} />}
        actions={
          <button
            onClick={() => {
              const t = selectedTask;
              setSelectedTask(null);
              setUpdateTaskModal({
                isOpen: true,
                task: t,
                progressPercent: t.progressPercent || 0,
                status: t.status || "IN_PROGRESS",
                notes: t.completionNotes || "",
                issues: t.issues || "",
              });
            }}
            className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-colors shadow-xs"
          >
            Update Progress
          </button>
        }
      >
        {selectedTask && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
              <div>
                <span className="text-[11px] text-slate-400 block">Project Site</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {selectedTask.project?.projectName || "—"}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Target Due Date</span>
                <span className="text-xs text-slate-700 dark:text-slate-300">
                  {selectedTask.dueDate ? String(selectedTask.dueDate).split("T")[0] : "—"}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Current Progress</span>
                <span className="font-mono font-bold text-blue-600 dark:text-cyan-400">
                  {selectedTask.progressPercent ?? 0}%
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Priority Level</span>
                <StatusBadge status={selectedTask.priority} size="sm" />
              </div>
            </div>

            {selectedTask.instructions && (
              <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900/50">
                <h5 className="font-bold text-blue-900 dark:text-blue-300 text-xs mb-1">
                  Project Manager Instructions
                </h5>
                <p className="text-blue-800 dark:text-blue-300 text-xs leading-relaxed">
                  {selectedTask.instructions}
                </p>
              </div>
            )}
          </div>
        )}
      </DetailDrawer>

      {/* Activity Details Drawer */}
      <DetailDrawer
        isOpen={Boolean(selectedActivity)}
        onClose={() => setSelectedActivity(null)}
        title={selectedActivity?.task?.taskName || "Site Activity Log"}
        subtitle={`Date: ${selectedActivity?.activityDate ? String(selectedActivity.activityDate).split("T")[0] : "—"}`}
        badge={<StatusBadge status={selectedActivity?.status || "SUBMITTED"} />}
      >
        {selectedActivity && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
              <div>
                <span className="text-[11px] text-slate-400 block">Project</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {selectedActivity.project?.projectName || "—"}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Labor Count</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  {selectedActivity.laborCount ?? "—"} Workers
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Weather Conditions</span>
                <span className="text-xs text-slate-700 dark:text-slate-300">
                  {selectedActivity.weatherConditions || "Clear"}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Progress Achieved</span>
                <span className="font-mono font-bold text-blue-600 dark:text-cyan-400">
                  {selectedActivity.progressAchieved ?? 0}%
                </span>
              </div>
            </div>

            <div>
              <h5 className="font-bold text-slate-900 dark:text-white text-xs mb-1">
                Work Completed
              </h5>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed whitespace-pre-wrap">
                {selectedActivity.workCompleted || "Field execution completed as scheduled."}
              </p>
            </div>
          </div>
        )}
      </DetailDrawer>

      {/* Material Request Details Drawer */}
      <DetailDrawer
        isOpen={Boolean(selectedRequest)}
        onClose={() => setSelectedRequest(null)}
        title={`Requisition #${selectedRequest?.requestNumber || selectedRequest?.id?.substring(0, 8)}`}
        subtitle={`Project: ${selectedRequest?.project?.projectName || "Construction Project"}`}
        badge={<StatusBadge status={selectedRequest?.status} />}
      >
        {selectedRequest && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
              <span className="text-[11px] text-slate-400 block mb-1">Requested Items</span>
              <ul className="space-y-1.5">
                {(selectedRequest.items || []).map((it, idx) => (
                  <li key={idx} className="flex justify-between text-xs font-semibold">
                    <span className="text-slate-900 dark:text-white">
                      {it.itemName || it.materialName || "Material Item"}
                    </span>
                    <span className="font-mono text-blue-600 dark:text-cyan-400">
                      {it.quantity} {it.unit || "PCS"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {selectedRequest.reviewNotes && (
              <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-900/50">
                <span className="text-[11px] font-bold text-amber-800 dark:text-amber-300 block mb-1">
                  PM Review Feedback
                </span>
                <p className="text-xs text-amber-900 dark:text-amber-200">
                  {selectedRequest.reviewNotes}
                </p>
              </div>
            )}
          </div>
        )}
      </DetailDrawer>
    </div>
  );
}
