import React, { useState, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Calendar,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Eye,
  Edit2,
  Trash2,
  ExternalLink,
  Building2,
  ShieldCheck,
  AlertCircle,
  TrendingUp,
} from "lucide-react";
import {
  DataTable,
  StatusBadge,
  StatisticsCard,
  PageHeader,
  CreateEditModal,
  DetailDrawer,
  ConfirmDialog,
  FormField,
} from "../../components/common/index.js";
import { projectManagerService } from "../../services/project-manager/projectManagerService.js";

export default function PMScheduleMilestonesPage() {
  const [searchParams] = useSearchParams();
  const initialProjectId = searchParams.get("projectId") || "";

  // Navigation tab between the 3 simple sections
  // "activities" | "milestones" | "monitoring"
  const [activeSection, setActiveSection] = useState("activities");

  // Project selector
  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState(initialProjectId);

  // Data states
  const [activities, setActivities] = useState([]);
  const [milestones, setMilestones] = useState([]);
  const [monitoringData, setMonitoringData] = useState([]);
  const [assignees, setAssignees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Interaction Modals & Drawers
  const [selectedActivity, setSelectedActivity] = useState(null);
  const [selectedMilestone, setSelectedMilestone] = useState(null);

  // Create / Edit Activity Modal
  const [activityModal, setActivityModal] = useState({
    isOpen: false,
    isEdit: false,
    id: null,
    taskName: "",
    projectId: "",
    milestoneId: "",
    assignedToId: "",
    description: "",
    startDate: "",
    dueDate: "",
    priority: "MEDIUM",
    instructions: "",
  });
  const [submittingActivity, setSubmittingActivity] = useState(false);

  // Create / Edit Milestone Modal
  const [milestoneModal, setMilestoneModal] = useState({
    isOpen: false,
    isEdit: false,
    id: null,
    milestoneName: "",
    projectId: "",
    description: "",
    dueDate: "",
    priority: "MEDIUM",
    completionCriteria: "",
  });
  const [submittingMilestone, setSubmittingMilestone] = useState(false);

  // Delete Confirm Dialog
  const [deleteConfirm, setDeleteConfirm] = useState({
    isOpen: false,
    type: "ACTIVITY", // "ACTIVITY" | "MILESTONE"
    id: null,
    name: "",
  });
  const [deleting, setDeleting] = useState(false);

  // Notification Banner
  const [feedback, setFeedback] = useState(null);

  const showFeedback = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  // 1. Initial Load of Projects and Assignees
  useEffect(() => {
    const loadProjectsAndAssignees = async () => {
      try {
        const [projRes, assRes] = await Promise.all([
          projectManagerService.getProjects(),
          projectManagerService.getAssignees(),
        ]);

        if (projRes && projRes.success) {
          const list = projRes.data.projects || [];
          setProjects(list);
          if (!selectedProjectId && list.length > 0) {
            setSelectedProjectId(list[0].id);
          }
        }
        if (assRes && assRes.success) {
          setAssignees(assRes.data || []);
        }
      } catch (err) {
        console.error("Initial load error:", err);
      }
    };
    loadProjectsAndAssignees();
  }, []);

  // 2. Fetch Data when selected project changes
  const fetchScheduleData = async () => {
    if (!selectedProjectId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const [schedRes, monRes] = await Promise.all([
        projectManagerService.getProjectSchedule(selectedProjectId),
        projectManagerService.getScheduleMonitoring(selectedProjectId),
      ]);

      if (schedRes && schedRes.success && schedRes.data) {
        setActivities(schedRes.data.activities || schedRes.data.tasks || []);
        setMilestones(schedRes.data.milestones || []);
      } else {
        setActivities([]);
        setMilestones([]);
      }

      if (monRes && monRes.success && monRes.data) {
        setMonitoringData(monRes.data.activities || monRes.data || []);
      } else {
        setMonitoringData([]);
      }
    } catch {
      setError("Failed to load project schedule records.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchScheduleData();
  }, [selectedProjectId]);

  // Current selected project object
  const currentProject = useMemo(() => {
    return projects.find((p) => p.id === selectedProjectId) || null;
  }, [projects, selectedProjectId]);

  // Handle Save Activity
  const handleSaveActivity = async () => {
    const { isEdit, id, taskName, projectId, milestoneId, assignedToId, description, startDate, dueDate, priority, instructions } = activityModal;

    if (!taskName.trim()) {
      showFeedback("error", "Activity name is required.");
      return;
    }
    const targetProjId = projectId || selectedProjectId;
    if (!targetProjId) {
      showFeedback("error", "Please select a project.");
      return;
    }

    setSubmittingActivity(true);
    try {
      const payload = {
        taskName: taskName.trim(),
        projectId: targetProjId,
        milestoneId: milestoneId || null,
        assignedToId: assignedToId || null,
        description: description.trim() || null,
        startDate: startDate || null,
        dueDate: dueDate || null,
        priority,
        instructions: instructions.trim() || null,
      };

      let res;
      if (isEdit && id) {
        res = await projectManagerService.updateActivity(id, payload);
      } else {
        res = await projectManagerService.createActivity(targetProjId, payload);
      }

      if (res && res.success) {
        showFeedback("success", isEdit ? "Activity updated." : "Activity created successfully.");
        setActivityModal((prev) => ({ ...prev, isOpen: false }));
        await fetchScheduleData();
      } else {
        showFeedback("error", res?.error || "Failed to save activity.");
      }
    } catch {
      showFeedback("error", "An error occurred while saving activity.");
    } finally {
      setSubmittingActivity(false);
    }
  };

  // Handle Save Milestone
  const handleSaveMilestone = async () => {
    const { isEdit, id, milestoneName, projectId, description, dueDate, priority, completionCriteria } = milestoneModal;

    if (!milestoneName.trim() || !dueDate) {
      showFeedback("error", "Milestone name and target date are required.");
      return;
    }
    const targetProjId = projectId || selectedProjectId;
    if (!targetProjId) {
      showFeedback("error", "Please select a project.");
      return;
    }

    setSubmittingMilestone(true);
    try {
      const payload = {
        milestoneName: milestoneName.trim(),
        projectId: targetProjId,
        description: description.trim() || null,
        dueDate,
        priority,
        completionCriteria: completionCriteria.trim() || null,
      };

      let res;
      if (isEdit && id) {
        res = await projectManagerService.updateMilestoneDetails(id, payload);
      } else {
        res = await projectManagerService.createMilestone(targetProjId, payload);
      }

      if (res && res.success) {
        showFeedback("success", isEdit ? "Milestone updated." : "Milestone created successfully.");
        setMilestoneModal((prev) => ({ ...prev, isOpen: false }));
        await fetchScheduleData();
      } else {
        showFeedback("error", res?.error || "Failed to save milestone.");
      }
    } catch {
      showFeedback("error", "An error occurred while saving milestone.");
    } finally {
      setSubmittingMilestone(false);
    }
  };

  // Handle Delete Confirmation
  const handleConfirmDelete = async () => {
    const { type, id } = deleteConfirm;
    if (!id) return;

    setDeleting(true);
    try {
      let res;
      if (type === "ACTIVITY") {
        res = await projectManagerService.deleteActivity(id);
      } else {
        res = await projectManagerService.deleteMilestone(id);
      }

      if (res && res.success) {
        showFeedback("success", `${type === "ACTIVITY" ? "Activity" : "Milestone"} deleted.`);
        setDeleteConfirm({ isOpen: false, type: "ACTIVITY", id: null, name: "" });
        await fetchScheduleData();
      } else {
        showFeedback("error", res?.error || "Failed to delete record.");
      }
    } catch {
      showFeedback("error", "An error occurred while deleting.");
    } finally {
      setDeleting(false);
    }
  };

  // 1. Project Activities Table Columns
  const activityColumns = [
    {
      key: "code",
      label: "Activity ID",
      sortable: true,
      render: (row) => (
        <span className="font-mono text-xs font-bold text-blue-600 dark:text-cyan-400">
          {row.wbsCode || (row.id ? row.id.substring(0, 8).toUpperCase() : "—")}
        </span>
      ),
    },
    {
      key: "name",
      label: "Activity Name",
      sortable: true,
      sortKey: "taskName",
      render: (row) => (
        <div>
          <div className="font-bold text-slate-900 dark:text-white">
            {row.taskName || row.name}
          </div>
          {row.description && (
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-xs">
              {row.description}
            </div>
          )}
        </div>
      ),
    },
    {
      key: "project",
      label: "Project",
      render: () => (
        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
          {currentProject?.projectName || "Selected Project"}
        </span>
      ),
    },
    {
      key: "milestone",
      label: "Related Milestone",
      render: (row) => {
        const ms = milestones.find((m) => m.id === row.milestoneId);
        return (
          <span className="text-xs text-slate-600 dark:text-slate-300">
            {ms?.milestoneName || row.milestone?.milestoneName || "—"}
          </span>
        );
      },
    },
    {
      key: "siteEngineer",
      label: "Assigned Site Engineer",
      render: (row) => (
        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
          {row.assignedTo?.fullName || "Unassigned"}
        </span>
      ),
    },
    {
      key: "plannedStart",
      label: "Planned Start",
      sortable: true,
      sortKey: "startDate",
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {row.startDate ? String(row.startDate).split("T")[0] : "—"}
        </span>
      ),
    },
    {
      key: "plannedEnd",
      label: "Planned End",
      sortable: true,
      sortKey: "dueDate",
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {row.dueDate ? String(row.dueDate).split("T")[0] : "—"}
        </span>
      ),
    },
    {
      key: "actualStart",
      label: "Actual Start",
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {row.actualStartDate ? String(row.actualStartDate).split("T")[0] : "—"}
        </span>
      ),
    },
    {
      key: "actualEnd",
      label: "Actual End",
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {row.actualEndDate || row.completedAt ? String(row.actualEndDate || row.completedAt).split("T")[0] : "—"}
        </span>
      ),
    },
    {
      key: "progress",
      label: "Progress",
      sortable: true,
      sortKey: "progressPercent",
      render: (row) => (
        <div className="w-20 space-y-1">
          <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
            {row.progressPercent ?? 0}%
          </div>
          <div className="h-1.5 w-full bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-600 rounded-full"
              style={{ width: `${Math.min(100, Math.max(0, row.progressPercent || 0))}%` }}
            />
          </div>
        </div>
      ),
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
        <div className="flex items-center justify-end gap-1">
          <button
            onClick={() => setSelectedActivity(row)}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="View Details"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() =>
              setActivityModal({
                isOpen: true,
                isEdit: true,
                id: row.id,
                taskName: row.taskName || "",
                projectId: row.projectId || selectedProjectId,
                milestoneId: row.milestoneId || "",
                assignedToId: row.assignedToId || "",
                description: row.description || "",
                startDate: row.startDate ? String(row.startDate).split("T")[0] : "",
                dueDate: row.dueDate ? String(row.dueDate).split("T")[0] : "",
                priority: row.priority || "MEDIUM",
                instructions: row.instructions || "",
              })
            }
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="Edit Activity"
          >
            <Edit2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() =>
              setDeleteConfirm({
                isOpen: true,
                type: "ACTIVITY",
                id: row.id,
                name: row.taskName,
              })
            }
            className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900/60 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
            title="Delete Activity"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
  ];

  // 2. Project Milestones Table Columns
  const milestoneColumns = [
    {
      key: "id",
      label: "Milestone ID",
      render: (row) => (
        <span className="font-mono text-xs font-bold text-blue-600 dark:text-cyan-400">
          {row.id ? row.id.substring(0, 8).toUpperCase() : "—"}
        </span>
      ),
    },
    {
      key: "name",
      label: "Milestone Name",
      sortable: true,
      sortKey: "milestoneName",
      render: (row) => (
        <div>
          <div className="font-bold text-slate-900 dark:text-white">
            {row.milestoneName}
          </div>
          {row.description && (
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-xs">
              {row.description}
            </div>
          )}
        </div>
      ),
    },
    {
      key: "project",
      label: "Project",
      render: () => (
        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
          {currentProject?.projectName || "Selected Project"}
        </span>
      ),
    },
    {
      key: "targetDate",
      label: "Target Date",
      sortable: true,
      sortKey: "dueDate",
      render: (row) => (
        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
          {row.dueDate ? String(row.dueDate).split("T")[0] : "—"}
        </span>
      ),
    },
    {
      key: "actualCompletionDate",
      label: "Actual Completion Date",
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {row.actualCompletionDate ? String(row.actualCompletionDate).split("T")[0] : "—"}
        </span>
      ),
    },
    {
      key: "completionCriteria",
      label: "Completion Criteria",
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400 truncate max-w-xs block">
          {row.completionCriteria || "Standard QA/QC approval"}
        </span>
      ),
    },
    {
      key: "relatedActivities",
      label: "Related Activities",
      render: (row) => {
        const count = activities.filter((a) => a.milestoneId === row.id).length;
        return (
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            {count} {count === 1 ? "Activity" : "Activities"}
          </span>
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
        <div className="flex items-center justify-end gap-1">
          <button
            onClick={() => setSelectedMilestone(row)}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="View Details"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() =>
              setMilestoneModal({
                isOpen: true,
                isEdit: true,
                id: row.id,
                milestoneName: row.milestoneName || "",
                projectId: row.projectId || selectedProjectId,
                description: row.description || "",
                dueDate: row.dueDate ? String(row.dueDate).split("T")[0] : "",
                priority: row.priority || "MEDIUM",
                completionCriteria: row.completionCriteria || "",
              })
            }
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="Edit Milestone"
          >
            <Edit2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() =>
              setDeleteConfirm({
                isOpen: true,
                type: "MILESTONE",
                id: row.id,
                name: row.milestoneName,
              })
            }
            className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900/60 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
            title="Delete Milestone"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
  ];

  // 3. Schedule Monitoring Table Columns
  const monitoringColumns = [
    {
      key: "activity",
      label: "Activity",
      sortable: true,
      sortKey: "taskName",
      render: (row) => (
        <div>
          <div className="font-bold text-slate-900 dark:text-white">
            {row.taskName || row.name || "Activity"}
          </div>
          <div className="font-mono text-[11px] text-slate-400">
            {row.wbsCode || row.id?.substring(0, 8).toUpperCase()}
          </div>
        </div>
      ),
    },
    {
      key: "project",
      label: "Project",
      render: () => (
        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
          {currentProject?.projectName || "Selected Project"}
        </span>
      ),
    },
    {
      key: "plannedStart",
      label: "Planned Start",
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {row.plannedStartDate || (row.startDate ? String(row.startDate).split("T")[0] : "—")}
        </span>
      ),
    },
    {
      key: "plannedFinish",
      label: "Planned Finish",
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {row.plannedEndDate || (row.dueDate ? String(row.dueDate).split("T")[0] : "—")}
        </span>
      ),
    },
    {
      key: "actualStart",
      label: "Actual Start",
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {row.actualStartDate ? String(row.actualStartDate).split("T")[0] : "—"}
        </span>
      ),
    },
    {
      key: "actualFinish",
      label: "Actual Finish",
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {row.actualEndDate || row.completedAt ? String(row.actualEndDate || row.completedAt).split("T")[0] : "—"}
        </span>
      ),
    },
    {
      key: "progress",
      label: "Current Progress",
      sortable: true,
      sortKey: "progressPercent",
      render: (row) => {
        const pct = row.progressPercent ?? 0;
        return (
          <div className="w-20 space-y-1">
            <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
              {pct}%
            </div>
            <div className="h-1.5 w-full bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  pct >= 100 ? "bg-emerald-500" : pct >= 50 ? "bg-blue-600" : "bg-amber-500"
                }`}
                style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
              />
            </div>
          </div>
        );
      },
    },
    {
      key: "scheduleStatus",
      label: "Schedule Status",
      render: (row) => {
        const st = row.scheduleStatus || (row.isDelayed ? "DELAYED" : row.status === "COMPLETED" ? "COMPLETED" : "ON_TRACK");
        return <StatusBadge status={st} />;
      },
    },
    {
      key: "delayDuration",
      label: "Delay Duration",
      render: (row) => {
        const days = row.delayDays || row.lagDays || 0;
        if (days > 0) {
          return (
            <span className="text-xs font-bold text-rose-600 dark:text-rose-400">
              +{days} Days Behind
            </span>
          );
        }
        return <span className="text-xs text-slate-400">On Schedule</span>;
      },
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => (
        <button
          onClick={() => setSelectedActivity(row)}
          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title="Review Cause / Details"
        >
          <Eye className="w-3.5 h-3.5" />
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Page Header */}
      <PageHeader
        title="Project Schedule & Milestones"
        subtitle="Table-based construction activity planning, milestone criteria, and delay monitoring"
        badge={
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-cyan-400 border border-blue-200 dark:border-blue-900/60 font-bold">
            Table Planning Architecture
          </span>
        }
        actions={
          <div className="flex items-center gap-2">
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

            {activeSection === "activities" && (
              <button
                onClick={() =>
                  setActivityModal({
                    isOpen: true,
                    isEdit: false,
                    id: null,
                    taskName: "",
                    projectId: selectedProjectId,
                    milestoneId: "",
                    assignedToId: "",
                    description: "",
                    startDate: "",
                    dueDate: "",
                    priority: "MEDIUM",
                    instructions: "",
                  })
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-all shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Activity</span>
              </button>
            )}

            {activeSection === "milestones" && (
              <button
                onClick={() =>
                  setMilestoneModal({
                    isOpen: true,
                    isEdit: false,
                    id: null,
                    milestoneName: "",
                    projectId: selectedProjectId,
                    description: "",
                    dueDate: "",
                    priority: "MEDIUM",
                    completionCriteria: "",
                  })
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-all shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Milestone</span>
              </button>
            )}
          </div>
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

      {/* 3 Section Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800">
        <button
          onClick={() => setActiveSection("activities")}
          className={`pb-3 px-3 text-xs font-bold tracking-tight transition-all border-b-2 ${
            activeSection === "activities"
              ? "border-blue-600 text-blue-600 dark:text-cyan-400"
              : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          }`}
        >
          1. Project Activities ({activities.length})
        </button>
        <button
          onClick={() => setActiveSection("milestones")}
          className={`pb-3 px-3 text-xs font-bold tracking-tight transition-all border-b-2 ${
            activeSection === "milestones"
              ? "border-blue-600 text-blue-600 dark:text-cyan-400"
              : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          }`}
        >
          2. Project Milestones ({milestones.length})
        </button>
        <button
          onClick={() => setActiveSection("monitoring")}
          className={`pb-3 px-3 text-xs font-bold tracking-tight transition-all border-b-2 ${
            activeSection === "monitoring"
              ? "border-blue-600 text-blue-600 dark:text-cyan-400"
              : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          }`}
        >
          3. Schedule Monitoring ({monitoringData.length})
        </button>
      </div>

      {/* SECTION 1: Project Activities Table */}
      {activeSection === "activities" && (
        <DataTable
          title="Project Activities"
          subtitle={`Scheduled construction activities for ${currentProject?.projectName || "Selected Project"}`}
          columns={activityColumns}
          data={activities}
          loading={loading}
          error={error}
          onRetry={fetchScheduleData}
          searchPlaceholder="Search activities by name or code..."
          searchFields={["taskName", "wbsCode", "description"]}
        />
      )}

      {/* SECTION 2: Project Milestones Table */}
      {activeSection === "milestones" && (
        <DataTable
          title="Project Milestones"
          subtitle={`Key contractual and engineering completion milestones`}
          columns={milestoneColumns}
          data={milestones}
          loading={loading}
          error={error}
          onRetry={fetchScheduleData}
          searchPlaceholder="Search milestones by name..."
          searchFields={["milestoneName", "description"]}
        />
      )}

      {/* SECTION 3: Schedule Monitoring Table */}
      {activeSection === "monitoring" && (
        <DataTable
          title="Schedule Monitoring & Variance Analysis"
          subtitle="Identify delayed activities, track schedule slips, and assess root causes without graphical complexity"
          columns={monitoringColumns}
          data={monitoringData.length > 0 ? monitoringData : activities}
          loading={loading}
          error={error}
          onRetry={fetchScheduleData}
          searchPlaceholder="Search delayed or monitored activities..."
          searchFields={["taskName", "wbsCode"]}
        />
      )}

      {/* Create / Edit Activity Modal */}
      <CreateEditModal
        isOpen={activityModal.isOpen}
        onClose={() => setActivityModal((prev) => ({ ...prev, isOpen: false }))}
        title={activityModal.isEdit ? "Edit Activity Schedule" : "Create New Activity"}
        subtitle={`Project: ${currentProject?.projectName || "Construction Project"}`}
        submitLabel={activityModal.isEdit ? "Update Activity" : "Create Activity"}
        submitting={submittingActivity}
        onSubmit={handleSaveActivity}
      >
        <div className="space-y-4">
          <FormField label="Activity Name" required>
            <input
              type="text"
              value={activityModal.taskName}
              onChange={(e) =>
                setActivityModal((prev) => ({ ...prev, taskName: e.target.value }))
              }
              placeholder="e.g. Substructure Excavation & Footing Pour"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Related Milestone">
              <select
                value={activityModal.milestoneId}
                onChange={(e) =>
                  setActivityModal((prev) => ({ ...prev, milestoneId: e.target.value }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              >
                <option value="">None (Standalone Activity)</option>
                {milestones.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.milestoneName}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Assigned Site Engineer">
              <select
                value={activityModal.assignedToId}
                onChange={(e) =>
                  setActivityModal((prev) => ({ ...prev, assignedToId: e.target.value }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              >
                <option value="">Select Site Engineer</option>
                {assignees.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.fullName} ({a.email})
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Planned Start Date">
              <input
                type="date"
                value={activityModal.startDate}
                onChange={(e) =>
                  setActivityModal((prev) => ({ ...prev, startDate: e.target.value }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </FormField>

            <FormField label="Planned End Date">
              <input
                type="date"
                value={activityModal.dueDate}
                onChange={(e) =>
                  setActivityModal((prev) => ({ ...prev, dueDate: e.target.value }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </FormField>
          </div>

          <FormField label="Priority">
            <select
              value={activityModal.priority}
              onChange={(e) =>
                setActivityModal((prev) => ({ ...prev, priority: e.target.value }))
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
            >
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="URGENT">Urgent</option>
            </select>
          </FormField>

          <FormField label="Activity Description">
            <textarea
              rows={2}
              value={activityModal.description}
              onChange={(e) =>
                setActivityModal((prev) => ({ ...prev, description: e.target.value }))
              }
              placeholder="Scope and technical specs for this activity..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>

          <FormField label="Execution Instructions">
            <textarea
              rows={2}
              value={activityModal.instructions}
              onChange={(e) =>
                setActivityModal((prev) => ({ ...prev, instructions: e.target.value }))
              }
              placeholder="Direct instructions or safety guidelines for the Site Engineer..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>
        </div>
      </CreateEditModal>

      {/* Create / Edit Milestone Modal */}
      <CreateEditModal
        isOpen={milestoneModal.isOpen}
        onClose={() => setMilestoneModal((prev) => ({ ...prev, isOpen: false }))}
        title={milestoneModal.isEdit ? "Edit Milestone" : "Create Milestone"}
        subtitle={`Target Project: ${currentProject?.projectName}`}
        submitLabel={milestoneModal.isEdit ? "Update Milestone" : "Create Milestone"}
        submitting={submittingMilestone}
        onSubmit={handleSaveMilestone}
      >
        <div className="space-y-4">
          <FormField label="Milestone Name" required>
            <input
              type="text"
              value={milestoneModal.milestoneName}
              onChange={(e) =>
                setMilestoneModal((prev) => ({ ...prev, milestoneName: e.target.value }))
              }
              placeholder="e.g. Substructure 100% Complete & Cured"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Target Due Date" required>
              <input
                type="date"
                value={milestoneModal.dueDate}
                onChange={(e) =>
                  setMilestoneModal((prev) => ({ ...prev, dueDate: e.target.value }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </FormField>

            <FormField label="Priority">
              <select
                value={milestoneModal.priority}
                onChange={(e) =>
                  setMilestoneModal((prev) => ({ ...prev, priority: e.target.value }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </select>
            </FormField>
          </div>

          <FormField label="Completion Criteria">
            <textarea
              rows={3}
              value={milestoneModal.completionCriteria}
              onChange={(e) =>
                setMilestoneModal((prev) => ({
                  ...prev,
                  completionCriteria: e.target.value,
                }))
              }
              placeholder="Define criteria required to mark this milestone verified (e.g. Lab concrete break tests >= 30MPa, structural signoff)..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>

          <FormField label="Description">
            <textarea
              rows={2}
              value={milestoneModal.description}
              onChange={(e) =>
                setMilestoneModal((prev) => ({ ...prev, description: e.target.value }))
              }
              placeholder="Context or deliverables for this milestone..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>
        </div>
      </CreateEditModal>

      {/* Activity Details Drawer */}
      <DetailDrawer
        isOpen={Boolean(selectedActivity)}
        onClose={() => setSelectedActivity(null)}
        title={selectedActivity?.taskName || selectedActivity?.name || "Activity Details"}
        subtitle={`WBS Code: ${selectedActivity?.wbsCode || selectedActivity?.id?.substring(0, 8)}`}
        badge={<StatusBadge status={selectedActivity?.status} />}
      >
        {selectedActivity && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
              <div>
                <span className="text-[11px] text-slate-400 block">Assigned Site Engineer</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {selectedActivity.assignedTo?.fullName || "Unassigned"}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Progress</span>
                <span className="font-bold text-blue-600 dark:text-cyan-400">
                  {selectedActivity.progressPercent ?? 0}%
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Planned Schedule</span>
                <span className="text-xs text-slate-700 dark:text-slate-300">
                  {selectedActivity.startDate ? String(selectedActivity.startDate).split("T")[0] : "—"} to{" "}
                  {selectedActivity.dueDate ? String(selectedActivity.dueDate).split("T")[0] : "—"}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Priority</span>
                <StatusBadge status={selectedActivity.priority} size="sm" />
              </div>
            </div>

            {selectedActivity.description && (
              <div>
                <h5 className="font-bold text-slate-900 dark:text-white mb-1">Description</h5>
                <p className="text-slate-600 dark:text-slate-400 leading-relaxed text-xs">
                  {selectedActivity.description}
                </p>
              </div>
            )}

            {selectedActivity.instructions && (
              <div className="p-3 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/40">
                <h5 className="font-bold text-blue-900 dark:text-blue-300 mb-1 text-xs">
                  Instructions for Site Engineer
                </h5>
                <p className="text-blue-800 dark:text-blue-300 text-xs">
                  {selectedActivity.instructions}
                </p>
              </div>
            )}
          </div>
        )}
      </DetailDrawer>

      {/* Milestone Details Drawer */}
      <DetailDrawer
        isOpen={Boolean(selectedMilestone)}
        onClose={() => setSelectedMilestone(null)}
        title={selectedMilestone?.milestoneName || "Milestone Details"}
        subtitle={`Target Date: ${selectedMilestone?.dueDate ? String(selectedMilestone.dueDate).split("T")[0] : "—"}`}
        badge={<StatusBadge status={selectedMilestone?.status} />}
      >
        {selectedMilestone && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 space-y-2">
              <span className="text-[11px] text-slate-400 block">Completion Criteria</span>
              <p className="font-medium text-slate-800 dark:text-slate-200 text-xs">
                {selectedMilestone.completionCriteria || "Standard project delivery specifications."}
              </p>
            </div>

            {selectedMilestone.description && (
              <div>
                <h5 className="font-bold text-slate-900 dark:text-white mb-1 text-xs">Description</h5>
                <p className="text-slate-600 dark:text-slate-400 text-xs">
                  {selectedMilestone.description}
                </p>
              </div>
            )}
          </div>
        )}
      </DetailDrawer>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={deleteConfirm.isOpen}
        onClose={() => setDeleteConfirm((prev) => ({ ...prev, isOpen: false }))}
        onConfirm={handleConfirmDelete}
        title={`Delete ${deleteConfirm.type === "ACTIVITY" ? "Activity" : "Milestone"}`}
        message={`Are you sure you want to delete "${deleteConfirm.name}"? This action cannot be undone.`}
        confirmLabel="Delete"
        type="danger"
        loading={deleting}
      />
    </div>
  );
}
