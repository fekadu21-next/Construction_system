import React, { useState, useEffect, useMemo, useCallback } from "react";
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
  Building2,
  ShieldCheck,
  AlertCircle,
  TrendingUp,
  Layers,
  FileText,
  Search,
  Filter,
  UserCheck,
  RotateCcw,
  Check,
  X,
  RefreshCw,
  Send,
  Flag,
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
  Tabs,
} from "../../components/common/index.js";
import { projectManagerService } from "../../services/project-manager/projectManagerService.js";

export default function PMScheduleMilestonesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialProjectId = searchParams.get("projectId") || "";
  const initialTab = searchParams.get("tab") || "milestones";

  // Two main tabs: "milestones" | "activities"
  const [activeTab, setActiveTab] = useState(initialTab === "activities" ? "activities" : "milestones");

  // Project selector
  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState(initialProjectId);

  // Data states
  const [activities, setActivities] = useState([]);
  const [milestones, setMilestones] = useState([]);
  const [assignees, setAssignees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState(null);

  // Filters for Milestones
  const [milestoneSearch, setMilestoneSearch] = useState("");
  const [milestoneStatusFilter, setMilestoneStatusFilter] = useState("ALL");
  const [milestonePriorityFilter, setMilestonePriorityFilter] = useState("ALL");

  // Filters for Activities
  const [activitySearch, setActivitySearch] = useState("");
  const [activityStatusFilter, setActivityStatusFilter] = useState("ALL");
  const [activityMilestoneFilter, setActivityMilestoneFilter] = useState("ALL");
  const [activityPriorityFilter, setActivityPriorityFilter] = useState("ALL");
  const [activityAssigneeFilter, setActivityAssigneeFilter] = useState("ALL");

  // Drawers & Modals
  const [viewMilestone, setViewMilestone] = useState(null);
  const [viewActivity, setViewActivity] = useState(null);
  const [activityHistory, setActivityHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Milestone Create / Edit Modal
  const [milestoneModal, setMilestoneModal] = useState({
    isOpen: false,
    isEdit: false,
    id: null,
    milestoneName: "",
    projectId: "",
    dueDate: "",
    priority: "MEDIUM",
    completionCriteria: "",
    description: "",
    status: "UPCOMING",
  });
  const [submittingMilestone, setSubmittingMilestone] = useState(false);
  const [milestoneFormError, setMilestoneFormError] = useState("");

  // Milestone Verification Modal
  const [verifyModal, setVerifyModal] = useState({
    isOpen: false,
    milestone: null,
    decision: "VERIFIED",
    inspectionNotes: "",
  });
  const [submittingVerification, setSubmittingVerification] = useState(false);

  // Activity Create / Edit Modal
  const [activityModal, setActivityModal] = useState({
    isOpen: false,
    isEdit: false,
    id: null,
    taskName: "",
    projectId: "",
    milestoneId: "",
    assignedToId: "",
    startDate: "",
    dueDate: "",
    priority: "MEDIUM",
    instructions: "",
    description: "",
  });
  const [submittingActivity, setSubmittingActivity] = useState(false);
  const [activityFormError, setActivityFormError] = useState("");

  // Reassign Activity Modal
  const [reassignModal, setReassignModal] = useState({
    isOpen: false,
    activity: null,
    newAssigneeId: "",
    reason: "",
  });
  const [submittingReassign, setSubmittingReassign] = useState(false);

  // Review Activity Completion Modal
  const [reviewActivityModal, setReviewActivityModal] = useState({
    isOpen: false,
    activity: null,
    decision: "APPROVED",
    reviewNotes: "",
  });
  const [submittingReview, setSubmittingReview] = useState(false);

  // Delete Confirm Dialog
  const [deleteConfirm, setDeleteConfirm] = useState({
    isOpen: false,
    type: "ACTIVITY", // "ACTIVITY" | "MILESTONE"
    id: null,
    name: "",
  });
  const [deleting, setDeleting] = useState(false);

  // Toast Feedback
  const [feedback, setFeedback] = useState(null);
  const showFeedback = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  // Sync URL search params
  useEffect(() => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (selectedProjectId) next.set("projectId", selectedProjectId);
      next.set("tab", activeTab);
      return next;
    });
  }, [selectedProjectId, activeTab, setSearchParams]);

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

  // 2. Fetch Milestones, Activities & Assignees for Selected Project
  const fetchProjectData = useCallback(async (isInitial = false) => {
    if (!selectedProjectId) {
      setLoading(false);
      return;
    }

    if (isInitial) setLoading(true);
    else setRefreshing(true);

    try {
      const [schedRes, tasksRes, assigneesRes] = await Promise.all([
        projectManagerService.getProjectSchedule(selectedProjectId),
        projectManagerService.getTasks({ projectId: selectedProjectId, limit: 100 }),
        projectManagerService.getAssignees(selectedProjectId),
      ]);

      if (schedRes && schedRes.success && schedRes.data) {
        setMilestones(schedRes.data.milestones || []);
      } else {
        setMilestones([]);
      }

      if (tasksRes && tasksRes.success && tasksRes.data) {
        setActivities(tasksRes.data.tasks || tasksRes.data || []);
      } else {
        setActivities([]);
      }

      if (assigneesRes && assigneesRes.success) {
        setAssignees(assigneesRes.data || assigneesRes.users || []);
      } else {
        setAssignees([]);
      }
    } catch (err) {
      console.error("Fetch project schedule data error:", err);
      showFeedback("error", "Error synchronizing schedule data.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedProjectId]);

  useEffect(() => {
    if (selectedProjectId) {
      fetchProjectData(true);
    }
  }, [selectedProjectId, fetchProjectData]);

  // Tabs definitions
  const tabs = [
    { id: "milestones", label: "Milestones" },
    { id: "activities", label: "Activities" },
  ];

  // Tab counts
  const tabCounts = useMemo(() => ({
    milestones: milestones.length,
    activities: activities.length,
  }), [milestones, activities]);

  // Max 4 KPI Cards for Milestones Tab
  const milestoneKpis = useMemo(() => {
    const total = milestones.length;
    const completed = milestones.filter((m) => m.status === "COMPLETED").length;
    const inProgress = milestones.filter((m) => m.status === "IN_PROGRESS").length;
    const behindSchedule = milestones.filter((m) => m.status === "BEHIND_SCHEDULE").length;

    return [
      { title: "Total Milestones", value: total, icon: Layers, color: "blue" },
      { title: "Completed Milestones", value: completed, icon: CheckCircle2, color: "emerald" },
      { title: "In Progress", value: inProgress, icon: Clock, color: "amber" },
      { title: "Behind Schedule", value: behindSchedule, icon: AlertTriangle, color: behindSchedule > 0 ? "rose" : "slate" },
    ];
  }, [milestones]);

  // Max 4 KPI Cards for Activities Tab
  const activityKpis = useMemo(() => {
    const now = new Date();
    const total = activities.length;
    const completed = activities.filter((a) => a.status === "COMPLETED").length;
    const inProgress = activities.filter((a) => a.status === "IN_PROGRESS" || a.status === "UNDER_REVIEW").length;
    const overdue = activities.filter((a) => {
      if (a.status === "COMPLETED" || a.status === "CANCELLED") return false;
      return a.dueDate && new Date(a.dueDate) < now;
    }).length;

    return [
      { title: "Total Activities", value: total, icon: Layers, color: "blue" },
      { title: "Completed Activities", value: completed, icon: CheckCircle2, color: "emerald" },
      { title: "Active / In Progress", value: inProgress, icon: TrendingUp, color: "cyan" },
      { title: "Overdue Activities", value: overdue, icon: AlertTriangle, color: overdue > 0 ? "rose" : "slate" },
    ];
  }, [activities]);

  // Filtered Milestones
  const filteredMilestones = useMemo(() => {
    return milestones.filter((m) => {
      if (milestoneSearch.trim()) {
        const q = milestoneSearch.toLowerCase();
        const name = (m.milestoneName || "").toLowerCase();
        const crit = (m.completionCriteria || "").toLowerCase();
        if (!name.includes(q) && !crit.includes(q)) return false;
      }
      if (milestoneStatusFilter !== "ALL" && m.status !== milestoneStatusFilter) return false;
      if (milestonePriorityFilter !== "ALL" && m.priority !== milestonePriorityFilter) return false;
      return true;
    });
  }, [milestones, milestoneSearch, milestoneStatusFilter, milestonePriorityFilter]);

  // Filtered Activities
  const filteredActivities = useMemo(() => {
    const now = new Date();
    return activities.filter((a) => {
      if (activitySearch.trim()) {
        const q = activitySearch.toLowerCase();
        const name = (a.taskName || "").toLowerCase();
        const milestone = (a.milestone?.milestoneName || "").toLowerCase();
        const se = (a.assignedTo?.fullName || "").toLowerCase();
        if (!name.includes(q) && !milestone.includes(q) && !se.includes(q)) return false;
      }
      if (activityStatusFilter !== "ALL") {
        if (activityStatusFilter === "OVERDUE") {
          const isOverdue =
            a.status !== "COMPLETED" && a.status !== "CANCELLED" && a.dueDate && new Date(a.dueDate) < now;
          if (!isOverdue) return false;
        } else if (a.status !== activityStatusFilter) {
          return false;
        }
      }
      if (activityMilestoneFilter !== "ALL" && a.milestoneId !== activityMilestoneFilter) return false;
      if (activityPriorityFilter !== "ALL" && a.priority !== activityPriorityFilter) return false;
      if (activityAssigneeFilter !== "ALL" && a.assignedToId !== activityAssigneeFilter) return false;
      return true;
    });
  }, [
    activities,
    activitySearch,
    activityStatusFilter,
    activityMilestoneFilter,
    activityPriorityFilter,
    activityAssigneeFilter,
  ]);

  // --- MILESTONE ACTIONS ---

  const handleOpenCreateMilestone = () => {
    setMilestoneFormError("");
    setMilestoneModal({
      isOpen: true,
      isEdit: false,
      id: null,
      milestoneName: "",
      projectId: selectedProjectId,
      dueDate: "",
      priority: "MEDIUM",
      completionCriteria: "",
      description: "",
      status: "UPCOMING",
    });
  };

  const handleOpenEditMilestone = (m) => {
    setMilestoneFormError("");
    setMilestoneModal({
      isOpen: true,
      isEdit: true,
      id: m.id,
      milestoneName: m.milestoneName || "",
      projectId: m.projectId || selectedProjectId,
      dueDate: m.dueDate ? String(m.dueDate).split("T")[0] : "",
      priority: m.priority || "MEDIUM",
      completionCriteria: m.completionCriteria || "",
      description: m.description || "",
      status: m.status || "UPCOMING",
    });
  };

  const handleSaveMilestone = async (e) => {
    if (e) e.preventDefault();
    setMilestoneFormError("");

    if (!milestoneModal.milestoneName.trim()) {
      setMilestoneFormError("Milestone name is required.");
      return;
    }
    if (!milestoneModal.dueDate) {
      setMilestoneFormError("Target completion date is required.");
      return;
    }
    if (!milestoneModal.completionCriteria.trim()) {
      setMilestoneFormError("Completion criteria is required.");
      return;
    }

    setSubmittingMilestone(true);
    try {
      const payload = {
        milestoneName: milestoneModal.milestoneName.trim(),
        projectId: milestoneModal.projectId || selectedProjectId,
        dueDate: milestoneModal.dueDate,
        priority: milestoneModal.priority,
        completionCriteria: milestoneModal.completionCriteria.trim(),
        description: milestoneModal.description.trim() || undefined,
        status: milestoneModal.status,
      };

      let res;
      if (milestoneModal.isEdit) {
        res = await projectManagerService.updateMilestone(milestoneModal.id, payload);
      } else {
        res = await projectManagerService.createMilestone(payload.projectId, payload);
      }

      if (res && res.success) {
        showFeedback("success", milestoneModal.isEdit ? "Milestone updated." : "Milestone created.");
        setMilestoneModal((prev) => ({ ...prev, isOpen: false }));
        // Refresh without full page reload
        await fetchProjectData(false);
      } else {
        setMilestoneFormError(res.error || "Failed to save milestone.");
      }
    } catch (err) {
      setMilestoneFormError(err.message || "Error saving milestone.");
    } finally {
      setSubmittingMilestone(false);
    }
  };

  const handleOpenVerifyMilestone = (m) => {
    setVerifyModal({
      isOpen: true,
      milestone: m,
      decision: "VERIFIED",
      inspectionNotes: "",
    });
  };

  const handleSaveVerification = async (e) => {
    if (e) e.preventDefault();
    if (!verifyModal.inspectionNotes.trim()) {
      showFeedback("error", "Verification / inspection notes are required.");
      return;
    }

    setSubmittingVerification(true);
    try {
      const res = await projectManagerService.verifyMilestone(verifyModal.milestone.id, {
        decision: verifyModal.decision,
        verificationNotes: verifyModal.inspectionNotes.trim(),
      });

      if (res && res.success) {
        showFeedback(
          "success",
          verifyModal.decision === "VERIFIED"
            ? "Milestone marked officially completed & verified."
            : "Milestone completion rejected. Site Engineer notified."
        );
        setVerifyModal((prev) => ({ ...prev, isOpen: false }));
        await fetchProjectData(false);
      } else {
        showFeedback("error", res.error || "Failed to process verification.");
      }
    } catch (err) {
      showFeedback("error", err.message || "Error processing verification.");
    } finally {
      setSubmittingVerification(false);
    }
  };

  // --- ACTIVITY ACTIONS ---

  const handleOpenCreateActivity = () => {
    setActivityFormError("");
    setActivityModal({
      isOpen: true,
      isEdit: false,
      id: null,
      taskName: "",
      projectId: selectedProjectId,
      milestoneId: milestones.length > 0 ? milestones[0].id : "",
      assignedToId: assignees.length > 0 ? assignees[0].id : "",
      startDate: new Date().toISOString().split("T")[0],
      dueDate: "",
      priority: "MEDIUM",
      instructions: "",
      description: "",
    });
  };

  const handleOpenEditActivity = (act) => {
    setActivityFormError("");
    setActivityModal({
      isOpen: true,
      isEdit: true,
      id: act.id,
      taskName: act.taskName || "",
      projectId: act.projectId || selectedProjectId,
      milestoneId: act.milestoneId || "",
      assignedToId: act.assignedToId || "",
      startDate: act.startDate ? String(act.startDate).split("T")[0] : "",
      dueDate: act.dueDate ? String(act.dueDate).split("T")[0] : "",
      priority: act.priority || "MEDIUM",
      instructions: act.instructions || "",
      description: act.description || "",
    });
  };

  const handleSaveActivity = async (e) => {
    if (e) e.preventDefault();
    setActivityFormError("");

    if (!activityModal.taskName.trim()) {
      setActivityFormError("Activity name is required.");
      return;
    }
    if (!activityModal.milestoneId) {
      setActivityFormError("Every activity must belong to one milestone. Please select a milestone.");
      return;
    }
    if (!activityModal.assignedToId) {
      setActivityFormError("Please assign a Site Engineer to this activity.");
      return;
    }
    if (!activityModal.dueDate) {
      setActivityFormError("Due date is required.");
      return;
    }

    setSubmittingActivity(true);
    try {
      const payload = {
        projectId: activityModal.projectId || selectedProjectId,
        taskName: activityModal.taskName.trim(),
        milestoneId: activityModal.milestoneId,
        assignedToId: activityModal.assignedToId,
        startDate: activityModal.startDate || undefined,
        dueDate: activityModal.dueDate,
        priority: activityModal.priority,
        instructions: activityModal.instructions.trim() || undefined,
        description: activityModal.description.trim() || activityModal.taskName.trim(),
      };

      let res;
      if (activityModal.isEdit) {
        res = await projectManagerService.updateTask(activityModal.id, payload);
      } else {
        res = await projectManagerService.createTask(payload);
      }

      if (res && res.success) {
        showFeedback("success", activityModal.isEdit ? "Activity updated." : "Activity created & assigned.");
        setActivityModal((prev) => ({ ...prev, isOpen: false }));
        await fetchProjectData(false);
      } else {
        setActivityFormError(res.error || "Failed to save activity.");
      }
    } catch (err) {
      setActivityFormError(err.message || "Error saving activity.");
    } finally {
      setSubmittingActivity(false);
    }
  };

  // Reassign Modal
  const handleOpenReassign = (act) => {
    setReassignModal({
      isOpen: true,
      activity: act,
      newAssigneeId: "",
      reason: "",
    });
  };

  const handleSaveReassign = async (e) => {
    if (e) e.preventDefault();
    if (!reassignModal.newAssigneeId) {
      showFeedback("error", "Please select a new Site Engineer.");
      return;
    }

    setSubmittingReassign(true);
    try {
      const res = await projectManagerService.reassignTask(reassignModal.activity.id, {
        assignedToId: reassignModal.newAssigneeId,
        reason: reassignModal.reason.trim() || "Workload redistribution by PM",
      });

      if (res && res.success) {
        showFeedback("success", "Activity reassigned successfully.");
        setReassignModal((prev) => ({ ...prev, isOpen: false }));
        await fetchProjectData(false);
      } else {
        showFeedback("error", res.error || "Failed to reassign activity.");
      }
    } catch (err) {
      showFeedback("error", err.message || "Error reassigning activity.");
    } finally {
      setSubmittingReassign(false);
    }
  };

  // Review Activity Completion Modal
  const handleOpenReviewActivity = (act) => {
    setReviewActivityModal({
      isOpen: true,
      activity: act,
      decision: "APPROVED",
      reviewNotes: "",
    });
  };

  const handleSaveReviewActivity = async (e) => {
    if (e) e.preventDefault();
    setSubmittingReview(true);
    try {
      const res = await projectManagerService.reviewTask(reviewActivityModal.activity.id, {
        decision: reviewActivityModal.decision,
        reviewNotes: reviewActivityModal.reviewNotes.trim() || undefined,
      });

      if (res && res.success) {
        showFeedback(
          "success",
          reviewActivityModal.decision === "APPROVED"
            ? "Activity officially approved and marked completed!"
            : "Revision requested. Activity returned to Site Engineer."
        );
        setReviewActivityModal((prev) => ({ ...prev, isOpen: false }));
        await fetchProjectData(false);
      } else {
        showFeedback("error", res.error || "Failed to submit review.");
      }
    } catch (err) {
      showFeedback("error", err.message || "Error submitting review.");
    } finally {
      setSubmittingReview(false);
    }
  };

  // View Activity Drawer with History
  const handleOpenViewActivity = async (act) => {
    setViewActivity(act);
    setHistoryLoading(true);
    try {
      const res = await projectManagerService.getActivityProgressHistory(act.id);
      if (res && res.success) {
        setActivityHistory(res.data || []);
      } else {
        setActivityHistory(act.progressUpdates || []);
      }
    } catch {
      setActivityHistory(act.progressUpdates || []);
    } finally {
      setHistoryLoading(false);
    }
  };

  // Delete Action (Protected by backend business rules)
  const handleConfirmDelete = async () => {
    setDeleting(true);
    try {
      let res;
      if (deleteConfirm.type === "MILESTONE") {
        res = await projectManagerService.deleteMilestone(deleteConfirm.id);
      } else {
        res = await projectManagerService.deleteTask(deleteConfirm.id);
      }

      if (res && res.success) {
        showFeedback("success", `${deleteConfirm.type === "MILESTONE" ? "Milestone" : "Activity"} deleted.`);
        setDeleteConfirm((prev) => ({ ...prev, isOpen: false }));
        await fetchProjectData(false);
      } else {
        showFeedback("error", res.error || `Failed to delete ${deleteConfirm.type.toLowerCase()}.`);
      }
    } catch (err) {
      showFeedback("error", err.message || "Error deleting record.");
    } finally {
      setDeleting(false);
    }
  };

  // Milestone Columns
  const milestoneColumns = [
    {
      key: "milestoneName",
      label: "Milestone Name",
      sortable: true,
      render: (row) => (
        <div className="max-w-xs">
          <div className="font-bold text-slate-900 dark:text-white line-clamp-1">
            {row.milestoneName}
          </div>
          {row.completionCriteria && (
            <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
              Criteria: {row.completionCriteria}
            </div>
          )}
        </div>
      ),
    },
    {
      key: "dueDate",
      label: "Target Date",
      sortable: true,
      render: (row) => (
        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
          {row.dueDate ? String(row.dueDate).split("T")[0] : "—"}
        </span>
      ),
    },
    {
      key: "activitiesCount",
      label: "Activities",
      render: (row) => {
        const count = activities.filter((a) => a.milestoneId === row.id).length;
        return (
          <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
            {count} {count === 1 ? "Activity" : "Activities"}
          </span>
        );
      },
    },
    {
      key: "progressPercent",
      label: "Progress",
      render: (row) => (
        <div className="w-24 space-y-1">
          <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
            {row.progressPercent ?? 0}%
          </div>
          <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
            <div
              className="h-full bg-blue-600 transition-all duration-300"
              style={{ width: `${Math.min(100, row.progressPercent || 0)}%` }}
            />
          </div>
        </div>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (row) => <StatusBadge status={row.status} type="milestone" />,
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
            title="View Milestone"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => handleOpenEditMilestone(row)}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="Edit Milestone"
          >
            <Edit2 className="w-3.5 h-3.5" />
          </button>
          {row.verificationStatus === "PENDING_VERIFICATION" && (
            <button
              onClick={() => handleOpenVerifyMilestone(row)}
              className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
              title="Verify Reported Completion"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            onClick={() =>
              setDeleteConfirm({
                isOpen: true,
                type: "MILESTONE",
                id: row.id,
                name: row.milestoneName,
              })
            }
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
            title="Delete Milestone"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
  ];

  // Activity Columns
  const activityColumns = [
    {
      key: "taskName",
      label: "Activity Name",
      sortable: true,
      render: (row) => (
        <div className="max-w-xs">
          <div className="font-bold text-slate-900 dark:text-white line-clamp-1">
            {row.taskName}
          </div>
          {row.instructions && (
            <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
              {row.instructions}
            </div>
          )}
        </div>
      ),
    },
    {
      key: "milestone",
      label: "Milestone",
      render: (row) => (
        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
          {row.milestone?.milestoneName || "—"}
        </span>
      ),
    },
    {
      key: "assignedTo",
      label: "Assigned SE",
      render: (row) => (
        <span className="text-xs font-semibold text-blue-600 dark:text-cyan-400">
          {row.assignedTo?.fullName || "Unassigned"}
        </span>
      ),
    },
    {
      key: "dates",
      label: "Planned Dates",
      render: (row) => (
        <div className="text-xs">
          <div className="font-semibold text-slate-800 dark:text-slate-200">
            Due: {row.dueDate ? String(row.dueDate).split("T")[0] : "—"}
          </div>
          <div className="text-[11px] text-slate-400">
            Start: {row.startDate ? String(row.startDate).split("T")[0] : "—"}
          </div>
        </div>
      ),
    },
    {
      key: "priority",
      label: "Priority",
      render: (row) => <StatusBadge status={row.priority} type="priority" />,
    },
    {
      key: "progressPercent",
      label: "Progress",
      render: (row) => (
        <div className="w-24 space-y-1">
          <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
            {row.progressPercent ?? 0}%
          </div>
          <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                row.progressPercent >= 100
                  ? "bg-emerald-500"
                  : row.progressPercent >= 50
                  ? "bg-blue-600"
                  : "bg-cyan-500"
              }`}
              style={{ width: `${Math.min(100, row.progressPercent || 0)}%` }}
            />
          </div>
        </div>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (row) => {
        let label = row.status;
        let variant = "default";
        const st = String(row.status || "").toUpperCase();
        const dec = String(row.reviewDecision || "").toUpperCase();

        if (st === "COMPLETED") {
          label = "Completed";
          variant = "success";
        } else if (dec === "REVISION_REQUESTED") {
          label = "Revision Requested";
          variant = "warning";
        } else if (st === "UNDER_REVIEW") {
          label = "Under Review";
          variant = "info";
        } else if (dec === "ACCEPTED") {
          label = row.actualStartDate ? "In Progress" : "Accepted";
          variant = "primary";
        } else if (dec === "REJECTED") {
          label = "Rejected";
          variant = "danger";
        } else if (st === "PENDING") {
          label = "Pending Acceptance";
          variant = "warning";
        }

        return (
          <span
            className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
              variant === "success"
                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                : variant === "warning"
                ? "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                : variant === "danger"
                ? "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-800"
                : variant === "info"
                ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800"
                : "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800"
            }`}
          >
            {label}
          </span>
        );
      },
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => (
        <div className="flex items-center justify-end gap-1">
          <button
            onClick={() => handleOpenViewActivity(row)}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="View Activity Details"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => handleOpenEditActivity(row)}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="Edit Activity"
          >
            <Edit2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => handleOpenReassign(row)}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
            title="Reassign Activity"
          >
            <UserCheck className="w-3.5 h-3.5" />
          </button>
          {row.status === "UNDER_REVIEW" && (
            <button
              onClick={() => handleOpenReviewActivity(row)}
              className="p-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition-colors"
              title="Review Activity Completion"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            onClick={() =>
              setDeleteConfirm({
                isOpen: true,
                type: "ACTIVITY",
                id: row.id,
                name: row.taskName,
              })
            }
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
            title="Delete Activity"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4 pb-12">
      {/* Toast Feedback */}
      {feedback && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-xl shadow-xl text-xs font-bold text-white transition-all ${
            feedback.type === "error" ? "bg-rose-600" : "bg-emerald-600"
          }`}
        >
          {feedback.type === "error" ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Header */}
      <PageHeader
        title="Schedule & Milestones"
        actions={
          <div className="flex items-center gap-2">
            {/* Project Selector */}
            <select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-slate-200"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.projectName} ({p.projectCode})
                </option>
              ))}
            </select>

            <button
              onClick={() => fetchProjectData(false)}
              disabled={loading || refreshing}
              className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              title="Refresh schedule data"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
            </button>

            {activeTab === "milestones" ? (
              <button
                onClick={handleOpenCreateMilestone}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Milestone</span>
              </button>
            ) : (
              <button
                onClick={handleOpenCreateActivity}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Activity</span>
              </button>
            )}
          </div>
        }
      />

      {/* Max 4 KPI Cards per Tab */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {(activeTab === "milestones" ? milestoneKpis : activityKpis).map((kpi, idx) => (
          <StatisticsCard
            key={idx}
            title={kpi.title}
            value={kpi.value}
            icon={kpi.icon}
            color={kpi.color}
          />
        ))}
      </div>

      {/* Standard Reusable Tabs */}
      <Tabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={setActiveTab}
        counts={tabCounts}
      />

      {/* TAB 1: Milestones Table */}
      {activeTab === "milestones" && (
        <DataTable
          columns={milestoneColumns}
          data={filteredMilestones}
          loading={loading}
          searchPlaceholder="Search milestones by name or criteria..."
          searchFields={["milestoneName", "completionCriteria"]}
          emptyTitle="No milestones found"
          emptyDescription="Milestones define high-level project targets and deadlines. Click 'New Milestone' to add one."
          filters={[
            {
              id: "status",
              label: "Status",
              value: milestoneStatusFilter,
              options: [
                { value: "ALL", label: "All Statuses" },
                { value: "UPCOMING", label: "Upcoming" },
                { value: "IN_PROGRESS", label: "In Progress" },
                { value: "BEHIND_SCHEDULE", label: "Behind Schedule" },
                { value: "COMPLETED", label: "Completed" },
              ],
              onChange: setMilestoneStatusFilter,
            },
            {
              id: "priority",
              label: "Priority",
              value: milestonePriorityFilter,
              options: [
                { value: "ALL", label: "All Priorities" },
                { value: "URGENT", label: "Urgent" },
                { value: "HIGH", label: "High" },
                { value: "MEDIUM", label: "Medium" },
                { value: "LOW", label: "Low" },
              ],
              onChange: setMilestonePriorityFilter,
            },
          ]}
        />
      )}

      {/* TAB 2: Activities Table */}
      {activeTab === "activities" && (
        <DataTable
          columns={activityColumns}
          data={filteredActivities}
          loading={loading}
          searchPlaceholder="Search activities, milestones, site engineers..."
          searchFields={["taskName", "milestone.milestoneName", "assignedTo.fullName"]}
          emptyTitle="No activities found"
          emptyDescription="Activities represent assigned construction work items under a milestone. Click 'New Activity' to create one."
          filters={[
            {
              id: "status",
              label: "Status",
              value: activityStatusFilter,
              options: [
                { value: "ALL", label: "All Statuses" },
                { value: "PENDING", label: "Pending Acceptance" },
                { value: "IN_PROGRESS", label: "In Progress" },
                { value: "UNDER_REVIEW", label: "Under Review" },
                { value: "COMPLETED", label: "Completed" },
                { value: "OVERDUE", label: "Overdue" },
              ],
              onChange: setActivityStatusFilter,
            },
            {
              id: "milestone",
              label: "Milestone",
              value: activityMilestoneFilter,
              options: [
                { value: "ALL", label: "All Milestones" },
                ...milestones.map((m) => ({ value: m.id, label: m.milestoneName })),
              ],
              onChange: setActivityMilestoneFilter,
            },
            {
              id: "assignee",
              label: "Site Engineer",
              value: activityAssigneeFilter,
              options: [
                { value: "ALL", label: "All Engineers" },
                ...assignees.map((u) => ({ value: u.id, label: u.fullName })),
              ],
              onChange: setActivityAssigneeFilter,
            },
          ]}
        />
      )}

      {/* Modal: Create / Edit Milestone */}
      <CreateEditModal
        isOpen={milestoneModal.isOpen}
        onClose={() => setMilestoneModal((prev) => ({ ...prev, isOpen: false }))}
        title={milestoneModal.isEdit ? "Edit Milestone" : "Create Milestone"}
        submitLabel={milestoneModal.isEdit ? "Save Changes" : "Create Milestone"}
        submitting={submittingMilestone}
        onSubmit={handleSaveMilestone}
        maxWidth="max-w-xl"
      >
        <div className="space-y-3.5">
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
              placeholder="Define exact engineering verification criteria (e.g. Lab concrete break tests >= 30MPa signoff)..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>

          <FormField label="Description (Optional)">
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

      {/* Modal: Create / Edit Activity */}
      <CreateEditModal
        isOpen={activityModal.isOpen}
        onClose={() => setActivityModal((prev) => ({ ...prev, isOpen: false }))}
        title={activityModal.isEdit ? "Edit Activity" : "Create Activity under Milestone"}
        submitLabel={activityModal.isEdit ? "Save Changes" : "Create & Assign Activity"}
        submitting={submittingActivity}
        onSubmit={handleSaveActivity}
        maxWidth="max-w-2xl"
      >
        <div className="space-y-3.5">
          {activityFormError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-semibold">
              {activityFormError}
            </div>
          )}

          <FormField label="Activity Name" required>
            <input
              type="text"
              value={activityModal.taskName}
              onChange={(e) => setActivityModal((prev) => ({ ...prev, taskName: e.target.value }))}
              placeholder="e.g. Trench Excavation & Footing Pour"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Required Milestone" required>
              <select
                value={activityModal.milestoneId}
                onChange={(e) => setActivityModal((prev) => ({ ...prev, milestoneId: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
              >
                <option value="">-- Select Milestone --</option>
                {milestones.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.milestoneName}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Assigned Site Engineer" required>
              <select
                value={activityModal.assignedToId}
                onChange={(e) => setActivityModal((prev) => ({ ...prev, assignedToId: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
              >
                <option value="">-- Select Site Engineer --</option>
                {assignees.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.fullName} ({u.email})
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <FormField label="Planned Start Date" required>
              <input
                type="date"
                value={activityModal.startDate}
                onChange={(e) => setActivityModal((prev) => ({ ...prev, startDate: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </FormField>

            <FormField label="Planned Due Date" required>
              <input
                type="date"
                value={activityModal.dueDate}
                onChange={(e) => setActivityModal((prev) => ({ ...prev, dueDate: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </FormField>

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
          </div>

          <FormField label="Instructions & Specifications for Site Engineer">
            <textarea
              rows={3}
              value={activityModal.instructions}
              onChange={(e) => setActivityModal((prev) => ({ ...prev, instructions: e.target.value }))}
              placeholder="Provide exact execution parameters, material references, and instructions..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>
        </div>
      </CreateEditModal>

      {/* Modal: Reassign Activity */}
      <CreateEditModal
        isOpen={reassignModal.isOpen}
        onClose={() => setReassignModal((prev) => ({ ...prev, isOpen: false }))}
        title="Reassign Activity"
        submitLabel="Reassign Activity"
        submitting={submittingReassign}
        onSubmit={handleSaveReassign}
        maxWidth="max-w-lg"
      >
        <div className="space-y-3.5">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-xs space-y-1">
            <div>
              <span className="font-bold text-slate-800 dark:text-slate-200">Activity: </span>
              <span className="text-slate-600 dark:text-slate-400">{reassignModal.activity?.taskName}</span>
            </div>
            <div>
              <span className="font-bold text-slate-800 dark:text-slate-200">Current Assignee: </span>
              <span className="text-slate-600 dark:text-slate-400">
                {reassignModal.activity?.assignedTo?.fullName || "Unassigned"}
              </span>
            </div>
          </div>

          <FormField label="New Site Engineer" required>
            <select
              value={reassignModal.newAssigneeId}
              onChange={(e) => setReassignModal((prev) => ({ ...prev, newAssigneeId: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
            >
              <option value="">-- Select New Site Engineer --</option>
              {assignees
                .filter((u) => u.id !== reassignModal.activity?.assignedToId)
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.fullName} ({u.email})
                  </option>
                ))}
            </select>
          </FormField>

          <FormField label="Reassignment Reason">
            <textarea
              rows={3}
              value={reassignModal.reason}
              onChange={(e) => setReassignModal((prev) => ({ ...prev, reason: e.target.value }))}
              placeholder="State reason for reassigning (e.g. site coverage, workload adjustment)..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>
        </div>
      </CreateEditModal>

      {/* Modal: Review Activity Completion (Approve / Request Revision) */}
      <CreateEditModal
        isOpen={reviewActivityModal.isOpen}
        onClose={() => setReviewActivityModal((prev) => ({ ...prev, isOpen: false }))}
        title="Review Activity Completion"
        submitLabel={reviewActivityModal.decision === "APPROVED" ? "Approve & Mark Completed" : "Request Revision"}
        submitting={submittingReview}
        onSubmit={handleSaveReviewActivity}
        maxWidth="max-w-lg"
      >
        <div className="space-y-3.5">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-xs space-y-1">
            <div>
              <span className="font-bold text-slate-800 dark:text-slate-200">Activity: </span>
              <span className="text-slate-600 dark:text-slate-400">{reviewActivityModal.activity?.taskName}</span>
            </div>
            <div>
              <span className="font-bold text-slate-800 dark:text-slate-200">Assigned Engineer: </span>
              <span className="text-slate-600 dark:text-slate-400">
                {reviewActivityModal.activity?.assignedTo?.fullName}
              </span>
            </div>
          </div>

          <FormField label="Review Decision" required>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setReviewActivityModal((prev) => ({ ...prev, decision: "APPROVED" }))}
                className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all ${
                  reviewActivityModal.decision === "APPROVED"
                    ? "bg-emerald-600 text-white border-emerald-600"
                    : "border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                }`}
              >
                Approve Completion
              </button>
              <button
                type="button"
                onClick={() => setReviewActivityModal((prev) => ({ ...prev, decision: "REVISION_REQUESTED" }))}
                className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all ${
                  reviewActivityModal.decision === "REVISION_REQUESTED"
                    ? "bg-amber-600 text-white border-amber-600"
                    : "border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                }`}
              >
                Request Revision
              </button>
            </div>
          </FormField>

          <FormField label="Reviewer Notes & Feedback" required={reviewActivityModal.decision === "REVISION_REQUESTED"}>
            <textarea
              rows={4}
              value={reviewActivityModal.reviewNotes}
              onChange={(e) => setReviewActivityModal((prev) => ({ ...prev, reviewNotes: e.target.value }))}
              placeholder={
                reviewActivityModal.decision === "APPROVED"
                  ? "Optional sign-off comments..."
                  : "Detail what needs correction, missing QA documents, or rework required..."
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>
        </div>
      </CreateEditModal>

      {/* Modal: Verify Milestone Completion */}
      <CreateEditModal
        isOpen={verifyModal.isOpen}
        onClose={() => setVerifyModal((prev) => ({ ...prev, isOpen: false }))}
        title="Verify Milestone Completion"
        submitLabel={verifyModal.decision === "VERIFIED" ? "Confirm Verified Completion" : "Reject Completion"}
        submitting={submittingVerification}
        onSubmit={handleSaveVerification}
        maxWidth="max-w-lg"
      >
        <div className="space-y-3.5">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-xs space-y-1">
            <div>
              <span className="font-bold text-slate-800 dark:text-slate-200">Milestone: </span>
              <span className="text-slate-600 dark:text-slate-400">{verifyModal.milestone?.milestoneName}</span>
            </div>
            {verifyModal.milestone?.reportNotes && (
              <div>
                <span className="font-bold text-slate-800 dark:text-slate-200">Report Notes: </span>
                <span className="text-slate-600 dark:text-slate-400">{verifyModal.milestone.reportNotes}</span>
              </div>
            )}
          </div>

          <FormField label="Verification Decision" required>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setVerifyModal((prev) => ({ ...prev, decision: "VERIFIED" }))}
                className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all ${
                  verifyModal.decision === "VERIFIED"
                    ? "bg-emerald-600 text-white border-emerald-600"
                    : "border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                }`}
              >
                Verify & Approve
              </button>
              <button
                type="button"
                onClick={() => setVerifyModal((prev) => ({ ...prev, decision: "REJECTED" }))}
                className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all ${
                  verifyModal.decision === "REJECTED"
                    ? "bg-rose-600 text-white border-rose-600"
                    : "border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                }`}
              >
                Reject Completion
              </button>
            </div>
          </FormField>

          <FormField label="Inspection & Verification Notes" required>
            <textarea
              rows={4}
              value={verifyModal.inspectionNotes}
              onChange={(e) => setVerifyModal((prev) => ({ ...prev, inspectionNotes: e.target.value }))}
              placeholder="State inspection details, QA lab test report verification, or reasons for rejection..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>
        </div>
      </CreateEditModal>

      {/* Drawer: Milestone Details */}
      <DetailDrawer
        isOpen={Boolean(viewMilestone)}
        onClose={() => setViewMilestone(null)}
        title={viewMilestone?.milestoneName || "Milestone Details"}
        subtitle={`Target Date: ${viewMilestone?.dueDate ? String(viewMilestone.dueDate).split("T")[0] : "—"}`}
      >
        {viewMilestone && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
              <div>
                <div className="text-[10px] uppercase font-bold text-slate-500">Status</div>
                <div className="text-xs font-bold text-slate-900 dark:text-white capitalize">
                  {viewMilestone.status?.toLowerCase().replace(/_/g, " ")}
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase font-bold text-slate-500 text-right">Progress</div>
                <div className="text-xs font-bold text-blue-600 dark:text-cyan-400 text-right">
                  {viewMilestone.progressPercent ?? 0}%
                </div>
              </div>
            </div>

            {viewMilestone.completionCriteria && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-1">
                <div className="font-bold text-slate-800 dark:text-slate-200">Completion Criteria</div>
                <p className="text-slate-600 dark:text-slate-400">{viewMilestone.completionCriteria}</p>
              </div>
            )}

            {viewMilestone.description && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-1">
                <div className="font-bold text-slate-800 dark:text-slate-200">Scope Description</div>
                <p className="text-slate-600 dark:text-slate-400">{viewMilestone.description}</p>
              </div>
            )}

            {/* Associated Activities */}
            <div className="space-y-2">
              <div className="font-bold text-slate-800 dark:text-slate-200">
                Associated Activities ({activities.filter((a) => a.milestoneId === viewMilestone.id).length})
              </div>
              <div className="space-y-1.5">
                {activities
                  .filter((a) => a.milestoneId === viewMilestone.id)
                  .map((act) => (
                    <div
                      key={act.id}
                      className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between"
                    >
                      <div>
                        <div className="font-bold text-slate-800 dark:text-slate-200">{act.taskName}</div>
                        <div className="text-[11px] text-slate-500">
                          SE: {act.assignedTo?.fullName || "Unassigned"} • Due:{" "}
                          {act.dueDate ? String(act.dueDate).split("T")[0] : "—"}
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="text-xs font-bold text-blue-600 dark:text-cyan-400">
                          {act.progressPercent ?? 0}%
                        </span>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}
      </DetailDrawer>

      {/* Drawer: Activity Details & Execution History */}
      <DetailDrawer
        isOpen={Boolean(viewActivity)}
        onClose={() => setViewActivity(null)}
        title={viewActivity?.taskName || "Activity Details"}
        subtitle={`Milestone: ${viewActivity?.milestone?.milestoneName || "—"}`}
      >
        {viewActivity && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
              <div>
                <div className="text-[10px] text-slate-500">Assigned Site Engineer</div>
                <div className="font-bold text-blue-600 dark:text-cyan-400">
                  {viewActivity.assignedTo?.fullName || "Unassigned"}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">Priority</div>
                <StatusBadge status={viewActivity.priority} type="priority" />
              </div>
              <div>
                <div className="text-[10px] text-slate-500">Planned Start</div>
                <div className="font-semibold text-slate-800 dark:text-slate-200">
                  {viewActivity.startDate ? String(viewActivity.startDate).split("T")[0] : "—"}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">Planned Due</div>
                <div className="font-semibold text-slate-800 dark:text-slate-200">
                  {viewActivity.dueDate ? String(viewActivity.dueDate).split("T")[0] : "—"}
                </div>
              </div>
            </div>

            {viewActivity.instructions && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-1">
                <div className="font-bold text-slate-800 dark:text-slate-200">Instructions</div>
                <p className="text-slate-600 dark:text-slate-400">{viewActivity.instructions}</p>
              </div>
            )}

            {/* Execution History */}
            <div className="space-y-2">
              <div className="font-bold text-slate-800 dark:text-slate-200">Execution History</div>
              {historyLoading ? (
                <div className="py-4 text-center text-slate-400">Loading history...</div>
              ) : activityHistory.length === 0 ? (
                <div className="p-3 text-center text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                  No progress updates logged yet.
                </div>
              ) : (
                <div className="space-y-2">
                  {activityHistory.map((item, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-blue-600 dark:text-cyan-400">
                          {item.progressPercent}% Progress
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {item.createdAt ? new Date(item.createdAt).toLocaleDateString() : ""}
                        </span>
                      </div>
                      {item.notes && <p className="text-slate-600 dark:text-slate-400 text-xs">{item.notes}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </DetailDrawer>

      {/* Dialog: Delete Confirmation */}
      <ConfirmDialog
        isOpen={deleteConfirm.isOpen}
        onClose={() => setDeleteConfirm((prev) => ({ ...prev, isOpen: false }))}
        onConfirm={handleConfirmDelete}
        title={`Delete ${deleteConfirm.type === "MILESTONE" ? "Milestone" : "Activity"}`}
        message={`Are you sure you want to permanently delete "${deleteConfirm.name}"? This action cannot be undone.`}
        confirmLabel="Confirm Delete"
        confirmVariant="danger"
        loading={deleting}
      />
    </div>
  );
}
