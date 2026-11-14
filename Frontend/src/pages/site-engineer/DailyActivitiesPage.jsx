import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  ClipboardList,
  Plus,
  ArrowLeft,
  Calendar,
  Building2,
  Layers,
  CheckSquare,
  Users,
  Package,
  Wrench,
  Sun,
  ShieldCheck,
  AlertTriangle,
  Clock,
  Sparkles,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  Eye,
  Trash2,
  Upload,
  X,
  Search,
  Filter,
  RefreshCw,
  Edit2,
  Send,
  Save,
  Check,
  AlertCircle,
  Table as TableIcon,
  LayoutGrid,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { siteEngineerService } from "../../services/site-engineer/siteEngineerService.js";

export const REPORT_STATUS_CONFIG = {
  DRAFT: {
    label: "Draft",
    badge: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-300 dark:border-slate-700",
    dot: "bg-slate-400",
  },
  SUBMITTED: {
    label: "Awaiting PM Review",
    badge: "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border-amber-300 dark:border-amber-800",
    dot: "bg-amber-500 animate-pulse",
  },
  APPROVED: {
    label: "PM Approved",
    badge: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800",
    dot: "bg-emerald-500",
  },
  FLAGGED: {
    label: "Flagged / Issue",
    badge: "bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300 border-rose-300 dark:border-rose-800",
    dot: "bg-rose-500",
  },
  REVISION_REQUESTED: {
    label: "Revision Requested",
    badge: "bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300 border-rose-300 dark:border-rose-800",
    dot: "bg-rose-500",
  },
};

export default function DailyActivitiesPage() {
  const { isDark } = useTheme();

  // Primary Data
  const [activities, setActivities] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  // Filters & Controls
  const [filterProject, setFilterProject] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [filterDateRange, setFilterDateRange] = useState("ALL"); // "ALL" | "TODAY" | "WEEK" | "MONTH"
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState("CARDS"); // "CARDS" | "TABLE"

  // Dropdown options for Modal Form
  const [formScheduleActivities, setFormScheduleActivities] = useState([]);
  const [formTasks, setFormTasks] = useState([]);
  const [loadingDropdowns, setLoadingDropdowns] = useState(false);

  // Modal & Lightbox States
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingActivity, setEditingActivity] = useState(null);
  const [viewingActivity, setViewingActivity] = useState(null);
  const [previewImage, setPreviewImage] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Form Fields State
  const [formProjectId, setFormProjectId] = useState("");
  const [formDate, setFormDate] = useState(new Date().toISOString().split("T")[0]);
  const [formScheduleActivityId, setFormScheduleActivityId] = useState("");
  const [formTaskId, setFormTaskId] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formWorkCompleted, setFormWorkCompleted] = useState("");
  const [formProgressAchieved, setFormProgressAchieved] = useState(0);
  const [formLaborCount, setFormLaborCount] = useState("");
  const [formEquipmentUsed, setFormEquipmentUsed] = useState("");
  const [formMaterialsUsed, setFormMaterialsUsed] = useState("");
  const [formWeather, setFormWeather] = useState("Sunny, 24°C");
  const [formSafety, setFormSafety] = useState("Normal operations, 100% PPE observed");
  const [formIssues, setFormIssues] = useState("");
  const [formDelayReason, setFormDelayReason] = useState("None");
  const [formNotes, setFormNotes] = useState("");
  const [formPhotos, setFormPhotos] = useState([]);
  const [formDocuments, setFormDocuments] = useState([]);

  const showToast = (msg, type = "success") => {
    setToastMessage({ msg, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  useEffect(() => {
    loadInitialData();
  }, [filterProject, filterStatus]);

  const loadInitialData = async () => {
    setLoading(true);
    try {
      const [projRes, actRes] = await Promise.all([
        siteEngineerService.getProjects(),
        siteEngineerService.getActivities({
          projectId: filterProject === "ALL" ? "" : filterProject,
          status: filterStatus === "ALL" ? "" : filterStatus,
          search: searchQuery,
        }),
      ]);

      if (projRes.success) {
        setProjects(projRes.data.projects || []);
        if (!formProjectId && projRes.data.projects?.length > 0) {
          setFormProjectId(projRes.data.projects[0].id);
        }
      }

      if (actRes.success) {
        setActivities(actRes.data.activities || []);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const actRes = await siteEngineerService.getActivities({
        projectId: filterProject === "ALL" ? "" : filterProject,
        status: filterStatus === "ALL" ? "" : filterStatus,
        search: searchQuery,
      });
      if (actRes.success) {
        setActivities(actRes.data.activities || []);
        showToast("Daily reports synchronized with latest records.");
      }
    } finally {
      setRefreshing(false);
    }
  };

  // When form Project changes, load that project's schedule activities and tasks
  useEffect(() => {
    if (formProjectId && isFormModalOpen) {
      loadProjectDependencies(formProjectId);
    }
  }, [formProjectId, isFormModalOpen]);

  const loadProjectDependencies = async (pId) => {
    setLoadingDropdowns(true);
    try {
      const [schedRes, taskRes] = await Promise.all([
        siteEngineerService.getScheduleActivities(pId),
        siteEngineerService.getProjectTasks(pId),
      ]);
      setFormScheduleActivities(schedRes.success ? schedRes.data : []);
      setFormTasks(taskRes.success ? taskRes.data : []);
    } finally {
      setLoadingDropdowns(false);
    }
  };

  // KPI Calculations
  const kpis = useMemo(() => {
    const total = activities.length;
    const todayStr = new Date().toISOString().split("T")[0];
    const todayCount = activities.filter((a) => a.activityDate && a.activityDate.startsWith(todayStr)).length;
    const pendingReview = activities.filter((a) => a.status === "SUBMITTED").length;
    const approved = activities.filter((a) => a.status === "APPROVED").length;
    const drafts = activities.filter((a) => a.status === "DRAFT").length;
    const issuesCount = activities.filter((a) => Boolean(a.issues || (a.delayReason && a.delayReason !== "None"))).length;
    return { total, todayCount, pendingReview, approved, drafts, issuesCount };
  }, [activities]);

  // Date Range Filtering
  const filteredActivities = useMemo(() => {
    let result = [...activities];

    if (filterDateRange === "TODAY") {
      const todayStr = new Date().toISOString().split("T")[0];
      result = result.filter((a) => a.activityDate && a.activityDate.startsWith(todayStr));
    } else if (filterDateRange === "WEEK") {
      const d = new Date();
      d.setDate(d.getDate() - 7);
      result = result.filter((a) => new Date(a.activityDate) >= d);
    } else if (filterDateRange === "MONTH") {
      const d = new Date();
      d.setDate(d.getDate() - 30);
      result = result.filter((a) => new Date(a.activityDate) >= d);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (a) =>
          a.activityDescription?.toLowerCase().includes(q) ||
          a.workCompleted?.toLowerCase().includes(q) ||
          a.materialsUsed?.toLowerCase().includes(q) ||
          a.equipmentUsed?.toLowerCase().includes(q) ||
          a.issues?.toLowerCase().includes(q) ||
          a.project?.projectName?.toLowerCase().includes(q)
      );
    }

    return result;
  }, [activities, filterDateRange, searchQuery]);

  // Open Create Modal
  const handleOpenCreateModal = () => {
    setEditingActivity(null);
    setFormDate(new Date().toISOString().split("T")[0]);
    if (!formProjectId && projects.length > 0) {
      setFormProjectId(projects[0].id);
    }
    setFormScheduleActivityId("");
    setFormTaskId("");
    setFormDescription("");
    setFormWorkCompleted("");
    setFormProgressAchieved(0);
    setFormLaborCount("");
    setFormEquipmentUsed("");
    setFormMaterialsUsed("");
    setFormWeather("Sunny, 24°C");
    setFormSafety("Normal operations, 100% PPE observed");
    setFormIssues("");
    setFormDelayReason("None");
    setFormNotes("");
    setFormPhotos([]);
    setFormDocuments([]);
    setIsFormModalOpen(true);
  };

  // Open Edit Draft Modal
  const handleOpenEditModal = (act) => {
    setEditingActivity(act);
    setFormProjectId(act.projectId);
    setFormDate(act.activityDate ? act.activityDate.split("T")[0] : new Date().toISOString().split("T")[0]);
    setFormScheduleActivityId(act.scheduleActivityId || "");
    setFormTaskId(act.taskId || "");
    setFormDescription(act.activityDescription || "");
    setFormWorkCompleted(act.workCompleted || "");
    setFormProgressAchieved(act.progressAchieved || 0);
    setFormLaborCount(act.laborCount !== null && act.laborCount !== undefined ? String(act.laborCount) : "");
    setFormEquipmentUsed(act.equipmentUsed || "");
    setFormMaterialsUsed(act.materialsUsed || "");
    setFormWeather(act.weatherConditions || "Sunny, 24°C");
    setFormSafety(act.safetyObservations || "");
    setFormIssues(act.issues || "");
    setFormDelayReason(act.delayReason || "None");
    setFormNotes(act.notes || "");
    setFormPhotos(Array.isArray(act.photos) ? act.photos : []);
    setFormDocuments(Array.isArray(act.documents) ? act.documents : []);
    setIsFormModalOpen(true);
  };

  // File Upload Handlers
  const handlePhotoUpload = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        const item = {
          id: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          size: `${(file.size / 1024).toFixed(1)} KB`,
          type: "image",
          url: reader.result,
          uploadedAt: new Date().toISOString(),
        };
        setFormPhotos((prev) => [...prev, item]);
      };
      reader.readAsDataURL(file);
    });
  };

  const handleDocumentUpload = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        const item = {
          id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          size: `${(file.size / 1024).toFixed(1)} KB`,
          type: "document",
          url: reader.result,
          uploadedAt: new Date().toISOString(),
        };
        setFormDocuments((prev) => [...prev, item]);
      };
      reader.readAsDataURL(file);
    });
  };

  const removePhoto = (id) => {
    setFormPhotos((prev) => prev.filter((p) => p.id !== id));
  };

  const removeDocument = (id) => {
    setFormDocuments((prev) => prev.filter((d) => d.id !== id));
  };

  // Submit Handler (Draft or Submit)
  const handleSubmitForm = async (targetStatus) => {
    if (!formProjectId) {
      alert("Please select a project site.");
      return;
    }
    if (!formDescription.trim()) {
      alert("Please enter the activity description / title.");
      return;
    }
    if (!formWorkCompleted.trim()) {
      alert("Please detail the actual work performed on site.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        projectId: formProjectId,
        activityDate: formDate,
        scheduleActivityId: formScheduleActivityId || null,
        taskId: formTaskId || null,
        activityDescription: formDescription.trim(),
        workCompleted: formWorkCompleted.trim(),
        progressAchieved: Number(formProgressAchieved) || 0,
        laborCount: formLaborCount ? parseInt(formLaborCount, 10) : 0,
        equipmentUsed: formEquipmentUsed.trim() || null,
        materialsUsed: formMaterialsUsed.trim() || null,
        weatherConditions: formWeather.trim() || "Clear",
        safetyObservations: formSafety.trim() || "Normal operations, PPE observed",
        issues: formIssues.trim() || null,
        delayReason: formDelayReason && formDelayReason !== "None" ? formDelayReason : null,
        notes: formNotes.trim() || null,
        photos: formPhotos,
        documents: formDocuments,
        status: targetStatus,
      };

      let res;
      if (editingActivity) {
        res = await siteEngineerService.updateActivity(editingActivity.id, payload);
      } else {
        res = await siteEngineerService.createActivity(payload);
      }

      if (res.success) {
        showToast(
          targetStatus === "SUBMITTED"
            ? "Daily site report submitted successfully to Project Manager!"
            : "Daily site report draft saved."
        );
        setIsFormModalOpen(false);
        await loadInitialData();
      } else {
        showToast(res.error || "Failed to save daily activity report", "error");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 animate-in fade-in slide-in-from-bottom-4 duration-300">
          <div
            className={`flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-2xl border text-xs font-bold ${
              toastMessage.type === "error"
                ? "bg-rose-950 text-rose-200 border-rose-800"
                : "bg-slate-900 text-white border-slate-700"
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                toastMessage.type === "error" ? "bg-rose-400" : "bg-emerald-400"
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
              <ClipboardList className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                  Daily Site Activities & Execution Logs
                </h1>
                <span className="text-xs font-black px-3 py-1 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-cyan-300 border border-blue-200 dark:border-blue-800">
                  Site Operations Module
                </span>
              </div>
              <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                Log daily construction execution, labor count, equipment, materials, and photos linked to PM schedule activities.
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
              <span>{refreshing ? "Syncing..." : "Refresh Logs"}</span>
            </button>
            <button
              onClick={handleOpenCreateModal}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold uppercase tracking-wider shadow-md shadow-blue-500/20 transition-all hover:scale-[1.02] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Record Daily Activity</span>
            </button>
          </div>
        </div>
      </div>

      {/* KPI Overview Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <div
          className={`p-4 rounded-2xl border transition-all ${
            isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
          }`}
        >
          <div className="flex items-center justify-between text-slate-400 mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider">Total Logs</span>
            <ClipboardList className="w-4 h-4 text-blue-500" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white">{kpis.total}</div>
          <div className="text-[10px] text-slate-400 font-semibold mt-0.5">Recorded on sites</div>
        </div>

        <div
          className={`p-4 rounded-2xl border transition-all ${
            isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
          }`}
        >
          <div className="flex items-center justify-between text-slate-400 mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider">Today's Logs</span>
            <Calendar className="w-4 h-4 text-cyan-500" />
          </div>
          <div className="text-2xl font-black text-cyan-600 dark:text-cyan-400">{kpis.todayCount}</div>
          <div className="text-[10px] text-slate-400 font-semibold mt-0.5">Logged today</div>
        </div>

        <div
          className={`p-4 rounded-2xl border transition-all ${
            isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
          }`}
        >
          <div className="flex items-center justify-between text-slate-400 mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider">Awaiting PM</span>
            <Sparkles className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-black text-amber-600 dark:text-amber-400">{kpis.pendingReview}</div>
          <div className="text-[10px] text-slate-400 font-semibold mt-0.5">Under PM review</div>
        </div>

        <div
          className={`p-4 rounded-2xl border transition-all ${
            isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
          }`}
        >
          <div className="flex items-center justify-between text-slate-400 mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider">PM Approved</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400">{kpis.approved}</div>
          <div className="text-[10px] text-slate-400 font-semibold mt-0.5">Execution verified</div>
        </div>

        <div
          className={`p-4 rounded-2xl border transition-all ${
            isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
          }`}
        >
          <div className="flex items-center justify-between text-slate-400 mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider">Drafts</span>
            <Save className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-black text-slate-700 dark:text-slate-300">{kpis.drafts}</div>
          <div className="text-[10px] text-slate-400 font-semibold mt-0.5">Unsubmitted logs</div>
        </div>

        <div
          className={`p-4 rounded-2xl border transition-all ${
            isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
          }`}
        >
          <div className="flex items-center justify-between text-slate-400 mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider">Site Issues</span>
            <AlertTriangle className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-2xl font-black text-rose-600 dark:text-rose-400">{kpis.issuesCount}</div>
          <div className="text-[10px] text-slate-400 font-semibold mt-0.5">Delays / Roadblocks</div>
        </div>
      </div>

      {/* Filter and Control Bar */}
      <div
        className={`p-4 rounded-2xl border space-y-3 ${
          isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Status Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto w-full lg:w-auto pb-1 lg:pb-0">
            {["ALL", "SUBMITTED", "APPROVED", "DRAFT", "FLAGGED"].map((st) => {
              const cfg = REPORT_STATUS_CONFIG[st];
              const count =
                st === "ALL"
                  ? activities.length
                  : st === "SUBMITTED"
                  ? kpis.pendingReview
                  : st === "APPROVED"
                  ? kpis.approved
                  : st === "DRAFT"
                  ? kpis.drafts
                  : kpis.issuesCount;

              return (
                <button
                  key={st}
                  onClick={() => setFilterStatus(st)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 flex items-center gap-1.5 cursor-pointer ${
                    filterStatus === st
                      ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm shadow-blue-600/30"
                      : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  }`}
                >
                  {cfg?.dot && (
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        filterStatus === st ? "bg-white" : cfg.dot.split(" ")[0]
                      }`}
                    />
                  )}
                  <span>{st === "ALL" ? "All Reports" : cfg?.label || st}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                      filterStatus === st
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

          {/* View Mode Toggle */}
          <div className="flex items-center gap-2 self-end lg:self-auto">
            <span className="text-[11px] font-bold text-slate-400 uppercase">View:</span>
            <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-800">
              <button
                onClick={() => setViewMode("CARDS")}
                className={`p-1.5 rounded-lg transition-all ${
                  viewMode === "CARDS"
                    ? "bg-white dark:bg-slate-700 text-blue-600 dark:text-cyan-300 shadow-xs"
                    : "text-slate-500 hover:text-slate-700"
                }`}
                title="Cards Timeline View"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode("TABLE")}
                className={`p-1.5 rounded-lg transition-all ${
                  viewMode === "TABLE"
                    ? "bg-white dark:bg-slate-700 text-blue-600 dark:text-cyan-300 shadow-xs"
                    : "text-slate-500 hover:text-slate-700"
                }`}
                title="Detailed Table View"
              >
                <TableIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Second Row: Project, Date Period & Search */}
        <div className="flex flex-col md:flex-row items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800/80">
          <div className="flex items-center gap-2 w-full md:w-auto flex-wrap">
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

            <select
              value={filterDateRange}
              onChange={(e) => setFilterDateRange(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold"
            >
              <option value="ALL">All Dates</option>
              <option value="TODAY">Today's Shift</option>
              <option value="WEEK">Past 7 Days</option>
              <option value="MONTH">Past 30 Days</option>
            </select>
          </div>

          <form onSubmit={(e) => e.preventDefault()} className="flex items-center gap-2 w-full md:w-72">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search daily reports..."
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none"
              />
            </div>
          </form>
        </div>
      </div>

      {/* Main Content: Cards View or Table View */}
      {loading ? (
        <div className="text-center py-20 text-slate-500">
          <div className="w-9 h-9 border-3 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm font-semibold">Loading daily site logs and PM verification states...</p>
        </div>
      ) : filteredActivities.length === 0 ? (
        <div className="text-center py-20 text-slate-400 bg-white dark:bg-[#0d1c33] rounded-3xl border border-dashed border-slate-300 dark:border-slate-800 p-8">
          <ClipboardList className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-200">No daily site activities logged</h3>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            No reports match your selected criteria. Click "Record Daily Activity" to log construction execution for your project shift.
          </p>
          <button
            onClick={handleOpenCreateModal}
            className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white font-bold text-xs uppercase tracking-wider"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Record First Activity</span>
          </button>
        </div>
      ) : viewMode === "TABLE" ? (
        /* Detailed Table View */
        <div
          className={`rounded-2xl border overflow-hidden shadow-xs ${
            isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"
          }`}
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-[11px] font-black uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Project & Activity</th>
                  <th className="py-3 px-4">Schedule / Task Link</th>
                  <th className="py-3 px-4">Workforce / Equipment</th>
                  <th className="py-3 px-4">Status & Review</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredActivities.map((act) => {
                  const cfg = REPORT_STATUS_CONFIG[act.status] || REPORT_STATUS_CONFIG.SUBMITTED;
                  return (
                    <tr key={act.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {act.activityDate ? new Date(act.activityDate).toLocaleDateString() : "—"}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-extrabold text-slate-900 dark:text-white max-w-xs truncate">
                          {act.activityDescription}
                        </div>
                        <div className="text-[11px] text-slate-500">{act.project?.projectName}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        {act.scheduleActivity ? (
                          <div className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                            <Layers className="w-3 h-3" />
                            <span className="truncate max-w-[140px]">{act.scheduleActivity.taskName}</span>
                          </div>
                        ) : act.task ? (
                          <div className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 dark:text-blue-400">
                            <CheckSquare className="w-3 h-3" />
                            <span className="truncate max-w-[140px]">{act.task.taskName}</span>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">General Site Work</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">
                        <div className="flex items-center gap-1">
                          <Users className="w-3 h-3 text-blue-500" />
                          <span>{act.laborCount || 0} Laborers</span>
                        </div>
                        {act.progressAchieved > 0 && (
                          <div className="text-[11px] font-black text-cyan-600 dark:text-cyan-400">
                            +{act.progressAchieved}% Progress
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black border ${cfg.badge}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot.split(" ")[0]}`} />
                          <span>{cfg.label}</span>
                        </span>
                        {act.reviewedBy && (
                          <div className="text-[10px] text-emerald-600 dark:text-emerald-400 mt-0.5">
                            by PM {act.reviewedBy.fullName}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => setViewingActivity(act)}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 transition-colors"
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Cards View */
        <div className="space-y-4">
          {filteredActivities.map((act) => {
            const cfg = REPORT_STATUS_CONFIG[act.status] || REPORT_STATUS_CONFIG.SUBMITTED;
            const hasPhotos = Array.isArray(act.photos) && act.photos.length > 0;
            const hasDocs = Array.isArray(act.documents) && act.documents.length > 0;

            return (
              <div
                key={act.id}
                className={`p-5 rounded-3xl border transition-all ${
                  isDark ? "bg-[#0d1c33] border-slate-800 hover:border-slate-700" : "bg-white border-slate-200/90 shadow-xs hover:border-slate-300"
                } ${
                  act.status === "APPROVED"
                    ? "ring-1 ring-emerald-500/20"
                    : act.status === "SUBMITTED"
                    ? "ring-1 ring-amber-500/20"
                    : ""
                }`}
              >
                {/* Card Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3 mb-3">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-cyan-400">
                      <Building2 className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-black text-slate-900 dark:text-white">
                          {act.project?.projectName}
                        </h3>
                        <span className="text-[11px] font-mono font-bold text-slate-400">
                          {act.project?.projectCode}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                        <span className="font-bold flex items-center gap-1 text-slate-700 dark:text-slate-300">
                          <Calendar className="w-3.5 h-3.5 text-blue-500" />
                          {act.activityDate
                            ? new Date(act.activityDate).toLocaleDateString(undefined, {
                                weekday: "short",
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              })
                            : ""}
                        </span>
                        <span>• Recorded by {act.siteEngineer?.fullName || "Site Engineer"}</span>
                      </div>
                    </div>
                  </div>

                  {/* Status Badge & Actions */}
                  <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
                    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black border ${cfg.badge}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot.split(" ")[0]}`} />
                      <span>{cfg.label}</span>
                    </span>

                    {/* If Draft, allow edit and submit */}
                    {act.status === "DRAFT" && (
                      <button
                        onClick={() => handleOpenEditModal(act)}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs uppercase transition-all shadow-xs"
                      >
                        <Edit2 className="w-3 h-3" />
                        <span>Edit / Submit</span>
                      </button>
                    )}

                    {/* View Details Button */}
                    <button
                      onClick={() => setViewingActivity(act)}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs transition-colors"
                    >
                      <Eye className="w-3 h-3" />
                      <span>Details</span>
                    </button>
                  </div>
                </div>

                {/* Linked Schedule Activity & Task Badges */}
                <div className="flex items-center gap-2 flex-wrap mb-3 text-xs">
                  {act.scheduleActivity ? (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60 font-bold">
                      <Layers className="w-3.5 h-3.5 text-indigo-500" />
                      <span>PM Schedule Activity:</span>
                      <span className="font-extrabold">{act.scheduleActivity.taskName}</span>
                      {act.scheduleActivity.wbsCode && (
                        <span className="text-[10px] px-1 py-0.2 rounded bg-indigo-200 dark:bg-indigo-900 font-mono">
                          {act.scheduleActivity.wbsCode}
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className="text-[11px] text-slate-400 font-medium italic">
                      General Construction Operations
                    </span>
                  )}

                  {act.task && (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60 font-bold">
                      <CheckSquare className="w-3.5 h-3.5 text-blue-500" />
                      <span>Task:</span>
                      <span className="font-extrabold">{act.task.taskName}</span>
                    </div>
                  )}

                  {act.progressAchieved > 0 && (
                    <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-cyan-50 dark:bg-cyan-950/40 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800 font-extrabold">
                      <Sparkles className="w-3 h-3 text-cyan-500" />
                      <span>+{act.progressAchieved}% Progress Verified</span>
                    </div>
                  )}
                </div>

                {/* Work Description & Execution Details */}
                <div className="space-y-3 text-xs mb-4">
                  <div>
                    <h4 className="font-extrabold text-slate-900 dark:text-white text-sm mb-1">
                      {act.activityDescription}
                    </h4>
                    <p className="text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-800/40 p-3.5 rounded-2xl border border-slate-100 dark:border-slate-800 font-medium">
                      <span className="font-black text-slate-900 dark:text-white block mb-0.5">
                        Work Performed:
                      </span>
                      {act.workCompleted}
                    </p>
                  </div>

                  {/* Grid of Resources & Site Conditions */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {/* Workforce */}
                    <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                      <span className="text-[10px] font-black text-slate-400 uppercase">Workforce Active</span>
                      <p className="font-extrabold text-slate-800 dark:text-slate-200 mt-0.5 flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                        <span>{act.laborCount || 0} Workers</span>
                      </p>
                    </div>

                    {/* Equipment */}
                    <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                      <span className="text-[10px] font-black text-slate-400 uppercase">Equipment Used</span>
                      <p className="font-extrabold text-slate-800 dark:text-slate-200 mt-0.5 flex items-center gap-1.5 truncate">
                        <Wrench className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                        <span className="truncate">{act.equipmentUsed || "Standard hand tools"}</span>
                      </p>
                    </div>

                    {/* Materials */}
                    <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                      <span className="text-[10px] font-black text-slate-400 uppercase">Materials Consumed</span>
                      <p className="font-extrabold text-slate-800 dark:text-slate-200 mt-0.5 flex items-center gap-1.5 truncate">
                        <Package className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
                        <span className="truncate">{act.materialsUsed || "None specified"}</span>
                      </p>
                    </div>

                    {/* Weather */}
                    <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                      <span className="text-[10px] font-black text-slate-400 uppercase">Weather Conditions</span>
                      <p className="font-extrabold text-slate-800 dark:text-slate-200 mt-0.5 flex items-center gap-1.5 truncate">
                        <Sun className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        <span className="truncate">{act.weatherConditions || "Clear"}</span>
                      </p>
                    </div>
                  </div>

                  {/* Safety Observations */}
                  {act.safetyObservations && (
                    <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 text-emerald-900 dark:text-emerald-200 flex items-start gap-2">
                      <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-black">Safety & PPE Observations: </span>
                        <span>{act.safetyObservations}</span>
                      </div>
                    </div>
                  )}

                  {/* Delays & Roadblocks */}
                  {(act.issues || (act.delayReason && act.delayReason !== "None")) && (
                    <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 text-rose-900 dark:text-rose-200 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-black">Site Delay / Impediment: </span>
                        {act.delayReason && (
                          <span className="font-bold underline mr-1">[{act.delayReason}]</span>
                        )}
                        <span>{act.issues || "Construction progress impeded"}</span>
                      </div>
                    </div>
                  )}

                  {/* Construction Photos Gallery */}
                  {hasPhotos && (
                    <div className="pt-2">
                      <span className="text-[10px] font-black uppercase text-slate-400 block mb-1.5 flex items-center gap-1">
                        <ImageIcon className="w-3 h-3" /> Construction Evidence Photos ({act.photos.length})
                      </span>
                      <div className="flex items-center gap-2 overflow-x-auto pb-1">
                        {act.photos.map((photo, pIdx) => (
                          <div
                            key={photo.id || pIdx}
                            onClick={() => setPreviewImage(photo.url)}
                            className="w-16 h-16 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden relative cursor-zoom-in shrink-0 group/photo"
                          >
                            <img src={photo.url} alt="" className="w-full h-full object-cover group-hover/photo:scale-105 transition-transform" />
                            <div className="absolute inset-0 bg-black/30 opacity-0 group-hover/photo:opacity-100 flex items-center justify-center transition-opacity text-white">
                              <Eye className="w-4 h-4" />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Supporting Documents */}
                  {hasDocs && (
                    <div className="pt-1">
                      <span className="text-[10px] font-black uppercase text-slate-400 block mb-1 flex items-center gap-1">
                        <FileText className="w-3 h-3" /> Supporting Documents ({act.documents.length})
                      </span>
                      <div className="flex items-center gap-2 flex-wrap">
                        {act.documents.map((doc, dIdx) => (
                          <a
                            key={doc.id || dIdx}
                            href={doc.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:text-blue-500 text-xs font-semibold"
                          >
                            <FileText className="w-3.5 h-3.5 text-blue-500" />
                            <span className="truncate max-w-xs">{doc.name}</span>
                            <span className="text-[10px] text-slate-400 font-mono">({doc.size})</span>
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* PM Review Box & Feedback */}
                  {act.reviewedBy && (
                    <div className="mt-3 p-3.5 rounded-2xl bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/40 dark:to-indigo-950/40 border border-blue-200 dark:border-blue-900/60 text-xs">
                      <div className="flex items-center justify-between font-extrabold text-blue-950 dark:text-blue-200 mb-1">
                        <span className="flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                          <span>Project Manager Review Feedback: {act.status}</span>
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {act.reviewedAt ? new Date(act.reviewedAt).toLocaleDateString() : ""}
                        </span>
                      </div>
                      <p className="text-slate-700 dark:text-slate-300 italic">
                        "{act.reviewerNotes || "Report inspected and acknowledged by Project Manager."}"
                      </p>
                      <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mt-1 block">
                        Reviewed by PM: {act.reviewedBy.fullName} ({act.reviewedBy.email})
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MODAL: Record / Edit Daily Activity */}
      {isFormModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div
            className={`w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-3xl p-6 sm:p-7 shadow-2xl border ${
              isDark ? "bg-[#0d1c33] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <div className="flex items-center justify-between mb-4 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-cyan-400">
                  <ClipboardList className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold">
                    {editingActivity ? "Edit Daily Site Activity Report" : "Record Daily Site Activity"}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Submit construction operations and field execution evidence to the Project Manager.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsFormModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSubmitForm("SUBMITTED");
              }}
              className="space-y-4 text-xs font-semibold"
            >
              {/* Row 1: Project & Date */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 mb-1">Project Site *</label>
                  <select
                    value={formProjectId}
                    onChange={(e) => setFormProjectId(e.target.value)}
                    required
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold"
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.projectName} ({p.projectCode})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 dark:text-slate-300 mb-1">Shift / Activity Date *</label>
                  <input
                    type="date"
                    required
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold"
                  />
                </div>
              </div>

              {/* Row 2: Linked PM Schedule Activity & Linked Assigned Task */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 space-y-3">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 text-blue-600 dark:text-cyan-400">
                    <Layers className="w-3.5 h-3.5" /> PM Schedule & Task Linkage
                  </span>
                  {loadingDropdowns && <span className="text-[10px] text-slate-400 animate-pulse">Loading project schedule...</span>}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 dark:text-slate-300 mb-1">
                      Related PM Schedule Activity
                    </label>
                    <select
                      value={formScheduleActivityId}
                      onChange={(e) => setFormScheduleActivityId(e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold"
                    >
                      <option value="">General Site Operation (No specific activity)</option>
                      {formScheduleActivities.map((act) => (
                        <option key={act.id} value={act.id}>
                          {act.wbsCode ? `[${act.wbsCode}] ` : ""}{act.taskName} ({act.status})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-slate-700 dark:text-slate-300 mb-1">
                      Related Assigned Task
                    </label>
                    <select
                      value={formTaskId}
                      onChange={(e) => setFormTaskId(e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold"
                    >
                      <option value="">General Construction Work (No specific task)</option>
                      {formTasks.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.taskName} ({t.status} - {t.progressPercent}%)
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Row 3: Activity Description & Progress Achieved */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-slate-700 dark:text-slate-300 mb-1">
                    Activity Description / Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    placeholder="e.g. Concrete Pouring - Foundation Footing Block A"
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 dark:text-slate-300 mb-1">
                    Progress Achieved (% on task)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={formProgressAchieved}
                    onChange={(e) => setFormProgressAchieved(e.target.value)}
                    placeholder="e.g. 15"
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold text-center"
                  />
                </div>
              </div>

              {/* Row 4: Work Completed Detail */}
              <div>
                <label className="block text-slate-700 dark:text-slate-300 mb-1">
                  Detailed Work Performed *
                </label>
                <textarea
                  rows="3"
                  required
                  value={formWorkCompleted}
                  onChange={(e) => setFormWorkCompleted(e.target.value)}
                  placeholder="Detail exact activities executed: formwork erected, rebar ties inspected, batching volume poured, curing applied..."
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 leading-relaxed"
                />
              </div>

              {/* Row 5: Workforce, Equipment, Materials */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 mb-1">
                    Workforce Count (Total Labor)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formLaborCount}
                    onChange={(e) => setFormLaborCount(e.target.value)}
                    placeholder="e.g. 24"
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold text-center"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 dark:text-slate-300 mb-1">
                    Equipment / Machinery Used
                  </label>
                  <input
                    type="text"
                    value={formEquipmentUsed}
                    onChange={(e) => setFormEquipmentUsed(e.target.value)}
                    placeholder="e.g. 1x Excavator CAT 320, 2x Concrete Mixers"
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 dark:text-slate-300 mb-1">
                    Materials Consumed
                  </label>
                  <input
                    type="text"
                    value={formMaterialsUsed}
                    onChange={(e) => setFormMaterialsUsed(e.target.value)}
                    placeholder="e.g. 40 bags Cement, 2 tons Rebar"
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
                  />
                </div>
              </div>

              {/* Row 6: Weather & Safety */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 mb-1">
                    Weather & Site Conditions
                  </label>
                  <input
                    type="text"
                    value={formWeather}
                    onChange={(e) => setFormWeather(e.target.value)}
                    placeholder="e.g. Sunny, 24°C / Light Rain afternoon"
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 dark:text-slate-300 mb-1">
                    Safety Observations & PPE Compliance
                  </label>
                  <input
                    type="text"
                    value={formSafety}
                    onChange={(e) => setFormSafety(e.target.value)}
                    placeholder="e.g. Morning toolbox talk conducted, 100% PPE observed"
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
                  />
                </div>
              </div>

              {/* Row 7: Delays & Issues */}
              <div className="p-3.5 rounded-2xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/60 space-y-2.5">
                <span className="text-[11px] font-black uppercase text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" /> Delay & Site Problem Reporting (Optional)
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 dark:text-slate-300 mb-1 text-[11px]">
                      Delay Root Cause
                    </label>
                    <select
                      value={formDelayReason}
                      onChange={(e) => setFormDelayReason(e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold"
                    >
                      <option value="None">None / On Schedule</option>
                      <option value="Material shortage / delivery delayed">Material shortage / delivery delayed</option>
                      <option value="Adverse weather / site safety stoppage">Adverse weather / site safety stoppage</option>
                      <option value="Equipment breakdown / machinery unavailable">Equipment breakdown / machinery unavailable</option>
                      <option value="Architectural / Engineering design clarification">Architectural / Engineering design clarification</option>
                      <option value="Subcontractor / Labor shortage">Subcontractor / Labor shortage</option>
                      <option value="Permits / Municipal inspection hold">Permits / Municipal inspection hold</option>
                      <option value="Other site roadblock">Other site roadblock</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-slate-700 dark:text-slate-300 mb-1 text-[11px]">
                      Problem Description & Impact
                    </label>
                    <input
                      type="text"
                      value={formIssues}
                      onChange={(e) => setFormIssues(e.target.value)}
                      placeholder="e.g. 2 hour delay due to ready-mix truck traffic"
                      className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
                    />
                  </div>
                </div>
              </div>

              {/* Row 8: Construction Photos & Documents Upload */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {/* Photo Upload */}
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 mb-1">
                    Upload Construction Photos
                  </label>
                  <label className="flex flex-col items-center justify-center p-3 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500 bg-slate-50 dark:bg-slate-800/40 cursor-pointer transition-colors">
                    <Upload className="w-5 h-5 text-blue-500 mb-1" />
                    <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      Attach Site Photos
                    </span>
                    <input
                      type="file"
                      multiple
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>

                  {formPhotos.length > 0 && (
                    <div className="mt-2 flex items-center gap-1.5 overflow-x-auto pb-1">
                      {formPhotos.map((photo) => (
                        <div key={photo.id} className="w-12 h-12 rounded-lg border relative shrink-0 overflow-hidden">
                          <img src={photo.url} alt="" className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() => removePhoto(photo.id)}
                            className="absolute top-0 right-0 bg-black/60 text-white p-0.5"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Document Upload */}
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 mb-1">
                    Upload Reports / Slump Tests / Documents
                  </label>
                  <label className="flex flex-col items-center justify-center p-3 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-indigo-500 bg-slate-50 dark:bg-slate-800/40 cursor-pointer transition-colors">
                    <Upload className="w-5 h-5 text-indigo-500 mb-1" />
                    <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      Attach PDFs & Docs
                    </span>
                    <input
                      type="file"
                      multiple
                      accept=".pdf,.doc,.docx"
                      onChange={handleDocumentUpload}
                      className="hidden"
                    />
                  </label>

                  {formDocuments.length > 0 && (
                    <div className="mt-2 space-y-1">
                      {formDocuments.map((doc) => (
                        <div
                          key={doc.id}
                          className="flex items-center justify-between p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px]"
                        >
                          <span className="truncate max-w-[140px]">{doc.name}</span>
                          <button
                            type="button"
                            onClick={() => removeDocument(doc.id)}
                            className="text-slate-400 hover:text-rose-500"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Action Buttons: Save Draft vs Submit */}
              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsFormModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleSubmitForm("DRAFT")}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Draft</span>
                </button>

                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-xs uppercase tracking-wider shadow-md shadow-blue-500/20 transition-all hover:scale-[1.02] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{submitting ? "Submitting..." : "Submit to PM"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: View Details Modal */}
      {viewingActivity && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div
            className={`w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl p-6 sm:p-7 shadow-2xl border ${
              isDark ? "bg-[#0d1c33] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <div className="flex items-center justify-between mb-4 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-extrabold">{viewingActivity.activityDescription}</h3>
                <p className="text-xs text-slate-500">{viewingActivity.project?.projectName}</p>
              </div>
              <button
                onClick={() => setViewingActivity(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 leading-relaxed">
                <span className="font-black text-slate-900 dark:text-white block mb-1">
                  Work Completed:
                </span>
                <p className="text-slate-700 dark:text-slate-300">{viewingActivity.workCompleted}</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] font-black uppercase text-slate-400 block">Labor Force</span>
                  <span className="font-extrabold text-sm">{viewingActivity.laborCount || 0} Workers</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] font-black uppercase text-slate-400 block">Weather</span>
                  <span className="font-extrabold text-sm">{viewingActivity.weatherConditions || "Clear"}</span>
                </div>
              </div>

              {viewingActivity.equipmentUsed && (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] font-black uppercase text-slate-400 block">Equipment Used</span>
                  <p className="font-semibold text-slate-700 dark:text-slate-300 mt-0.5">{viewingActivity.equipmentUsed}</p>
                </div>
              )}

              {viewingActivity.materialsUsed && (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] font-black uppercase text-slate-400 block">Materials Consumed</span>
                  <p className="font-semibold text-slate-700 dark:text-slate-300 mt-0.5">{viewingActivity.materialsUsed}</p>
                </div>
              )}

              {viewingActivity.safetyObservations && (
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-emerald-900 dark:text-emerald-200">
                  <span className="font-black block">Safety Observations:</span>
                  <p className="mt-0.5">{viewingActivity.safetyObservations}</p>
                </div>
              )}

              {(viewingActivity.issues || viewingActivity.delayReason) && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-900 dark:text-rose-200">
                  <span className="font-black block">Site Obstacle / Delay:</span>
                  <p className="mt-0.5">
                    {viewingActivity.delayReason ? `[${viewingActivity.delayReason}] ` : ""}
                    {viewingActivity.issues}
                  </p>
                </div>
              )}

              {viewingActivity.reviewedBy && (
                <div className="p-3.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-900 text-indigo-950 dark:text-indigo-200">
                  <span className="font-black block">PM Verification & Notes:</span>
                  <p className="italic mt-0.5">"{viewingActivity.reviewerNotes || "Approved"}"</p>
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    Reviewed by PM {viewingActivity.reviewedBy.fullName}
                  </span>
                </div>
              )}
            </div>

            <button
              onClick={() => setViewingActivity(null)}
              className="w-full mt-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 font-bold text-xs hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Close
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
            <img src={previewImage} alt="Construction photo" className="w-full h-auto object-contain max-h-[85vh]" />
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
