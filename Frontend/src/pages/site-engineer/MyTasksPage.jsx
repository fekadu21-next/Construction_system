import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  CheckSquare,
  Clock,
  AlertTriangle,
  Building2,
  Target,
  SlidersHorizontal,
  X,
  Search,
  CheckCircle2,
  Play,
  AlertCircle,
  Send,
  Paperclip,
  ChevronDown,
  ChevronRight,
  Layers,
  FileText,
  Image as ImageIcon,
  Eye,
  Calendar,
  Filter,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  History,
  Trash2,
  Upload,
  MessageSquare,
  Check,
  ArrowLeft,
  RefreshCw,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { siteEngineerService } from "../../services/site-engineer/siteEngineerService.js";

export const TASK_PRIORITY_BADGES = {
  URGENT: "bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300 border-rose-300 dark:border-rose-800",
  HIGH: "bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300 border-amber-300 dark:border-amber-800",
  MEDIUM: "bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300 border-blue-300 dark:border-blue-800",
  LOW: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-300 dark:border-slate-700",
};

export const TASK_STATUS_CONFIG = {
  PENDING: {
    label: "Pending",
    badge: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-300 dark:border-slate-700",
    dot: "bg-slate-400",
  },
  IN_PROGRESS: {
    label: "In Progress",
    badge: "bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-cyan-300 border-blue-300 dark:border-blue-700",
    dot: "bg-blue-500 animate-pulse",
  },
  UNDER_REVIEW: {
    label: "Under Review",
    badge: "bg-purple-100 text-purple-700 dark:bg-purple-950/70 dark:text-purple-300 border-purple-300 dark:border-purple-700",
    dot: "bg-purple-500 animate-pulse",
  },
  COMPLETED: {
    label: "Completed",
    badge: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700",
    dot: "bg-emerald-500",
  },
  BLOCKED: {
    label: "Blocked",
    badge: "bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300 border-rose-300 dark:border-rose-800",
    dot: "bg-rose-500",
  },
};

export default function MyTasksPage() {
  const { isDark } = useTheme();

  // Tasks and Projects Data
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  // Filters & Controls
  const [filterProject, setFilterProject] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [filterPriority, setFilterPriority] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [groupBy, setGroupBy] = useState("NONE"); // "NONE" | "PROJECT" | "STATUS"
  const [collapsedGroups, setCollapsedGroups] = useState({});

  // Modals & Drawers
  const [activeTask, setActiveTask] = useState(null);
  const [isUpdateModalOpen, setIsUpdateModalOpen] = useState(false);
  const [isBlockModalOpen, setIsBlockModalOpen] = useState(false);
  const [isSubmitReviewModalOpen, setIsSubmitReviewModalOpen] = useState(false);
  const [isHistoryDrawerOpen, setIsHistoryDrawerOpen] = useState(false);
  const [selectedTaskHistory, setSelectedTaskHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Image Preview Lightbox
  const [previewImage, setPreviewImage] = useState(null);

  // Form State for Progress Update
  const [progressVal, setProgressVal] = useState(0);
  const [statusVal, setStatusVal] = useState("IN_PROGRESS");
  const [notesVal, setNotesVal] = useState("");
  const [issuesVal, setIssuesVal] = useState("");
  const [delayReasonVal, setDelayReasonVal] = useState("");
  const [attachmentFiles, setAttachmentFiles] = useState([]);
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
        setProjects(projRes.data.projects || []);
      }
      if (taskRes.success) {
        setTasks(taskRes.data.tasks || []);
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
        setTasks(taskRes.data.tasks || []);
        showToast("Task list updated with latest PM schedule records");
      }
    } finally {
      setRefreshing(false);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadInitialData();
  };

  // KPI Calculations
  const kpis = useMemo(() => {
    const total = tasks.length;
    const pending = tasks.filter((t) => t.status === "PENDING").length;
    const inProgress = tasks.filter((t) => t.status === "IN_PROGRESS").length;
    const underReview = tasks.filter((t) => t.status === "UNDER_REVIEW").length;
    const completed = tasks.filter((t) => t.status === "COMPLETED").length;
    const blocked = tasks.filter((t) => t.status === "BLOCKED").length;
    return { total, pending, inProgress, underReview, completed, blocked };
  }, [tasks]);

  // Open Update Progress Modal
  const handleOpenUpdateModal = (task) => {
    setActiveTask(task);
    setProgressVal(task.progressPercent || 0);
    setStatusVal(task.status === "PENDING" ? "IN_PROGRESS" : task.status === "COMPLETED" ? "UNDER_REVIEW" : task.status);
    setNotesVal(task.completionNotes || "");
    setIssuesVal(task.issues || "");
    setDelayReasonVal("");
    setAttachmentFiles([]);
    setIsUpdateModalOpen(true);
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
        showToast(`Started task: "${task.taskName}"`);
        await loadInitialData();
      } else {
        showToast(res.error || "Failed to start task", "error");
      }
    } catch (err) {
      showToast(err.message || "Error starting task", "error");
    }
  };

  // Open Report Blocked Modal
  const handleOpenBlockModal = (task) => {
    setActiveTask(task);
    setIssuesVal(task.issues || "");
    setDelayReasonVal("Material delivery delay / Site roadblock");
    setAttachmentFiles([]);
    setIsBlockModalOpen(true);
  };

  // Submit Blocked Report
  const handleSubmitBlocked = async (e) => {
    e.preventDefault();
    if (!activeTask) return;
    setSubmitting(true);
    try {
      const res = await siteEngineerService.updateTaskProgress(activeTask.id, {
        status: "BLOCKED",
        issues: issuesVal || "Site activity blocked",
        delayReason: delayReasonVal,
        attachments: attachmentFiles,
      });
      if (res.success) {
        showToast(`Task marked as BLOCKED and Project Manager notified.`, "warning");
        setIsBlockModalOpen(false);
        await loadInitialData();
      } else {
        showToast(res.error || "Failed to report blocked status", "error");
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Open Submit for PM Review Modal
  const handleOpenSubmitReviewModal = (task) => {
    setActiveTask(task);
    setProgressVal(100);
    setNotesVal(task.completionNotes || "All physical works completed and inspected per quality requirements.");
    setAttachmentFiles([]);
    setIsSubmitReviewModalOpen(true);
  };

  // Submit Completed Task for PM Review
  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!activeTask) return;
    setSubmitting(true);
    try {
      const res = await siteEngineerService.updateTaskProgress(activeTask.id, {
        status: "UNDER_REVIEW",
        submitForReview: true,
        progressPercent: 100,
        completionNotes: notesVal,
        attachments: attachmentFiles,
      });
      if (res.success) {
        showToast(`Task submitted for Project Manager completion review!`, "success");
        setIsSubmitReviewModalOpen(false);
        await loadInitialData();
      } else {
        showToast(res.error || "Failed to submit task for review", "error");
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Save Progress Update
  const handleSaveProgress = async (e) => {
    e.preventDefault();
    if (!activeTask) return;
    setSubmitting(true);
    try {
      const res = await siteEngineerService.updateTaskProgress(activeTask.id, {
        progressPercent: progressVal,
        status: statusVal,
        completionNotes: notesVal,
        issues: issuesVal,
        delayReason: delayReasonVal,
        attachments: attachmentFiles,
      });
      if (res.success) {
        showToast("Task progress and notes saved successfully.");
        setIsUpdateModalOpen(false);
        await loadInitialData();
      } else {
        showToast(res.error || "Failed to update task progress", "error");
      }
    } finally {
      setSubmitting(false);
    }
  };

  // View Task History
  const handleOpenHistoryDrawer = async (task) => {
    setActiveTask(task);
    setIsHistoryDrawerOpen(true);
    setHistoryLoading(true);
    try {
      const res = await siteEngineerService.getTaskProgressHistory(task.id);
      if (res.success) {
        setSelectedTaskHistory(res.data || []);
      } else {
        setSelectedTaskHistory([]);
      }
    } catch {
      setSelectedTaskHistory([]);
    } finally {
      setHistoryLoading(false);
    }
  };

  // File Upload Handler (Converts to Data URL for instant preview & storage)
  const handleFileUpload = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        const newAttachment = {
          id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          size: `${(file.size / 1024).toFixed(1)} KB`,
          type: file.type.startsWith("image/") ? "image" : "document",
          url: reader.result,
          uploadedAt: new Date().toISOString(),
        };
        setAttachmentFiles((prev) => [...prev, newAttachment]);
      };
      reader.readAsDataURL(file);
    });
  };

  const removeAttachment = (id) => {
    setAttachmentFiles((prev) => prev.filter((a) => a.id !== id));
  };

  // Grouping Logic
  const groupedTasks = useMemo(() => {
    if (groupBy === "PROJECT") {
      const groups = {};
      tasks.forEach((t) => {
        const pName = t.project?.projectName || "Unassigned Project";
        if (!groups[pName]) groups[pName] = [];
        groups[pName].push(t);
      });
      return groups;
    } else if (groupBy === "STATUS") {
      const groups = {
        "Pending (Not Started)": [],
        "In Progress": [],
        "Under Review (Awaiting PM)": [],
        "Completed (PM Verified)": [],
        "Blocked / Roadblock": [],
      };
      tasks.forEach((t) => {
        if (t.status === "PENDING") groups["Pending (Not Started)"].push(t);
        else if (t.status === "IN_PROGRESS") groups["In Progress"].push(t);
        else if (t.status === "UNDER_REVIEW") groups["Under Review (Awaiting PM)"].push(t);
        else if (t.status === "COMPLETED") groups["Completed (PM Verified)"].push(t);
        else if (t.status === "BLOCKED") groups["Blocked / Roadblock"].push(t);
        else groups["Pending (Not Started)"].push(t);
      });
      return groups;
    }
    return { "All Assigned Tasks": tasks };
  }, [tasks, groupBy]);

  const toggleGroupCollapse = (groupName) => {
    setCollapsedGroups((prev) => ({ ...prev, [groupName]: !prev[groupName] }));
  };

  const now = new Date();

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 animate-in fade-in slide-in-from-bottom-4 duration-300">
          <div
            className={`flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-2xl border text-xs font-bold ${
              toastMessage.type === "warning"
                ? "bg-amber-950 text-amber-200 border-amber-800"
                : toastMessage.type === "error"
                ? "bg-rose-950 text-rose-200 border-rose-800"
                : "bg-slate-900 text-white border-slate-700"
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                toastMessage.type === "warning"
                  ? "bg-amber-400"
                  : toastMessage.type === "error"
                  ? "bg-rose-400"
                  : "bg-emerald-400"
              }`}
            />
            <span>{toastMessage.msg}</span>
          </div>
        </div>
      )}

      {/* Header Banner */}
      <div
        className={`relative overflow-hidden rounded-3xl border p-6 sm:p-8 transition-all ${
          isDark
            ? "bg-[#0d1c33] border-slate-800 text-white shadow-xl"
            : "bg-white border-slate-200/90 text-slate-900 shadow-sm"
        }`}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-13 h-13 rounded-2xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-cyan-500 flex items-center justify-center text-white shadow-lg shadow-blue-500/30 shrink-0">
              <CheckSquare className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                  My Assigned Tasks
                </h1>
                <span className="text-xs font-black px-3 py-1 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-cyan-300 border border-blue-200 dark:border-blue-800">
                  {tasks.length} Assigned Tasks
                </span>
              </div>
              <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                Execute construction tasks planned by Project Managers, log site execution evidence, and submit for verification.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 transition-colors shadow-xs cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
              <span>{refreshing ? "Syncing..." : "Sync PM Tasks"}</span>
            </button>
            <Link
              to="/site-engineer/activities"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold uppercase tracking-wider shadow-md shadow-blue-500/20 transition-all hover:scale-[1.02]"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Record Daily Activity</span>
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <div
          className={`p-4 rounded-2xl border transition-all ${
            isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
          }`}
        >
          <div className="flex items-center justify-between text-slate-400 mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider">Total Tasks</span>
            <CheckSquare className="w-4 h-4 text-blue-500" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white">{kpis.total}</div>
          <div className="text-[10px] text-slate-400 font-semibold mt-0.5">Assigned to you</div>
        </div>

        <div
          className={`p-4 rounded-2xl border transition-all ${
            isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
          }`}
        >
          <div className="flex items-center justify-between text-slate-400 mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider">Pending</span>
            <Clock className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-black text-slate-700 dark:text-slate-300">{kpis.pending}</div>
          <div className="text-[10px] text-slate-400 font-semibold mt-0.5">Not started yet</div>
        </div>

        <div
          className={`p-4 rounded-2xl border transition-all ${
            isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
          }`}
        >
          <div className="flex items-center justify-between text-slate-400 mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider">In Progress</span>
            <Play className="w-4 h-4 text-cyan-500" />
          </div>
          <div className="text-2xl font-black text-blue-600 dark:text-cyan-400">{kpis.inProgress}</div>
          <div className="text-[10px] text-slate-400 font-semibold mt-0.5">Active on site</div>
        </div>

        <div
          className={`p-4 rounded-2xl border transition-all ${
            isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
          }`}
        >
          <div className="flex items-center justify-between text-slate-400 mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider">Under Review</span>
            <Sparkles className="w-4 h-4 text-purple-500" />
          </div>
          <div className="text-2xl font-black text-purple-600 dark:text-purple-400">{kpis.underReview}</div>
          <div className="text-[10px] text-slate-400 font-semibold mt-0.5">Awaiting PM approval</div>
        </div>

        <div
          className={`p-4 rounded-2xl border transition-all ${
            isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
          }`}
        >
          <div className="flex items-center justify-between text-slate-400 mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider">Completed</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400">{kpis.completed}</div>
          <div className="text-[10px] text-slate-400 font-semibold mt-0.5">PM approved & verified</div>
        </div>

        <div
          className={`p-4 rounded-2xl border transition-all ${
            isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
          }`}
        >
          <div className="flex items-center justify-between text-slate-400 mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider">Blocked</span>
            <AlertTriangle className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-2xl font-black text-rose-600 dark:text-rose-400">{kpis.blocked}</div>
          <div className="text-[10px] text-slate-400 font-semibold mt-0.5">Issues reported</div>
        </div>
      </div>

      {/* Filter & Control Bar */}
      <div
        className={`p-4 rounded-2xl border space-y-3.5 ${
          isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Status Filter Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto w-full lg:w-auto pb-1 lg:pb-0">
            {["ALL", "PENDING", "IN_PROGRESS", "UNDER_REVIEW", "COMPLETED", "BLOCKED"].map((status) => {
              const cfg = TASK_STATUS_CONFIG[status];
              const count =
                status === "ALL"
                  ? tasks.length
                  : status === "PENDING"
                  ? kpis.pending
                  : status === "IN_PROGRESS"
                  ? kpis.inProgress
                  : status === "UNDER_REVIEW"
                  ? kpis.underReview
                  : status === "COMPLETED"
                  ? kpis.completed
                  : kpis.blocked;

              return (
                <button
                  key={status}
                  onClick={() => setFilterStatus(status)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 flex items-center gap-1.5 cursor-pointer ${
                    filterStatus === status
                      ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm shadow-blue-600/30"
                      : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  }`}
                >
                  {cfg?.dot && (
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        filterStatus === status ? "bg-white" : cfg.dot.split(" ")[0]
                      }`}
                    />
                  )}
                  <span>{status === "ALL" ? "All Tasks" : cfg?.label || status}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                      filterStatus === status
                        ? "bg-white/20 text-white"
                        : "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Grouping Toggle */}
          <div className="flex items-center gap-2 self-end lg:self-auto">
            <span className="text-[11px] font-bold text-slate-400 uppercase">Group By:</span>
            <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-800">
              <button
                onClick={() => setGroupBy("NONE")}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                  groupBy === "NONE"
                    ? "bg-white dark:bg-slate-700 text-blue-600 dark:text-cyan-300 shadow-xs"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                None
              </button>
              <button
                onClick={() => setGroupBy("PROJECT")}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                  groupBy === "PROJECT"
                    ? "bg-white dark:bg-slate-700 text-blue-600 dark:text-cyan-300 shadow-xs"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                Project
              </button>
              <button
                onClick={() => setGroupBy("STATUS")}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                  groupBy === "STATUS"
                    ? "bg-white dark:bg-slate-700 text-blue-600 dark:text-cyan-300 shadow-xs"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                Status
              </button>
            </div>
          </div>
        </div>

        {/* Second Row: Project, Priority & Search */}
        <div className="flex flex-col md:flex-row items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800/80">
          <div className="flex items-center gap-2 w-full md:w-auto flex-wrap">
            {/* Project Selector */}
            <select
              value={filterProject}
              onChange={(e) => setFilterProject(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold"
            >
              <option value="ALL">All Assigned Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.projectName} ({p.projectCode})
                </option>
              ))}
            </select>

            {/* Priority Selector */}
            <select
              value={filterPriority}
              onChange={(e) => setFilterPriority(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold"
            >
              <option value="ALL">All Priorities</option>
              <option value="URGENT">Urgent Priority</option>
              <option value="HIGH">High Priority</option>
              <option value="MEDIUM">Medium Priority</option>
              <option value="LOW">Low Priority</option>
            </select>
          </div>

          {/* Search Box */}
          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 w-full md:w-72">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tasks, activities, notes..."
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-all shrink-0 cursor-pointer"
            >
              Search
            </button>
          </form>
        </div>
      </div>

      {/* Main Tasks List / Groups */}
      {loading ? (
        <div className="text-center py-20 text-slate-500">
          <div className="w-9 h-9 border-3 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm font-semibold">Loading assigned tasks from Project Manager schedules...</p>
        </div>
      ) : tasks.length === 0 ? (
        <div className="text-center py-20 text-slate-400 bg-white dark:bg-[#0d1c33] rounded-3xl border border-dashed border-slate-300 dark:border-slate-800 p-8">
          <CheckSquare className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-200">No tasks found</h3>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            No construction tasks match your current filter criteria. When the Project Manager assigns tasks to you, they will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(groupedTasks).map(([groupTitle, groupTaskList]) => {
            if (!groupTaskList.length) return null;
            const isCollapsed = collapsedGroups[groupTitle];

            return (
              <div key={groupTitle} className="space-y-3">
                {groupBy !== "NONE" && (
                  <button
                    onClick={() => toggleGroupCollapse(groupTitle)}
                    className="flex items-center justify-between w-full text-left py-2 px-3 rounded-xl bg-slate-100/70 dark:bg-slate-800/40 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      {isCollapsed ? (
                        <ChevronRight className="w-4 h-4 text-slate-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400" />
                      )}
                      <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                        {groupTitle}
                      </h2>
                      <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-cyan-300">
                        {groupTaskList.length}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-400 font-medium">
                      {isCollapsed ? "Click to expand" : "Click to collapse"}
                    </span>
                  </button>
                )}

                {!isCollapsed && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {groupTaskList.map((task) => {
                      const isOverdue =
                        task.dueDate &&
                        new Date(task.dueDate) < now &&
                        task.status !== "COMPLETED";

                      const statusConfig = TASK_STATUS_CONFIG[task.status] || TASK_STATUS_CONFIG.PENDING;
                      const priorityBadge = TASK_PRIORITY_BADGES[task.priority] || TASK_PRIORITY_BADGES.MEDIUM;

                      return (
                        <div
                          key={task.id}
                          className={`p-5 rounded-2xl border flex flex-col justify-between transition-all duration-200 relative group ${
                            isDark
                              ? "bg-[#0d1c33] border-slate-800 hover:border-blue-500/50"
                              : "bg-white border-slate-200/80 shadow-xs hover:border-blue-500/60"
                          } ${
                            task.status === "UNDER_REVIEW"
                              ? "ring-1 ring-purple-500/30"
                              : task.status === "BLOCKED"
                              ? "ring-1 ring-rose-500/30"
                              : ""
                          }`}
                        >
                          <div>
                            {/* Badges Bar */}
                            <div className="flex items-center justify-between gap-2 flex-wrap mb-2.5">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className={`text-[10px] font-black px-2.5 py-0.5 rounded-full border ${priorityBadge}`}>
                                  {task.priority}
                                </span>
                                <span className={`text-[10px] font-black px-2.5 py-0.5 rounded-full border flex items-center gap-1.5 ${statusConfig.badge}`}>
                                  <span className={`w-1.5 h-1.5 rounded-full ${statusConfig.dot.split(" ")[0]}`} />
                                  <span>{statusConfig.label}</span>
                                </span>
                                {isOverdue && (
                                  <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300 border border-rose-300 dark:border-rose-800 flex items-center gap-1">
                                    <Clock className="w-3 h-3" /> OVERDUE
                                  </span>
                                )}
                              </div>
                              <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                                <Calendar className="w-3 h-3 text-slate-400" />
                                <span>Due: {task.dueDate ? new Date(task.dueDate).toLocaleDateString() : "Flexible"}</span>
                              </span>
                            </div>

                            {/* Task Name */}
                            <h3 className="text-base font-extrabold text-slate-900 dark:text-white mb-1.5 leading-snug">
                              {task.taskName}
                            </h3>

                            {/* Project & Related Schedule Activity Badges */}
                            <div className="space-y-1.5 mb-3 text-xs">
                              <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-semibold">
                                <Building2 className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                                <span>{task.project?.projectName}</span>
                                <span className="text-[10px] text-slate-400 font-mono">({task.project?.projectCode})</span>
                              </div>

                              {/* PM Planned Schedule Activity Link */}
                              {task.parentTask ? (
                                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60 font-semibold text-[11px]">
                                  <Layers className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                                  <span>Schedule Activity:</span>
                                  <span className="font-bold">{task.parentTask.taskName}</span>
                                  {task.parentTask.wbsCode && (
                                    <span className="text-[9px] px-1 py-0.2 rounded bg-indigo-200 dark:bg-indigo-900 font-mono">
                                      {task.parentTask.wbsCode}
                                    </span>
                                  )}
                                </div>
                              ) : task.wbsCode ? (
                                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60 font-semibold text-[11px]">
                                  <Layers className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                                  <span>WBS Code:</span>
                                  <span className="font-mono font-bold">{task.wbsCode}</span>
                                </div>
                              ) : null}

                              {/* Milestone Link */}
                              {task.milestone && (
                                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 font-semibold text-[11px] ml-1.5">
                                  <Target className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                  <span>Milestone:</span>
                                  <span className="font-bold">{task.milestone.milestoneName}</span>
                                </div>
                              )}
                            </div>

                            {/* Task Description */}
                            {task.description && (
                              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mb-3">
                                {task.description}
                              </p>
                            )}

                            {/* PM Instructions if provided */}
                            {task.instructions && (
                              <div className="p-2.5 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/60 text-xs mb-3 text-blue-900 dark:text-blue-200">
                                <span className="text-[10px] font-black uppercase text-blue-500 block mb-0.5">PM Field Instructions</span>
                                <p className="text-[11px] font-medium leading-relaxed">{task.instructions}</p>
                              </div>
                            )}

                            {/* Under Review Notice Banner */}
                            {task.status === "UNDER_REVIEW" && (
                              <div className="p-3 rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800/80 text-xs mb-3 text-purple-900 dark:text-purple-200 flex items-start gap-2">
                                <Sparkles className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0 mt-0.5" />
                                <div>
                                  <p className="font-extrabold">Submitted for Project Manager Approval</p>
                                  <p className="text-[11px] text-purple-700 dark:text-purple-300 mt-0.5">
                                    Final inspection submitted {task.submittedForReviewAt ? `on ${new Date(task.submittedForReviewAt).toLocaleDateString()}` : "recently"}. Awaiting PM verification and milestone sign-off.
                                  </p>
                                </div>
                              </div>
                            )}

                            {/* PM Approval / Feedback Box */}
                            {task.status === "COMPLETED" && (
                              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/80 text-xs mb-3 text-emerald-900 dark:text-emerald-200 flex items-start gap-2">
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                                <div>
                                  <p className="font-extrabold">
                                    Approved by Project Manager {task.reviewedBy?.fullName ? `(${task.reviewedBy.fullName})` : ""}
                                  </p>
                                  {task.reviewNotes && (
                                    <p className="text-[11px] text-emerald-700 dark:text-emerald-300 mt-0.5 italic">
                                      "{task.reviewNotes}"
                                    </p>
                                  )}
                                  {task.completedAt && (
                                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold mt-1 block">
                                      Completed: {new Date(task.completedAt).toLocaleDateString()}
                                    </span>
                                  )}
                                </div>
                              </div>
                            )}

                            {/* PM Rejection / Revision Notice */}
                            {task.status !== "COMPLETED" && task.reviewDecision === "REVISION_REQUESTED" && (
                              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs mb-3 text-amber-900 dark:text-amber-200 flex items-start gap-2">
                                <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                                <div>
                                  <p className="font-extrabold">PM Requested Work Revision</p>
                                  <p className="text-[11px] text-amber-800 dark:text-amber-300 mt-0.5">
                                    Feedback: "{task.reviewNotes || "Please rectify site discrepancies and resubmit."}"
                                  </p>
                                </div>
                              </div>
                            )}

                            {/* Blocked / Issues Alert */}
                            {task.status === "BLOCKED" && (
                              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs mb-3 text-rose-900 dark:text-rose-200 flex items-start gap-2">
                                <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                                <div>
                                  <p className="font-extrabold">Site Work Blocked</p>
                                  <p className="text-[11px] text-rose-800 dark:text-rose-300 mt-0.5">
                                    Obstacle: {task.issues || "Awaiting PM / site clearance"}
                                  </p>
                                </div>
                              </div>
                            )}

                            {/* Field Inspection Notes */}
                            {task.completionNotes && task.status !== "COMPLETED" && (
                              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 text-xs mb-3">
                                <span className="text-[10px] font-black text-slate-400 uppercase">Field Log Notes</span>
                                <p className="text-slate-700 dark:text-slate-300 mt-0.5">{task.completionNotes}</p>
                              </div>
                            )}

                            {/* Attachments Preview (Photos & Documents) */}
                            {Array.isArray(task.attachments) && task.attachments.length > 0 && (
                              <div className="mb-3">
                                <span className="text-[10px] font-black uppercase text-slate-400 block mb-1.5 flex items-center gap-1">
                                  <Paperclip className="w-3 h-3" /> Attached Evidence ({task.attachments.length})
                                </span>
                                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                                  {task.attachments.map((att, idx) => {
                                    const isImg = att.type === "image" || att.url?.startsWith("data:image");
                                    return (
                                      <div
                                        key={att.id || idx}
                                        className="shrink-0 group/att relative border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden bg-slate-50 dark:bg-slate-800"
                                      >
                                        {isImg ? (
                                          <button
                                            type="button"
                                            onClick={() => setPreviewImage(att.url)}
                                            className="w-14 h-14 block relative overflow-hidden cursor-pointer"
                                          >
                                            <img
                                              src={att.url}
                                              alt={att.name || "Site photo"}
                                              className="w-full h-full object-cover group-hover/att:scale-105 transition-transform"
                                            />
                                            <div className="absolute inset-0 bg-black/30 opacity-0 group-hover/att:opacity-100 flex items-center justify-center transition-opacity text-white">
                                              <Eye className="w-4 h-4" />
                                            </div>
                                          </button>
                                        ) : (
                                          <a
                                            href={att.url}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="w-24 h-14 p-1.5 flex flex-col justify-center items-center text-center text-slate-600 dark:text-slate-300 hover:text-blue-500"
                                          >
                                            <FileText className="w-4 h-4 text-blue-500 mb-0.5" />
                                            <span className="text-[9px] font-bold truncate max-w-[80px]">
                                              {att.name || "Document"}
                                            </span>
                                          </a>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Progress Bar & Actions */}
                          <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80">
                            <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                              <span className="text-slate-500 dark:text-slate-400">Execution Progress</span>
                              <span className="text-blue-600 dark:text-cyan-400 font-black">
                                {task.progressPercent || 0}%
                              </span>
                            </div>
                            <div className="w-full bg-slate-100 dark:bg-slate-800 h-2.5 rounded-full overflow-hidden mb-3">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${
                                  task.status === "COMPLETED"
                                    ? "bg-emerald-500"
                                    : task.status === "UNDER_REVIEW"
                                    ? "bg-purple-500"
                                    : task.status === "BLOCKED"
                                    ? "bg-rose-500"
                                    : "bg-gradient-to-r from-blue-600 to-indigo-600"
                                }`}
                                style={{ width: `${task.progressPercent || 0}%` }}
                              />
                            </div>

                            {/* Action Buttons Toolbar */}
                            <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
                              <button
                                onClick={() => handleOpenHistoryDrawer(task)}
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                              >
                                <History className="w-3.5 h-3.5" />
                                <span>History</span>
                              </button>

                              <div className="flex items-center gap-2">
                                {/* If Pending, show Start Task */}
                                {task.status === "PENDING" && (
                                  <button
                                    onClick={() => handleQuickStart(task)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs uppercase tracking-wider shadow-sm shadow-blue-600/30 transition-all hover:scale-[1.02] cursor-pointer"
                                  >
                                    <Play className="w-3 h-3 fill-white" />
                                    <span>Start Task</span>
                                  </button>
                                )}

                                {/* Report Blocked Button */}
                                {task.status !== "COMPLETED" && task.status !== "BLOCKED" && (
                                  <button
                                    onClick={() => handleOpenBlockModal(task)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 font-bold text-xs transition-colors cursor-pointer"
                                  >
                                    <AlertTriangle className="w-3 h-3" />
                                    <span>Block</span>
                                  </button>
                                )}

                                {/* Submit for PM Review Button */}
                                {task.status !== "COMPLETED" && task.status !== "UNDER_REVIEW" && (
                                  <button
                                    onClick={() => handleOpenSubmitReviewModal(task)}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs uppercase tracking-wider shadow-sm shadow-purple-600/20 transition-all hover:scale-[1.02] cursor-pointer"
                                  >
                                    <Sparkles className="w-3 h-3" />
                                    <span>Submit for PM Review</span>
                                  </button>
                                )}

                                {/* Update Progress Modal Trigger */}
                                {task.status !== "COMPLETED" && (
                                  <button
                                    onClick={() => handleOpenUpdateModal(task)}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-xs uppercase tracking-wider shadow-md shadow-blue-500/20 transition-all hover:scale-[1.02] cursor-pointer"
                                  >
                                    <SlidersHorizontal className="w-3.5 h-3.5" />
                                    <span>Update %</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* MODAL 1: Update Progress Modal */}
      {isUpdateModalOpen && activeTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div
            className={`w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-3xl p-6 shadow-2xl border ${
              isDark ? "bg-[#0d1c33] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <div className="flex items-center justify-between mb-4 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-extrabold flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-blue-500" />
                  <span>Update Task Progress</span>
                </h3>
                <p className="text-xs text-slate-500 truncate max-w-sm mt-0.5">{activeTask.taskName}</p>
              </div>
              <button
                onClick={() => setIsUpdateModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProgress} className="space-y-4 text-xs font-semibold">
              {/* Progress Slider */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                <div className="flex justify-between items-center mb-2">
                  <label className="text-slate-700 dark:text-slate-300">Completion Percentage</label>
                  <span className="font-black text-blue-600 dark:text-cyan-400 text-base">{progressVal}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="5"
                  value={progressVal}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setProgressVal(val);
                    if (val === 100) setStatusVal("UNDER_REVIEW");
                    else if (val > 0 && statusVal === "PENDING") setStatusVal("IN_PROGRESS");
                  }}
                  className="w-full accent-blue-600 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                  <span>0% (Not Started)</span>
                  <span>50%</span>
                  <span>100% (Ready for Review)</span>
                </div>
              </div>

              {/* Status Selector */}
              <div>
                <label className="block text-slate-700 dark:text-slate-300 mb-1">Execution Status</label>
                <select
                  value={statusVal}
                  onChange={(e) => setStatusVal(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold"
                >
                  <option value="PENDING">Pending (Not Started)</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="UNDER_REVIEW">Submit for PM Review (Under Review)</option>
                  <option value="BLOCKED">Blocked / Issue Encountered</option>
                </select>
                <p className="text-[10px] text-slate-400 mt-1">
                  * Note: Only the Project Manager can grant final "Completed" approval.
                </p>
              </div>

              {/* Work Description / Completion Notes */}
              <div>
                <label className="block text-slate-700 dark:text-slate-300 mb-1">
                  Work Completed & Field Inspection Notes *
                </label>
                <textarea
                  rows="3"
                  value={notesVal}
                  onChange={(e) => setNotesVal(e.target.value)}
                  placeholder="Describe progress verified on site, quantities installed, quality checks..."
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
                />
              </div>

              {/* Issues / Roadblocks */}
              <div>
                <label className="block text-slate-700 dark:text-slate-300 mb-1">
                  Site Issues / Delays (Optional)
                </label>
                <input
                  type="text"
                  value={issuesVal}
                  onChange={(e) => setIssuesVal(e.target.value)}
                  placeholder="e.g. Awaiting crane operator or cement curing test results"
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
                />
              </div>

              {/* Attachments & Photos Upload */}
              <div>
                <label className="block text-slate-700 dark:text-slate-300 mb-1">
                  Supporting Photos & Inspection Documents
                </label>
                <label className="flex flex-col items-center justify-center p-3 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500 bg-slate-50 dark:bg-slate-800/40 cursor-pointer transition-colors">
                  <Upload className="w-5 h-5 text-slate-400 mb-1" />
                  <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                    Click to attach site photos & documents
                  </span>
                  <span className="text-[10px] text-slate-400">JPG, PNG, PDF supported</span>
                  <input
                    type="file"
                    multiple
                    accept="image/*,.pdf,.doc,.docx"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>

                {/* Previews of newly attached files */}
                {attachmentFiles.length > 0 && (
                  <div className="mt-2.5 space-y-1.5">
                    {attachmentFiles.map((att) => (
                      <div
                        key={att.id}
                        className="flex items-center justify-between p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs"
                      >
                        <div className="flex items-center gap-2 truncate">
                          {att.type === "image" ? (
                            <img src={att.url} alt="" className="w-6 h-6 rounded object-cover" />
                          ) : (
                            <FileText className="w-4 h-4 text-blue-500" />
                          )}
                          <span className="truncate max-w-xs">{att.name}</span>
                          <span className="text-[10px] text-slate-400 font-mono">({att.size})</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeAttachment(att.id)}
                          className="text-slate-400 hover:text-rose-500 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsUpdateModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-xs uppercase tracking-wider shadow-md shadow-blue-500/20 transition-all hover:scale-[1.02] disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? "Saving..." : "Save Progress"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Report Blocked Task Modal */}
      {isBlockModalOpen && activeTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div
            className={`w-full max-w-md rounded-3xl p-6 shadow-2xl border ${
              isDark ? "bg-[#0d1c33] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <div className="flex items-center justify-between mb-4 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-rose-500">
                <AlertTriangle className="w-5 h-5" />
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">Report Blocked Task</h3>
              </div>
              <button
                onClick={() => setIsBlockModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitBlocked} className="space-y-4 text-xs font-semibold">
              <p className="text-xs text-slate-500 leading-relaxed">
                Reporting this task as blocked will immediately alert the Project Manager on their dashboard to address the delay.
              </p>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 mb-1">
                  Delay Reason / Root Cause *
                </label>
                <select
                  value={delayReasonVal}
                  onChange={(e) => setDelayReasonVal(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold"
                >
                  <option value="Material shortage / delivery delayed">Material shortage / delivery delayed</option>
                  <option value="Adverse weather / site safety stoppage">Adverse weather / site safety stoppage</option>
                  <option value="Equipment breakdown / machinery unavailable">Equipment breakdown / machinery unavailable</option>
                  <option value="Architectural / Engineering design clarification">Architectural / Engineering design clarification</option>
                  <option value="Subcontractor / Labor unavailability">Subcontractor / Labor unavailability</option>
                  <option value="Permits / Municipal inspection hold">Permits / Municipal inspection hold</option>
                  <option value="Other site roadblock">Other site roadblock</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 mb-1">
                  Detailed Obstacle Description *
                </label>
                <textarea
                  rows="3"
                  required
                  value={issuesVal}
                  onChange={(e) => setIssuesVal(e.target.value)}
                  placeholder="Explain the impediment in detail and actions required from Project Management..."
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsBlockModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs uppercase tracking-wider shadow-md shadow-rose-600/30 transition-all hover:scale-[1.02] cursor-pointer"
                >
                  {submitting ? "Submitting..." : "Flag Task as Blocked"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: Submit for PM Review Modal */}
      {isSubmitReviewModalOpen && activeTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div
            className={`w-full max-w-lg rounded-3xl p-6 shadow-2xl border ${
              isDark ? "bg-[#0d1c33] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <div className="flex items-center justify-between mb-4 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-purple-600 dark:text-purple-400">
                <Sparkles className="w-5 h-5" />
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Submit Task for PM Completion Review
                </h3>
              </div>
              <button
                onClick={() => setIsSubmitReviewModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitReview} className="space-y-4 text-xs font-semibold">
              <div className="p-3.5 rounded-2xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800/80 text-purple-900 dark:text-purple-200">
                <p className="font-extrabold text-sm mb-1">Confirming 100% Completion</p>
                <p className="text-[11px] leading-relaxed">
                  Per system governance, only the Project Manager can approve final completion. Submitting this form will mark the task as <strong>Under Review (100%)</strong> and notify the PM for physical inspection and milestone validation.
                </p>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 mb-1">
                  Final Completion Summary & Quality Check *
                </label>
                <textarea
                  rows="3"
                  required
                  value={notesVal}
                  onChange={(e) => setNotesVal(e.target.value)}
                  placeholder="Detail work inspected, quality standards met, concrete strength tests passed, etc..."
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
                />
              </div>

              {/* Photo & Document Upload for Inspection Evidence */}
              <div>
                <label className="block text-slate-700 dark:text-slate-300 mb-1">
                  Upload Completion Photos & Handover Documents
                </label>
                <label className="flex flex-col items-center justify-center p-3 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-purple-500 bg-slate-50 dark:bg-slate-800/40 cursor-pointer transition-colors">
                  <Upload className="w-5 h-5 text-purple-500 mb-1" />
                  <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                    Upload completion evidence
                  </span>
                  <input
                    type="file"
                    multiple
                    accept="image/*,.pdf,.doc,.docx"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>

                {attachmentFiles.length > 0 && (
                  <div className="mt-2 space-y-1">
                    {attachmentFiles.map((att) => (
                      <div
                        key={att.id}
                        className="flex items-center justify-between p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs"
                      >
                        <span className="truncate max-w-xs">{att.name}</span>
                        <button
                          type="button"
                          onClick={() => removeAttachment(att.id)}
                          className="text-slate-400 hover:text-rose-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsSubmitReviewModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold text-xs uppercase tracking-wider shadow-md shadow-purple-600/30 transition-all hover:scale-[1.02] cursor-pointer"
                >
                  {submitting ? "Submitting..." : "Submit to PM"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DRAWER: Task History & Audit Trail */}
      {isHistoryDrawerOpen && activeTask && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div
            className={`w-full max-w-md h-full overflow-y-auto p-6 shadow-2xl border-l flex flex-col justify-between ${
              isDark ? "bg-[#0d1c33] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <div>
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3 mb-4">
                <div>
                  <h3 className="text-base font-extrabold flex items-center gap-2">
                    <History className="w-4 h-4 text-blue-500" /> Task Audit Trail
                  </h3>
                  <p className="text-xs text-slate-500 truncate max-w-xs">{activeTask.taskName}</p>
                </div>
                <button
                  onClick={() => setIsHistoryDrawerOpen(false)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {historyLoading ? (
                <div className="text-center py-12 text-slate-400">
                  <div className="w-7 h-7 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                  <p className="text-xs">Loading progress timeline...</p>
                </div>
              ) : selectedTaskHistory.length === 0 ? (
                <div className="text-center py-12 text-slate-400">
                  <Clock className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p className="text-xs font-bold">No progress records yet</p>
                  <p className="text-[10px] text-slate-500 mt-0.5">Initial assignment record will be updated on your first progress entry.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {selectedTaskHistory.map((item, idx) => (
                    <div
                      key={item.id || idx}
                      className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                        <span>{new Date(item.createdAt).toLocaleString()}</span>
                        <span className="font-bold text-blue-600 dark:text-cyan-400">
                          {item.previousPercent}% → {item.progressPercent}%
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-black px-2 py-0.2 rounded-full bg-slate-200 dark:bg-slate-700">
                          {item.status}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          by {item.submittedBy?.fullName || "Site Engineer"}
                        </span>
                      </div>
                      {item.notes && (
                        <p className="text-slate-700 dark:text-slate-300 text-[11px] leading-relaxed">
                          {item.notes}
                        </p>
                      )}
                      {item.issues && (
                        <p className="text-rose-600 dark:text-rose-400 text-[10px] font-semibold">
                          Obstacle: {item.issues}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button
              onClick={() => setIsHistoryDrawerOpen(false)}
              className="w-full mt-6 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 font-bold text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Close Drawer
            </button>
          </div>
        </div>
      )}

      {/* LIGHTBOX: Image Preview Modal */}
      {previewImage && (
        <div
          onClick={() => setPreviewImage(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm cursor-zoom-out animate-in fade-in"
        >
          <div className="relative max-w-4xl max-h-[90vh] overflow-hidden rounded-2xl">
            <img src={previewImage} alt="Site evidence preview" className="w-full h-auto object-contain max-h-[85vh]" />
            <button
              onClick={() => setPreviewImage(null)}
              className="absolute top-3 right-3 p-2 rounded-full bg-black/60 text-white hover:bg-black/90 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
