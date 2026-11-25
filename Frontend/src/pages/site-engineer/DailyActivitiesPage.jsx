import { useState, useEffect, useMemo } from "react";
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
  Upload,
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

export default function DailyActivitiesPage() {
  // Data states
  const [activities, setActivities] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  // Filters
  const [filterProject, setFilterProject] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Modals & Drawers
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingActivity, setEditingActivity] = useState(null);
  const [viewingActivity, setViewingActivity] = useState(null);
  const [isDetailDrawerOpen, setIsDetailDrawerOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Dropdown dependencies
  const [formScheduleActivities, setFormScheduleActivities] = useState([]);
  const [formTasks, setFormTasks] = useState([]);
  const [loadingDropdowns, setLoadingDropdowns] = useState(false);

  // Form Fields (5 logical sections)
  const [activeFormTab, setActiveFormTab] = useState("basic"); // 'basic' | 'execution' | 'conditions' | 'resources' | 'evidence'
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
  const [formWeather, setFormWeather] = useState("Clear, 24°C");
  const [formSafety, setFormSafety] = useState("Full PPE compliance observed; zero incidents.");
  const [formIssues, setFormIssues] = useState("");
  const [formDelayReason, setFormDelayReason] = useState("");
  const [formNotes, setFormNotes] = useState("");
  const [formPhotos, setFormPhotos] = useState([]);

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
        const pList = projRes.data?.projects || projRes.data || [];
        setProjects(pList);
        if (!formProjectId && pList.length > 0) {
          setFormProjectId(pList[0].id);
        }
      }
      if (actRes.success) {
        setActivities(actRes.data?.activities || actRes.data || []);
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
        setActivities(actRes.data?.activities || actRes.data || []);
        showToast("Daily activity records synchronized.");
      }
    } finally {
      setRefreshing(false);
    }
  };

  // Load project dependencies when form project changes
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
      setFormScheduleActivities(schedRes.success ? (schedRes.data || []) : []);
      setFormTasks(taskRes.success ? (taskRes.data || []) : []);
    } finally {
      setLoadingDropdowns(false);
    }
  };

  // KPI Summary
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

  // Open Create Modal
  const handleOpenCreateModal = () => {
    setEditingActivity(null);
    setActiveFormTab("basic");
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
    setFormWeather("Clear, 24°C");
    setFormSafety("Full PPE compliance observed; zero incidents.");
    setFormIssues("");
    setFormDelayReason("");
    setFormNotes("");
    setFormPhotos([]);
    setIsFormModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEditModal = (act) => {
    setEditingActivity(act);
    setActiveFormTab("basic");
    setFormProjectId(act.projectId || (projects[0]?.id || ""));
    setFormDate(act.activityDate ? act.activityDate.split("T")[0] : new Date().toISOString().split("T")[0]);
    setFormScheduleActivityId(act.scheduleActivityId || "");
    setFormTaskId(act.taskId || "");
    setFormDescription(act.activityDescription || "");
    setFormWorkCompleted(act.workCompleted || "");
    setFormProgressAchieved(act.progressAchieved || 0);
    setFormLaborCount(act.laborCount !== null && act.laborCount !== undefined ? String(act.laborCount) : "");
    setFormEquipmentUsed(act.equipmentUsed || "");
    setFormMaterialsUsed(act.materialsUsed || "");
    setFormWeather(act.weatherConditions || "Clear, 24°C");
    setFormSafety(act.safetyObservations || "");
    setFormIssues(act.issues || "");
    setFormDelayReason(act.delayReason || "");
    setFormNotes(act.notes || "");
    setFormPhotos(Array.isArray(act.photos) ? act.photos : []);
    setIsFormModalOpen(true);
  };

  // Open Details Drawer
  const handleOpenDetails = (act) => {
    setViewingActivity(act);
    setIsDetailDrawerOpen(true);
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
        };
        setFormPhotos((prev) => [...prev, item]);
      };
      reader.readAsDataURL(file);
    });
  };

  const removePhoto = (id) => {
    setFormPhotos((prev) => prev.filter((p) => p.id !== id));
  };

  // Submit Handler
  const handleSubmitForm = async (targetStatus) => {
    if (!formProjectId) {
      showToast("Please select a project site.", "error");
      return;
    }
    if (!formDescription.trim()) {
      showToast("Please enter an activity title / description.", "error");
      return;
    }
    if (!formWorkCompleted.trim()) {
      showToast("Please describe the physical work executed.", "error");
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
        safetyObservations: formSafety.trim() || "Full PPE compliance observed",
        issues: formIssues.trim() || null,
        delayReason: formDelayReason.trim() || null,
        notes: formNotes.trim() || null,
        photos: formPhotos,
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
            ? "Daily activity report submitted to Project Manager!"
            : "Daily activity log saved as draft."
        );
        setIsFormModalOpen(false);
        await loadInitialData();
      } else {
        showToast(res.error || "Failed to save daily report", "error");
      }
    } catch (err) {
      showToast(err.message || "Error submitting activity", "error");
    } finally {
      setSubmitting(false);
    }
  };

  // Table Columns Definition
  const activityColumns = [
    {
      header: "Activity ID & Title",
      accessor: "activityDescription",
      render: (act) => (
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">
              #{act.id?.slice(-5) || "ACT"}
            </span>
            <span className="font-medium text-slate-900 dark:text-white">
              {act.activityDescription}
            </span>
          </div>
          {act.workCompleted && (
            <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
              {act.workCompleted}
            </p>
          )}
        </div>
      ),
    },
    {
      header: "Project",
      accessor: "project",
      render: (act) => (
        <div className="flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300">
          <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="font-medium truncate max-w-[140px]">
            {act.project?.projectName || "Assigned Project"}
          </span>
        </div>
      ),
    },
    {
      header: "Related Task / Schedule",
      accessor: "task",
      render: (act) => (
        <div className="text-xs text-slate-600 dark:text-slate-400">
          <span className="font-medium text-slate-800 dark:text-slate-200 block truncate max-w-[150px]">
            {act.task?.taskName || act.scheduleActivity?.activityName || "General Execution"}
          </span>
        </div>
      ),
    },
    {
      header: "Date",
      accessor: "activityDate",
      render: (act) => (
        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
          {act.activityDate ? new Date(act.activityDate).toLocaleDateString() : "-"}
        </span>
      ),
    },
    {
      header: "Progress",
      accessor: "progressAchieved",
      render: (act) => (
        <div className="flex items-center gap-2">
          <div className="w-16 bg-slate-200 dark:bg-slate-700 rounded-full h-1.5 overflow-hidden">
            <div
              className="bg-blue-600 h-full rounded-full"
              style={{ width: `${act.progressAchieved || 0}%` }}
            />
          </div>
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            {act.progressAchieved || 0}%
          </span>
        </div>
      ),
    },
    {
      header: "Status",
      accessor: "status",
      render: (act) => <StatusBadge status={act.status} type="report" />,
    },
    {
      header: "Actions",
      align: "right",
      render: (act) => (
        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          <button
            onClick={() => handleOpenDetails(act)}
            title="View Details"
            className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 rounded-lg transition-colors"
          >
            <Eye className="w-4 h-4" />
          </button>

          {act.status === "DRAFT" && (
            <>
              <button
                onClick={() => handleOpenEditModal(act)}
                title="Edit Draft"
                className="p-1.5 text-blue-600 hover:text-blue-800 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/50 rounded-lg transition-colors"
              >
                <Edit2 className="w-4 h-4" />
              </button>
              <button
                onClick={async () => {
                  try {
                    const res = await siteEngineerService.updateActivity(act.id, { status: "SUBMITTED" });
                    if (res.success) {
                      showToast("Report submitted for PM Review!");
                      await loadInitialData();
                    }
                  } catch (err) {
                    showToast(err.message, "error");
                  }
                }}
                title="Submit for Review"
                className="p-1.5 text-purple-600 hover:text-purple-800 hover:bg-purple-50 dark:text-purple-400 dark:hover:bg-purple-950/50 rounded-lg transition-colors"
              >
                <Send className="w-4 h-4" />
              </button>
            </>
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
              : "bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/90 dark:border-emerald-800 dark:text-emerald-200"
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toastMessage.msg}</span>
        </div>
      )}

      {/* Header */}
      <PageHeader
        breadcrumb="Site Engineer / Daily Log"
        title="Daily Site Activities"
        subtitle="Log physical execution, work progress, weather conditions, and site observations."
        primaryAction={
          <div className="flex items-center gap-2">
            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="flex items-center gap-2 px-3 py-2 text-sm font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700 shadow-sm transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
              Refresh
            </button>
            <button
              onClick={handleOpenCreateModal}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm transition-colors"
            >
              <Plus className="w-4 h-4" />
              Record Daily Activity
            </button>
          </div>
        }
      />

      {/* 6 Statistics Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <StatisticsCard
          title="Total Logs"
          value={kpis.total}
          icon={ClipboardList}
          color="blue"
          onClick={() => setFilterStatus("ALL")}
          selected={filterStatus === "ALL"}
        />
        <StatisticsCard
          title="Today's Logs"
          value={kpis.todayCount}
          icon={Calendar}
          color="blue"
        />
        <StatisticsCard
          title="Awaiting PM Review"
          value={kpis.pendingReview}
          icon={Clock}
          color="amber"
          onClick={() => setFilterStatus("SUBMITTED")}
          selected={filterStatus === "SUBMITTED"}
        />
        <StatisticsCard
          title="Approved Logs"
          value={kpis.approved}
          icon={CheckCircle2}
          color="emerald"
          onClick={() => setFilterStatus("APPROVED")}
          selected={filterStatus === "APPROVED"}
        />
        <StatisticsCard
          title="Drafts"
          value={kpis.drafts}
          icon={FileText}
          color="slate"
          onClick={() => setFilterStatus("DRAFT")}
          selected={filterStatus === "DRAFT"}
        />
        <StatisticsCard
          title="Reported Issues"
          value={kpis.issuesCount}
          icon={AlertTriangle}
          color="rose"
        />
      </div>

      {/* Filters Bar */}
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
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-3 py-2 text-xs font-medium bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="ALL">All Review Statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="SUBMITTED">Awaiting Review</option>
            <option value="APPROVED">PM Approved</option>
            <option value="REVISION_REQUESTED">Revision Requested</option>
          </select>
        </div>

        <div className="text-xs text-slate-500 dark:text-slate-400">
          Showing <span className="font-semibold text-slate-900 dark:text-white">{activities.length}</span> activity logs
        </div>
      </div>

      {/* Activities Data Table */}
      <DataTable
        columns={activityColumns}
        data={activities}
        loading={loading}
        searchable={true}
        searchPlaceholder="Search activity title, work description, materials..."
        onRowClick={(act) => handleOpenDetails(act)}
        emptyMessage="No daily activity records found."
      />

      {/* MODAL: Record / Edit Daily Activity (5 Logical Sections) */}
      {isFormModalOpen && (
        <CreateEditModal
          isOpen={isFormModalOpen}
          onClose={() => setIsFormModalOpen(false)}
          title={editingActivity ? "Edit Daily Activity Report" : "Record Daily Site Activity"}
          subtitle="Document physical progress and site observations. (Attendance is recorded by the Site Supervisor)."
          onSubmit={(e) => {
            e.preventDefault();
            handleSubmitForm("SUBMITTED");
          }}
          customFooter={
            <div className="flex items-center justify-between w-full pt-2">
              <button
                type="button"
                onClick={() => handleSubmitForm("DRAFT")}
                disabled={submitting}
                className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg transition-colors"
              >
                <Save className="w-3.5 h-3.5" />
                Save Draft
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsFormModalOpen(false)}
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleSubmitForm("SUBMITTED")}
                  disabled={submitting}
                  className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                  Submit for PM Review
                </button>
              </div>
            </div>
          }
          width="max-w-3xl"
        >
          <div className="space-y-4">
            {/* 5 Tab Navigation */}
            <div className="flex border-b border-slate-200 dark:border-slate-700 gap-1 overflow-x-auto pb-1">
              {[
                { id: "basic", label: "1. Basic Info", icon: Building2 },
                { id: "execution", label: "2. Work Execution", icon: Layers },
                { id: "conditions", label: "3. Site Conditions", icon: Sun },
                { id: "resources", label: "4. Resources", icon: Wrench },
                { id: "evidence", label: "5. Evidence & Issues", icon: ImageIcon },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = activeFormTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveFormTab(tab.id)}
                    className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg whitespace-nowrap transition-colors ${
                      active
                        ? "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 font-semibold"
                        : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* TAB 1: BASIC INFORMATION */}
            {activeFormTab === "basic" && (
              <div className="space-y-4 animate-in fade-in duration-200">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField label="Project Site" required>
                    <select
                      value={formProjectId}
                      onChange={(e) => setFormProjectId(e.target.value)}
                      required
                      className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.projectName}
                        </option>
                      ))}
                    </select>
                  </FormField>

                  <FormField label="Activity Date" required>
                    <input
                      type="date"
                      value={formDate}
                      onChange={(e) => setFormDate(e.target.value)}
                      required
                      className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </FormField>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField label="Related Schedule Activity">
                    <select
                      value={formScheduleActivityId}
                      onChange={(e) => setFormScheduleActivityId(e.target.value)}
                      disabled={loadingDropdowns}
                      className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">-- General Site Work (None) --</option>
                      {formScheduleActivities.map((act) => (
                        <option key={act.id} value={act.id}>
                          {act.activityName}
                        </option>
                      ))}
                    </select>
                  </FormField>

                  <FormField label="Related Task">
                    <select
                      value={formTaskId}
                      onChange={(e) => setFormTaskId(e.target.value)}
                      disabled={loadingDropdowns}
                      className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">-- Standalone Activity (None) --</option>
                      {formTasks.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.taskName} ({t.progressPercent || 0}%)
                        </option>
                      ))}
                    </select>
                  </FormField>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveFormTab("execution")}
                    className="px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
                  >
                    Next: Work Execution →
                  </button>
                </div>
              </div>
            )}

            {/* TAB 2: WORK EXECUTION */}
            {activeFormTab === "execution" && (
              <div className="space-y-4 animate-in fade-in duration-200">
                <FormField label="Activity Title / Headline" required>
                  <input
                    type="text"
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    placeholder="e.g. Slab Rebar Placement & Formwork Alignment"
                    required
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </FormField>

                <FormField label="Detailed Work Executed" required>
                  <textarea
                    value={formWorkCompleted}
                    onChange={(e) => setFormWorkCompleted(e.target.value)}
                    placeholder="Document exact locations, measurements, volume poured, gridlines completed..."
                    rows={4}
                    required
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </FormField>

                <FormField label="Estimated Work Progress Achieved (%)">
                  <div className="flex items-center gap-4">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={formProgressAchieved}
                      onChange={(e) => setFormProgressAchieved(Number(e.target.value))}
                      className="w-full accent-blue-600"
                    />
                    <div className="w-14 text-center font-bold text-sm px-2 py-1 bg-slate-100 dark:bg-slate-800 rounded-lg text-blue-600 dark:text-blue-400">
                      {formProgressAchieved}%
                    </div>
                  </div>
                </FormField>

                <div className="flex justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveFormTab("basic")}
                    className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-800"
                  >
                    ← Back
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveFormTab("conditions")}
                    className="px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
                  >
                    Next: Site Conditions →
                  </button>
                </div>
              </div>
            )}

            {/* TAB 3: SITE CONDITIONS */}
            {activeFormTab === "conditions" && (
              <div className="space-y-4 animate-in fade-in duration-200">
                <FormField label="Weather & Ambient Conditions">
                  <input
                    type="text"
                    value={formWeather}
                    onChange={(e) => setFormWeather(e.target.value)}
                    placeholder="e.g. Sunny, 26°C, Light Breeze (No rain interruption)"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </FormField>

                <FormField label="Safety & Environmental Observations">
                  <textarea
                    value={formSafety}
                    onChange={(e) => setFormSafety(e.target.value)}
                    placeholder="e.g. Toolbox meeting conducted at 08:00; full harness compliance for height works; zero injuries."
                    rows={3}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </FormField>

                <div className="flex justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveFormTab("execution")}
                    className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-800"
                  >
                    ← Back
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveFormTab("resources")}
                    className="px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
                  >
                    Next: Resources Used →
                  </button>
                </div>
              </div>
            )}

            {/* TAB 4: RESOURCES USED */}
            {activeFormTab === "resources" && (
              <div className="space-y-4 animate-in fade-in duration-200">
                <div className="p-3 bg-blue-50 dark:bg-blue-950/40 rounded-xl border border-blue-200 dark:border-blue-800 text-xs text-blue-800 dark:text-blue-300">
                  <span className="font-semibold block mb-0.5">Workforce Notice:</span>
                  Enter total active headcount on this activity for resource logging. Note that formal worker attendance recording and payroll verification are maintained exclusively by the Site Supervisor.
                </div>

                <FormField label="Estimated Total Workers on Activity (Headcount)">
                  <input
                    type="number"
                    min={0}
                    value={formLaborCount}
                    onChange={(e) => setFormLaborCount(e.target.value)}
                    placeholder="e.g. 14"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </FormField>

                <FormField label="Equipment Deployed on Site">
                  <input
                    type="text"
                    value={formEquipmentUsed}
                    onChange={(e) => setFormEquipmentUsed(e.target.value)}
                    placeholder="e.g. Tower Crane #1 (6 hrs), Concrete Pump #2 (4 hrs)"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </FormField>

                <FormField label="Key Materials Consumed">
                  <input
                    type="text"
                    value={formMaterialsUsed}
                    onChange={(e) => setFormMaterialsUsed(e.target.value)}
                    placeholder="e.g. Ready-mix concrete 42 m³, 16mm rebar 2.4 tons"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </FormField>

                <div className="flex justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveFormTab("conditions")}
                    className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-800"
                  >
                    ← Back
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveFormTab("evidence")}
                    className="px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
                  >
                    Next: Evidence & Roadblocks →
                  </button>
                </div>
              </div>
            )}

            {/* TAB 5: EVIDENCE & ROADBLOCKS */}
            {activeFormTab === "evidence" && (
              <div className="space-y-4 animate-in fade-in duration-200">
                <FormField label="Site Photos & Attachments">
                  <div className="space-y-3">
                    <label className="flex flex-col items-center justify-center p-4 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                      <Upload className="w-6 h-6 text-slate-400 mb-1" />
                      <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        Click to upload site photos or drag & drop
                      </span>
                      <span className="text-[11px] text-slate-400">PNG, JPG, JPEG up to 10MB</span>
                      <input
                        type="file"
                        multiple
                        accept="image/*"
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                    </label>

                    {formPhotos.length > 0 && (
                      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                        {formPhotos.map((photo) => (
                          <div key={photo.id} className="relative group rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 aspect-video bg-slate-100 dark:bg-slate-800">
                            <img
                              src={photo.url}
                              alt={photo.name}
                              className="w-full h-full object-cover"
                            />
                            <button
                              type="button"
                              onClick={() => removePhoto(photo.id)}
                              className="absolute top-1 right-1 p-1 bg-black/60 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </FormField>

                <FormField label="Encountered Issues / Obstacles">
                  <input
                    type="text"
                    value={formIssues}
                    onChange={(e) => setFormIssues(e.target.value)}
                    placeholder="e.g. Delayed delivery of formwork tie rods by supplier"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </FormField>

                <FormField label="Delay Cause (if applicable)">
                  <input
                    type="text"
                    value={formDelayReason}
                    onChange={(e) => setFormDelayReason(e.target.value)}
                    placeholder="e.g. 1.5 hr delay waiting for concrete batching truck"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </FormField>

                <FormField label="Additional Engineering Notes">
                  <textarea
                    value={formNotes}
                    onChange={(e) => setFormNotes(e.target.value)}
                    placeholder="Any other observations, curing times, or tomorrow's scheduled plan..."
                    rows={2}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </FormField>

                <div className="flex justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveFormTab("resources")}
                    className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-800"
                  >
                    ← Back
                  </button>
                </div>
              </div>
            )}
          </div>
        </CreateEditModal>
      )}

      {/* Activity Details Drawer */}
      <DetailDrawer
        isOpen={isDetailDrawerOpen}
        onClose={() => setIsDetailDrawerOpen(false)}
        title={viewingActivity ? viewingActivity.activityDescription : "Activity Log Details"}
        subtitle={viewingActivity?.project?.projectName || "Site Activity Log"}
        width="max-w-2xl"
      >
        {viewingActivity && (
          <div className="space-y-6">
            {/* Status & Review Header */}
            <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700">
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400 block mb-1">Review Status</span>
                <StatusBadge status={viewingActivity.status} type="report" />
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400 block mb-1">Execution Date</span>
                <span className="text-xs font-semibold text-slate-900 dark:text-white">
                  {viewingActivity.activityDate ? new Date(viewingActivity.activityDate).toLocaleDateString() : "-"}
                </span>
              </div>
              <div className="text-right">
                <span className="text-xs text-slate-500 dark:text-slate-400 block mb-1">Progress</span>
                <span className="font-bold text-lg text-blue-600 dark:text-blue-400">
                  {viewingActivity.progressAchieved || 0}%
                </span>
              </div>
            </div>

            {/* Scope & Detailed Work */}
            <div className="p-4 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
              <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Work Execution Summary
              </h4>
              <p className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                {viewingActivity.workCompleted || viewingActivity.activityDescription}
              </p>
            </div>

            {/* Site Conditions & Environment */}
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div className="p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
                <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1 mb-1">
                  <Sun className="w-3.5 h-3.5 text-amber-500" /> Weather Conditions
                </span>
                <span className="font-medium text-slate-900 dark:text-white">
                  {viewingActivity.weatherConditions || "Clear"}
                </span>
              </div>
              <div className="p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
                <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1 mb-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" /> Safety Observations
                </span>
                <span className="font-medium text-slate-900 dark:text-white">
                  {viewingActivity.safetyObservations || "PPE observed, no incidents"}
                </span>
              </div>
            </div>

            {/* Resources Logged */}
            <div className="p-4 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
              <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Resources Deployed
              </h4>
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="p-2.5 bg-slate-50 dark:bg-slate-900/50 rounded-lg border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-400 block mb-0.5">Labor Headcount</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {viewingActivity.laborCount ? `${viewingActivity.laborCount} Workers` : "Not specified"}
                  </span>
                </div>
                <div className="p-2.5 bg-slate-50 dark:bg-slate-900/50 rounded-lg border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-400 block mb-0.5">Equipment</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200 truncate block">
                    {viewingActivity.equipmentUsed || "None specified"}
                  </span>
                </div>
                <div className="p-2.5 bg-slate-50 dark:bg-slate-900/50 rounded-lg border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-400 block mb-0.5">Materials</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200 truncate block">
                    {viewingActivity.materialsUsed || "None specified"}
                  </span>
                </div>
              </div>
            </div>

            {/* Photos */}
            {Array.isArray(viewingActivity.photos) && viewingActivity.photos.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Site Photos & Evidence ({viewingActivity.photos.length})
                </h4>
                <div className="grid grid-cols-3 gap-2">
                  {viewingActivity.photos.map((photo, i) => (
                    <div key={photo.id || i} className="rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 aspect-video bg-slate-100 dark:bg-slate-800">
                      <img
                        src={photo.url}
                        alt={photo.name || "Site Photo"}
                        className="w-full h-full object-cover hover:scale-105 transition-transform"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Issues & Delay Notice */}
            {(viewingActivity.issues || viewingActivity.delayReason) && (
              <div className="p-4 bg-rose-50 dark:bg-rose-950/40 rounded-xl border border-rose-200 dark:border-rose-800 text-xs space-y-2">
                <h4 className="font-semibold text-rose-800 dark:text-rose-300 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-rose-600" />
                  Reported Obstacles / Delays
                </h4>
                {viewingActivity.issues && (
                  <p className="text-rose-700 dark:text-rose-200">
                    <span className="font-semibold">Issue:</span> {viewingActivity.issues}
                  </p>
                )}
                {viewingActivity.delayReason && (
                  <p className="text-rose-700 dark:text-rose-200">
                    <span className="font-semibold">Delay Impact:</span> {viewingActivity.delayReason}
                  </p>
                )}
              </div>
            )}

            {/* PM Review Comments */}
            {viewingActivity.reviewNotes && (
              <div className="p-4 bg-purple-50 dark:bg-purple-950/40 rounded-xl border border-purple-200 dark:border-purple-800 text-xs">
                <h4 className="font-semibold text-purple-800 dark:text-purple-300 mb-1">
                  Project Manager Feedback
                </h4>
                <p className="text-purple-900 dark:text-purple-200">
                  {viewingActivity.reviewNotes}
                </p>
              </div>
            )}
          </div>
        )}
      </DetailDrawer>
    </div>
  );
}
