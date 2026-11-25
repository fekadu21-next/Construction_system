import React, { useState, useEffect, useMemo } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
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
  Layers,
  CheckSquare,
  FileText,
  Search,
  Filter,
  ArrowRight,
  ListFilter,
  X,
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
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const initialProjectId = searchParams.get("projectId") || "";

  // Two main tabs: "activities" | "milestones"
  const [activeTab, setActiveTab] = useState("activities");

  // Project selector
  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState(initialProjectId);

  // Data states
  const [activities, setActivities] = useState([]);
  const [milestones, setMilestones] = useState([]);
  const [allProjectTasks, setAllProjectTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters for Activities
  const [activitySearch, setActivitySearch] = useState("");
  const [activityStatusFilter, setActivityStatusFilter] = useState("ALL");
  const [activityMilestoneFilter, setActivityMilestoneFilter] = useState("ALL");
  const [activityPriorityFilter, setActivityPriorityFilter] = useState("ALL");

  // Filters for Milestones
  const [milestoneSearch, setMilestoneSearch] = useState("");
  const [milestoneStatusFilter, setMilestoneStatusFilter] = useState("ALL");
  const [milestonePriorityFilter, setMilestonePriorityFilter] = useState("ALL");

  // Interaction Modals
  const [viewActivity, setViewActivity] = useState(null);
  const [viewMilestone, setViewMilestone] = useState(null);

  // Create / Edit Schedule Activity Modal (Strict: NO Site Engineer assignment here)
  const [activityModal, setActivityModal] = useState({
    isOpen: false,
    isEdit: false,
    id: null,
    taskName: "",
    projectId: "",
    milestoneId: "",
    description: "",
    startDate: "",
    dueDate: "",
    priority: "MEDIUM",
    instructions: "",
    predecessorId: "",
  });
  const [submittingActivity, setSubmittingActivity] = useState(false);
  const [activityFormError, setActivityFormError] = useState("");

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
  const [milestoneFormError, setMilestoneFormError] = useState("");

  // Milestone Completion Verification Modal
  const [verifyModal, setVerifyModal] = useState({
    isOpen: false,
    milestone: null,
    decision: "VERIFIED", // "VERIFIED" | "REJECTED"
    inspectionNotes: "",
  });
  const [submittingVerification, setSubmittingVerification] = useState(false);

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

  // 1. Initial Load of Projects
  useEffect(() => {
    const loadProjects = async () => {
      try {
        const projRes = await projectManagerService.getProjects();
        if (projRes && projRes.success) {
          const list = projRes.data?.projects || projRes.data || [];
          setProjects(list);
          if (!selectedProjectId && list.length > 0) {
            setSelectedProjectId(list[0].id);
          }
        }
      } catch (err) {
        console.error("Initial projects load error:", err);
      }
    };
    loadProjects();
  }, []);

  // Sync URL search params when project changes
  useEffect(() => {
    if (selectedProjectId) {
      setSearchParams({ projectId: selectedProjectId });
    }
  }, [selectedProjectId]);

  // 2. Fetch Data when selected project changes
  const fetchScheduleData = async () => {
    if (!selectedProjectId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const [schedRes, tasksRes] = await Promise.all([
        projectManagerService.getProjectSchedule(selectedProjectId),
        projectManagerService.getTasks({ projectId: selectedProjectId, limit: 100 }),
      ]);

      if (schedRes && schedRes.success && schedRes.data) {
        setActivities(schedRes.data.activities || schedRes.data.tasks || []);
        setMilestones(schedRes.data.milestones || []);
      } else {
        setActivities([]);
        setMilestones([]);
      }

      if (tasksRes && tasksRes.success && tasksRes.data) {
        setAllProjectTasks(tasksRes.data.tasks || tasksRes.data || []);
      } else {
        setAllProjectTasks([]);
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

  // Computed summary metrics
  const summaryKpis = useMemo(() => {
    const now = new Date();
    const totalActivities = activities.length;
    const completedActivities = activities.filter((a) => a.status === "COMPLETED").length;
    const inProgressActivities = activities.filter(
      (a) => a.status === "IN_PROGRESS" || a.status === "UNDER_REVIEW"
    ).length;
    const delayedActivities = activities.filter((a) => {
      if (a.status === "COMPLETED") return false;
      if (a.status === "DELAYED") return true;
      if (a.dueDate && new Date(a.dueDate) < now) return true;
      return false;
    }).length;
    const totalMilestones = milestones.length;

    return {
      totalActivities,
      completedActivities,
      inProgressActivities,
      delayedActivities,
      totalMilestones,
    };
  }, [activities, milestones]);

  // Filtered Activities
  const filteredActivities = useMemo(() => {
    const now = new Date();
    return activities.filter((act) => {
      // Search
      if (activitySearch.trim()) {
        const q = activitySearch.toLowerCase();
        const name = (act.taskName || act.name || "").toLowerCase();
        const desc = (act.description || "").toLowerCase();
        const code = (act.wbsCode || act.id || "").toLowerCase();
        if (!name.includes(q) && !desc.includes(q) && !code.includes(q)) return false;
      }
      // Status
      if (activityStatusFilter !== "ALL") {
        if (activityStatusFilter === "DELAYED") {
          const isDelayed =
            act.status === "DELAYED" ||
            (act.dueDate && new Date(act.dueDate) < now && act.status !== "COMPLETED");
          if (!isDelayed) return false;
        } else if (activityStatusFilter === "NOT_STARTED") {
          if (act.status !== "PENDING" && act.status !== "NOT_STARTED") return false;
        } else {
          if (act.status !== activityStatusFilter) return false;
        }
      }
      // Milestone
      if (activityMilestoneFilter !== "ALL") {
        if (act.milestoneId !== activityMilestoneFilter) return false;
      }
      // Priority
      if (activityPriorityFilter !== "ALL") {
        if (act.priority !== activityPriorityFilter) return false;
      }
      return true;
    });
  }, [activities, activitySearch, activityStatusFilter, activityMilestoneFilter, activityPriorityFilter]);

  // Filtered Milestones
  const filteredMilestones = useMemo(() => {
    const now = new Date();
    return milestones.filter((ms) => {
      if (milestoneSearch.trim()) {
        const q = milestoneSearch.toLowerCase();
        const name = (ms.milestoneName || "").toLowerCase();
        const desc = (ms.description || "").toLowerCase();
        const crit = (ms.completionCriteria || "").toLowerCase();
        if (!name.includes(q) && !desc.includes(q) && !crit.includes(q)) return false;
      }
      if (milestoneStatusFilter !== "ALL") {
        if (milestoneStatusFilter === "DELAYED") {
          const isDelayed =
            ms.status === "BEHIND_SCHEDULE" ||
            (ms.dueDate && new Date(ms.dueDate) < now && ms.status !== "COMPLETED");
          if (!isDelayed) return false;
        } else {
          if (ms.status !== milestoneStatusFilter) return false;
        }
      }
      if (milestonePriorityFilter !== "ALL") {
        if (ms.priority !== milestonePriorityFilter) return false;
      }
      return true;
    });
  }, [milestones, milestoneSearch, milestoneStatusFilter, milestonePriorityFilter]);

  // Handle Save Activity
  const handleSaveActivity = async () => {
    setActivityFormError("");
    const {
      isEdit,
      id,
      taskName,
      projectId,
      milestoneId,
      description,
      startDate,
      dueDate,
      priority,
      instructions,
      predecessorId,
    } = activityModal;

    if (!taskName.trim()) {
      setActivityFormError("Activity name is required.");
      return;
    }
    const targetProjId = projectId || selectedProjectId;
    if (!targetProjId) {
      setActivityFormError("Please select a valid project.");
      return;
    }
    if (!startDate || !dueDate) {
      setActivityFormError("Both planned start date and planned end date are required.");
      return;
    }
    if (new Date(dueDate) < new Date(startDate)) {
      setActivityFormError("Planned end date cannot be earlier than planned start date.");
      return;
    }

    setSubmittingActivity(true);
    try {
      const payload = {
        taskName: taskName.trim(),
        projectId: targetProjId,
        milestoneId: milestoneId || null,
        description: description.trim() || null,
        startDate,
        dueDate,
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
        // If predecessor dependency was specified and created
        if (predecessorId && res.data?.id) {
          try {
            await projectManagerService.addActivityDependency(res.data.id, {
              predecessorId,
              dependencyType: "FS",
            });
          } catch (depErr) {
            console.warn("Dependency attachment warning:", depErr.message);
          }
        }

        showFeedback("success", isEdit ? "Schedule activity updated." : "Schedule activity created successfully.");
        setActivityModal((prev) => ({ ...prev, isOpen: false }));
        await fetchScheduleData();
      } else {
        setActivityFormError(res?.error || "Failed to save schedule activity.");
      }
    } catch {
      setActivityFormError("An error occurred while saving schedule activity.");
    } finally {
      setSubmittingActivity(false);
    }
  };

  // Handle Save Milestone
  const handleSaveMilestone = async () => {
    setMilestoneFormError("");
    const { isEdit, id, milestoneName, projectId, description, dueDate, priority, completionCriteria } = milestoneModal;

    if (!milestoneName.trim()) {
      setMilestoneFormError("Milestone name is required.");
      return;
    }
    if (!dueDate) {
      setMilestoneFormError("Target completion date is required.");
      return;
    }
    const targetProjId = projectId || selectedProjectId;
    if (!targetProjId) {
      setMilestoneFormError("Please select a valid project.");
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
        setMilestoneFormError(res?.error || "Failed to save milestone.");
      }
    } catch {
      setMilestoneFormError("An error occurred while saving milestone.");
    } finally {
      setSubmittingMilestone(false);
    }
  };

  // Handle Milestone Completion Verification
  const handleVerifyMilestone = async () => {
    if (!verifyModal.milestone) return;
    if (!verifyModal.inspectionNotes.trim()) {
      showFeedback("error", "Inspection and verification notes are mandatory.");
      return;
    }

    setSubmittingVerification(true);
    try {
      const res = await projectManagerService.verifyMilestone(verifyModal.milestone.id, {
        decision: verifyModal.decision,
        notes: verifyModal.inspectionNotes.trim(),
      });

      if (res && res.success) {
        showFeedback(
          "success",
          verifyModal.decision === "VERIFIED"
            ? "Milestone verified and marked completed!"
            : "Milestone completion rejected; returned for further work."
        );
        setVerifyModal({ isOpen: false, milestone: null, decision: "VERIFIED", inspectionNotes: "" });
        await fetchScheduleData();
      } else {
        showFeedback("error", res?.error || "Failed to process milestone verification.");
      }
    } catch {
      showFeedback("error", "An error occurred while verifying milestone.");
    } finally {
      setSubmittingVerification(false);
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
        showFeedback("success", `${type === "ACTIVITY" ? "Schedule activity" : "Milestone"} deleted.`);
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

  // Helper: check if activity is delayed
  const getActivityScheduleStatus = (act) => {
    if (act.status === "COMPLETED") return "COMPLETED";
    if (act.status === "ON_HOLD") return "ON_HOLD";
    const now = new Date();
    if (act.dueDate && new Date(act.dueDate) < now) return "DELAYED";
    if (act.status === "IN_PROGRESS") return "IN_PROGRESS";
    return "PENDING";
  };

  // 1. Schedule Activities Table Columns
  const activityColumns = [
    {
      key: "taskName",
      label: "Activity Name",
      sortable: true,
      render: (row) => (
        <div className="max-w-xs">
          <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            <span>{row.taskName || row.name}</span>
          </div>
          {row.description && (
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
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
          <span className="text-xs text-slate-700 dark:text-slate-300">
            {ms?.milestoneName || row.milestone?.milestoneName || <span className="text-slate-400">—</span>}
          </span>
        );
      },
    },
    {
      key: "startDate",
      label: "Planned Start",
      sortable: true,
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {row.startDate ? String(row.startDate).split("T")[0] : "—"}
        </span>
      ),
    },
    {
      key: "dueDate",
      label: "Planned End",
      sortable: true,
      render: (row) => {
        const now = new Date();
        const isPastDue = row.dueDate && new Date(row.dueDate) < now && row.status !== "COMPLETED";
        return (
          <span
            className={`text-xs font-medium ${
              isPastDue ? "text-rose-600 dark:text-rose-400 font-bold" : "text-slate-600 dark:text-slate-400"
            }`}
          >
            {row.dueDate ? String(row.dueDate).split("T")[0] : "—"}
          </span>
        );
      },
    },
    {
      key: "actualStartDate",
      label: "Actual Start",
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {row.actualStartDate ? String(row.actualStartDate).split("T")[0] : "—"}
        </span>
      ),
    },
    {
      key: "actualEndDate",
      label: "Actual End",
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {row.actualEndDate || row.completedAt
            ? String(row.actualEndDate || row.completedAt).split("T")[0]
            : "—"}
        </span>
      ),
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
      render: (row) => {
        const effectiveStatus = getActivityScheduleStatus(row);
        return <StatusBadge status={effectiveStatus} />;
      },
    },
    {
      key: "priority",
      label: "Priority",
      sortable: true,
      render: (row) => <StatusBadge status={row.priority || "MEDIUM"} size="sm" />,
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => (
        <div className="flex items-center justify-end gap-1">
          <button
            onClick={() => setViewActivity(row)}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="View Details & Tasks"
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
                description: row.description || "",
                startDate: row.startDate ? String(row.startDate).split("T")[0] : "",
                dueDate: row.dueDate ? String(row.dueDate).split("T")[0] : "",
                priority: row.priority || "MEDIUM",
                instructions: row.instructions || "",
                predecessorId: "",
              })
            }
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="Edit Schedule Activity"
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
            title="Delete Schedule Activity"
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
      key: "milestoneName",
      label: "Milestone Name",
      sortable: true,
      render: (row) => (
        <div className="max-w-xs">
          <div className="font-bold text-slate-900 dark:text-white">{row.milestoneName}</div>
          {row.description && (
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{row.description}</div>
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
      key: "dueDate",
      label: "Target Date",
      sortable: true,
      render: (row) => {
        const now = new Date();
        const isPastDue = row.dueDate && new Date(row.dueDate) < now && row.status !== "COMPLETED";
        return (
          <span
            className={`text-xs font-medium ${
              isPastDue ? "text-rose-600 dark:text-rose-400 font-bold" : "text-slate-700 dark:text-slate-300"
            }`}
          >
            {row.dueDate ? String(row.dueDate).split("T")[0] : "—"}
          </span>
        );
      },
    },
    {
      key: "actualCompletionDate",
      label: "Completion Date",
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
          {row.completionCriteria || "Standard project completion criteria"}
        </span>
      ),
    },
    {
      key: "linkedActivities",
      label: "Linked Activities",
      render: (row) => {
        const count = activities.filter((a) => a.milestoneId === row.id).length;
        return (
          <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
            {count} {count === 1 ? "Activity" : "Activities"}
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
      render: (row) => {
        const now = new Date();
        const effectiveStatus =
          row.status === "COMPLETED"
            ? "COMPLETED"
            : row.dueDate && new Date(row.dueDate) < now
            ? "BEHIND_SCHEDULE"
            : row.status;
        return <StatusBadge status={effectiveStatus} />;
      },
    },
    {
      key: "priority",
      label: "Priority",
      sortable: true,
      render: (row) => <StatusBadge status={row.priority || "MEDIUM"} size="sm" />,
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => (
        <div className="flex items-center justify-end gap-1">
          <button
            onClick={() => setViewMilestone(row)}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="View Milestone Details"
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
              setVerifyModal({
                isOpen: true,
                milestone: row,
                decision: "VERIFIED",
                inspectionNotes: "",
              })
            }
            className="p-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800/80 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors"
            title="Verify & Complete Milestone"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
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

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Page Header */}
      <PageHeader
        title="Schedule"
        subtitle="Master schedule planning, activity timeline tracking, and milestone completion management"
        actions={
          <div className="flex items-center gap-2.5">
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

            {activeTab === "activities" && (
              <button
                onClick={() => {
                  setActivityFormError("");
                  setActivityModal({
                    isOpen: true,
                    isEdit: false,
                    id: null,
                    taskName: "",
                    projectId: selectedProjectId,
                    milestoneId: "",
                    description: "",
                    startDate: "",
                    dueDate: "",
                    priority: "MEDIUM",
                    instructions: "",
                    predecessorId: "",
                  });
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-all shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Activity</span>
              </button>
            )}

            {activeTab === "milestones" && (
              <button
                onClick={() => {
                  setMilestoneFormError("");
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
                  });
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-all shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Milestone</span>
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

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        <StatisticsCard
          title="Total Activities"
          value={summaryKpis.totalActivities}
          icon={Layers}
          variant="default"
        />
        <StatisticsCard
          title="Completed Activities"
          value={summaryKpis.completedActivities}
          icon={CheckCircle2}
          variant="success"
        />
        <StatisticsCard
          title="In-Progress Activities"
          value={summaryKpis.inProgressActivities}
          icon={Clock}
          variant="primary"
        />
        <StatisticsCard
          title="Delayed Activities"
          value={summaryKpis.delayedActivities}
          icon={AlertTriangle}
          variant="danger"
        />
        <StatisticsCard
          title="Total Milestones"
          value={summaryKpis.totalMilestones}
          icon={ShieldCheck}
          variant="info"
        />
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800">
        <button
          onClick={() => setActiveTab("activities")}
          className={`pb-3 px-3 text-xs font-bold tracking-tight transition-all border-b-2 ${
            activeTab === "activities"
              ? "border-blue-600 text-blue-600 dark:text-cyan-400"
              : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          }`}
        >
          Schedule Activities ({activities.length})
        </button>
        <button
          onClick={() => setActiveTab("milestones")}
          className={`pb-3 px-3 text-xs font-bold tracking-tight transition-all border-b-2 ${
            activeTab === "milestones"
              ? "border-blue-600 text-blue-600 dark:text-cyan-400"
              : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          }`}
        >
          Milestones ({milestones.length})
        </button>
      </div>

      {/* TAB 1: Schedule Activities */}
      {activeTab === "activities" && (
        <div className="space-y-4">
          {/* Filters Bar */}
          <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={activitySearch}
                onChange={(e) => setActivitySearch(e.target.value)}
                placeholder="Search activities..."
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-800 dark:text-slate-200"
              />
            </div>

            {/* Status Filter */}
            <select
              value={activityStatusFilter}
              onChange={(e) => setActivityStatusFilter(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-medium"
            >
              <option value="ALL">All Statuses</option>
              <option value="NOT_STARTED">Not Started</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="COMPLETED">Completed</option>
              <option value="DELAYED">Delayed</option>
              <option value="ON_HOLD">On Hold</option>
            </select>

            {/* Milestone Filter */}
            <select
              value={activityMilestoneFilter}
              onChange={(e) => setActivityMilestoneFilter(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-medium max-w-[180px]"
            >
              <option value="ALL">All Milestones</option>
              {milestones.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.milestoneName}
                </option>
              ))}
            </select>

            {/* Priority Filter */}
            <select
              value={activityPriorityFilter}
              onChange={(e) => setActivityPriorityFilter(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-medium"
            >
              <option value="ALL">All Priorities</option>
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="URGENT">Urgent</option>
            </select>

            {(activitySearch ||
              activityStatusFilter !== "ALL" ||
              activityMilestoneFilter !== "ALL" ||
              activityPriorityFilter !== "ALL") && (
              <button
                onClick={() => {
                  setActivitySearch("");
                  setActivityStatusFilter("ALL");
                  setActivityMilestoneFilter("ALL");
                  setActivityPriorityFilter("ALL");
                }}
                className="text-xs px-2 py-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 font-medium flex items-center gap-1"
              >
                <X className="w-3 h-3" />
                Reset
              </button>
            )}
          </div>

          <DataTable
            title="Schedule Activities"
            subtitle={`Planned schedule timeline for ${currentProject?.projectName || "Selected Project"}`}
            columns={activityColumns}
            data={filteredActivities}
            loading={loading}
            error={error}
            onRetry={fetchScheduleData}
          />
        </div>
      )}

      {/* TAB 2: Milestones */}
      {activeTab === "milestones" && (
        <div className="space-y-4">
          {/* Filters Bar */}
          <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={milestoneSearch}
                onChange={(e) => setMilestoneSearch(e.target.value)}
                placeholder="Search milestones..."
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-800 dark:text-slate-200"
              />
            </div>

            {/* Status Filter */}
            <select
              value={milestoneStatusFilter}
              onChange={(e) => setMilestoneStatusFilter(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-medium"
            >
              <option value="ALL">All Statuses</option>
              <option value="UPCOMING">Upcoming</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="COMPLETED">Completed</option>
              <option value="DELAYED">Delayed</option>
            </select>

            {/* Priority Filter */}
            <select
              value={milestonePriorityFilter}
              onChange={(e) => setMilestonePriorityFilter(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-medium"
            >
              <option value="ALL">All Priorities</option>
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="URGENT">Urgent</option>
            </select>

            {(milestoneSearch || milestoneStatusFilter !== "ALL" || milestonePriorityFilter !== "ALL") && (
              <button
                onClick={() => {
                  setMilestoneSearch("");
                  setMilestoneStatusFilter("ALL");
                  setMilestonePriorityFilter("ALL");
                }}
                className="text-xs px-2 py-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 font-medium flex items-center gap-1"
              >
                <X className="w-3 h-3" />
                Reset
              </button>
            )}
          </div>

          <DataTable
            title="Contractual & Engineering Milestones"
            subtitle="Key stage completions, verification status, and quality sign-offs"
            columns={milestoneColumns}
            data={filteredMilestones}
            loading={loading}
            error={error}
            onRetry={fetchScheduleData}
          />
        </div>
      )}

      {/* Add / Edit Schedule Activity Modal */}
      <CreateEditModal
        isOpen={activityModal.isOpen}
        onClose={() => setActivityModal((prev) => ({ ...prev, isOpen: false }))}
        title={activityModal.isEdit ? "Edit Schedule Activity" : "Add Schedule Activity"}
        subtitle={`Planning work for: ${currentProject?.projectName || "Construction Project"}`}
        submitLabel={activityModal.isEdit ? "Update Activity" : "Create Activity"}
        submitting={submittingActivity}
        onSubmit={handleSaveActivity}
      >
        <div className="space-y-4">
          {activityFormError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-semibold">
              {activityFormError}
            </div>
          )}

          {/* Project */}
          <FormField label="Project" required>
            <select
              value={activityModal.projectId || selectedProjectId}
              onChange={(e) => setActivityModal((prev) => ({ ...prev, projectId: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.projectName} ({p.projectCode})
                </option>
              ))}
            </select>
          </FormField>

          {/* Activity Name */}
          <FormField label="Activity Name" required>
            <input
              type="text"
              value={activityModal.taskName}
              onChange={(e) => setActivityModal((prev) => ({ ...prev, taskName: e.target.value }))}
              placeholder="e.g. Substructure Excavation & Footing Pour"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
            />
          </FormField>

          {/* Related Milestone */}
          <FormField label="Related Milestone (Optional)">
            <select
              value={activityModal.milestoneId}
              onChange={(e) => setActivityModal((prev) => ({ ...prev, milestoneId: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            >
              <option value="">None (Independent Activity)</option>
              {milestones.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.milestoneName}
                </option>
              ))}
            </select>
          </FormField>

          {/* Planned Dates */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Planned Start Date" required>
              <input
                type="date"
                value={activityModal.startDate}
                onChange={(e) => setActivityModal((prev) => ({ ...prev, startDate: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </FormField>

            <FormField label="Planned End Date" required>
              <input
                type="date"
                value={activityModal.dueDate}
                onChange={(e) => setActivityModal((prev) => ({ ...prev, dueDate: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </FormField>
          </div>

          {/* Priority */}
          <FormField label="Priority">
            <select
              value={activityModal.priority}
              onChange={(e) => setActivityModal((prev) => ({ ...prev, priority: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
            >
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="URGENT">Urgent</option>
            </select>
          </FormField>

          {/* Predecessor Activity */}
          <FormField label="Predecessor Dependency (Optional)">
            <select
              value={activityModal.predecessorId}
              onChange={(e) => setActivityModal((prev) => ({ ...prev, predecessorId: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            >
              <option value="">None (Can start immediately)</option>
              {activities
                .filter((a) => a.id !== activityModal.id)
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.taskName || a.name}
                  </option>
                ))}
            </select>
          </FormField>

          {/* Description */}
          <FormField label="Description">
            <textarea
              rows={2}
              value={activityModal.description}
              onChange={(e) => setActivityModal((prev) => ({ ...prev, description: e.target.value }))}
              placeholder="Scope of work and technical objectives..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>

          {/* Technical Notes */}
          <FormField label="Technical Instructions / Notes">
            <textarea
              rows={2}
              value={activityModal.instructions}
              onChange={(e) => setActivityModal((prev) => ({ ...prev, instructions: e.target.value }))}
              placeholder="Engineering guidance, QA requirements, or site specifications..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-slate-500 text-[11px]">
            <span className="font-bold text-slate-700 dark:text-slate-300">Note:</span> Schedule activities define
            the project baseline timeline. Individual work assignments and task allocations to Site Engineers are
            managed separately on the <strong>Tasks & Assignments</strong> page.
          </div>
        </div>
      </CreateEditModal>

      {/* View Schedule Activity Modal */}
      {viewActivity && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {viewActivity.taskName || viewActivity.name}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Project: {currentProject?.projectName || "Selected Project"}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={getActivityScheduleStatus(viewActivity)} />
                <button
                  onClick={() => setViewActivity(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="p-6 space-y-4">
              {/* Progress & Priority Bar */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Progress: {viewActivity.progressPercent ?? 0}%
                  </span>
                  <StatusBadge status={viewActivity.priority || "MEDIUM"} size="sm" />
                </div>
                <div className="h-2 w-full bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 rounded-full"
                    style={{ width: `${Math.min(100, Math.max(0, viewActivity.progressPercent || 0))}%` }}
                  />
                </div>
              </div>

              {/* Dates Grid */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-400 block mb-0.5 text-[11px]">Planned Start</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {viewActivity.startDate ? String(viewActivity.startDate).split("T")[0] : "—"}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-400 block mb-0.5 text-[11px]">Planned End</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {viewActivity.dueDate ? String(viewActivity.dueDate).split("T")[0] : "—"}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-400 block mb-0.5 text-[11px]">Actual Start</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {viewActivity.actualStartDate ? String(viewActivity.actualStartDate).split("T")[0] : "—"}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-400 block mb-0.5 text-[11px]">Actual Completion</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {viewActivity.actualEndDate || viewActivity.completedAt
                      ? String(viewActivity.actualEndDate || viewActivity.completedAt).split("T")[0]
                      : "—"}
                  </span>
                </div>
              </div>

              {/* Description & Technical Notes */}
              {viewActivity.description && (
                <div>
                  <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Activity Description
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/40 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                    {viewActivity.description}
                  </p>
                </div>
              )}

              {viewActivity.instructions && (
                <div>
                  <h4 className="text-xs font-bold text-blue-700 dark:text-cyan-400 uppercase tracking-wider mb-1">
                    Technical Instructions
                  </h4>
                  <p className="text-xs text-blue-900 dark:text-blue-200 bg-blue-50/60 dark:bg-blue-950/30 p-3 rounded-xl border border-blue-100 dark:border-blue-900/40">
                    {viewActivity.instructions}
                  </p>
                </div>
              )}

              {/* Related Tasks Section */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                    Associated Actionable Tasks
                  </h4>
                  <button
                    onClick={() => {
                      setViewActivity(null);
                      navigate(`/project-manager/tasks?projectId=${selectedProjectId}&activityId=${viewActivity.id}`);
                    }}
                    className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1"
                  >
                    <span>Manage in Tasks & Assignments</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {(() => {
                  const linked = allProjectTasks.filter(
                    (t) => t.parentTaskId === viewActivity.id || t.id === viewActivity.id
                  );
                  if (linked.length === 0) {
                    return (
                      <div className="p-3 text-center rounded-xl bg-slate-50 dark:bg-slate-800/30 border border-dashed border-slate-200 dark:border-slate-700 text-xs text-slate-500">
                        No individual tasks converted from this activity yet.
                      </div>
                    );
                  }
                  return (
                    <div className="space-y-2">
                      {linked.map((t) => (
                        <div
                          key={t.id}
                          className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs"
                        >
                          <div>
                            <span className="font-semibold text-slate-900 dark:text-white block">
                              {t.taskName}
                            </span>
                            <span className="text-[11px] text-slate-500">
                              Assigned: {t.assignedTo?.fullName || "Unassigned"}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-700 dark:text-slate-300">
                              {t.progressPercent}%
                            </span>
                            <StatusBadge status={t.status} size="sm" />
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-3 border-t border-slate-100 dark:border-slate-800 flex justify-end">
              <button
                onClick={() => setViewActivity(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View Milestone Modal */}
      {viewMilestone && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-xl max-h-[90vh] overflow-y-auto">
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {viewMilestone.milestoneName}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Target Due: {viewMilestone.dueDate ? String(viewMilestone.dueDate).split("T")[0] : "—"}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={viewMilestone.status} />
                <button
                  onClick={() => setViewMilestone(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="p-6 space-y-4">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider block">
                  Completion Criteria
                </span>
                <p className="text-xs font-medium text-slate-800 dark:text-slate-200 leading-relaxed">
                  {viewMilestone.completionCriteria || "Standard project completion criteria."}
                </p>
              </div>

              {viewMilestone.description && (
                <div>
                  <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Description
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {viewMilestone.description}
                  </p>
                </div>
              )}

              {/* Linked Activities */}
              <div>
                <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
                  Linked Schedule Activities
                </h4>
                {(() => {
                  const linked = activities.filter((a) => a.milestoneId === viewMilestone.id);
                  if (linked.length === 0) {
                    return (
                      <p className="text-xs text-slate-400">No schedule activities linked to this milestone.</p>
                    );
                  }
                  return (
                    <div className="space-y-2">
                      {linked.map((a) => (
                        <div
                          key={a.id}
                          className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs"
                        >
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {a.taskName || a.name}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-700 dark:text-slate-300">
                              {a.progressPercent}%
                            </span>
                            <StatusBadge status={a.status} size="sm" />
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>

              {/* Verification Info if Completed or Verified */}
              {viewMilestone.verificationStatus === "VERIFIED" && (
                <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs">
                  <div className="flex items-center gap-1.5 font-bold text-emerald-800 dark:text-emerald-200 mb-1">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Verified by Project Manager</span>
                  </div>
                  <p className="text-emerald-700 dark:text-emerald-300 text-[11px]">
                    {viewMilestone.verificationNotes || "Milestone confirmed completed against criteria."}
                  </p>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-6 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <button
                onClick={() => {
                  const ms = viewMilestone;
                  setViewMilestone(null);
                  setVerifyModal({
                    isOpen: true,
                    milestone: ms,
                    decision: "VERIFIED",
                    inspectionNotes: "",
                  });
                }}
                className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 transition-colors flex items-center gap-1.5"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Verify Completion</span>
              </button>

              <button
                onClick={() => setViewMilestone(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Milestone Modal */}
      <CreateEditModal
        isOpen={milestoneModal.isOpen}
        onClose={() => setMilestoneModal((prev) => ({ ...prev, isOpen: false }))}
        title={milestoneModal.isEdit ? "Edit Milestone" : "Add Milestone"}
        subtitle={`Project: ${currentProject?.projectName}`}
        submitLabel={milestoneModal.isEdit ? "Update Milestone" : "Create Milestone"}
        submitting={submittingMilestone}
        onSubmit={handleSaveMilestone}
      >
        <div className="space-y-4">
          {milestoneFormError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-semibold">
              {milestoneFormError}
            </div>
          )}

          <FormField label="Milestone Name" required>
            <input
              type="text"
              value={milestoneModal.milestoneName}
              onChange={(e) => setMilestoneModal((prev) => ({ ...prev, milestoneName: e.target.value }))}
              placeholder="e.g. Substructure 100% Complete & Cured"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Target Completion Date" required>
              <input
                type="date"
                value={milestoneModal.dueDate}
                onChange={(e) => setMilestoneModal((prev) => ({ ...prev, dueDate: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </FormField>

            <FormField label="Priority">
              <select
                value={milestoneModal.priority}
                onChange={(e) => setMilestoneModal((prev) => ({ ...prev, priority: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </select>
            </FormField>
          </div>

          <FormField label="Completion Criteria" required>
            <textarea
              rows={3}
              value={milestoneModal.completionCriteria}
              onChange={(e) => setMilestoneModal((prev) => ({ ...prev, completionCriteria: e.target.value }))}
              placeholder="Define exact engineering verification criteria (e.g. Lab concrete break tests >= 30MPa, structural engineer signoff)..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>

          <FormField label="Description">
            <textarea
              rows={2}
              value={milestoneModal.description}
              onChange={(e) => setMilestoneModal((prev) => ({ ...prev, description: e.target.value }))}
              placeholder="Context or deliverables for this milestone..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>
        </div>
      </CreateEditModal>

      {/* Milestone Completion Verification Modal */}
      {verifyModal.isOpen && verifyModal.milestone && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-lg">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Milestone Verification Decision
                </h3>
              </div>
              <button
                onClick={() =>
                  setVerifyModal({ isOpen: false, milestone: null, decision: "VERIFIED", inspectionNotes: "" })
                }
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs space-y-1.5">
                <div className="font-bold text-slate-900 dark:text-white">
                  {verifyModal.milestone.milestoneName}
                </div>
                <div className="text-slate-500">
                  Target Date: {verifyModal.milestone.dueDate ? String(verifyModal.milestone.dueDate).split("T")[0] : "—"}
                </div>
                <div className="text-slate-700 dark:text-slate-300 font-medium pt-1">
                  <strong>Criteria:</strong>{" "}
                  {verifyModal.milestone.completionCriteria || "Standard QA/QC completion"}
                </div>
              </div>

              <FormField label="Verification Decision" required>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setVerifyModal((prev) => ({ ...prev, decision: "VERIFIED" }))}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all text-center ${
                      verifyModal.decision === "VERIFIED"
                        ? "border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200 shadow-xs"
                        : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    ✓ Verify & Complete
                  </button>
                  <button
                    type="button"
                    onClick={() => setVerifyModal((prev) => ({ ...prev, decision: "REJECTED" }))}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all text-center ${
                      verifyModal.decision === "REJECTED"
                        ? "border-rose-500 bg-rose-50 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200 shadow-xs"
                        : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    ✕ Reject / Request Work
                  </button>
                </div>
              </FormField>

              <FormField label="Inspection & Verification Notes" required>
                <textarea
                  rows={3}
                  value={verifyModal.inspectionNotes}
                  onChange={(e) =>
                    setVerifyModal((prev) => ({ ...prev, inspectionNotes: e.target.value }))
                  }
                  placeholder="Record site inspection observations, test results, or reasons for rejection..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
                />
              </FormField>
            </div>

            <div className="px-6 py-3 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() =>
                  setVerifyModal({ isOpen: false, milestone: null, decision: "VERIFIED", inspectionNotes: "" })
                }
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submittingVerification}
                onClick={handleVerifyMilestone}
                className={`px-4 py-2 rounded-xl text-xs font-bold text-white transition-all shadow-xs ${
                  verifyModal.decision === "VERIFIED"
                    ? "bg-emerald-600 hover:bg-emerald-700"
                    : "bg-rose-600 hover:bg-rose-700"
                }`}
              >
                {submittingVerification ? "Processing..." : "Submit Decision"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={deleteConfirm.isOpen}
        onClose={() => setDeleteConfirm((prev) => ({ ...prev, isOpen: false }))}
        onConfirm={handleConfirmDelete}
        title={`Delete ${deleteConfirm.type === "ACTIVITY" ? "Schedule Activity" : "Milestone"}`}
        message={`Are you sure you want to delete "${deleteConfirm.name}"? This action cannot be undone.`}
        confirmLabel="Delete"
        type="danger"
        loading={deleting}
      />
    </div>
  );
}
