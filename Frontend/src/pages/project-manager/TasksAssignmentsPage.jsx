import { useState, useEffect, useMemo, useRef } from "react";
import {
  CheckSquare,
  Plus,
  Search,
  Filter,
  Calendar,
  User,
  Clock,
  AlertTriangle,
  CheckCircle2,
  ListTodo,
  Columns,
  List,
  Edit2,
  Edit3,
  Trash2,
  Building2,
  Sparkles,
  ArrowUpDown,
  X,
  Minus,
  Maximize2,
  Minimize2,
  ChevronRight,
  ChevronDown,
  UserCheck,
  RefreshCw,
  MoreVertical,
  Layers,
  Paperclip,
  History,
  FileText,
  AlertCircle,
  TrendingUp,
  UserPlus,
  ShieldCheck,
  CornerDownRight,
  UploadCloud,
  Check,
  RotateCcw,
  Ban,
  ExternalLink,
} from "lucide-react";
import { projectManagerService } from "../../services/project-manager/projectManagerService.js";
import { useTheme } from "../../contexts/ThemeContext.jsx";

// Date formatting helper
export const formatDate = (dateStr) => {
  if (!dateStr) return "—";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return dateStr;
  }
};

export const formatDateTime = (dateStr) => {
  if (!dateStr) return "—";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return dateStr;
  }
};

export default function TasksAssignmentsPage() {
  const { isDark } = useTheme();

  // Primary states
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [engineersWorkload, setEngineersWorkload] = useState([]);
  const [assigneeUsers, setAssigneeUsers] = useState([]);
  const [kpis, setKpis] = useState({
    totalTasks: 0,
    inProgress: 0,
    completed: 0,
    overdue: 0,
    underReview: 0,
    pending: 0,
    trends: { total: "+12%", inProgress: "+8%", completed: "+15%", overdue: "+2%" },
  });

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState(null);

  // Views & Filters
  const [viewMode, setViewMode] = useState("list"); // "list" | "kanban" | "team"
  const [selectedProject, setSelectedProject] = useState("ALL");
  const [selectedStatus, setSelectedStatus] = useState("ALL");
  const [selectedPriority, setSelectedPriority] = useState("ALL");
  const [selectedEngineer, setSelectedEngineer] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Table selection & pagination
  const [selectedTaskIds, setSelectedTaskIds] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  // Task Details Drawer
  const [activeTask, setActiveTask] = useState(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(true);
  const [isDrawerMinimized, setIsDrawerMinimized] = useState(false);
  const [drawerTab, setDrawerTab] = useState("progress"); // "progress" | "attachments" | "activity"

  // Modals
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isReassignModalOpen, setIsReassignModalOpen] = useState(false);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [isAttachmentModalOpen, setIsAttachmentModalOpen] = useState(false);
  const [actionTask, setActionTask] = useState(null);

  // Active action menu row id
  const [actionMenuTaskId, setActionMenuTaskId] = useState(null);

  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  };

  // Fetch all tasks and project data
  const fetchData = async (showSpinner = false) => {
    try {
      if (showSpinner) setRefreshing(true);
      const [tasksRes, assigneesRes] = await Promise.all([
        projectManagerService.getTasks({
          projectId: selectedProject !== "ALL" ? selectedProject : undefined,
          status: selectedStatus !== "ALL" ? selectedStatus : undefined,
          priority: selectedPriority !== "ALL" ? selectedPriority : undefined,
          assignedToId: selectedEngineer !== "ALL" ? selectedEngineer : undefined,
          search: searchQuery.trim() || undefined,
        }),
        projectManagerService.getAssignees(),
      ]);

      if (tasksRes?.success && tasksRes.data) {
        const data = tasksRes.data;
        const taskList = data.tasks || [];
        setTasks(taskList);
        setProjects(data.projects || []);
        if (data.kpis) setKpis(data.kpis);
        if (data.engineersWorkload) setEngineersWorkload(data.engineersWorkload);

        // Keep active task fresh
        if (activeTask) {
          const updatedActive = taskList.find((t) => t.id === activeTask.id);
          if (updatedActive) setActiveTask(updatedActive);
        } else if (taskList.length > 0 && !activeTask) {
          setActiveTask(taskList[0]);
        }
      }

      if (assigneesRes?.success && assigneesRes.data) {
        setAssigneeUsers(assigneesRes.data.users || []);
      }
    } catch (err) {
      console.error("Failed to load tasks:", err);
      showToast("error", "Unable to load tasks and assignments.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [selectedProject, selectedStatus, selectedPriority, selectedEngineer, searchQuery]);

  // Click outside listener for action menu
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (!e.target.closest(".action-menu-container")) {
        setActionMenuTaskId(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Filtered tasks in memory for real-time reactivity
  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      const matchProject = selectedProject === "ALL" || t.projectId === selectedProject;
      const matchStatus =
        selectedStatus === "ALL" ||
        (selectedStatus === "OVERDUE" ? t.isOverdue : t.status === selectedStatus);
      const matchPriority =
        selectedPriority === "ALL" ||
        t.priority === selectedPriority ||
        (selectedPriority === "CRITICAL" && t.priority === "URGENT");
      const matchEngineer =
        selectedEngineer === "ALL" || t.assignedToId === selectedEngineer;
      const matchSearch =
        !searchQuery ||
        t.taskName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.project?.projectName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.assignedTo?.fullName?.toLowerCase().includes(searchQuery.toLowerCase());

      return matchProject && matchStatus && matchPriority && matchEngineer && matchSearch;
    });
  }, [tasks, selectedProject, selectedStatus, selectedPriority, selectedEngineer, searchQuery]);

  // Paginated list
  const totalPages = Math.ceil(filteredTasks.length / itemsPerPage) || 1;
  const paginatedTasks = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredTasks.slice(start, start + itemsPerPage);
  }, [filteredTasks, currentPage, itemsPerPage]);

  // Toggle selection
  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedTaskIds(paginatedTasks.map((t) => t.id));
    } else {
      setSelectedTaskIds([]);
    }
  };

  const handleToggleSelect = (taskId) => {
    setSelectedTaskIds((prev) =>
      prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId]
    );
  };

  // Open drawer on task click
  const handleSelectTaskForDetails = (task) => {
    setActiveTask(task);
    setIsDrawerOpen(true);
    setIsDrawerMinimized(false);
  };

  // Actions
  const handleOpenEdit = (task) => {
    setActionTask(task);
    setIsEditModalOpen(true);
    setActionMenuTaskId(null);
  };

  const handleOpenReassign = (task) => {
    setActionTask(task);
    setIsReassignModalOpen(true);
    setActionMenuTaskId(null);
  };

  const handleOpenReview = (task) => {
    setActionTask(task);
    setIsReviewModalOpen(true);
    setActionMenuTaskId(null);
  };

  const handleCancelTask = async (task) => {
    setActionMenuTaskId(null);
    if (!window.confirm(`Are you sure you want to cancel task "${task.taskName}"?`)) return;
    try {
      const res = await projectManagerService.cancelTask(task.id, { reason: "Cancelled by PM" });
      if (res.success) {
        showToast("success", `Task "${task.taskName}" cancelled successfully.`);
        fetchData();
      } else {
        showToast("error", res.message || "Failed to cancel task.");
      }
    } catch (e) {
      showToast("error", e.message || "Failed to cancel task.");
    }
  };

  const handleDeleteTask = async (task) => {
    setActionMenuTaskId(null);
    if (!window.confirm(`Permanently delete task "${task.taskName}"? This cannot be undone.`)) return;
    try {
      const res = await projectManagerService.deleteTask(task.id);
      if (res.success) {
        showToast("success", "Task deleted successfully.");
        if (activeTask?.id === task.id) setActiveTask(null);
        fetchData();
      } else {
        showToast("error", res.message || "Failed to delete task.");
      }
    } catch (e) {
      showToast("error", e.message || "Failed to delete task.");
    }
  };

  // Helper for priority pill styling
  const renderPriorityBadge = (priority) => {
    const p = (priority || "MEDIUM").toUpperCase();
    if (p === "URGENT" || p === "CRITICAL") {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
          Critical
        </span>
      );
    }
    if (p === "HIGH") {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-300 border border-red-200 dark:border-red-800">
          High
        </span>
      );
    }
    if (p === "LOW") {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
          Low
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
        Medium
      </span>
    );
  };

  // Helper for status pill styling
  const renderStatusBadge = (status, isOverdue) => {
    if (isOverdue && status !== "COMPLETED" && status !== "CANCELLED") {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-red-100 text-red-700 dark:bg-red-950/70 dark:text-red-300 border border-red-200 dark:border-red-800">
          Overdue
        </span>
      );
    }
    switch (status) {
      case "COMPLETED":
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
            Completed
          </span>
        );
      case "IN_PROGRESS":
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
            In Progress
          </span>
        );
      case "UNDER_REVIEW":
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
            Under Review
          </span>
        );
      case "CANCELLED":
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
            Cancelled
          </span>
        );
      case "PENDING":
      default:
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
            Pending
          </span>
        );
    }
  };

  return (
    <div className={`min-h-screen p-4 sm:p-6 lg:p-8 transition-colors duration-200 ${
      isDark ? "bg-[#081325] text-slate-100" : "bg-[#f8fafc] text-slate-900"
    }`}>
      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-5 right-5 z-50 animate-in fade-in slide-in-from-top-3">
          <div className={`px-4 py-3 rounded-2xl shadow-xl flex items-center gap-3 border text-xs font-semibold ${
            toast.type === "success"
              ? "bg-emerald-600 text-white border-emerald-500 shadow-emerald-500/20"
              : "bg-red-600 text-white border-red-500 shadow-red-500/20"
          }`}>
            {toast.type === "success" ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-md shadow-blue-500/20 shrink-0">
            <CheckSquare className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white">
              Tasks & Assignments
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Manage construction tasks and team assignments.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 self-end sm:self-auto">
          <button
            onClick={() => fetchData(true)}
            disabled={refreshing}
            className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            title="Refresh Tasks"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin text-blue-600" : ""}`} />
          </button>

          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-md shadow-blue-600/20 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create Task</span>
          </button>
        </div>
      </div>

      {/* 4 Summary / KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {/* Card 1: Total Tasks */}
        <div className={`p-4 sm:p-5 rounded-2xl border shadow-xs transition-all ${
          isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"
        }`}>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                <ListTodo className="w-5 h-5" />
              </div>
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Total Tasks</span>
            </div>
            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50">
              {kpis.trends?.total || "+12%"}
            </span>
          </div>
          <div className="flex items-end justify-between">
            <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              {kpis.totalTasks}
            </span>
            {/* Sparkline in Blue */}
            <svg className="w-20 h-7 overflow-visible text-blue-500 stroke-current" fill="none" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M 0,18 Q 15,22 30,12 T 60,8 T 80,4" />
            </svg>
          </div>
        </div>

        {/* Card 2: In Progress */}
        <div className={`p-4 sm:p-5 rounded-2xl border shadow-xs transition-all ${
          isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"
        }`}>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <Clock className="w-5 h-5" />
              </div>
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">In Progress</span>
            </div>
            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50">
              {kpis.trends?.inProgress || "+8%"}
            </span>
          </div>
          <div className="flex items-end justify-between">
            <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              {kpis.inProgress}
            </span>
            {/* Sparkline in Amber */}
            <svg className="w-20 h-7 overflow-visible text-amber-500 stroke-current" fill="none" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M 0,20 Q 20,24 40,15 T 70,12 T 80,6" />
            </svg>
          </div>
        </div>

        {/* Card 3: Completed */}
        <div className={`p-4 sm:p-5 rounded-2xl border shadow-xs transition-all ${
          isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"
        }`}>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Completed</span>
            </div>
            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50">
              {kpis.trends?.completed || "+15%"}
            </span>
          </div>
          <div className="flex items-end justify-between">
            <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              {kpis.completed}
            </span>
            {/* Sparkline in Green */}
            <svg className="w-20 h-7 overflow-visible text-emerald-500 stroke-current" fill="none" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M 0,22 Q 25,18 45,10 T 65,14 T 80,2" />
            </svg>
          </div>
        </div>

        {/* Card 4: Overdue */}
        <div className={`p-4 sm:p-5 rounded-2xl border shadow-xs transition-all ${
          isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"
        }`}>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Overdue</span>
            </div>
            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-[11px] font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50">
              {kpis.trends?.overdue || "+2%"}
            </span>
          </div>
          <div className="flex items-end justify-between">
            <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              {kpis.overdue}
            </span>
            {/* Sparkline in Red */}
            <svg className="w-20 h-7 overflow-visible text-rose-500 stroke-current" fill="none" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M 0,16 Q 20,18 40,22 T 65,10 T 80,5" />
            </svg>
          </div>
        </div>
      </div>

      {/* Main Tabs Navigation */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 mb-5">
        <button
          onClick={() => setViewMode("list")}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold border-b-2 transition cursor-pointer ${
            viewMode === "list"
              ? "border-blue-600 text-blue-600 dark:text-blue-400"
              : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          }`}
        >
          <List className="w-4 h-4" />
          <span>List View</span>
        </button>

        <button
          onClick={() => setViewMode("kanban")}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold border-b-2 transition cursor-pointer ${
            viewMode === "kanban"
              ? "border-blue-600 text-blue-600 dark:text-blue-400"
              : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          }`}
        >
          <Columns className="w-4 h-4" />
          <span>Kanban Board</span>
        </button>

        <button
          onClick={() => setViewMode("team")}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold border-b-2 transition cursor-pointer ${
            viewMode === "team"
              ? "border-blue-600 text-blue-600 dark:text-blue-400"
              : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          }`}
        >
          <User className="w-4 h-4" />
          <span>Team Assignments</span>
        </button>
      </div>

      {/* Main Content Layout with Details Drawer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Side: Table / Kanban / Team View */}
        <div className={`transition-all duration-300 ${
          isDrawerOpen && activeTask ? "lg:col-span-8" : "lg:col-span-12"
        }`}>
          {/* Filters Bar (Shown on List and Kanban views) */}
          {viewMode !== "team" && (
            <div className={`p-3.5 rounded-2xl border shadow-xs mb-5 flex flex-wrap items-center gap-3 ${
              isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"
            }`}>
              {/* Search input */}
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search tasks by title or engineer..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              {/* Project filter */}
              <select
                value={selectedProject}
                onChange={(e) => setSelectedProject(e.target.value)}
                className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                <option value="ALL">All Projects</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.projectName}
                  </option>
                ))}
              </select>

              {/* Status filter */}
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                <option value="ALL">All Statuses</option>
                <option value="PENDING">Pending</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="UNDER_REVIEW">Under Review</option>
                <option value="COMPLETED">Completed</option>
                <option value="OVERDUE">Overdue</option>
                <option value="CANCELLED">Cancelled</option>
              </select>

              {/* Priority filter */}
              <select
                value={selectedPriority}
                onChange={(e) => setSelectedPriority(e.target.value)}
                className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                <option value="ALL">All Priorities</option>
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="CRITICAL">Critical</option>
              </select>

              {/* Site Engineer filter */}
              <select
                value={selectedEngineer}
                onChange={(e) => setSelectedEngineer(e.target.value)}
                className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                <option value="ALL">All Engineers</option>
                {assigneeUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.fullName}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* VIEW 1: LIST VIEW TABLE */}
          {viewMode === "list" && (
            <div className={`rounded-2xl border shadow-xs overflow-hidden ${
              isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"
            }`}>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className={`border-b font-bold ${
                      isDark ? "bg-slate-900/60 border-slate-800 text-slate-300" : "bg-slate-50 border-slate-200 text-slate-600"
                    }`}>
                      <th className="py-3 px-3.5 w-10">
                        <input
                          type="checkbox"
                          checked={
                            paginatedTasks.length > 0 &&
                            paginatedTasks.every((t) => selectedTaskIds.includes(t.id))
                          }
                          onChange={handleSelectAll}
                          className="rounded text-blue-600 cursor-pointer"
                        />
                      </th>
                      <th className="py-3 px-3.5 font-bold">Task Details</th>
                      <th className="py-3 px-3.5 font-bold">Project</th>
                      <th className="py-3 px-3.5 font-bold">Assigned To</th>
                      <th className="py-3 px-3.5 font-bold">Start Date</th>
                      <th className="py-3 px-3.5 font-bold">Due Date</th>
                      <th className="py-3 px-3.5 font-bold">Priority</th>
                      <th className="py-3 px-3.5 font-bold w-28">Progress</th>
                      <th className="py-3 px-3.5 font-bold">Status</th>
                      <th className="py-3 px-3.5 font-bold text-right pr-4">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {paginatedTasks.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="py-12 text-center text-slate-400">
                          <ListTodo className="w-10 h-10 mx-auto mb-2 opacity-30" />
                          <p className="font-semibold text-sm">No tasks matching criteria.</p>
                          <p className="text-xs text-slate-400 mt-1">Try resetting filters or creating a new task.</p>
                        </td>
                      </tr>
                    ) : (
                      paginatedTasks.map((t) => {
                        const isSelected = selectedTaskIds.includes(t.id);
                        const isActive = activeTask?.id === t.id && isDrawerOpen;
                        return (
                          <tr
                            key={t.id}
                            onClick={() => handleSelectTaskForDetails(t)}
                            className={`group cursor-pointer transition ${
                              isActive
                                ? "bg-blue-50/80 dark:bg-blue-950/40"
                                : isSelected
                                ? "bg-slate-50 dark:bg-slate-800/40"
                                : "hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                            }`}
                          >
                            <td className="py-3 px-3.5" onClick={(e) => e.stopPropagation()}>
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => handleToggleSelect(t.id)}
                                className="rounded text-blue-600 cursor-pointer"
                              />
                            </td>
                            <td className="py-3 px-3.5">
                              <span className="font-bold text-slate-900 dark:text-white group-hover:text-blue-600 transition">
                                {t.taskName}
                              </span>
                              {t.description && (
                                <p className="text-[11px] text-slate-400 truncate max-w-[220px]">
                                  {t.description}
                                </p>
                              )}
                            </td>
                            <td className="py-3 px-3.5 font-medium text-slate-700 dark:text-slate-300">
                              {t.project?.projectName || "General"}
                            </td>
                            <td className="py-3 px-3.5">
                              <div className="flex items-center gap-2">
                                <div className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 text-[10px] font-bold flex items-center justify-center shrink-0">
                                  {t.assignedTo?.fullName?.charAt(0) || "U"}
                                </div>
                                <span className="font-medium text-slate-700 dark:text-slate-300 truncate max-w-[100px]">
                                  {t.assignedTo?.fullName || "Unassigned"}
                                </span>
                              </div>
                            </td>
                            <td className="py-3 px-3.5 text-slate-500 dark:text-slate-400">
                              {formatDate(t.startDate)}
                            </td>
                            <td className="py-3 px-3.5">
                              <span className={t.isOverdue ? "text-red-600 font-bold" : "text-slate-500 dark:text-slate-400"}>
                                {formatDate(t.dueDate)}
                              </span>
                            </td>
                            <td className="py-3 px-3.5">
                              {renderPriorityBadge(t.priority)}
                            </td>
                            <td className="py-3 px-3.5">
                              <div className="flex items-center gap-2">
                                <div className="flex-1 bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                                  <div
                                    className={`h-full rounded-full transition-all ${
                                      t.progressPercent === 100
                                        ? "bg-emerald-500"
                                        : t.progressPercent > 50
                                        ? "bg-blue-600"
                                        : "bg-blue-400"
                                    }`}
                                    style={{ width: `${t.progressPercent || 0}%` }}
                                  />
                                </div>
                                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 w-7 text-right">
                                  {t.progressPercent || 0}%
                                </span>
                              </div>
                            </td>
                            <td className="py-3 px-3.5">
                              {renderStatusBadge(t.status, t.isOverdue)}
                            </td>
                            <td className="py-3 px-3.5 text-right pr-4" onClick={(e) => e.stopPropagation()}>
                              <div className="relative inline-block action-menu-container">
                                <button
                                  onClick={() =>
                                    setActionMenuTaskId(actionMenuTaskId === t.id ? null : t.id)
                                  }
                                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                                >
                                  <MoreVertical className="w-4 h-4" />
                                </button>

                                {actionMenuTaskId === t.id && (
                                  <div className={`absolute right-0 mt-1 w-44 rounded-xl border shadow-xl py-1 z-30 animate-in fade-in ${
                                    isDark ? "bg-[#0b172d] border-slate-800 text-slate-200" : "bg-white border-slate-200 text-slate-700"
                                  }`}>
                                    <button
                                      onClick={() => {
                                        handleSelectTaskForDetails(t);
                                        setActionMenuTaskId(null);
                                      }}
                                      className="w-full text-left px-3 py-2 text-xs flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
                                    >
                                      <FileText className="w-3.5 h-3.5 text-blue-500" />
                                      <span>View Details</span>
                                    </button>
                                    <button
                                      onClick={() => handleOpenEdit(t)}
                                      className="w-full text-left px-3 py-2 text-xs flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
                                    >
                                      <Edit2 className="w-3.5 h-3.5 text-blue-500" />
                                      <span>Edit Task</span>
                                    </button>
                                    <button
                                      onClick={() => handleOpenReassign(t)}
                                      className="w-full text-left px-3 py-2 text-xs flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
                                    >
                                      <UserPlus className="w-3.5 h-3.5 text-emerald-500" />
                                      <span>Reassign</span>
                                    </button>
                                    <button
                                      onClick={() => handleOpenReview(t)}
                                      className="w-full text-left px-3 py-2 text-xs flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
                                    >
                                      <ShieldCheck className="w-3.5 h-3.5 text-amber-500" />
                                      <span>Review Completion</span>
                                    </button>
                                    <button
                                      onClick={() => handleCancelTask(t)}
                                      className="w-full text-left px-3 py-2 text-xs flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 text-rose-600 transition cursor-pointer"
                                    >
                                      <Ban className="w-3.5 h-3.5" />
                                      <span>Cancel Task</span>
                                    </button>
                                    <button
                                      onClick={() => handleDeleteTask(t)}
                                      className="w-full text-left px-3 py-2 text-xs flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 text-red-600 transition cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      <span>Delete Task</span>
                                    </button>
                                  </div>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Table Pagination Footer */}
              <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                <span className="text-slate-500 dark:text-slate-400">
                  Showing {filteredTasks.length === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1}-
                  {Math.min(currentPage * itemsPerPage, filteredTasks.length)} of {filteredTasks.length} tasks
                </span>

                <div className="flex items-center gap-1">
                  <button
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                  >
                    Prev
                  </button>
                  <span className="px-2 font-bold text-slate-700 dark:text-slate-300">
                    {currentPage} / {totalPages}
                  </span>
                  <button
                    disabled={currentPage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* VIEW 2: KANBAN BOARD VIEW */}
          {viewMode === "kanban" && (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
              {/* Column 1: Pending */}
              <div className={`rounded-2xl border p-4 shadow-xs flex flex-col ${
                isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"
              }`}>
                <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs text-slate-800 dark:text-slate-200">Pending</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                      {filteredTasks.filter((t) => t.status === "PENDING").length}
                    </span>
                  </div>
                  <button
                    onClick={() => setIsCreateModalOpen(true)}
                    className="text-xs text-blue-600 hover:text-blue-700 font-bold flex items-center gap-0.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Task</span>
                  </button>
                </div>

                <div className="space-y-3 min-h-[220px]">
                  {filteredTasks
                    .filter((t) => t.status === "PENDING")
                    .map((t) => (
                      <KanbanCard
                        key={t.id}
                        task={t}
                        isDark={isDark}
                        isSelected={activeTask?.id === t.id}
                        onSelect={() => handleSelectTaskForDetails(t)}
                        renderPriorityBadge={renderPriorityBadge}
                      />
                    ))}
                </div>
              </div>

              {/* Column 2: In Progress */}
              <div className={`rounded-2xl border p-4 shadow-xs flex flex-col ${
                isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"
              }`}>
                <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs text-slate-800 dark:text-slate-200">In Progress</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                      {filteredTasks.filter((t) => t.status === "IN_PROGRESS").length}
                    </span>
                  </div>
                  <button
                    onClick={() => setIsCreateModalOpen(true)}
                    className="text-xs text-blue-600 hover:text-blue-700 font-bold flex items-center gap-0.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Task</span>
                  </button>
                </div>

                <div className="space-y-3 min-h-[220px]">
                  {filteredTasks
                    .filter((t) => t.status === "IN_PROGRESS")
                    .map((t) => (
                      <KanbanCard
                        key={t.id}
                        task={t}
                        isDark={isDark}
                        isSelected={activeTask?.id === t.id}
                        onSelect={() => handleSelectTaskForDetails(t)}
                        renderPriorityBadge={renderPriorityBadge}
                      />
                    ))}
                </div>
              </div>

              {/* Column 3: Under Review */}
              <div className={`rounded-2xl border p-4 shadow-xs flex flex-col ${
                isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"
              }`}>
                <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs text-slate-800 dark:text-slate-200">Under Review</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300">
                      {filteredTasks.filter((t) => t.status === "UNDER_REVIEW").length}
                    </span>
                  </div>
                  <button
                    onClick={() => setIsCreateModalOpen(true)}
                    className="text-xs text-blue-600 hover:text-blue-700 font-bold flex items-center gap-0.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Task</span>
                  </button>
                </div>

                <div className="space-y-3 min-h-[220px]">
                  {filteredTasks
                    .filter((t) => t.status === "UNDER_REVIEW")
                    .map((t) => (
                      <KanbanCard
                        key={t.id}
                        task={t}
                        isDark={isDark}
                        isSelected={activeTask?.id === t.id}
                        onSelect={() => handleSelectTaskForDetails(t)}
                        renderPriorityBadge={renderPriorityBadge}
                      />
                    ))}
                </div>
              </div>

              {/* Column 4: Completed */}
              <div className={`rounded-2xl border p-4 shadow-xs flex flex-col ${
                isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"
              }`}>
                <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs text-slate-800 dark:text-slate-200">Completed</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                      {filteredTasks.filter((t) => t.status === "COMPLETED").length}
                    </span>
                  </div>
                  <button
                    onClick={() => setIsCreateModalOpen(true)}
                    className="text-xs text-blue-600 hover:text-blue-700 font-bold flex items-center gap-0.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Task</span>
                  </button>
                </div>

                <div className="space-y-3 min-h-[220px]">
                  {filteredTasks
                    .filter((t) => t.status === "COMPLETED")
                    .map((t) => (
                      <KanbanCard
                        key={t.id}
                        task={t}
                        isDark={isDark}
                        isSelected={activeTask?.id === t.id}
                        onSelect={() => handleSelectTaskForDetails(t)}
                        renderPriorityBadge={renderPriorityBadge}
                      />
                    ))}
                </div>
              </div>
            </div>
          )}

          {/* VIEW 3: TEAM ASSIGNMENTS VIEW */}
          {viewMode === "team" && (
            <div className={`rounded-2xl border p-5 shadow-xs ${
              isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"
            }`}>
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                    Site Engineers & Workload Distribution
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Track assigned activities, pending reviews, and overdue tasks per engineer.
                  </p>
                </div>
                <span className="text-xs font-bold text-blue-600 dark:text-blue-400">
                  {engineersWorkload.length} Active Engineers
                </span>
              </div>

              <div className="space-y-3">
                {engineersWorkload.length === 0 ? (
                  <p className="py-8 text-center text-slate-400 text-xs italic">
                    No site engineers currently assigned to tasks.
                  </p>
                ) : (
                  engineersWorkload.map((eng) => (
                    <div
                      key={eng.id}
                      className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition ${
                        isDark ? "bg-slate-900/60 border-slate-800 hover:bg-slate-800/40" : "bg-slate-50/70 border-slate-200/80 hover:bg-slate-100/60"
                      }`}
                    >
                      <div className="flex items-center gap-3.5">
                        <div className="w-10 h-10 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center shrink-0">
                          {eng.fullName?.charAt(0) || "E"}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white">
                              {eng.fullName}
                            </span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300">
                              Site Engineer
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 mt-0.5">{eng.email || "No email on record"}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-6 self-end sm:self-auto">
                        <div className="text-right">
                          <span className="font-bold text-xs text-slate-800 dark:text-slate-200">
                            {eng.totalTasks} Tasks
                          </span>
                          <div className="w-32 bg-slate-200 dark:bg-slate-700 h-2 rounded-full overflow-hidden mt-1">
                            <div
                              className="bg-emerald-500 h-full rounded-full"
                              style={{ width: `${eng.progressPercent || 0}%` }}
                            />
                          </div>
                        </div>

                        <div className="w-20 text-center">
                          <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                            {eng.progressPercent || 0}%
                          </span>
                          <p className="text-[10px] text-slate-400">Completion</p>
                        </div>

                        <div>
                          {eng.overdueTasks > 0 ? (
                            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                              {eng.overdueTasks} Overdue
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                              0 Overdue
                            </span>
                          )}
                        </div>

                        <button
                          onClick={() => {
                            setSelectedEngineer(eng.id);
                            setViewMode("list");
                          }}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 transition cursor-pointer"
                        >
                          View Tasks
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right Side: Task Details Drawer (Mockup Matching) */}
        {isDrawerOpen && activeTask && (
          <div className="lg:col-span-4 sticky top-6">
            <div className={`rounded-2xl border shadow-xl overflow-hidden transition-all ${
              isDark ? "bg-[#0d1c33] border-slate-800 text-white" : "bg-white border-slate-200/80 text-slate-900"
            }`}>
              {/* Drawer Top Header */}
              <div className="flex items-center justify-between p-4 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <ListTodo className="w-4 h-4 text-blue-600" />
                  <h3 className="font-bold text-sm">Task Details</h3>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setIsDrawerMinimized(!isDrawerMinimized)}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                    title={isDrawerMinimized ? "Expand" : "Minimize"}
                  >
                    {isDrawerMinimized ? <Maximize2 className="w-4 h-4" /> : <Minus className="w-4 h-4" />}
                  </button>
                  <button
                    onClick={() => setIsDrawerOpen(false)}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                    title="Close"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {!isDrawerMinimized && (
                <div className="p-4 sm:p-5 space-y-4">
                  {/* Task Title & Status Pill */}
                  <div className="flex items-start justify-between gap-3">
                    <h4 className="text-base font-black text-slate-900 dark:text-white leading-snug">
                      {activeTask.taskName}
                    </h4>
                    {renderStatusBadge(activeTask.status, activeTask.isOverdue)}
                  </div>

                  {/* Project & Assignee Sub-row */}
                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                    <div className="flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-slate-400" />
                      <span>{activeTask.project?.projectName || "Building Construction"}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-slate-400" />
                      <span>Assigned to {activeTask.assignedTo?.fullName || "Unassigned"}</span>
                    </div>
                  </div>

                  {/* Circular Progress Gauge & Due Date Block */}
                  <div className={`p-4 rounded-xl border flex items-center justify-between gap-4 ${
                    isDark ? "bg-slate-900/40 border-slate-800" : "bg-slate-50 border-slate-100"
                  }`}>
                    {/* SVG Gauge */}
                    <div className="flex items-center gap-3">
                      <div className="relative w-14 h-14 flex items-center justify-center">
                        <svg className="w-14 h-14 -rotate-90 transform" viewBox="0 0 36 36">
                          <path
                            className="text-slate-200 dark:text-slate-700"
                            strokeWidth="3.5"
                            stroke="currentColor"
                            fill="none"
                            d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                          />
                          <path
                            className="text-emerald-500"
                            strokeDasharray={`${activeTask.progressPercent || 0}, 100`}
                            strokeWidth="3.5"
                            strokeLinecap="round"
                            stroke="currentColor"
                            fill="none"
                            d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                          />
                        </svg>
                        <span className="absolute font-black text-xs text-slate-900 dark:text-white">
                          {activeTask.progressPercent || 0}%
                        </span>
                      </div>
                      <div>
                        <span className="text-[11px] font-bold text-slate-400">Current Progress</span>
                        <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                          {activeTask.progressPercent === 100
                            ? "Complete"
                            : activeTask.progressPercent > 0
                            ? "In Execution"
                            : "Not Started"}
                        </p>
                      </div>
                    </div>

                    {/* Due Date Box */}
                    <div className="text-right">
                      <div className="flex items-center justify-end gap-1 text-[11px] font-bold text-slate-400">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>Due Date</span>
                      </div>
                      <p className={`text-xs font-bold mt-0.5 ${
                        activeTask.isOverdue ? "text-rose-600" : "text-slate-800 dark:text-slate-200"
                      }`}>
                        {formatDate(activeTask.dueDate)}
                      </p>
                    </div>
                  </div>

                  {/* Priority Indicator */}
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Priority:</span>
                    {renderPriorityBadge(activeTask.priority)}
                  </div>

                  {/* Description */}
                  <div>
                    <span className="text-xs font-bold text-slate-500 dark:text-slate-400 block mb-1">
                      Description
                    </span>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50/50 dark:bg-slate-900/40 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800">
                      {activeTask.description || "No description provided."}
                    </p>
                  </div>

                  {/* Instructions (if available) */}
                  {activeTask.instructions && (
                    <div>
                      <span className="text-xs font-bold text-slate-500 dark:text-slate-400 block mb-1">
                        Instructions / Special Notes
                      </span>
                      <p className="text-xs text-blue-700 dark:text-blue-300 leading-relaxed bg-blue-50/40 dark:bg-blue-950/30 p-2.5 rounded-xl border border-blue-200/50 dark:border-blue-900/50">
                        {activeTask.instructions}
                      </p>
                    </div>
                  )}

                  {/* Drawer Inner Tabs */}
                  <div className="border-b border-slate-100 dark:border-slate-800 flex items-center gap-4 text-xs font-bold pt-2">
                    <button
                      onClick={() => setDrawerTab("progress")}
                      className={`pb-2 border-b-2 transition cursor-pointer ${
                        drawerTab === "progress"
                          ? "border-blue-600 text-blue-600 dark:text-blue-400"
                          : "border-transparent text-slate-400 hover:text-slate-600"
                      }`}
                    >
                      Progress
                    </button>
                    <button
                      onClick={() => setDrawerTab("attachments")}
                      className={`pb-2 border-b-2 transition cursor-pointer ${
                        drawerTab === "attachments"
                          ? "border-blue-600 text-blue-600 dark:text-blue-400"
                          : "border-transparent text-slate-400 hover:text-slate-600"
                      }`}
                    >
                      Attachments ({(activeTask.attachments || []).length})
                    </button>
                    <button
                      onClick={() => setDrawerTab("activity")}
                      className={`pb-2 border-b-2 transition cursor-pointer ${
                        drawerTab === "activity"
                          ? "border-blue-600 text-blue-600 dark:text-blue-400"
                          : "border-transparent text-slate-400 hover:text-slate-600"
                      }`}
                    >
                      Activity / History
                    </button>
                  </div>

                  {/* Tab 1: Progress Timeline */}
                  {drawerTab === "progress" && (
                    <div className="space-y-3 pt-1">
                      {(!activeTask.progressUpdates || activeTask.progressUpdates.length === 0) ? (
                        <p className="text-xs text-slate-400 italic py-2">
                          No progress logs submitted yet for this task.
                        </p>
                      ) : (
                        <div className="space-y-3 relative before:absolute before:inset-0 before:left-2 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800">
                          {activeTask.progressUpdates.map((update, idx) => (
                            <div key={update.id || idx} className="relative pl-6 text-xs">
                              <div className="w-2.5 h-2.5 rounded-full bg-blue-600 absolute left-1 top-1 -translate-x-1/2 ring-4 ring-white dark:ring-[#0d1c33]" />
                              <div className="flex items-center justify-between text-[11px] text-slate-400 mb-0.5">
                                <span>{formatDateTime(update.createdAt)}</span>
                                <span className="font-bold text-blue-600">{update.progressPercent}%</span>
                              </div>
                              <p className="font-semibold text-slate-800 dark:text-slate-200">
                                {update.notes || `Progress updated to ${update.progressPercent}%`}
                              </p>
                              <span className="text-[10px] text-slate-400">
                                By {update.submittedBy?.fullName || "Site Engineer"}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Tab 2: Attachments */}
                  {drawerTab === "attachments" && (
                    <div className="space-y-2 pt-1">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[11px] text-slate-400">Uploaded Evidence & Files</span>
                        <button
                          onClick={() => {
                            setActionTask(activeTask);
                            setIsAttachmentModalOpen(true);
                          }}
                          className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add File</span>
                        </button>
                      </div>

                      {(!activeTask.attachments || activeTask.attachments.length === 0) ? (
                        <p className="text-xs text-slate-400 italic py-2">No attachments uploaded yet.</p>
                      ) : (
                        activeTask.attachments.map((att, idx) => (
                          <div
                            key={att.id || idx}
                            className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs"
                          >
                            <div className="flex items-center gap-2">
                              <Paperclip className="w-3.5 h-3.5 text-blue-500" />
                              <span className="font-semibold text-slate-800 dark:text-slate-200">{att.name}</span>
                            </div>
                            <span className="text-[10px] text-slate-400">{att.size || "Document"}</span>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {/* Tab 3: Reassignment & Activity Log */}
                  {drawerTab === "activity" && (
                    <div className="space-y-2 pt-1 text-xs">
                      {activeTask.reassignmentHistory && activeTask.reassignmentHistory.length > 0 ? (
                        <div className="space-y-2">
                          <span className="text-[11px] font-bold text-slate-400">Assignment History</span>
                          {activeTask.reassignmentHistory.map((hist, idx) => (
                            <div
                              key={idx}
                              className="p-2 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800 text-[11px]"
                            >
                              <div className="flex items-center justify-between text-slate-400 mb-1">
                                <span>{formatDateTime(hist.reassignedAt)}</span>
                                <span className="font-semibold text-blue-600">{hist.reason || "Reassigned"}</span>
                              </div>
                              <p className="text-slate-700 dark:text-slate-300">
                                <strong>{hist.fromUserName || "Unassigned"}</strong> → <strong>{hist.toUserName}</strong>
                              </p>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-400 italic py-2">No reassignment activity recorded.</p>
                      )}
                    </div>
                  )}

                  {/* Drawer Footer Action Buttons (4 Buttons Matching Mockup) */}
                  <div className="grid grid-cols-4 gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <button
                      onClick={() => handleOpenEdit(activeTask)}
                      className="flex flex-col items-center justify-center p-2 rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/40 transition cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4 mb-0.5" />
                      <span className="text-[10px] font-bold">Edit</span>
                    </button>

                    <button
                      onClick={() => handleOpenReassign(activeTask)}
                      className="flex flex-col items-center justify-center p-2 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition cursor-pointer"
                    >
                      <UserCheck className="w-4 h-4 mb-0.5" />
                      <span className="text-[10px] font-bold">Reassign</span>
                    </button>

                    <button
                      onClick={() => handleOpenReview(activeTask)}
                      className="flex flex-col items-center justify-center p-2 rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50/50 dark:bg-amber-950/30 text-amber-600 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-900/40 transition cursor-pointer"
                    >
                      <ShieldCheck className="w-4 h-4 mb-0.5" />
                      <span className="text-[10px] font-bold">Review</span>
                    </button>

                    <button
                      onClick={() => handleCancelTask(activeTask)}
                      className="flex flex-col items-center justify-center p-2 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50/50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/40 transition cursor-pointer"
                    >
                      <Ban className="w-4 h-4 mb-0.5" />
                      <span className="text-[10px] font-bold">Cancel</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* MODAL 1: CREATE TASK MODAL (Pixel Matching Design Image) */}
      <CreateTaskModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        projects={projects}
        assigneeUsers={assigneeUsers}
        isDark={isDark}
        showToast={showToast}
        onSuccess={() => fetchData(true)}
      />

      {/* MODAL 2: REASSIGN TASK MODAL */}
      <ReassignTaskModal
        isOpen={isReassignModalOpen}
        onClose={() => setIsReassignModalOpen(false)}
        task={actionTask}
        assigneeUsers={assigneeUsers}
        isDark={isDark}
        showToast={showToast}
        onSuccess={() => fetchData(true)}
      />

      {/* MODAL 3: REVIEW COMPLETION MODAL */}
      <ReviewTaskModal
        isOpen={isReviewModalOpen}
        onClose={() => setIsReviewModalOpen(false)}
        task={actionTask}
        isDark={isDark}
        showToast={showToast}
        onSuccess={() => fetchData(true)}
      />

      {/* MODAL 4: EDIT TASK MODAL */}
      <EditTaskModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        task={actionTask}
        projects={projects}
        assigneeUsers={assigneeUsers}
        isDark={isDark}
        showToast={showToast}
        onSuccess={() => fetchData(true)}
      />

      {/* MODAL 5: ADD ATTACHMENT MODAL */}
      <AddAttachmentModal
        isOpen={isAttachmentModalOpen}
        onClose={() => setIsAttachmentModalOpen(false)}
        task={actionTask}
        isDark={isDark}
        showToast={showToast}
        onSuccess={() => fetchData(true)}
      />
    </div>
  );
}

// =========================================================================
// SUBCOMPONENT: KanbanCard
// =========================================================================
function KanbanCard({ task, isDark, isSelected, onSelect, renderPriorityBadge }) {
  return (
    <div
      onClick={onSelect}
      className={`p-3.5 rounded-xl border transition-all cursor-pointer shadow-xs ${
        isSelected
          ? "border-blue-500 ring-2 ring-blue-500/20 bg-blue-50/40 dark:bg-blue-950/40"
          : isDark
          ? "bg-slate-900/60 border-slate-800 hover:border-slate-700"
          : "bg-slate-50/80 border-slate-200/80 hover:border-slate-300"
      }`}
    >
      <div className="flex items-start justify-between gap-2 mb-1.5">
        <h5 className="font-bold text-xs text-slate-900 dark:text-white leading-tight">
          {task.taskName}
        </h5>
      </div>
      <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-2">
        {task.project?.projectName || "Building Project"}
      </p>

      <div className="flex items-center justify-between gap-2 mb-2">
        {renderPriorityBadge(task.priority)}
        <span className={`text-[11px] font-semibold ${
          task.isOverdue ? "text-rose-600" : "text-slate-500 dark:text-slate-400"
        }`}>
          {formatDate(task.dueDate)}
        </span>
      </div>

      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-1.5">
          <div className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300 text-[9px] font-bold flex items-center justify-center">
            {task.assignedTo?.fullName?.charAt(0) || "U"}
          </div>
          <span className="text-[10px] text-slate-600 dark:text-slate-300 truncate max-w-[80px]">
            {task.assignedTo?.fullName || "Unassigned"}
          </span>
        </div>
        <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400">
          {task.progressPercent || 0}%
        </span>
      </div>
    </div>
  );
}

// =========================================================================
// MODAL 1: CreateTaskModal (Matching Design Image Perfectly)
// =========================================================================
function CreateTaskModal({ isOpen, onClose, projects, assigneeUsers, isDark, showToast, onSuccess }) {
  const [taskName, setTaskName] = useState("");
  const [description, setDescription] = useState("");
  const [projectId, setProjectId] = useState(projects[0]?.id || "");
  const [relatedActivityId, setRelatedActivityId] = useState("");
  const [assignedToId, setAssignedToId] = useState("");
  const [startDate, setStartDate] = useState(new Date().toISOString().split("T")[0]);
  const [dueDate, setDueDate] = useState("");
  const [priority, setPriority] = useState("MEDIUM");
  const [instructions, setInstructions] = useState("");
  const [projectActivities, setProjectActivities] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (isOpen && projects.length > 0 && !projectId) {
      setProjectId(projects[0].id);
    }
  }, [isOpen, projects]);

  // Load activities of selected project
  useEffect(() => {
    if (projectId) {
      projectManagerService.getActivities(projectId).then((res) => {
        if (res.success && Array.isArray(res.data)) {
          setProjectActivities(res.data);
        } else {
          setProjectActivities([]);
        }
      });
    }
  }, [projectId]);

  // Calculate estimated duration
  const estimatedDuration = useMemo(() => {
    if (!startDate || !dueDate) return "Auto";
    const start = new Date(startDate);
    const due = new Date(dueDate);
    if (isNaN(start.getTime()) || isNaN(due.getTime()) || due < start) return "Auto";
    const diffDays = Math.max(1, Math.ceil((due.getTime() - start.getTime()) / (1000 * 3600 * 24)));
    return `${diffDays} days`;
  }, [startDate, dueDate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const newErrors = {};
    if (!taskName.trim()) newErrors.taskName = "Task title is required.";
    if (!description.trim()) newErrors.description = "Task description is required.";
    if (!projectId) newErrors.projectId = "Please select a project.";
    if (!assignedToId) newErrors.assignedToId = "Please assign a Site Engineer.";
    if (!dueDate) newErrors.dueDate = "Due date is required.";
    if (startDate && dueDate && new Date(dueDate) < new Date(startDate)) {
      newErrors.dueDate = "Due date cannot be earlier than start date.";
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        projectId,
        taskName: taskName.trim(),
        description: description.trim(),
        assignedToId,
        startDate,
        dueDate,
        priority,
        parentTaskId: relatedActivityId || null,
        instructions: instructions ? instructions.trim() : null,
      };

      const res = await projectManagerService.createTask(payload);
      if (res.success) {
        showToast("success", `Task "${taskName.trim()}" created successfully!`);
        // Reset form
        setTaskName("");
        setDescription("");
        setInstructions("");
        setDueDate("");
        setRelatedActivityId("");
        onClose();
        if (onSuccess) onSuccess();
      } else {
        showToast("error", res.message || "Failed to create task.");
      }
    } catch (e) {
      showToast("error", e.message || "Failed to create task.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className={`w-full max-w-2xl rounded-2xl border p-6 sm:p-7 shadow-2xl transition-all my-8 ${
        isDark ? "bg-[#0d1c33] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"
      }`}>
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
              <Plus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-900 dark:text-white">Create New Task</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Create a construction task and assign it to a Site Engineer.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4 text-xs">
          {/* Two Columns Layout */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {/* Left Column: Task Information */}
            <div className="space-y-3.5">
              <h4 className="font-bold text-xs text-slate-800 dark:text-slate-200 border-b pb-1.5 dark:border-slate-800">
                Task Information
              </h4>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Task Title <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Install foundation reinforcement"
                  value={taskName}
                  onChange={(e) => {
                    setTaskName(e.target.value);
                    if (errors.taskName) setErrors({ ...errors, taskName: null });
                  }}
                  className={`w-full px-3 py-2 rounded-xl border ${
                    errors.taskName ? "border-red-500" : "border-slate-200 dark:border-slate-700"
                  } bg-white dark:bg-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20`}
                />
                {errors.taskName && <span className="text-red-500 text-[11px] mt-0.5 block">{errors.taskName}</span>}
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Description <span className="text-red-500">*</span>
                </label>
                <textarea
                  required
                  rows={3}
                  placeholder="Describe the work and expected result..."
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    if (errors.description) setErrors({ ...errors, description: null });
                  }}
                  className={`w-full px-3 py-2 rounded-xl border ${
                    errors.description ? "border-red-500" : "border-slate-200 dark:border-slate-700"
                  } bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20`}
                />
                {errors.description && (
                  <span className="text-red-500 text-[11px] mt-0.5 block">{errors.description}</span>
                )}
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Project <span className="text-red-500">*</span>
                </label>
                <select
                  required
                  value={projectId}
                  onChange={(e) => {
                    setProjectId(e.target.value);
                    setRelatedActivityId("");
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.projectName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Related Activity (Optional)
                </label>
                <select
                  value={relatedActivityId}
                  onChange={(e) => setRelatedActivityId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                >
                  <option value="">Select activity (optional)</option>
                  {projectActivities.map((act) => (
                    <option key={act.id} value={act.id}>
                      {act.taskName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Right Column: Assignment & Schedule */}
            <div className="space-y-3.5">
              <h4 className="font-bold text-xs text-slate-800 dark:text-slate-200 border-b pb-1.5 dark:border-slate-800">
                Assignment & Schedule
              </h4>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Site Engineer <span className="text-red-500">*</span>
                </label>
                <select
                  required
                  value={assignedToId}
                  onChange={(e) => {
                    setAssignedToId(e.target.value);
                    if (errors.assignedToId) setErrors({ ...errors, assignedToId: null });
                  }}
                  className={`w-full px-3 py-2 rounded-xl border ${
                    errors.assignedToId ? "border-red-500" : "border-slate-200 dark:border-slate-700"
                  } bg-white dark:bg-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20`}
                >
                  <option value="">Select engineer</option>
                  {assigneeUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.fullName} ({u.email || "Engineer"})
                    </option>
                  ))}
                </select>
                {errors.assignedToId && (
                  <span className="text-red-500 text-[11px] mt-0.5 block">{errors.assignedToId}</span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Start Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Due Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={dueDate}
                    onChange={(e) => {
                      setDueDate(e.target.value);
                      if (errors.dueDate) setErrors({ ...errors, dueDate: null });
                    }}
                    className={`w-full px-3 py-2 rounded-xl border ${
                      errors.dueDate ? "border-red-500" : "border-slate-200 dark:border-slate-700"
                    } bg-white dark:bg-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20`}
                  />
                  {errors.dueDate && (
                    <span className="text-red-500 text-[11px] mt-0.5 block">{errors.dueDate}</span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Priority <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="CRITICAL">Critical</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Est. Duration
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={estimatedDuration}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold cursor-not-allowed"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Full-width Row: Additional Instructions */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Instructions (Optional)
            </label>
            <textarea
              rows={2}
              placeholder="Add any special instructions..."
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-md shadow-blue-600/20 transition cursor-pointer flex items-center gap-2"
            >
              {submitting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
              <span>Create Task</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// =========================================================================
// MODAL 2: ReassignTaskModal
// =========================================================================
function ReassignTaskModal({ isOpen, onClose, task, assigneeUsers, isDark, showToast, onSuccess }) {
  const [assignedToId, setAssignedToId] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (task) {
      setAssignedToId(task.assignedToId || "");
      setReason("");
    }
  }, [task, isOpen]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!assignedToId) {
      showToast("error", "Please select a Site Engineer.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await projectManagerService.reassignTask(task.id, {
        assignedToId,
        reason: reason.trim() || "Reassigned by Project Manager",
      });
      if (res.success) {
        showToast("success", "Task reassigned successfully!");
        onClose();
        if (onSuccess) onSuccess();
      } else {
        showToast("error", res.message || "Failed to reassign task.");
      }
    } catch (e) {
      showToast("error", e.message || "Failed to reassign task.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen || !task) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl transition-all ${
        isDark ? "bg-[#0d1c33] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"
      }`}>
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm">Reassign Task</h3>
              <p className="text-xs text-slate-400 truncate max-w-[240px]">{task.taskName}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600 transition">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5 text-xs">
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Currently Assigned:
            </label>
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-semibold">
              {task.assignedTo?.fullName || "Unassigned"}
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              New Site Engineer <span className="text-red-500">*</span>
            </label>
            <select
              required
              value={assignedToId}
              onChange={(e) => setAssignedToId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            >
              <option value="">Select Site Engineer...</option>
              {assigneeUsers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.fullName} ({u.email || "Engineer"})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Reassignment Reason / Handover Notes
            </label>
            <textarea
              rows={2.5}
              placeholder="e.g. Engineer reassigned due to workload adjustment on Building A..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-md shadow-emerald-600/20 transition cursor-pointer flex items-center gap-1.5"
            >
              {submitting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
              <span>Confirm Reassignment</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// =========================================================================
// MODAL 3: ReviewTaskModal (Completion Review: Approve or Request Revision)
// =========================================================================
function ReviewTaskModal({ isOpen, onClose, task, isDark, showToast, onSuccess }) {
  const [decision, setDecision] = useState("APPROVED");
  const [reviewNotes, setReviewNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (task) {
      setDecision(task.status === "UNDER_REVIEW" || task.progressPercent >= 90 ? "APPROVED" : "REVISION_REQUESTED");
      setReviewNotes("");
    }
  }, [task, isOpen]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await projectManagerService.reviewTask(task.id, {
        decision,
        reviewNotes: reviewNotes.trim() || undefined,
      });

      if (res.success) {
        showToast(
          "success",
          decision === "APPROVED"
            ? "Task approved and marked completed!"
            : "Revision requested and task returned to In Progress."
        );
        onClose();
        if (onSuccess) onSuccess();
      } else {
        showToast("error", res.message || "Failed to review task.");
      }
    } catch (e) {
      showToast("error", e.message || "Failed to review task.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen || !task) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl transition-all ${
        isDark ? "bg-[#0d1c33] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"
      }`}>
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm">Review Task Completion</h3>
              <p className="text-xs text-slate-400 truncate max-w-[240px]">{task.taskName}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600 transition">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4 text-xs">
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-2">
              Review Decision <span className="text-red-500">*</span>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setDecision("APPROVED")}
                className={`p-3 rounded-xl border text-center transition cursor-pointer font-bold ${
                  decision === "APPROVED"
                    ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                    : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                }`}
              >
                Approve Completion (100%)
              </button>
              <button
                type="button"
                onClick={() => setDecision("REVISION_REQUESTED")}
                className={`p-3 rounded-xl border text-center transition cursor-pointer font-bold ${
                  decision === "REVISION_REQUESTED"
                    ? "bg-amber-600 text-white border-amber-600 shadow-sm"
                    : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                }`}
              >
                Request Revision
              </button>
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Review Notes & Feedback
            </label>
            <textarea
              rows={3}
              placeholder={
                decision === "APPROVED"
                  ? "e.g. Work inspected on site and verified according to project specs. Signoff granted."
                  : "e.g. Additional curing time required for concrete slab. Please re-inspect and submit evidence."
              }
              value={reviewNotes}
              onChange={(e) => setReviewNotes(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`px-4 py-2 rounded-xl text-white font-bold transition cursor-pointer flex items-center gap-1.5 ${
                decision === "APPROVED" ? "bg-emerald-600 hover:bg-emerald-700" : "bg-amber-600 hover:bg-amber-700"
              }`}
            >
              {submitting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
              <span>Submit Decision</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// =========================================================================
// MODAL 4: EditTaskModal
// =========================================================================
function EditTaskModal({ isOpen, onClose, task, projects, assigneeUsers, isDark, showToast, onSuccess }) {
  const [taskName, setTaskName] = useState("");
  const [description, setDescription] = useState("");
  const [assignedToId, setAssignedToId] = useState("");
  const [priority, setPriority] = useState("MEDIUM");
  const [status, setStatus] = useState("PENDING");
  const [progressPercent, setProgressPercent] = useState(0);
  const [dueDate, setDueDate] = useState("");
  const [instructions, setInstructions] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (task) {
      setTaskName(task.taskName || "");
      setDescription(task.description || "");
      setAssignedToId(task.assignedToId || "");
      setPriority(task.priority || "MEDIUM");
      setStatus(task.status || "PENDING");
      setProgressPercent(task.progressPercent || 0);
      setDueDate(task.dueDate ? task.dueDate.split("T")[0] : "");
      setInstructions(task.instructions || "");
    }
  }, [task, isOpen]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!taskName.trim()) {
      showToast("error", "Task title cannot be empty.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        taskName: taskName.trim(),
        description: description.trim(),
        assignedToId: assignedToId || null,
        priority,
        status,
        progressPercent: parseInt(progressPercent, 10) || 0,
        dueDate: dueDate || null,
        instructions: instructions ? instructions.trim() : null,
      };

      const res = await projectManagerService.updateTask(task.id, payload);
      if (res.success) {
        showToast("success", "Task updated successfully!");
        onClose();
        if (onSuccess) onSuccess();
      } else {
        showToast("error", res.message || "Failed to update task.");
      }
    } catch (e) {
      showToast("error", e.message || "Failed to update task.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen || !task) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className={`w-full max-w-lg rounded-2xl border p-6 shadow-2xl transition-all my-8 ${
        isDark ? "bg-[#0d1c33] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"
      }`}>
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Edit2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm">Edit Construction Task</h3>
              <p className="text-xs text-slate-400">{task.project?.projectName}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600 transition">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5 text-xs">
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Task Title</label>
            <input
              type="text"
              required
              value={taskName}
              onChange={(e) => setTaskName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Description</label>
            <textarea
              rows={2.5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="CRITICAL">Critical</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                <option value="PENDING">Pending</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="UNDER_REVIEW">Under Review</option>
                <option value="COMPLETED">Completed</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Due Date</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Progress ({progressPercent}%)
              </label>
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={progressPercent}
                onChange={(e) => setProgressPercent(e.target.value)}
                className="w-full mt-2 accent-blue-600 cursor-pointer"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Instructions
            </label>
            <textarea
              rows={2}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-md shadow-blue-600/20 transition cursor-pointer flex items-center gap-1.5"
            >
              {submitting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
              <span>Save Changes</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// =========================================================================
// MODAL 5: AddAttachmentModal
// =========================================================================
function AddAttachmentModal({ isOpen, onClose, task, isDark, showToast, onSuccess }) {
  const [fileName, setFileName] = useState("");
  const [fileType, setFileType] = useState("Inspection Photo");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!fileName.trim()) return;

    setSubmitting(true);
    try {
      const res = await projectManagerService.addAttachment(task.id, {
        name: fileName.trim(),
        type: fileType,
        size: "1.2 MB",
        url: "#",
      });

      if (res.success) {
        showToast("success", "Attachment registered successfully!");
        setFileName("");
        onClose();
        if (onSuccess) onSuccess();
      } else {
        showToast("error", res.message || "Failed to add attachment.");
      }
    } catch (e) {
      showToast("error", e.message || "Failed to add attachment.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen || !task) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className={`w-full max-w-sm rounded-2xl border p-6 shadow-2xl transition-all ${
        isDark ? "bg-[#0d1c33] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"
      }`}>
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <UploadCloud className="w-5 h-5 text-blue-600" />
            <h3 className="font-bold text-sm">Add Task Attachment</h3>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600 transition">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5 text-xs">
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Attachment Name / Title <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Concrete Compression Test Report.pdf"
              value={fileName}
              onChange={(e) => setFileName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Document Category</label>
            <select
              value={fileType}
              onChange={(e) => setFileType(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              <option value="Inspection Photo">Inspection Photo</option>
              <option value="Compliance Certificate">Compliance Certificate</option>
              <option value="Test Results">Test Results</option>
              <option value="Field Notes">Field Notes</option>
            </select>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-md shadow-blue-600/20 transition cursor-pointer flex items-center gap-1.5"
            >
              {submitting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
              <span>Upload Document</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
