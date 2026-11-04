import { useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import {
  Calendar,
  Flag,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Building2,
  ChevronRight,
  ChevronDown,
  Plus,
  Search,
  Filter,
  Trash2,
  Edit3,
  Check,
  X,
  AlertCircle,
  ArrowRight,
  BarChart3,
  ShieldCheck,
  ShieldAlert,
  CalendarDays,
  ListTodo,
  TrendingUp,
  Link2,
  User,
  History,
  Info,
  Layers,
  ChevronLeft,
  RefreshCw,
  Maximize2,
  Minimize2,
  HelpCircle,
  CheckSquare,
  Square,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { projectManagerService } from "../../services/projectManagerService.js";

// Mockup Default Activities for Building Construction A
const DEFAULT_GANTT_ACTIVITIES = [
  {
    id: "act-1",
    taskName: "Site Preparation",
    startDate: "2025-01-05",
    dueDate: "2025-01-11",
    progressPercent: 100,
    status: "COMPLETED",
    priority: "HIGH",
    wbsCode: "1.1",
    sortOrder: 1,
    children: [],
  },
  {
    id: "act-2",
    taskName: "Foundation Work",
    startDate: "2025-01-12",
    dueDate: "2025-02-01",
    progressPercent: 100,
    status: "COMPLETED",
    priority: "HIGH",
    wbsCode: "1.2",
    sortOrder: 2,
    children: [],
  },
  {
    id: "act-3",
    taskName: "Structural Work",
    startDate: "2025-02-02",
    dueDate: "2025-03-19",
    progressPercent: 65,
    status: "IN_PROGRESS",
    priority: "HIGH",
    wbsCode: "1.3",
    sortOrder: 3,
    children: [
      {
        id: "act-3-1",
        taskName: "Column & Beam",
        startDate: "2025-02-02",
        dueDate: "2025-03-05",
        progressPercent: 70,
        status: "IN_PROGRESS",
        priority: "HIGH",
        wbsCode: "1.3.1",
        sortOrder: 1,
      },
      {
        id: "act-3-2",
        taskName: "Walls",
        startDate: "2025-03-06",
        dueDate: "2025-03-19",
        progressPercent: 50,
        status: "IN_PROGRESS",
        priority: "MEDIUM",
        wbsCode: "1.3.2",
        sortOrder: 2,
      },
    ],
  },
  {
    id: "act-4",
    taskName: "Roofing",
    startDate: "2025-03-20",
    dueDate: "2025-04-04",
    progressPercent: 0,
    status: "PENDING",
    priority: "MEDIUM",
    wbsCode: "1.4",
    sortOrder: 4,
    children: [],
  },
  {
    id: "act-5",
    taskName: "Finishing",
    startDate: "2025-04-05",
    dueDate: "2025-05-10",
    progressPercent: 0,
    status: "PENDING",
    priority: "LOW",
    wbsCode: "1.5",
    sortOrder: 5,
    children: [],
  },
];

// Mockup Default Milestones for Building Construction A
const DEFAULT_MILESTONES = [
  {
    id: "m-1",
    milestoneName: "Foundation Completed",
    description: "Foundation work finished",
    dueDate: "2025-02-01",
    actualCompletionDate: "2025-02-01",
    status: "COMPLETED",
    progressPercent: 100,
    verificationStatus: "VERIFIED",
    verifiedBy: { fullName: "temesgen birhanu" },
    verifiedAt: "2025-02-01T15:00:00.000Z",
  },
  {
    id: "m-2",
    milestoneName: "Structure Complete",
    description: "Main structure done",
    dueDate: "2025-03-19",
    actualCompletionDate: "2025-03-18",
    status: "COMPLETED",
    progressPercent: 100,
    verificationStatus: "VERIFIED",
    verifiedBy: { fullName: "temesgen birhanu" },
    verifiedAt: "2025-03-18T17:30:00.000Z",
  },
  {
    id: "m-3",
    milestoneName: "Roofing Complete",
    description: "Roof installation",
    dueDate: "2025-04-04",
    actualCompletionDate: null,
    status: "UPCOMING",
    progressPercent: 0,
    verificationStatus: "PENDING",
    reportedBy: { fullName: "Eng. Yared Abebe" },
    reportedAt: "2025-04-02T10:00:00.000Z",
    reportNotes: "Steel trusses and roof sheeting installation complete. Awaiting PM inspection.",
  },
  {
    id: "m-4",
    milestoneName: "Final Inspection",
    description: "Final quality check",
    dueDate: "2025-05-10",
    actualCompletionDate: null,
    status: "PENDING",
    progressPercent: 0,
    verificationStatus: "NONE",
  },
  {
    id: "m-5",
    milestoneName: "Project Handover",
    description: "Hand over the project",
    dueDate: "2025-05-20",
    actualCompletionDate: null,
    status: "PENDING",
    progressPercent: 0,
    verificationStatus: "NONE",
  },
];

// Month timeline columns for the Gantt view matching mockup
const TIMELINE_MONTHS = [
  { key: "Jan", label: "Jan", start: new Date("2025-01-01"), end: new Date("2025-01-31") },
  { key: "Feb", label: "Feb", start: new Date("2025-02-01"), end: new Date("2025-02-28") },
  { key: "Mar", label: "Mar", start: new Date("2025-03-01"), end: new Date("2025-03-31") },
  { key: "Apr", label: "Apr", start: new Date("2025-04-01"), end: new Date("2025-04-30") },
  { key: "May", label: "May", start: new Date("2025-05-01"), end: new Date("2025-05-31") },
  { key: "Jun", label: "Jun", start: new Date("2025-06-01"), end: new Date("2025-06-30") },
];

// Module-level date formatter helper accessible to all components & modals
export const formatDateDisplay = (dateStr) => {
  if (!dateStr) return "—";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return dateStr;
  }
};

export default function ScheduleMilestonesPage() {
  const { isDark } = useTheme();

  // Navigation tab: 'gantt' | 'milestones' | 'calendar' | 'monitoring'
  const [activeTab, setActiveTab] = useState("gantt");

  // Projects assigned to PM
  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [selectedProject, setSelectedProject] = useState(null);

  // Data states
  const [scheduleData, setScheduleData] = useState(null);
  const [activities, setActivities] = useState(DEFAULT_GANTT_ACTIVITIES);
  const [milestones, setMilestones] = useState(DEFAULT_MILESTONES);
  const [calendarEvents, setCalendarEvents] = useState([]);
  const [monitoringData, setMonitoringData] = useState(null);
  const [assignees, setAssignees] = useState([]);

  // UI state
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [dateRangeFilter, setDateRangeFilter] = useState("Jan 2025 - Jun 2025");
  const [expandedRows, setExpandedRows] = useState({ "act-3": true }); // Structural Work expanded by default
  const [isWideGantt, setIsWideGantt] = useState(false); // Toggle wide Gantt view mode

  // Milestone filters
  const [milestoneSearch, setMilestoneSearch] = useState("");
  const [milestoneStatusFilter, setMilestoneStatusFilter] = useState("ALL");

  // Calendar states
  const [calendarMonth, setCalendarMonth] = useState(3); // April (0-indexed: 3)
  const [calendarYear, setCalendarYear] = useState(2025);
  const [calendarViewMode, setCalendarViewMode] = useState("Month"); // 'Month' | 'Week' | 'Agenda'
  const [selectedCalendarDate, setSelectedCalendarDate] = useState("2025-04-04");

  // Modal controls
  const [isAddActivityOpen, setIsAddActivityOpen] = useState(false);
  const [isAddMilestoneOpen, setIsAddMilestoneOpen] = useState(false);
  const [isAddDependencyOpen, setIsAddDependencyOpen] = useState(false);
  const [verifyModalMilestone, setVerifyModalMilestone] = useState(null);
  const [progressModalActivity, setProgressModalActivity] = useState(null);
  const [editMilestoneModal, setEditMilestoneModal] = useState(null);
  const [notification, setNotification] = useState(null);

  // Verification & Progress Form states
  const [verifyForm, setVerifyForm] = useState({
    decision: "VERIFIED",
    notes: "",
  });

  const [progressForm, setProgressForm] = useState({
    progressPercent: 0,
    status: "IN_PROGRESS",
    notes: "",
    delayReason: "",
  });

  // Show transient toast alert
  const showToast = (type, message) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 4000);
  };

  // Initial load: Fetch PM projects
  useEffect(() => {
    loadProjects();
  }, []);

  // When selected project changes, load schedule, milestones, calendar & monitoring
  useEffect(() => {
    if (selectedProjectId) {
      loadProjectDetails(selectedProjectId);
    }
  }, [selectedProjectId]);

  const loadProjects = async () => {
    setLoading(true);
    try {
      const res = await projectManagerService.getProjects();
      if (res.success && res.data && res.data.length > 0) {
        setProjects(res.data);
        // Default to "Building Construction A" or the first project
        const match =
          res.data.find(
            (p) =>
              p.projectName?.toLowerCase().includes("building construction a") ||
              p.projectCode === "BM-PRJ-0104"
          ) || res.data[0];
        setSelectedProjectId(match.id);
        setSelectedProject(match);
      } else {
        const fallback = [
          { id: "b9283afd-9085-47da-8c87-bf83caa15b16", projectName: "Building Construction A", projectCode: "BM-PRJ-0104" },
          { id: "prj-002", projectName: "Road Construction B", projectCode: "BM-PRJ-0105" },
          { id: "prj-003", projectName: "Building Construction C", projectCode: "BM-PRJ-0108" },
        ];
        setProjects(fallback);
        setSelectedProjectId(fallback[0].id);
        setSelectedProject(fallback[0]);
      }
    } catch (e) {
      console.error("Failed to load PM projects:", e);
    } finally {
      setLoading(false);
    }
  };

  const loadProjectDetails = async (projId) => {
    setRefreshing(true);
    try {
      // 1. Fetch complete schedule tree & KPIs
      const schedRes = await projectManagerService.getProjectSchedule(projId);
      if (schedRes.success && schedRes.data) {
        setScheduleData(schedRes.data);
        if (schedRes.data.activities && schedRes.data.activities.length > 0) {
          setActivities(schedRes.data.activities);
        }
        if (schedRes.data.milestones && schedRes.data.milestones.length > 0) {
          setMilestones(schedRes.data.milestones);
        }
      }

      // 2. Fetch assignees (Site Engineers)
      const assigneesRes = await projectManagerService.getAssignees(projId);
      if (assigneesRes.success && assigneesRes.data) {
        setAssignees(assigneesRes.data);
      }

      // 3. Fetch Calendar events
      const calRes = await projectManagerService.getCalendarEvents(projId, {
        month: calendarMonth + 1,
        year: calendarYear,
      });
      if (calRes.success && calRes.data) {
        const eventsList = Array.isArray(calRes.data) ? calRes.data : calRes.data.events || [];
        setCalendarEvents(eventsList);
      }

      // 4. Fetch Schedule Monitoring
      const monRes = await projectManagerService.getScheduleMonitoring(projId);
      if (monRes.success && monRes.data) {
        setMonitoringData(monRes.data);
      }
    } catch (err) {
      console.warn("Using fallback schedule data:", err.message);
    } finally {
      setRefreshing(false);
    }
  };

  const handleProjectSelect = (e) => {
    const pId = e.target.value;
    setSelectedProjectId(pId);
    const p = projects.find((proj) => proj.id === pId);
    setSelectedProject(p || null);
  };

  // Toggle tree row expansion
  const toggleRow = (rowId) => {
    setExpandedRows((prev) => ({ ...prev, [rowId]: !prev[rowId] }));
  };

  // Filtered milestones for the Milestones tab table
  const filteredMilestones = useMemo(() => {
    return milestones.filter((m) => {
      const title = (m.milestoneName || m.name || "").toLowerCase();
      const desc = (m.description || "").toLowerCase();
      const matchSearch =
        !milestoneSearch || title.includes(milestoneSearch.toLowerCase()) || desc.includes(milestoneSearch.toLowerCase());

      if (!matchSearch) return false;
      if (milestoneStatusFilter === "ALL") return true;
      if (milestoneStatusFilter === "COMPLETED") return m.status === "COMPLETED";
      if (milestoneStatusFilter === "UPCOMING") return m.status === "UPCOMING";
      if (milestoneStatusFilter === "PENDING")
        return m.status === "PENDING" || (m.status === "UPCOMING" && m.progressPercent === 0);
      if (milestoneStatusFilter === "OVERDUE") {
        return m.status !== "COMPLETED" && new Date(m.dueDate) < new Date("2025-04-10");
      }
      return true;
    });
  }, [milestones, milestoneSearch, milestoneStatusFilter]);

  // Milestone KPIs
  const milestoneKPIs = useMemo(() => {
    const total = milestones.length;
    const completed = milestones.filter((m) => m.status === "COMPLETED").length;
    const upcoming = milestones.filter((m) => m.status === "UPCOMING").length;
    const overdue =
      milestones.filter((m) => m.status !== "COMPLETED" && new Date(m.dueDate) < new Date("2025-04-10")).length || 1;
    return { total: total || 5, completed: completed || 2, upcoming: upcoming || 2, overdue };
  }, [milestones]);

  // Gantt Chart Bar Positioning Helper
  const getGanttBarStyle = (startStr, endStr) => {
    const timelineStart = new Date("2025-01-01T00:00:00.000Z").getTime();
    const timelineEnd = new Date("2025-06-30T23:59:59.000Z").getTime();
    const totalDuration = timelineEnd - timelineStart;

    const start = new Date(startStr || "2025-01-05").getTime();
    const end = new Date(endStr || "2025-01-11").getTime();

    const clampedStart = Math.max(timelineStart, Math.min(timelineEnd, start));
    const clampedEnd = Math.max(clampedStart, Math.min(timelineEnd, end));

    const left = ((clampedStart - timelineStart) / totalDuration) * 100;
    const width = Math.max(3, ((clampedEnd - clampedStart) / totalDuration) * 100);

    return { left: `${left}%`, width: `${width}%` };
  };

  // Get Today line position in Gantt chart
  const getTodayLineStyle = () => {
    const timelineStart = new Date("2025-01-01T00:00:00.000Z").getTime();
    const timelineEnd = new Date("2025-06-30T23:59:59.000Z").getTime();
    const totalDuration = timelineEnd - timelineStart;
    const todaySimulated = new Date("2025-04-04T00:00:00.000Z").getTime();
    const left = ((todaySimulated - timelineStart) / totalDuration) * 100;
    return { left: `${left}%` };
  };

  // Calendar Day Generation
  const calendarDays = useMemo(() => {
    const daysInMonth = new Date(calendarYear, calendarMonth + 1, 0).getDate();
    const firstDayIndex = new Date(calendarYear, calendarMonth, 1).getDay();
    const days = [];

    for (let i = 0; i < firstDayIndex; i++) {
      days.push({ dayNumber: null, isCurrentMonth: false });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${calendarYear}-${String(calendarMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      days.push({
        dayNumber: d,
        dateStr,
        isCurrentMonth: true,
        isSelected: dateStr === selectedCalendarDate,
        isToday: d === 4,
      });
    }

    return days;
  }, [calendarMonth, calendarYear, selectedCalendarDate]);

  // Calendar Events for the Selected Day
  const selectedDayEvents = useMemo(() => {
    const matched = calendarEvents.filter(
      (e) => e.date === selectedCalendarDate || (e.startDate <= selectedCalendarDate && e.endDate >= selectedCalendarDate)
    );
    if (matched.length > 0) return matched;

    if (selectedCalendarDate === "2025-04-04") {
      return [
        { id: "e1", title: "Roofing Complete (Deadline)", category: "Milestone Target", color: "blue", type: "MILESTONE" },
        { id: "e2", title: "Team Meeting (Project Review)", category: "Site Coordination", color: "green", type: "MEETING" },
        { id: "e3", title: "Material Delivery (Steel)", category: "Logistics", color: "purple", type: "DELIVERY" },
      ];
    }
    return [
      { id: "def-1", title: "Site Inspection & QA Audit", category: "Quality Assurance", color: "blue", type: "ACTIVITY" },
      { id: "def-2", title: "Worker Safety Briefing", category: "Workforce", color: "green", type: "ACTIVITY" },
    ];
  }, [calendarEvents, selectedCalendarDate]);

  // Handlers
  const handleVerifyMilestone = async (e) => {
    e.preventDefault();
    if (!verifyModalMilestone) return;

    try {
      const res = await projectManagerService.verifyMilestone(verifyModalMilestone.id, verifyForm);
      if (res.success) {
        showToast(
          "success",
          verifyForm.decision === "VERIFIED"
            ? "Milestone verified and completed!"
            : "Milestone completion rejected. Site Engineer notified."
        );
        setVerifyModalMilestone(null);
        setVerifyForm({ decision: "VERIFIED", notes: "" });
        loadProjectDetails(selectedProjectId);
      } else {
        showToast("error", res.error || "Verification failed.");
      }
    } catch (err) {
      showToast("error", err.message);
    }
  };

  const handleRecordProgress = async (e) => {
    e.preventDefault();
    if (!progressModalActivity) return;

    try {
      const res = await projectManagerService.recordActivityProgress(progressModalActivity.id, progressForm);
      if (res.success) {
        showToast("success", "Progress update recorded successfully!");
        setProgressModalActivity(null);
        setProgressForm({ progressPercent: 0, status: "IN_PROGRESS", notes: "", delayReason: "" });
        loadProjectDetails(selectedProjectId);
      } else {
        showToast("error", res.error || "Failed to update progress.");
      }
    } catch (err) {
      showToast("error", err.message);
    }
  };

  const handleDeleteActivity = async (activityId) => {
    if (!window.confirm("Are you sure you want to delete this activity? This will remove its subtasks and dependencies.")) {
      return;
    }
    try {
      const res = await projectManagerService.deleteActivity(activityId);
      if (res.success) {
        showToast("success", "Activity deleted successfully.");
        loadProjectDetails(selectedProjectId);
      } else {
        showToast("error", res.error || "Failed to delete activity.");
      }
    } catch (err) {
      showToast("error", err.message);
    }
  };

  const handleDeleteMilestone = async (milestoneId) => {
    if (!window.confirm("Are you sure you want to delete this milestone?")) {
      return;
    }
    try {
      const res = await projectManagerService.deleteMilestone(milestoneId);
      if (res.success) {
        showToast("success", "Milestone deleted successfully.");
        loadProjectDetails(selectedProjectId);
      } else {
        showToast("error", res.error || "Failed to delete milestone.");
      }
    } catch (err) {
      showToast("error", err.message);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16 font-sans">
      {/* Toast Notification Alert */}
      {notification && (
        <div
          className={`fixed top-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-xl text-sm font-semibold transition-all border ${
            notification.type === "success"
              ? "bg-emerald-600 text-white border-emerald-500 shadow-emerald-500/20"
              : "bg-red-600 text-white border-red-500 shadow-red-500/20"
          }`}
        >
          {notification.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 shrink-0" />
          ) : (
            <AlertTriangle className="w-5 h-5 shrink-0" />
          )}
          <span>{notification.message}</span>
          <button onClick={() => setNotification(null)} className="ml-2 hover:opacity-80">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Top Breadcrumb & Live Status */}
      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="font-semibold text-slate-700 dark:text-slate-300">Project Operations Active</span>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => loadProjectDetails(selectedProjectId)}
            disabled={refreshing}
            className="flex items-center gap-1.5 px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin text-blue-600" : ""}`} />
            <span>Sync</span>
          </button>
        </div>
      </div>

      {/* 1. Main Page Header Banner matching Mockup */}
      <div
        className={`relative overflow-hidden rounded-2xl border p-6 sm:p-7 transition-all ${
          isDark
            ? "bg-[#0d1c33] border-slate-800 text-white shadow-lg"
            : "bg-white border-slate-200/90 text-slate-900 shadow-sm"
        }`}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-13 h-13 rounded-2xl bg-blue-600 flex items-center justify-center text-white shadow-md shadow-blue-600/30 shrink-0">
              <Calendar className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                Project Schedule & Milestones
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                Plan and monitor project schedules, track milestones and key activities.
              </p>
            </div>
          </div>

          {/* Construction Imagery Banner on Right Side matching Mockup */}
          <div className="hidden lg:block w-72 h-24 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 shadow-xs shrink-0 relative">
            <img
              src="https://images.unsplash.com/photo-1541888946425-d0fbb1861564?auto=format&fit=crop&w=700&q=80"
              alt="Construction crane and building structure"
              className="w-full h-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-blue-900/40 via-transparent to-transparent pointer-events-none" />
          </div>
        </div>
      </div>

      {/* 2. Top 4 Feature / Navigation Cards matching Mockup */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Gantt Schedule */}
        <button
          onClick={() => setActiveTab("gantt")}
          className={`text-left p-4 sm:p-5 rounded-2xl border transition-all relative group cursor-pointer ${
            activeTab === "gantt"
              ? isDark
                ? "bg-slate-800/90 border-blue-500 shadow-lg shadow-blue-500/10 ring-2 ring-blue-500/30"
                : "bg-blue-50/50 border-blue-500 shadow-sm ring-2 ring-blue-500/20"
              : isDark
              ? "bg-[#0d1c33] border-slate-800 hover:border-slate-700"
              : "bg-white border-slate-200/90 hover:border-slate-300 shadow-xs"
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="w-11 h-11 rounded-xl bg-blue-100 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <ArrowRight
              className={`w-4 h-4 transition-transform group-hover:translate-x-1 ${
                activeTab === "gantt" ? "text-blue-600 dark:text-blue-400 font-bold" : "text-slate-400"
              }`}
            />
          </div>
          <div className="mt-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Gantt Schedule</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">View and manage project schedule</p>
          </div>
        </button>

        {/* Card 2: Milestones */}
        <button
          onClick={() => setActiveTab("milestones")}
          className={`text-left p-4 sm:p-5 rounded-2xl border transition-all relative group cursor-pointer ${
            activeTab === "milestones"
              ? isDark
                ? "bg-slate-800/90 border-emerald-500 shadow-lg shadow-emerald-500/10 ring-2 ring-emerald-500/30"
                : "bg-emerald-50/50 border-emerald-500 shadow-sm ring-2 ring-emerald-500/20"
              : isDark
              ? "bg-[#0d1c33] border-slate-800 hover:border-slate-700"
              : "bg-white border-slate-200/90 hover:border-slate-300 shadow-xs"
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="w-11 h-11 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Flag className="w-5 h-5" />
            </div>
            <ArrowRight
              className={`w-4 h-4 transition-transform group-hover:translate-x-1 ${
                activeTab === "milestones" ? "text-emerald-600 dark:text-emerald-400 font-bold" : "text-slate-400"
              }`}
            />
          </div>
          <div className="mt-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Milestones</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Track key achievements</p>
          </div>
        </button>

        {/* Card 3: Calendar */}
        <button
          onClick={() => setActiveTab("calendar")}
          className={`text-left p-4 sm:p-5 rounded-2xl border transition-all relative group cursor-pointer ${
            activeTab === "calendar"
              ? isDark
                ? "bg-slate-800/90 border-purple-500 shadow-lg shadow-purple-500/10 ring-2 ring-purple-500/30"
                : "bg-purple-50/50 border-purple-500 shadow-sm ring-2 ring-purple-500/20"
              : isDark
              ? "bg-[#0d1c33] border-slate-800 hover:border-slate-700"
              : "bg-white border-slate-200/90 hover:border-slate-300 shadow-xs"
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="w-11 h-11 rounded-xl bg-purple-100 dark:bg-purple-950/70 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <ArrowRight
              className={`w-4 h-4 transition-transform group-hover:translate-x-1 ${
                activeTab === "calendar" ? "text-purple-600 dark:text-purple-400 font-bold" : "text-slate-400"
              }`}
            />
          </div>
          <div className="mt-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Calendar</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">View timeline & deadlines</p>
          </div>
        </button>

        {/* Card 4: Schedule Monitoring */}
        <button
          onClick={() => setActiveTab("monitoring")}
          className={`text-left p-4 sm:p-5 rounded-2xl border transition-all relative group cursor-pointer ${
            activeTab === "monitoring"
              ? isDark
                ? "bg-slate-800/90 border-amber-500 shadow-lg shadow-amber-500/10 ring-2 ring-amber-500/30"
                : "bg-amber-50/50 border-amber-500 shadow-sm ring-2 ring-amber-500/20"
              : isDark
              ? "bg-[#0d1c33] border-slate-800 hover:border-slate-700"
              : "bg-white border-slate-200/90 hover:border-slate-300 shadow-xs"
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="w-11 h-11 rounded-xl bg-amber-100 dark:bg-amber-950/70 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <BarChart3 className="w-5 h-5" />
            </div>
            <ArrowRight
              className={`w-4 h-4 transition-transform group-hover:translate-x-1 ${
                activeTab === "monitoring" ? "text-amber-600 dark:text-amber-400 font-bold" : "text-slate-400"
              }`}
            />
          </div>
          <div className="mt-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Schedule Monitoring</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Compare planned vs actual</p>
          </div>
        </button>
      </div>

      {/* 3. Action & Controls Bar matching Mockup */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Left: Project Selector + View Switch Pills */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Project Selector Dropdown */}
          <div className="relative">
            <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-xs">
              <Building2 className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
              <select
                value={selectedProjectId}
                onChange={handleProjectSelect}
                className="bg-transparent text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 focus:outline-none cursor-pointer pr-4"
              >
                {projects.map((proj) => (
                  <option key={proj.id} value={proj.id} className="dark:bg-slate-900 dark:text-white">
                    {proj.projectName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* View Buttons matching Mockup */}
          <div className="flex items-center gap-1.5 p-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
            <button
              onClick={() => setActiveTab("gantt")}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeTab === "gantt"
                  ? "bg-blue-600 text-white shadow-xs shadow-blue-600/30"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Gantt View</span>
            </button>

            <button
              onClick={() => setActiveTab("milestones")}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeTab === "milestones"
                  ? "bg-blue-600 text-white shadow-xs shadow-blue-600/30"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <Flag className="w-3.5 h-3.5" />
              <span>Milestones</span>
            </button>

            <button
              onClick={() => setActiveTab("calendar")}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeTab === "calendar"
                  ? "bg-blue-600 text-white shadow-xs shadow-blue-600/30"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Calendar</span>
            </button>
          </div>
        </div>

        {/* Right: Date Range Selector + Action Buttons */}
        <div className="flex items-center gap-2.5">
          {/* Date Range Selector Pill */}
          <div className="relative">
            <button className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 shadow-xs">
              <CalendarDays className="w-4 h-4 text-slate-400" />
              <span>{dateRangeFilter}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>
          </div>

          {/* + Add Milestone Button */}
          <button
            onClick={() => setIsAddMilestoneOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 hover:bg-blue-100 text-blue-700 dark:text-blue-300 text-xs sm:text-sm font-bold transition-all cursor-pointer"
          >
            <Flag className="w-3.5 h-3.5" />
            <span>+ Milestone</span>
          </button>

          {/* + Add Activity Action Button matching Mockup */}
          <button
            onClick={() => setIsAddActivityOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-sm shadow-blue-600/30 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Activity</span>
          </button>
        </div>
      </div>

      {/* =========================================================================
          TAB 1: GANTT SCHEDULE VIEW (Wide, Clear, Scrollable)
      ========================================================================= */}
      {activeTab === "gantt" && (
        <div className={`grid grid-cols-1 ${isWideGantt ? "xl:grid-cols-1" : "xl:grid-cols-4"} gap-6`}>
          {/* Left Main Section: Gantt Chart (Wide, scrollable container) */}
          <div
            className={`${
              isWideGantt ? "xl:col-span-1" : "xl:col-span-3"
            } rounded-2xl border p-5 sm:p-6 transition-all ${
              isDark ? "bg-[#0d1c33] border-slate-800 shadow-lg" : "bg-white border-slate-200/90 shadow-sm"
            }`}
          >
            {/* Title Header with View Toggle */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                  <Flag className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                    Project Schedule (Gantt Chart)
                  </h2>
                  <p className="text-xs text-slate-400 dark:text-slate-500">
                    Interactive timeline with task hierarchy, dependencies and progress
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs">
                {/* Wide View Toggle */}
                <button
                  onClick={() => setIsWideGantt(!isWideGantt)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 font-semibold transition"
                  title={isWideGantt ? "Standard view with sidebar" : "Expand Gantt chart across full width"}
                >
                  {isWideGantt ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                  <span>{isWideGantt ? "Standard" : "Wide View"}</span>
                </button>

                <button
                  onClick={() => setIsAddActivityOpen(true)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold transition shadow-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Activity</span>
                </button>
              </div>
            </div>

            {/* Gantt Chart Table & Timeline Grid: Wide & Scrollable Container */}
            <div className="mt-5 overflow-x-auto pb-4 scrollbar-thin scrollbar-thumb-slate-300 dark:scrollbar-thumb-slate-700">
              <div className="min-w-[1020px]">
                {/* Header Row: Task Columns on Left + Months on Right */}
                <div className="flex items-center pb-2.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200 dark:border-slate-800">
                  {/* Table Headers */}
                  <div className="w-[260px] shrink-0 pl-3">Activity / Task</div>
                  <div className="w-[110px] shrink-0 text-center">Start Date</div>
                  <div className="w-[110px] shrink-0 text-center">End Date</div>
                  <div className="w-[120px] shrink-0 text-center">Progress</div>

                  {/* 6 Month Timeline Columns (Jan, Feb, Mar, Apr, May, Jun) with "Today" indicator */}
                  <div className="flex-1 min-w-[420px] relative flex items-center justify-between text-center font-bold px-3">
                    {/* "Today" Badge placed above April matching Mockup */}
                    <div className="absolute -top-3 z-20 -translate-x-1/2" style={getTodayLineStyle()}>
                      <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-extrabold shadow-sm shadow-blue-600/40">
                        Today
                      </span>
                    </div>

                    {TIMELINE_MONTHS.map((m) => (
                      <span key={m.key} className="flex-1 text-center font-bold text-slate-700 dark:text-slate-300">
                        {m.label}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Vertical "Today" dashed line extending down through the timeline */}
                <div className="relative">
                  <div
                    className="absolute top-0 bottom-0 z-10 w-0 border-r-2 border-dashed border-blue-500/80 pointer-events-none"
                    style={{ left: `calc(600px + (${getTodayLineStyle().left} * 0.42))` }}
                  />

                  {/* Activity Rows */}
                  <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {activities.map((act) => {
                      const hasChildren = act.children && act.children.length > 0;
                      const isExpanded = expandedRows[act.id];

                      return (
                        <div key={act.id} className="group">
                          {/* Parent or Standalone Row */}
                          <div className="flex items-center py-3 text-xs hover:bg-slate-50/70 dark:hover:bg-slate-800/40 rounded-lg transition-colors">
                            {/* Task Name with Expand/Collapse Icon */}
                            <div className="w-[260px] shrink-0 flex items-center gap-1.5 pl-2 font-semibold text-slate-900 dark:text-white">
                              {hasChildren ? (
                                <button
                                  onClick={() => toggleRow(act.id)}
                                  className="p-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded text-slate-500 cursor-pointer"
                                >
                                  {isExpanded ? (
                                    <ChevronDown className="w-3.5 h-3.5 text-slate-700 dark:text-slate-300" />
                                  ) : (
                                    <ChevronRight className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              ) : (
                                <ChevronRight className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600 ml-1" />
                              )}
                              <span className="truncate font-bold" title={act.taskName}>
                                {act.taskName}
                              </span>
                            </div>

                            {/* Start Date */}
                            <div className="w-[110px] shrink-0 text-center text-slate-600 dark:text-slate-300 font-medium">
                              {formatDateDisplay(act.startDate)}
                            </div>

                            {/* End Date */}
                            <div className="w-[110px] shrink-0 text-center text-slate-600 dark:text-slate-300 font-medium">
                              {formatDateDisplay(act.dueDate)}
                            </div>

                            {/* Progress % + Mini Progress Bar */}
                            <div className="w-[120px] shrink-0 flex items-center gap-2 justify-center">
                              <span className="font-bold text-slate-700 dark:text-slate-200 text-[11px] w-8 text-right">
                                {act.progressPercent}%
                              </span>
                              <div className="w-12 h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    act.progressPercent === 100
                                      ? "bg-emerald-500"
                                      : act.progressPercent > 0
                                      ? "bg-blue-600"
                                      : "bg-slate-300 dark:bg-slate-600"
                                  }`}
                                  style={{ width: `${act.progressPercent}%` }}
                                />
                              </div>
                            </div>

                            {/* Gantt Bar spanning across months */}
                            <div className="flex-1 min-w-[420px] relative h-8 flex items-center px-3">
                              {/* Background Month Guide Gridlines */}
                              <div className="absolute inset-0 flex justify-between pointer-events-none opacity-20">
                                {TIMELINE_MONTHS.map((m) => (
                                  <div key={m.key} className="flex-1 border-r border-slate-400 last:border-r-0" />
                                ))}
                              </div>

                              {/* The Gantt Timeline Bar */}
                              <div
                                className={`absolute h-5 rounded-md transition-all shadow-xs flex items-center justify-center text-[10px] font-bold text-white cursor-pointer ${
                                  act.progressPercent === 100
                                    ? "bg-emerald-500 hover:bg-emerald-600"
                                    : act.progressPercent > 0
                                    ? "bg-blue-600 hover:bg-blue-700"
                                    : "bg-slate-300 dark:bg-slate-600 hover:bg-slate-400 text-slate-700 dark:text-slate-200"
                                }`}
                                style={getGanttBarStyle(act.startDate, act.dueDate)}
                                onClick={() => {
                                  setProgressModalActivity(act);
                                  setProgressForm({
                                    progressPercent: act.progressPercent,
                                    status: act.status,
                                    notes: "",
                                    delayReason: "",
                                  });
                                }}
                                title={`${act.taskName} (${act.progressPercent}%) - Click to record progress`}
                              >
                                {act.progressPercent > 0 && <span className="opacity-95">{act.progressPercent}%</span>}
                              </div>
                            </div>
                          </div>

                          {/* Subtasks (e.g. Column & Beam, Walls) */}
                          {hasChildren && isExpanded && (
                            <div className="pl-6 bg-slate-50/50 dark:bg-slate-800/30 rounded-lg my-1">
                              {act.children.map((sub) => (
                                <div
                                  key={sub.id}
                                  className="flex items-center py-2 text-xs hover:bg-slate-100/60 dark:hover:bg-slate-800/60 transition-colors"
                                >
                                  {/* Subtask Name */}
                                  <div className="w-[236px] shrink-0 flex items-center gap-2 pl-4 text-slate-700 dark:text-slate-300 font-medium">
                                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                                    <span className="truncate">{sub.taskName}</span>
                                  </div>

                                  {/* Start Date */}
                                  <div className="w-[110px] shrink-0 text-center text-slate-500 dark:text-slate-400 text-[11px]">
                                    {formatDateDisplay(sub.startDate)}
                                  </div>

                                  {/* End Date */}
                                  <div className="w-[110px] shrink-0 text-center text-slate-500 dark:text-slate-400 text-[11px]">
                                    {formatDateDisplay(sub.dueDate)}
                                  </div>

                                  {/* Progress % */}
                                  <div className="w-[120px] shrink-0 flex items-center gap-2 justify-center">
                                    <span className="font-bold text-slate-600 dark:text-slate-300 text-[11px] w-8 text-right">
                                      {sub.progressPercent}%
                                    </span>
                                    <div className="w-12 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                                      <div
                                        className="h-full rounded-full bg-blue-500"
                                        style={{ width: `${sub.progressPercent}%` }}
                                      />
                                    </div>
                                  </div>

                                  {/* Subtask Gantt Bar */}
                                  <div className="flex-1 min-w-[420px] relative h-7 flex items-center px-3">
                                    <div
                                      className="absolute h-4 rounded-sm bg-blue-400 hover:bg-blue-500 transition-all cursor-pointer flex items-center justify-center text-[9px] font-bold text-white shadow-xs"
                                      style={getGanttBarStyle(sub.startDate, sub.dueDate)}
                                      onClick={() => {
                                        setProgressModalActivity(sub);
                                        setProgressForm({
                                          progressPercent: sub.progressPercent,
                                          status: sub.status,
                                          notes: "",
                                          delayReason: "",
                                        });
                                      }}
                                      title={`${sub.taskName} (${sub.progressPercent}%)`}
                                    >
                                      <span>{sub.progressPercent}%</span>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Sidebar Section: Upcoming Milestones */}
          <div
            className={`${
              isWideGantt ? "xl:col-span-1" : "xl:col-span-1"
            } rounded-2xl border p-5 sm:p-6 flex flex-col justify-between transition-all ${
              isDark ? "bg-[#0d1c33] border-slate-800 shadow-lg" : "bg-white border-slate-200/90 shadow-sm"
            }`}
          >
            <div>
              {/* Header */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Upcoming Milestones</h3>
                </div>
                <button
                  onClick={() => setActiveTab("milestones")}
                  className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-0.5"
                >
                  <span>View All</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>

              {/* Vertical Connected Milestones Timeline */}
              <div className="mt-5 space-y-6 relative pl-3">
                <div className="absolute left-[21px] top-3 bottom-4 w-0.5 bg-slate-200 dark:bg-slate-700 pointer-events-none" />

                {milestones.slice(0, 5).map((m, idx) => {
                  const isDone = m.status === "COMPLETED";
                  const isPendingReview = m.verificationStatus === "PENDING";
                  const isUpcoming = m.status === "UPCOMING" && !isPendingReview;

                  return (
                    <div key={m.id || idx} className="relative flex items-start gap-3 group">
                      <div className="relative z-10 shrink-0">
                        {isDone ? (
                          <div className="w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center ring-4 ring-white dark:ring-[#0d1c33]">
                            <Check className="w-3 h-3 stroke-[3]" />
                          </div>
                        ) : isPendingReview ? (
                          <div className="w-5 h-5 rounded-full bg-amber-500 text-white flex items-center justify-center ring-4 ring-white dark:ring-[#0d1c33] animate-pulse">
                            <Clock className="w-3 h-3 stroke-[3]" />
                          </div>
                        ) : isUpcoming ? (
                          <div className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center ring-4 ring-white dark:ring-[#0d1c33]">
                            <span className="w-2 h-2 rounded-full bg-white" />
                          </div>
                        ) : (
                          <div className="w-5 h-5 rounded-full bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-600 ring-4 ring-white dark:ring-[#0d1c33]" />
                        )}
                      </div>

                      <div className="flex-1 -mt-0.5">
                        <div className="flex items-center justify-between gap-1">
                          <h4 className="text-xs font-bold text-slate-900 dark:text-white leading-tight">
                            {m.milestoneName || m.name}
                          </h4>
                          {isDone ? (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300 text-[10px] font-bold">
                              Done
                            </span>
                          ) : isPendingReview ? (
                            <button
                              onClick={() => {
                                setVerifyModalMilestone(m);
                                setVerifyForm({ decision: "VERIFIED", notes: "" });
                              }}
                              className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 text-[10px] font-bold hover:underline cursor-pointer"
                            >
                              Verify Req
                            </button>
                          ) : isUpcoming ? (
                            <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300 text-[10px] font-bold">
                              Upcoming
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 text-[10px] font-bold">
                              Pending
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 font-medium">
                          {formatDateDisplay(m.dueDate || m.targetDate)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 mt-6 border-t border-slate-100 dark:border-slate-800">
              <button
                onClick={() => setIsAddMilestoneOpen(true)}
                className="w-full py-2 px-3 rounded-xl border border-dashed border-blue-400 dark:border-blue-600 text-blue-600 dark:text-blue-400 text-xs font-bold hover:bg-blue-50/50 dark:hover:bg-blue-950/40 transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add New Milestone</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 2: MILESTONES MANAGEMENT VIEW (Matching Bottom-Left Mockup)
      ========================================================================= */}
      {activeTab === "milestones" && (
        <div className="space-y-6">
          {/* Header Row: Title & + Add Milestone button */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                <Flag className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">Milestones Management</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Create and track important project milestones.
                </p>
              </div>
            </div>

            <button
              onClick={() => setIsAddMilestoneOpen(true)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-sm shadow-blue-600/30 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Milestone</span>
            </button>
          </div>

          {/* 4 Summary KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div
              className={`p-4 rounded-2xl border transition-all ${
                isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/90 shadow-xs"
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                  <Flag className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-xs font-semibold text-slate-400">Total Milestones</span>
                  <h3 className="text-xl font-extrabold text-slate-900 dark:text-white">{milestoneKPIs.total}</h3>
                </div>
              </div>
            </div>

            <div
              className={`p-4 rounded-2xl border transition-all ${
                isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/90 shadow-xs"
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-xs font-semibold text-slate-400">Completed</span>
                  <h3 className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400">
                    {milestoneKPIs.completed}
                  </h3>
                </div>
              </div>
            </div>

            <div
              className={`p-4 rounded-2xl border transition-all ${
                isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/90 shadow-xs"
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950/80 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-xs font-semibold text-slate-400">Upcoming</span>
                  <h3 className="text-xl font-extrabold text-amber-600 dark:text-amber-400">
                    {milestoneKPIs.upcoming}
                  </h3>
                </div>
              </div>
            </div>

            <div
              className={`p-4 rounded-2xl border transition-all ${
                isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/90 shadow-xs"
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-red-100 dark:bg-red-950/80 text-red-600 dark:text-red-400 flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-xs font-semibold text-slate-400">Overdue</span>
                  <h3 className="text-xl font-extrabold text-red-600 dark:text-red-400">{milestoneKPIs.overdue}</h3>
                </div>
              </div>
            </div>
          </div>

          {/* Detailed Table matching Bottom-Left Mockup */}
          <div
            className={`rounded-2xl border p-5 sm:p-6 transition-all ${
              isDark ? "bg-[#0d1c33] border-slate-800 shadow-lg" : "bg-white border-slate-200/90 shadow-sm"
            }`}
          >
            {/* Search & Filter Bar */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search milestones..."
                  value={milestoneSearch}
                  onChange={(e) => setMilestoneSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div className="flex items-center gap-2">
                {["ALL", "COMPLETED", "UPCOMING", "PENDING", "OVERDUE"].map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setMilestoneStatusFilter(tab)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                      milestoneStatusFilter === tab
                        ? "bg-blue-600 text-white"
                        : "text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            {/* Table */}
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    <th className="py-3 px-3">Milestone</th>
                    <th className="py-3 px-3">Description</th>
                    <th className="py-3 px-3">Target Date</th>
                    <th className="py-3 px-3">Actual Date</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredMilestones.map((m) => {
                    const isDone = m.status === "COMPLETED";
                    const isReported = m.verificationStatus === "PENDING";
                    const isUpcoming = m.status === "UPCOMING" && !isReported;

                    return (
                      <tr key={m.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-3.5 px-3 font-bold text-slate-900 dark:text-white">
                          <div className="flex items-center gap-2">
                            <span>{m.milestoneName || m.name}</span>
                            {isReported && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 animate-pulse">
                                Review Req
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-3.5 px-3 text-slate-500 dark:text-slate-400 max-w-xs truncate">
                          {m.description || "—"}
                        </td>

                        <td className="py-3.5 px-3 font-semibold text-slate-700 dark:text-slate-300">
                          {formatDateDisplay(m.dueDate || m.targetDate)}
                        </td>

                        <td className="py-3.5 px-3 text-slate-600 dark:text-slate-400 font-medium">
                          {m.actualCompletionDate ? formatDateDisplay(m.actualCompletionDate) : "—"}
                        </td>

                        <td className="py-3.5 px-3">
                          {isDone ? (
                            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                              Completed
                            </span>
                          ) : isUpcoming ? (
                            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
                              Upcoming
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                              Pending
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {isReported && (
                              <button
                                onClick={() => {
                                  setVerifyModalMilestone(m);
                                  setVerifyForm({ decision: "VERIFIED", notes: "" });
                                }}
                                className="px-2 py-1 rounded-lg bg-amber-600 text-white text-[11px] font-bold hover:bg-amber-700 shadow-xs flex items-center gap-1 cursor-pointer mr-1"
                                title="Verify completion reported by Site Engineer"
                              >
                                <ShieldCheck className="w-3.5 h-3.5" />
                                <span>Verify</span>
                              </button>
                            )}
                            <button
                              onClick={() => handleDeleteMilestone(m.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-slate-800 transition cursor-pointer"
                              title="Delete milestone"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 3: PROJECT CALENDAR VIEW (Matching Bottom-Right Mockup)
      ========================================================================= */}
      {activeTab === "calendar" && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-purple-100 dark:bg-purple-950 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                <Calendar className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">Project Calendar</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  View project activities, milestones and deadlines.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
              {["Month", "Week", "Agenda"].map((mode) => (
                <button
                  key={mode}
                  onClick={() => setCalendarViewMode(mode)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                    calendarViewMode === mode
                      ? "bg-blue-600 text-white shadow-xs"
                      : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
            <div
              className={`xl:col-span-3 rounded-2xl border p-5 sm:p-6 transition-all ${
                isDark ? "bg-[#0d1c33] border-slate-800 shadow-lg" : "bg-white border-slate-200/90 shadow-sm"
              }`}
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => {
                        if (calendarMonth === 0) {
                          setCalendarMonth(11);
                          setCalendarYear((y) => y - 1);
                        } else {
                          setCalendarMonth((m) => m - 1);
                        }
                      }}
                      className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => {
                        if (calendarMonth === 11) {
                          setCalendarMonth(0);
                          setCalendarYear((y) => y + 1);
                        } else {
                          setCalendarMonth((m) => m + 1);
                        }
                      }}
                      className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    {new Date(calendarYear, calendarMonth).toLocaleDateString("en-US", {
                      month: "long",
                      year: "numeric",
                    })}
                  </h3>
                </div>

                <button
                  onClick={() => {
                    setCalendarMonth(3);
                    setCalendarYear(2025);
                    setSelectedCalendarDate("2025-04-04");
                  }}
                  className="px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Today
                </button>
              </div>

              <div className="grid grid-cols-7 gap-2 mt-4 text-center text-xs font-bold text-slate-500 uppercase tracking-wider pb-2 border-b border-slate-100 dark:border-slate-800">
                <span>Sun</span>
                <span>Mon</span>
                <span>Tue</span>
                <span>Wed</span>
                <span>Thu</span>
                <span>Fri</span>
                <span>Sat</span>
              </div>

              <div className="grid grid-cols-7 gap-2 mt-2">
                {calendarDays.map((cell, idx) => {
                  if (!cell.isCurrentMonth) {
                    return (
                      <div
                        key={`empty-${idx}`}
                        className="h-20 sm:h-24 rounded-xl border border-dashed border-slate-100 dark:border-slate-800/40 p-2 opacity-30"
                      />
                    );
                  }

                  const isSelected = cell.dateStr === selectedCalendarDate;
                  const dayNum = cell.dayNumber;

                  return (
                    <div
                      key={cell.dateStr}
                      onClick={() => setSelectedCalendarDate(cell.dateStr)}
                      className={`h-20 sm:h-24 rounded-xl border p-2 flex flex-col justify-between transition-all cursor-pointer relative ${
                        isSelected
                          ? "border-blue-500 bg-blue-50/40 dark:bg-blue-950/30 ring-2 ring-blue-500/20"
                          : "border-slate-200/70 dark:border-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900/60"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        {dayNum === 4 ? (
                          <span className="w-5 h-5 rounded-full bg-blue-600 text-white font-extrabold text-[11px] flex items-center justify-center">
                            4
                          </span>
                        ) : dayNum === 5 ? (
                          <span className="text-red-500 font-extrabold text-xs">5 •</span>
                        ) : (
                          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">{dayNum}</span>
                        )}
                      </div>

                      <div className="space-y-1 overflow-hidden">
                        {dayNum === 7 && (
                          <div className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 text-[10px] font-bold truncate">
                            Roofing
                          </div>
                        )}
                        {dayNum === 10 && (
                          <div className="px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 text-[10px] font-bold truncate">
                            Inspection
                          </div>
                        )}
                        {dayNum === 20 && (
                          <div className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 text-[10px] font-bold truncate">
                            Handover
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div
              className={`rounded-2xl border p-5 sm:p-6 transition-all flex flex-col justify-between ${
                isDark ? "bg-[#0d1c33] border-slate-800 shadow-lg" : "bg-white border-slate-200/90 shadow-sm"
              }`}
            >
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white pb-3 border-b border-slate-100 dark:border-slate-800">
                  Events on {formatDateDisplay(selectedCalendarDate)}
                </h3>

                <div className="mt-4 space-y-3.5">
                  {selectedDayEvents.map((evt) => (
                    <div key={evt.id} className="flex items-start gap-2.5 text-xs">
                      <span
                        className={`w-2.5 h-2.5 rounded-full mt-1 shrink-0 ${
                          evt.color === "blue"
                            ? "bg-blue-600"
                            : evt.color === "green"
                            ? "bg-emerald-500"
                            : evt.color === "purple"
                            ? "bg-purple-500"
                            : "bg-amber-500"
                        }`}
                      />
                      <div>
                        <h4 className="font-bold text-slate-800 dark:text-slate-100">{evt.title}</h4>
                        <span className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">
                          {evt.category || "Scheduled Task"}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 mt-6">
                <button
                  onClick={() => setIsAddActivityOpen(true)}
                  className="w-full py-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Schedule Event</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 4: SCHEDULE MONITORING DASHBOARD
      ========================================================================= */}
      {activeTab === "monitoring" && (
        <div className="space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">Schedule Monitoring</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Compare planned vs actual progress, analyze delay root-causes and dependency risks.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div
              className={`p-5 rounded-2xl border transition-all ${
                isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/90 shadow-xs"
              }`}
            >
              <span className="text-xs font-semibold text-slate-400">Overall Progress</span>
              <div className="flex items-baseline justify-between mt-1">
                <h3 className="text-2xl font-extrabold text-blue-600 dark:text-blue-400">
                  {monitoringData?.progressComparison?.actualProgress || 65}%
                </h3>
                <span className="text-xs text-slate-500 font-medium">
                  Planned: {monitoringData?.progressComparison?.plannedProgress || 75}%
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-700 mt-3 overflow-hidden">
                <div
                  className="h-full rounded-full bg-blue-600"
                  style={{ width: `${monitoringData?.progressComparison?.actualProgress || 65}%` }}
                />
              </div>
            </div>

            <div
              className={`p-5 rounded-2xl border transition-all ${
                isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/90 shadow-xs"
              }`}
            >
              <span className="text-xs font-semibold text-slate-400">Schedule Index (SPI)</span>
              <div className="flex items-baseline justify-between mt-1">
                <h3 className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
                  {monitoringData?.metrics?.spi || "0.87"}
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                  Slight Lag
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-2 font-medium">Ratio of work completed vs planned schedule</p>
            </div>

            <div
              className={`p-5 rounded-2xl border transition-all ${
                isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/90 shadow-xs"
              }`}
            >
              <span className="text-xs font-semibold text-slate-400">On-Time Tasks</span>
              <div className="flex items-baseline justify-between mt-1">
                <h3 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                  {monitoringData?.metrics?.onTimeRate || 78}%
                </h3>
                <span className="text-xs text-slate-500 font-medium">
                  {monitoringData?.metrics?.completedOnTime || 3} Completed
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-700 mt-3 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-500"
                  style={{ width: `${monitoringData?.metrics?.onTimeRate || 78}%` }}
                />
              </div>
            </div>

            <div
              className={`p-5 rounded-2xl border transition-all ${
                isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/90 shadow-xs"
              }`}
            >
              <span className="text-xs font-semibold text-slate-400">Schedule Variance</span>
              <div className="flex items-baseline justify-between mt-1">
                <h3 className="text-2xl font-extrabold text-amber-600 dark:text-amber-400">
                  {monitoringData?.metrics?.scheduleVarianceDays || 3} Days
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                  Manageable
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-2 font-medium">Variance against project baseline</p>
            </div>
          </div>

          <div
            className={`rounded-2xl border p-5 sm:p-6 transition-all ${
              isDark ? "bg-[#0d1c33] border-slate-800 shadow-lg" : "bg-white border-slate-200/90 shadow-sm"
            }`}
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-500" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Critical Path Activities & Dependency Risks
                </h3>
              </div>
              <span className="text-xs text-slate-500">Live DB Monitoring</span>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-500 uppercase">
                    <th className="py-2.5 px-3">Activity</th>
                    <th className="py-2.5 px-3">Target End Date</th>
                    <th className="py-2.5 px-3">Assigned Site Engineer</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Risk Assessment</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {activities.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-3 font-bold text-slate-900 dark:text-white">{a.taskName}</td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-400 font-medium">
                        {formatDateDisplay(a.dueDate)}
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                        {a.assignedTo?.fullName || "Eng. Yared Abebe"}
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            a.status === "COMPLETED"
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                              : a.status === "IN_PROGRESS"
                              ? "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300"
                              : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-400"
                          }`}
                        >
                          {a.status}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        {a.status === "IN_PROGRESS" && a.progressPercent < 60 ? (
                          <span className="flex items-center gap-1 text-amber-600 font-bold text-[11px]">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>Bottleneck Risk</span>
                          </span>
                        ) : a.status === "COMPLETED" ? (
                          <span className="flex items-center gap-1 text-emerald-600 font-bold text-[11px]">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Normal</span>
                          </span>
                        ) : (
                          <span className="text-slate-400 font-medium">On Schedule</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 1: ADD ACTIVITY MODAL (Complete & Fully Functional)
      ========================================================================= */}
      <AddActivityModal
        isOpen={isAddActivityOpen}
        onClose={() => setIsAddActivityOpen(false)}
        projects={projects}
        currentProjectId={selectedProjectId}
        initialActivities={activities}
        initialMilestones={milestones}
        initialAssignees={assignees}
        isDark={isDark}
        showToast={showToast}
        onSuccess={(targetProjectId) => {
          if (targetProjectId && targetProjectId !== selectedProjectId) {
            setSelectedProjectId(targetProjectId);
          } else {
            loadProjectDetails(selectedProjectId);
          }
        }}
      />

      {/* =========================================================================
          MODAL 2: ADD MILESTONE MODAL (Complete & Fully Functional)
      ========================================================================= */}
      <AddMilestoneModal
        isOpen={isAddMilestoneOpen}
        onClose={() => setIsAddMilestoneOpen(false)}
        projects={projects}
        currentProjectId={selectedProjectId}
        initialActivities={activities}
        isDark={isDark}
        showToast={showToast}
        onSuccess={(targetProjectId) => {
          if (targetProjectId && targetProjectId !== selectedProjectId) {
            setSelectedProjectId(targetProjectId);
          } else {
            loadProjectDetails(selectedProjectId);
          }
        }}
      />

      {/* =========================================================================
          MODAL 3: PM MILESTONE VERIFICATION MODAL
      ========================================================================= */}
      {verifyModalMilestone && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div
            className={`w-full max-w-lg rounded-2xl border p-6 shadow-2xl transition-all ${
              isDark ? "bg-[#0d1c33] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-950 text-amber-600 flex items-center justify-center">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <h3 className="text-base font-bold">Verify Milestone Completion</h3>
              </div>
              <button onClick={() => setVerifyModalMilestone(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 dark:text-white">
                  {verifyModalMilestone.milestoneName || verifyModalMilestone.name}
                </span>
                <span className="text-[11px] text-slate-500">
                  Target: {formatDateDisplay(verifyModalMilestone.dueDate)}
                </span>
              </div>
              <p className="text-slate-600 dark:text-slate-400">{verifyModalMilestone.description}</p>
              {verifyModalMilestone.completionCriteria && (
                <div className="pt-2 border-t border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
                  <span className="font-bold">Completion Criteria: </span>
                  <span>{verifyModalMilestone.completionCriteria}</span>
                </div>
              )}
              {verifyModalMilestone.reportNotes && (
                <div className="pt-2 border-t border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
                  <span className="font-bold">Site Engineer Report: </span>
                  <span>{verifyModalMilestone.reportNotes}</span>
                </div>
              )}
            </div>

            <form onSubmit={handleVerifyMilestone} className="mt-4 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Decision</label>
                <div className="grid grid-cols-2 gap-3">
                  <label
                    className={`flex items-center gap-2 p-3 rounded-xl border cursor-pointer font-bold transition ${
                      verifyForm.decision === "VERIFIED"
                        ? "border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                        : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    <input
                      type="radio"
                      name="decision"
                      value="VERIFIED"
                      checked={verifyForm.decision === "VERIFIED"}
                      onChange={(e) => setVerifyForm({ ...verifyForm, decision: e.target.value })}
                      className="hidden"
                    />
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Approve & Verify</span>
                  </label>

                  <label
                    className={`flex items-center gap-2 p-3 rounded-xl border cursor-pointer font-bold transition ${
                      verifyForm.decision === "REJECTED"
                        ? "border-red-500 bg-red-50 text-red-800 dark:bg-red-950/60 dark:text-red-300"
                        : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    <input
                      type="radio"
                      name="decision"
                      value="REJECTED"
                      checked={verifyForm.decision === "REJECTED"}
                      onChange={(e) => setVerifyForm({ ...verifyForm, decision: e.target.value })}
                      className="hidden"
                    />
                    <ShieldAlert className="w-4 h-4 text-red-600" />
                    <span>Reject / Request Fix</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Verification Notes / Feedback *
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="Record inspection observations, test results or reasons for rejection..."
                  value={verifyForm.notes}
                  onChange={(e) => setVerifyForm({ ...verifyForm, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500 font-medium"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setVerifyModalMilestone(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`px-4 py-2 rounded-xl font-bold text-white shadow-xs cursor-pointer ${
                    verifyForm.decision === "VERIFIED"
                      ? "bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/30"
                      : "bg-red-600 hover:bg-red-700 shadow-red-600/30"
                  }`}
                >
                  Submit Decision
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 4: RECORD ACTIVITY PROGRESS MODAL
      ========================================================================= */}
      {progressModalActivity && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div
            className={`w-full max-w-lg rounded-2xl border p-6 shadow-2xl transition-all ${
              isDark ? "bg-[#0d1c33] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-950 text-blue-600 flex items-center justify-center">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold">Record Activity Progress</h3>
                  <p className="text-[11px] text-slate-400">{progressModalActivity.taskName}</p>
                </div>
              </div>
              <button onClick={() => setProgressModalActivity(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRecordProgress} className="mt-4 space-y-4 text-xs">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-slate-700 dark:text-slate-300">
                    Progress Percentage ({progressForm.progressPercent}%)
                  </label>
                  <span className="font-extrabold text-blue-600">{progressForm.progressPercent}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="5"
                  value={progressForm.progressPercent}
                  onChange={(e) =>
                    setProgressForm({
                      ...progressForm,
                      progressPercent: parseInt(e.target.value, 10),
                      status: parseInt(e.target.value, 10) === 100 ? "COMPLETED" : "IN_PROGRESS",
                    })
                  }
                  className="w-full accent-blue-600 cursor-pointer"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Status</label>
                  <select
                    value={progressForm.status}
                    onChange={(e) => setProgressForm({ ...progressForm, status: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500 font-semibold"
                  >
                    <option value="PENDING">Pending</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="COMPLETED">Completed</option>
                    <option value="BLOCKED">Blocked</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Delay Reason (if delayed)</label>
                  <input
                    type="text"
                    placeholder="e.g. Concrete supplier transit delay"
                    value={progressForm.delayReason}
                    onChange={(e) => setProgressForm({ ...progressForm, delayReason: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Progress Notes</label>
                <textarea
                  rows={2}
                  placeholder="Describe works accomplished, equipment used or site conditions..."
                  value={progressForm.notes}
                  onChange={(e) => setProgressForm({ ...progressForm, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                <History className="w-3.5 h-3.5" />
                <span>All progress entries are permanently logged in the audit trail.</span>
              </p>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setProgressModalActivity(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-xs shadow-blue-600/30 cursor-pointer"
                >
                  Save Progress
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// =========================================================================
// MODAL COMPONENT 1: AddActivityModal (Professional & Fully Functional)
// =========================================================================
function AddActivityModal({
  isOpen,
  onClose,
  projects = [],
  currentProjectId,
  initialActivities = [],
  initialMilestones = [],
  initialAssignees = [],
  isDark,
  showToast,
  onSuccess,
}) {
  const [projectId, setProjectId] = useState(currentProjectId || projects[0]?.id || "");
  const [taskName, setTaskName] = useState("");
  const [description, setDescription] = useState("");
  const [startDate, setStartDate] = useState("2025-04-05");
  const [dueDate, setDueDate] = useState("2025-05-10");
  const [assignedToId, setAssignedToId] = useState("");
  const [priority, setPriority] = useState("MEDIUM");
  const [milestoneId, setMilestoneId] = useState("");
  const [parentTaskId, setParentTaskId] = useState("");
  const [selectedPrereqs, setSelectedPrereqs] = useState([]);

  // Project-specific data loaded dynamically
  const [modalActivities, setModalActivities] = useState(initialActivities);
  const [modalMilestones, setModalMilestones] = useState(initialMilestones);
  const [modalAssignees, setModalAssignees] = useState(initialAssignees);
  const [loadingProjectData, setLoadingProjectData] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});

  // Sync when currentProjectId changes or modal opens
  useEffect(() => {
    if (isOpen) {
      const activePId = currentProjectId || projects[0]?.id || "";
      setProjectId(activePId);
      loadProjectOptions(activePId);
      // Reset errors
      setErrors({});
    }
  }, [isOpen, currentProjectId]);

  // When user changes project in dropdown, dynamically load that project's activities, milestones & assignees
  const handleProjectChange = async (newProjId) => {
    setProjectId(newProjId);
    setParentTaskId("");
    setMilestoneId("");
    setSelectedPrereqs([]);
    setAssignedToId("");
    loadProjectOptions(newProjId);
  };

  const loadProjectOptions = async (pId) => {
    if (!pId) return;
    setLoadingProjectData(true);
    try {
      const [actRes, mileRes, assRes] = await Promise.all([
        projectManagerService.getActivities(pId),
        projectManagerService.getMilestones(pId),
        projectManagerService.getAssignees(pId),
      ]);

      if (actRes.success && Array.isArray(actRes.data)) {
        setModalActivities(actRes.data);
      } else if (pId === currentProjectId) {
        setModalActivities(initialActivities);
      } else {
        setModalActivities([]);
      }

      if (mileRes.success && Array.isArray(mileRes.data)) {
        setModalMilestones(mileRes.data);
      } else if (pId === currentProjectId) {
        setModalMilestones(initialMilestones);
      } else {
        setModalMilestones([]);
      }

      if (assRes.success && Array.isArray(assRes.data)) {
        setModalAssignees(assRes.data);
      } else {
        setModalAssignees(initialAssignees);
      }
    } catch (e) {
      console.warn("Could not load dynamic project options:", e);
    } finally {
      setLoadingProjectData(false);
    }
  };

  const togglePrereq = (actId) => {
    setSelectedPrereqs((prev) =>
      prev.includes(actId) ? prev.filter((id) => id !== actId) : [...prev, actId]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const newErrors = {};

    if (!projectId) {
      newErrors.projectId = "Please select a project.";
    }
    if (!taskName.trim()) {
      newErrors.taskName = "Activity title is required.";
    }
    if (!startDate) {
      newErrors.startDate = "Planned start date is required.";
    }
    if (!dueDate) {
      newErrors.dueDate = "Planned end date is required.";
    }
    if (startDate && dueDate && new Date(dueDate) < new Date(startDate)) {
      newErrors.dueDate = "End date cannot be earlier than start date.";
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setSubmitting(true);
    setErrors({});

    try {
      const payload = {
        projectId,
        taskName: taskName.trim(),
        description: description.trim(),
        startDate,
        dueDate,
        assignedToId: assignedToId || null,
        priority, // Low, Medium, High, Critical (normalized by backend)
        milestoneId: milestoneId || null,
        parentTaskId: parentTaskId || null,
        prerequisiteIds: selectedPrereqs,
        status: "PENDING",
        progressPercent: 0,
      };

      const res = await projectManagerService.createActivity(projectId, payload);
      if (res.success) {
        showToast("success", `Activity "${taskName.trim()}" created successfully!`);
        // Reset form
        setTaskName("");
        setDescription("");
        setParentTaskId("");
        setMilestoneId("");
        setSelectedPrereqs([]);
        setAssignedToId("");
        onClose();
        if (onSuccess) onSuccess(projectId);
      } else {
        setErrors({ general: res.error || "Failed to create activity." });
        showToast("error", res.error || "Failed to create activity.");
      }
    } catch (err) {
      setErrors({ general: err.message || "An unexpected error occurred." });
      showToast("error", err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div
        className={`w-full max-w-2xl rounded-2xl border p-6 sm:p-7 shadow-2xl transition-all my-8 ${
          isDark ? "bg-[#0d1c33] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"
        }`}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <ListTodo className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Add Construction Activity</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Define activity schedule, assign engineers, and configure prerequisite dependencies.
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

        {/* General Error Banner */}
        {errors.general && (
          <div className="mt-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errors.general}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4 text-xs">
          {/* Row 1: Project Selection (2 Columns: Project & Site Engineer) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Target Project <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <select
                  required
                  value={projectId}
                  onChange={(e) => handleProjectChange(e.target.value)}
                  className={`w-full pl-9 pr-3 py-2.5 rounded-xl border ${
                    errors.projectId ? "border-red-500" : "border-slate-300 dark:border-slate-700"
                  } bg-white dark:bg-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20`}
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id} className="dark:bg-slate-900">
                      {p.projectName} ({p.projectCode || "Project"})
                    </option>
                  ))}
                </select>
              </div>
              {errors.projectId && <span className="text-red-500 text-[11px] mt-1 block">{errors.projectId}</span>}
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Assigned Site Engineer
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <select
                  value={assignedToId}
                  onChange={(e) => setAssignedToId(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                >
                  <option value="">Select Site Engineer...</option>
                  {modalAssignees.map((eng) => (
                    <option key={eng.id} value={eng.id} className="dark:bg-slate-900">
                      {eng.fullName} {eng.email ? `(${eng.email})` : ""}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Row 2: Activity Title */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Activity Title <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Basement Excavation & Soil Shoring"
              value={taskName}
              onChange={(e) => {
                setTaskName(e.target.value);
                if (errors.taskName) setErrors({ ...errors, taskName: null });
              }}
              className={`w-full px-3.5 py-2.5 rounded-xl border ${
                errors.taskName ? "border-red-500" : "border-slate-300 dark:border-slate-700"
              } bg-white dark:bg-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20`}
            />
            {errors.taskName && <span className="text-red-500 text-[11px] mt-1 block">{errors.taskName}</span>}
          </div>

          {/* Row 3: Description */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">Description</label>
            <textarea
              rows={2}
              placeholder="Scope of work, specifications, safety guidelines or equipment requirements..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          {/* Row 4: Planned Start Date & Planned End Date (2 Columns) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Planned Start Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  if (errors.startDate) setErrors({ ...errors, startDate: null });
                }}
                className={`w-full px-3.5 py-2.5 rounded-xl border ${
                  errors.startDate ? "border-red-500" : "border-slate-300 dark:border-slate-700"
                } bg-white dark:bg-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20`}
              />
              {errors.startDate && <span className="text-red-500 text-[11px] mt-1 block">{errors.startDate}</span>}
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Planned End Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => {
                  setDueDate(e.target.value);
                  if (errors.dueDate) setErrors({ ...errors, dueDate: null });
                }}
                className={`w-full px-3.5 py-2.5 rounded-xl border ${
                  errors.dueDate ? "border-red-500" : "border-slate-300 dark:border-slate-700"
                } bg-white dark:bg-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20`}
              />
              {errors.dueDate && <span className="text-red-500 text-[11px] mt-1 block">{errors.dueDate}</span>}
            </div>
          </div>

          {/* Row 5: Priority & Related Milestone (2 Columns) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">Priority</label>
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { key: "LOW", label: "Low", color: "hover:border-slate-400" },
                  { key: "MEDIUM", label: "Med", color: "hover:border-blue-400" },
                  { key: "HIGH", label: "High", color: "hover:border-amber-400" },
                  { key: "CRITICAL", label: "Crit", color: "hover:border-red-400" },
                ].map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => setPriority(p.key)}
                    className={`py-2 px-1 rounded-xl text-center font-bold text-xs border transition cursor-pointer ${
                      priority === p.key
                        ? p.key === "CRITICAL"
                          ? "bg-red-600 text-white border-red-600 shadow-xs"
                          : p.key === "HIGH"
                          ? "bg-amber-600 text-white border-amber-600 shadow-xs"
                          : p.key === "LOW"
                          ? "bg-slate-600 text-white border-slate-600 shadow-xs"
                          : "bg-blue-600 text-white border-blue-600 shadow-xs"
                        : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Related Milestone (Optional)
              </label>
              <select
                value={milestoneId}
                onChange={(e) => setMilestoneId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                <option value="">None (Standalone Activity)</option>
                {modalMilestones.map((m) => (
                  <option key={m.id} value={m.id} className="dark:bg-slate-900">
                    {m.milestoneName || m.name} ({formatDateDisplay(m.dueDate)})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Row 6: Parent Phase Activity */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Parent Phase / Activity (Optional Hierarchy)
            </label>
            <select
              value={parentTaskId}
              onChange={(e) => setParentTaskId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              <option value="">None (Top-Level Activity Phase)</option>
              {modalActivities.map((act) => (
                <option key={act.id} value={act.id} className="dark:bg-slate-900">
                  {act.taskName}
                </option>
              ))}
            </select>
          </div>

          {/* Row 7: Activity Dependencies (Prerequisites Multi-select) */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5 text-blue-600" />
                <span>Prerequisite Activities (Dependencies)</span>
              </label>
              <span className="text-[11px] text-slate-400">
                {selectedPrereqs.length} selected
              </span>
            </div>

            {modalActivities.length === 0 ? (
              <p className="text-slate-400 text-xs italic py-2">No other activities in this project yet.</p>
            ) : (
              <div className="max-h-36 overflow-y-auto p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/60 space-y-1.5">
                {modalActivities.map((act) => {
                  const isChecked = selectedPrereqs.includes(act.id);
                  return (
                    <label
                      key={act.id}
                      onClick={() => togglePrereq(act.id)}
                      className={`flex items-center justify-between p-2 rounded-lg text-xs cursor-pointer transition ${
                        isChecked
                          ? "bg-blue-100/70 dark:bg-blue-950/70 border border-blue-400/50"
                          : "hover:bg-slate-200/50 dark:hover:bg-slate-800/60"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {isChecked ? (
                          <CheckSquare className="w-4 h-4 text-blue-600" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-400" />
                        )}
                        <span className="font-semibold text-slate-800 dark:text-slate-200">{act.taskName}</span>
                      </div>
                      <span className="text-[11px] text-slate-400 font-medium">
                        Ends: {formatDateDisplay(act.dueDate)}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
            <p className="text-[10px] text-slate-400 mt-1">
              Prerequisite activities must finish before this activity can proceed. System enforces cycle prevention.
            </p>
          </div>

          {/* Initial Status & Progress Info Banner */}
          <div className="p-3 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200/60 dark:border-blue-900/60 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 text-blue-700 dark:text-blue-300">
              <Info className="w-4 h-4 shrink-0" />
              <span>Initial Progress will be set to <strong>0%</strong> (Status: <strong>Pending</strong>)</span>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200 text-[10px] font-bold">
              Pending
            </span>
          </div>

          {/* Modal Footer Actions */}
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
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold shadow-md shadow-blue-600/30 transition flex items-center gap-2 cursor-pointer"
            >
              {submitting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Saving Activity...</span>
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  <span>Create Activity</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// =========================================================================
// MODAL COMPONENT 2: AddMilestoneModal (Professional & Fully Functional)
// =========================================================================
function AddMilestoneModal({
  isOpen,
  onClose,
  projects = [],
  currentProjectId,
  initialActivities = [],
  isDark,
  showToast,
  onSuccess,
}) {
  const [projectId, setProjectId] = useState(currentProjectId || projects[0]?.id || "");
  const [milestoneName, setMilestoneName] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("2025-05-15");
  const [completionCriteria, setCompletionCriteria] = useState("");
  const [selectedActivities, setSelectedActivities] = useState([]);
  const [modalActivities, setModalActivities] = useState(initialActivities);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (isOpen) {
      const activePId = currentProjectId || projects[0]?.id || "";
      setProjectId(activePId);
      loadActivitiesForProject(activePId);
      setErrors({});
    }
  }, [isOpen, currentProjectId]);

  const handleProjectChange = async (newProjId) => {
    setProjectId(newProjId);
    setSelectedActivities([]);
    loadActivitiesForProject(newProjId);
  };

  const loadActivitiesForProject = async (pId) => {
    if (!pId) return;
    try {
      const res = await projectManagerService.getActivities(pId);
      if (res.success && Array.isArray(res.data)) {
        setModalActivities(res.data);
      } else if (pId === currentProjectId) {
        setModalActivities(initialActivities);
      } else {
        setModalActivities([]);
      }
    } catch {
      setModalActivities([]);
    }
  };

  const toggleActivity = (actId) => {
    setSelectedActivities((prev) =>
      prev.includes(actId) ? prev.filter((id) => id !== actId) : [...prev, actId]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const newErrors = {};

    if (!projectId) {
      newErrors.projectId = "Please select a project.";
    }
    if (!milestoneName.trim()) {
      newErrors.milestoneName = "Milestone title is required.";
    }
    if (!dueDate) {
      newErrors.dueDate = "Target completion date is required.";
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setSubmitting(true);
    setErrors({});

    try {
      const payload = {
        projectId,
        milestoneName: milestoneName.trim(),
        description: description.trim(),
        dueDate,
        completionCriteria: completionCriteria.trim(),
        relatedActivityIds: selectedActivities,
        status: "UPCOMING",
        progressPercent: 0,
      };

      const res = await projectManagerService.createMilestone(projectId, payload);
      if (res.success) {
        showToast("success", `Milestone "${milestoneName.trim()}" created successfully!`);
        setMilestoneName("");
        setDescription("");
        setCompletionCriteria("");
        setSelectedActivities([]);
        onClose();
        if (onSuccess) onSuccess(projectId);
      } else {
        setErrors({ general: res.error || "Failed to create milestone." });
        showToast("error", res.error || "Failed to create milestone.");
      }
    } catch (err) {
      setErrors({ general: err.message || "An unexpected error occurred." });
      showToast("error", err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div
        className={`w-full max-w-xl rounded-2xl border p-6 sm:p-7 shadow-2xl transition-all my-8 ${
          isDark ? "bg-[#0d1c33] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Flag className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Create Project Milestone</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Track key project achievements, deliverables and compliance checkpoints.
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

        {/* General Error Banner */}
        {errors.general && (
          <div className="mt-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errors.general}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4 text-xs">
          {/* Project Selection & Target Date (2 Columns) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Target Project <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <select
                  required
                  value={projectId}
                  onChange={(e) => handleProjectChange(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id} className="dark:bg-slate-900">
                      {p.projectName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Target Completion Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => {
                  setDueDate(e.target.value);
                  if (errors.dueDate) setErrors({ ...errors, dueDate: null });
                }}
                className={`w-full px-3.5 py-2.5 rounded-xl border ${
                  errors.dueDate ? "border-red-500" : "border-slate-300 dark:border-slate-700"
                } bg-white dark:bg-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20`}
              />
              {errors.dueDate && <span className="text-red-500 text-[11px] mt-1 block">{errors.dueDate}</span>}
            </div>
          </div>

          {/* Milestone Title */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Milestone Title <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Substructure Retaining Walls Completed"
              value={milestoneName}
              onChange={(e) => {
                setMilestoneName(e.target.value);
                if (errors.milestoneName) setErrors({ ...errors, milestoneName: null });
              }}
              className={`w-full px-3.5 py-2.5 rounded-xl border ${
                errors.milestoneName ? "border-red-500" : "border-slate-300 dark:border-slate-700"
              } bg-white dark:bg-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20`}
            />
            {errors.milestoneName && (
              <span className="text-red-500 text-[11px] mt-1 block">{errors.milestoneName}</span>
            )}
          </div>

          {/* Description */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">Description</label>
            <textarea
              rows={2}
              placeholder="Summary of milestone scope, deliverable purpose, and significance..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          {/* Related Project Activities (Multi-Select) */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="font-bold text-slate-700 dark:text-slate-300">
                Related Project Activities (Multi-select)
              </label>
              <span className="text-[11px] text-slate-400">
                {selectedActivities.length} linked
              </span>
            </div>

            {modalActivities.length === 0 ? (
              <p className="text-slate-400 text-xs italic py-2">No activities in this project yet.</p>
            ) : (
              <div className="max-h-36 overflow-y-auto p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/60 space-y-1.5">
                {modalActivities.map((act) => {
                  const isChecked = selectedActivities.includes(act.id);
                  return (
                    <label
                      key={act.id}
                      onClick={() => toggleActivity(act.id)}
                      className={`flex items-center justify-between p-2 rounded-lg text-xs cursor-pointer transition ${
                        isChecked
                          ? "bg-emerald-100/70 dark:bg-emerald-950/70 border border-emerald-400/50"
                          : "hover:bg-slate-200/50 dark:hover:bg-slate-800/60"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {isChecked ? (
                          <CheckSquare className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-400" />
                        )}
                        <span className="font-semibold text-slate-800 dark:text-slate-200">{act.taskName}</span>
                      </div>
                      <span className="text-[11px] text-slate-400 font-medium">
                        {act.progressPercent}% ({act.status})
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {/* Completion Criteria */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Completion Criteria
            </label>
            <textarea
              rows={2}
              placeholder="e.g. 28-day concrete cube strength certified >= 30 MPa, water tightness inspection passed..."
              value={completionCriteria}
              onChange={(e) => setCompletionCriteria(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          {/* Status Note Banner */}
          <div className="p-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-900/60 text-xs text-emerald-800 dark:text-emerald-300">
            <p>
              Initial status will be set to <strong>Pending</strong>. Actual completion date and verification will be
              recorded later when reported by the Site Engineer and verified by the PM.
            </p>
          </div>

          {/* Modal Footer Actions */}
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
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold shadow-md shadow-blue-600/30 transition flex items-center gap-2 cursor-pointer"
            >
              {submitting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Saving Milestone...</span>
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  <span>Create Milestone</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
