import React, { useState, useEffect, useMemo } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import {
  CheckSquare,
  Plus,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Eye,
  Edit2,
  UserCheck,
  Ban,
  Building2,
  History,
  RotateCcw,
  Search,
  Filter,
  X,
  Layers,
  ArrowRight,
  ShieldAlert,
  User,
  Calendar,
  MessageSquare,
  FileText,
} from "lucide-react";
import {
  DataTable,
  StatusBadge,
  StatisticsCard,
  PageHeader,
  CreateEditModal,
  ConfirmDialog,
  FormField,
} from "../../components/common/index.js";
import { projectManagerService } from "../../services/project-manager/projectManagerService.js";

export default function PMTasksAssignmentsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const initialProjectId = searchParams.get("projectId") || "";
  const initialActivityId = searchParams.get("activityId") || "";

  // Data states
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [projectAssignees, setProjectAssignees] = useState([]);
  const [projectActivities, setProjectActivities] = useState([]);
  const [projectMilestones, setProjectMilestones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingAssignees, setLoadingAssignees] = useState(false);
  const [error, setError] = useState(null);

  // Filters
  const [selectedProjectId, setSelectedProjectId] = useState(initialProjectId);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [assigneeFilter, setAssigneeFilter] = useState("ALL");
  const [activityFilter, setActivityFilter] = useState(initialActivityId || "ALL");
  const [milestoneFilter, setMilestoneFilter] = useState("ALL");

  // Interaction Modals
  const [viewTask, setViewTask] = useState(null);

  // Create / Edit Task Modal
  const [taskModal, setTaskModal] = useState({
    isOpen: false,
    isEdit: false,
    id: null,
    taskName: "",
    description: "",
    projectId: "",
    assignedToId: "",
    parentTaskId: "",
    milestoneId: "",
    startDate: "",
    dueDate: "",
    priority: "MEDIUM",
    instructions: "",
  });
  const [modalAssignees, setModalAssignees] = useState([]);
  const [modalActivities, setModalActivities] = useState([]);
  const [modalMilestones, setModalMilestones] = useState([]);
  const [submittingTask, setSubmittingTask] = useState(false);
  const [taskFormError, setTaskFormError] = useState("");

  // Reassign Task Modal
  const [reassignModal, setReassignModal] = useState({
    isOpen: false,
    task: null,
    newAssigneeId: "",
    reason: "",
  });
  const [submittingReassign, setSubmittingReassign] = useState(false);
  const [reassignFormError, setReassignFormError] = useState("");

  // Review Task Modal (Approve completion / Request revision / Cancel)
  const [reviewModal, setReviewModal] = useState({
    isOpen: false,
    task: null,
    decision: "APPROVE", // "APPROVE" | "REQUEST_REVISION" | "CANCEL"
    notes: "",
  });
  const [submittingReview, setSubmittingReview] = useState(false);

  // Cancel Task Confirm Dialog
  const [cancelDialog, setCancelDialog] = useState({
    isOpen: false,
    task: null,
    reason: "",
  });
  const [cancellingTask, setCancellingTask] = useState(false);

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
        console.error("Failed to load projects:", err);
      }
    };
    loadProjects();
  }, []);

  // Sync URL search params
  useEffect(() => {
    if (selectedProjectId) {
      setSearchParams({ projectId: selectedProjectId });
    }
  }, [selectedProjectId]);

  // 2. Load Project Context (GM-assigned SEs, Schedule Activities, Milestones)
  useEffect(() => {
    const loadProjectContext = async () => {
      if (!selectedProjectId || selectedProjectId === "ALL") {
        setProjectAssignees([]);
        setProjectActivities([]);
        setProjectMilestones([]);
        return;
      }

      setLoadingAssignees(true);
      try {
        const [assigneeRes, schedRes] = await Promise.all([
          projectManagerService.getAssignees(selectedProjectId),
          projectManagerService.getProjectSchedule(selectedProjectId),
        ]);

        if (assigneeRes && assigneeRes.success) {
          setProjectAssignees(assigneeRes.data?.users || assigneeRes.data || []);
        } else {
          setProjectAssignees([]);
        }

        if (schedRes && schedRes.success && schedRes.data) {
          setProjectActivities(schedRes.data.activities || schedRes.data.tasks || []);
          setProjectMilestones(schedRes.data.milestones || []);
        } else {
          setProjectActivities([]);
          setProjectMilestones([]);
        }
      } catch (err) {
        console.error("Failed to load project assignees or activities:", err);
      } finally {
        setLoadingAssignees(false);
      }
    };

    loadProjectContext();
  }, [selectedProjectId]);

  // 3. Fetch Tasks
  const fetchTasks = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = { limit: 100 };
      if (selectedProjectId && selectedProjectId !== "ALL") params.projectId = selectedProjectId;

      const res = await projectManagerService.getTasks(params);
      if (res && res.success) {
        setTasks(res.data?.tasks || res.data || []);
      } else {
        setError(res?.error || "Failed to load task records.");
      }
    } catch {
      setError("Failed to communicate with task management service.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTasks();
  }, [selectedProjectId]);

  // Current selected project object
  const currentProject = useMemo(() => {
    return projects.find((p) => p.id === selectedProjectId) || null;
  }, [projects, selectedProjectId]);

  // Summary statistics
  const summaryKpis = useMemo(() => {
    const now = new Date();
    const total = tasks.length;
    let notStarted = 0;
    let inProgress = 0;
    let underReview = 0;
    let completed = 0;
    let overdue = 0;

    tasks.forEach((t) => {
      const st = String(t.status).toUpperCase();
      if (st === "PENDING" || st === "NOT_STARTED") notStarted++;
      else if (st === "IN_PROGRESS") inProgress++;
      else if (st === "UNDER_REVIEW") underReview++;
      else if (st === "COMPLETED") completed++;

      if (st !== "COMPLETED" && st !== "CANCELLED" && t.dueDate && new Date(t.dueDate) < now) {
        overdue++;
      }
    });

    return { total, notStarted, inProgress, underReview, completed, overdue };
  }, [tasks]);

  // Filtered Tasks
  const filteredTasks = useMemo(() => {
    const now = new Date();
    return tasks.filter((t) => {
      // Search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const name = (t.taskName || "").toLowerCase();
        const desc = (t.description || "").toLowerCase();
        const eng = (t.assignedTo?.fullName || "").toLowerCase();
        if (!name.includes(q) && !desc.includes(q) && !eng.includes(q)) return false;
      }
      // Status
      if (statusFilter !== "ALL") {
        if (statusFilter === "OVERDUE") {
          const isOverdue =
            t.status !== "COMPLETED" && t.status !== "CANCELLED" && t.dueDate && new Date(t.dueDate) < now;
          if (!isOverdue) return false;
        } else if (statusFilter === "NOT_STARTED") {
          if (t.status !== "PENDING" && t.status !== "NOT_STARTED") return false;
        } else {
          if (t.status !== statusFilter) return false;
        }
      }
      // Priority
      if (priorityFilter !== "ALL") {
        if (t.priority !== priorityFilter) return false;
      }
      // Assignee
      if (assigneeFilter !== "ALL") {
        if (t.assignedToId !== assigneeFilter) return false;
      }
      // Schedule Activity
      if (activityFilter !== "ALL") {
        if (t.parentTaskId !== activityFilter && t.id !== activityFilter) return false;
      }
      // Milestone
      if (milestoneFilter !== "ALL") {
        if (t.milestoneId !== milestoneFilter) return false;
      }
      return true;
    });
  }, [tasks, searchQuery, statusFilter, priorityFilter, assigneeFilter, activityFilter, milestoneFilter]);

  // Load contextual dropdowns when opening Create/Edit Task Modal
  const openCreateTaskModal = async () => {
    const targetProjId = selectedProjectId || projects[0]?.id || "";
    setTaskFormError("");
    setTaskModal({
      isOpen: true,
      isEdit: false,
      id: null,
      taskName: "",
      description: "",
      projectId: targetProjId,
      assignedToId: "",
      parentTaskId: "",
      milestoneId: "",
      startDate: new Date().toISOString().split("T")[0],
      dueDate: "",
      priority: "MEDIUM",
      instructions: "",
    });

    if (targetProjId) {
      try {
        const [assRes, schedRes] = await Promise.all([
          projectManagerService.getAssignees(targetProjId),
          projectManagerService.getProjectSchedule(targetProjId),
        ]);
        setModalAssignees(assRes.data?.users || assRes.data || []);
        setModalActivities(schedRes.data?.activities || schedRes.data?.tasks || []);
        setModalMilestones(schedRes.data?.milestones || []);
      } catch (err) {
        console.error("Modal context error:", err);
      }
    }
  };

  const openEditTaskModal = async (row) => {
    setTaskFormError("");
    setTaskModal({
      isOpen: true,
      isEdit: true,
      id: row.id,
      taskName: row.taskName || "",
      description: row.description || "",
      projectId: row.projectId || selectedProjectId,
      assignedToId: row.assignedToId || "",
      parentTaskId: row.parentTaskId || "",
      milestoneId: row.milestoneId || "",
      startDate: row.startDate ? String(row.startDate).split("T")[0] : "",
      dueDate: row.dueDate ? String(row.dueDate).split("T")[0] : "",
      priority: row.priority || "MEDIUM",
      instructions: row.instructions || "",
    });

    const targetProjId = row.projectId || selectedProjectId;
    if (targetProjId) {
      try {
        const [assRes, schedRes] = await Promise.all([
          projectManagerService.getAssignees(targetProjId),
          projectManagerService.getProjectSchedule(targetProjId),
        ]);
        setModalAssignees(assRes.data?.users || assRes.data || []);
        setModalActivities(schedRes.data?.activities || schedRes.data?.tasks || []);
        setModalMilestones(schedRes.data?.milestones || []);
      } catch (err) {
        console.error("Modal context error:", err);
      }
    }
  };

  // Handle Project Change inside Task Modal
  const handleModalProjectChange = async (projId) => {
    setTaskModal((prev) => ({
      ...prev,
      projectId: projId,
      assignedToId: "",
      parentTaskId: "",
      milestoneId: "",
    }));
    try {
      const [assRes, schedRes] = await Promise.all([
        projectManagerService.getAssignees(projId),
        projectManagerService.getProjectSchedule(projId),
      ]);
      setModalAssignees(assRes.data?.users || assRes.data || []);
      setModalActivities(schedRes.data?.activities || schedRes.data?.tasks || []);
      setModalMilestones(schedRes.data?.milestones || []);
    } catch (err) {
      console.error("Failed to load assignees for selected modal project:", err);
    }
  };

  // Handle Save Task
  const handleSaveTask = async () => {
    setTaskFormError("");
    const {
      isEdit,
      id,
      taskName,
      description,
      projectId,
      assignedToId,
      parentTaskId,
      milestoneId,
      startDate,
      dueDate,
      priority,
      instructions,
    } = taskModal;

    if (!taskName.trim()) {
      setTaskFormError("Task title is required.");
      return;
    }
    const targetProjId = projectId || selectedProjectId;
    if (!targetProjId || targetProjId === "ALL") {
      setTaskFormError("Please select a target project.");
      return;
    }
    if (!assignedToId) {
      setTaskFormError("A Site Engineer must be assigned. Only GM-assigned Site Engineers are eligible.");
      return;
    }
    if (!dueDate) {
      setTaskFormError("Due date is required.");
      return;
    }
    if (startDate && dueDate && new Date(dueDate) < new Date(startDate)) {
      setTaskFormError("Due date cannot be earlier than start date.");
      return;
    }

    setSubmittingTask(true);
    try {
      const payload = {
        taskName: taskName.trim(),
        description: description.trim() || taskName.trim(),
        projectId: targetProjId,
        assignedToId,
        parentTaskId: parentTaskId || null,
        milestoneId: milestoneId || null,
        startDate: startDate || null,
        dueDate,
        priority,
        instructions: instructions.trim() || null,
      };

      let res;
      if (isEdit && id) {
        res = await projectManagerService.updateTask(id, payload);
      } else {
        res = await projectManagerService.createTask(payload);
      }

      if (res && res.success) {
        showFeedback(
          "success",
          isEdit ? "Task updated successfully." : "Task created and assigned to Site Engineer successfully."
        );
        setTaskModal((prev) => ({ ...prev, isOpen: false }));
        await fetchTasks();
      } else {
        setTaskFormError(res?.error || "Failed to save task.");
      }
    } catch {
      setTaskFormError("An error occurred while saving task.");
    } finally {
      setSubmittingTask(false);
    }
  };

  // Handle Reassign Submit
  const handleReassignSubmit = async () => {
    setReassignFormError("");
    const { task, newAssigneeId, reason } = reassignModal;
    if (!task || !newAssigneeId) {
      setReassignFormError("Please select a new Site Engineer.");
      return;
    }
    if (!reason.trim()) {
      setReassignFormError("Mandatory reassignment reason is required for audit history.");
      return;
    }

    setSubmittingReassign(true);
    try {
      const res = await projectManagerService.reassignTask(task.id, {
        assignedToId: newAssigneeId,
        reason: reason.trim(),
      });

      if (res && res.success) {
        showFeedback("success", "Task reassigned successfully. New Site Engineer notified.");
        setReassignModal({ isOpen: false, task: null, newAssigneeId: "", reason: "" });
        await fetchTasks();
      } else {
        setReassignFormError(res?.error || "Failed to reassign task.");
      }
    } catch {
      setReassignFormError("An error occurred while reassigning task.");
    } finally {
      setSubmittingReassign(false);
    }
  };

  // Handle Review Submit (Approve completion / Request revision)
  const handleReviewSubmit = async () => {
    const { task, decision, notes } = reviewModal;
    if (!task) return;

    if (decision === "REQUEST_REVISION" && !notes.trim()) {
      showFeedback("error", "Mandatory explanation notes are required when requesting revision.");
      return;
    }

    setSubmittingReview(true);
    try {
      let res;
      if (decision === "CANCEL") {
        res = await projectManagerService.cancelTask(task.id, notes.trim() || "Cancelled by Project Manager");
      } else {
        res = await projectManagerService.reviewTask(task.id, {
          decision: decision === "APPROVE" ? "APPROVED" : "REVISION_REQUESTED",
          reviewNotes:
            notes.trim() ||
            (decision === "APPROVE" ? "Task completion verified and approved by PM." : "Revision requested."),
        });
      }

      if (res && res.success) {
        showFeedback("success", res.message || "Task review decision recorded successfully.");
        setReviewModal({ isOpen: false, task: null, decision: "APPROVE", notes: "" });
        if (viewTask && viewTask.id === task.id) {
          setViewTask(null);
        }
        await fetchTasks();
      } else {
        showFeedback("error", res?.error || "Failed to record review decision.");
      }
    } catch {
      showFeedback("error", "An error occurred while reviewing task.");
    } finally {
      setSubmittingReview(false);
    }
  };

  // Handle Task Cancellation Dialog
  const handleCancelTask = async () => {
    if (!cancelDialog.task) return;
    if (!cancelDialog.reason.trim()) {
      showFeedback("error", "Cancellation reason is required.");
      return;
    }

    setCancellingTask(true);
    try {
      const res = await projectManagerService.cancelTask(cancelDialog.task.id, cancelDialog.reason.trim());
      if (res && res.success) {
        showFeedback("success", "Task cancelled successfully.");
        setCancelDialog({ isOpen: false, task: null, reason: "" });
        await fetchTasks();
      } else {
        showFeedback("error", res?.error || "Failed to cancel task.");
      }
    } catch {
      showFeedback("error", "An error occurred while cancelling task.");
    } finally {
      setCancellingTask(false);
    }
  };

  // Tasks Table Columns
  const columns = [
    {
      key: "taskName",
      label: "Task Title",
      sortable: true,
      render: (row) => (
        <div className="max-w-xs">
          <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            <span>{row.taskName}</span>
          </div>
          {row.description && (
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{row.description}</div>
          )}
        </div>
      ),
    },
    {
      key: "project",
      label: "Project",
      render: (row) => (
        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
          {row.project?.projectName || currentProject?.projectName || "Construction Project"}
        </span>
      ),
    },
    {
      key: "activity",
      label: "Schedule Activity",
      render: (row) => {
        const actName = row.parentTask?.taskName || row.scheduleActivity?.taskName;
        return (
          <span className="text-xs text-slate-700 dark:text-slate-300">
            {actName || <span className="text-slate-400">—</span>}
          </span>
        );
      },
    },
    {
      key: "milestone",
      label: "Related Milestone",
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {row.milestone?.milestoneName || <span className="text-slate-400">—</span>}
        </span>
      ),
    },
    {
      key: "assignedTo",
      label: "Assigned Site Engineer",
      render: (row) => {
        const name = row.assignedTo?.fullName;
        if (!name) {
          return <span className="text-xs text-rose-500 font-bold">Unassigned</span>;
        }
        return (
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-cyan-300 flex items-center justify-center font-bold text-[10px] shrink-0">
              {name.charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">{name}</div>
              {row.assignedTo?.email && (
                <div className="text-[10px] text-slate-400 truncate max-w-[130px]">{row.assignedTo.email}</div>
              )}
            </div>
          </div>
        );
      },
    },
    {
      key: "startDate",
      label: "Start Date",
      sortable: true,
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {row.startDate ? String(row.startDate).split("T")[0] : "—"}
        </span>
      ),
    },
    {
      key: "dueDate",
      label: "Due Date",
      sortable: true,
      render: (row) => {
        const now = new Date();
        const isOverdue =
          row.status !== "COMPLETED" && row.status !== "CANCELLED" && row.dueDate && new Date(row.dueDate) < now;
        return (
          <span
            className={`text-xs font-medium ${
              isOverdue ? "text-rose-600 dark:text-rose-400 font-bold" : "text-slate-600 dark:text-slate-400"
            }`}
          >
            {row.dueDate ? String(row.dueDate).split("T")[0] : "—"}
          </span>
        );
      },
    },
    {
      key: "priority",
      label: "Priority",
      sortable: true,
      render: (row) => <StatusBadge status={row.priority} size="sm" />,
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
        const isUnderReview = row.status === "UNDER_REVIEW";
        return (
          <div className="flex items-center gap-1.5">
            {isUnderReview && (
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
              </span>
            )}
            <StatusBadge status={row.status} />
          </div>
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
            onClick={() => setViewTask(row)}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="View Full Task Details & History"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => openEditTaskModal(row)}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="Edit Task"
          >
            <Edit2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => {
              setReassignFormError("");
              setReassignModal({
                isOpen: true,
                task: row,
                newAssigneeId: row.assignedToId || "",
                reason: "",
              });
            }}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-blue-600 dark:text-cyan-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
            title="Reassign to Site Engineer"
          >
            <UserCheck className="w-3.5 h-3.5" />
          </button>

          {row.status === "UNDER_REVIEW" ? (
            <button
              onClick={() =>
                setReviewModal({
                  isOpen: true,
                  task: row,
                  decision: "APPROVE",
                  notes: "",
                })
              }
              className="px-2.5 py-1 rounded-lg text-xs font-bold text-white bg-amber-500 hover:bg-amber-600 transition-colors shadow-xs"
              title="Review Completion Submission"
            >
              Review
            </button>
          ) : row.status !== "COMPLETED" && row.status !== "CANCELLED" ? (
            <button
              onClick={() =>
                setCancelDialog({
                  isOpen: true,
                  task: row,
                  reason: "",
                })
              }
              className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900/60 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
              title="Cancel Task"
            >
              <Ban className="w-3.5 h-3.5" />
            </button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Page Header */}
      <PageHeader
        title="Tasks & Assignments"
        subtitle="Operational task allocation, work order dispatch, and engineering deliverable verification"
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

            <button
              onClick={openCreateTaskModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-all shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Task</span>
            </button>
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
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <StatisticsCard
          title="Total Tasks"
          value={summaryKpis.total}
          icon={CheckSquare}
          variant="default"
        />
        <StatisticsCard
          title="Not Started"
          value={summaryKpis.notStarted}
          icon={Clock}
          variant="secondary"
        />
        <StatisticsCard
          title="In Progress"
          value={summaryKpis.inProgress}
          icon={Clock}
          variant="primary"
        />
        <StatisticsCard
          title="Under Review"
          value={summaryKpis.underReview}
          icon={CheckSquare}
          variant="warning"
        />
        <StatisticsCard
          title="Completed"
          value={summaryKpis.completed}
          icon={CheckCircle2}
          variant="success"
        />
        <StatisticsCard
          title="Overdue"
          value={summaryKpis.overdue}
          icon={AlertTriangle}
          variant="danger"
        />
      </div>

      {/* Filters Bar */}
      <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tasks by title, description, or engineer..."
            className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-800 dark:text-slate-200"
          />
        </div>

        {/* Assigned Site Engineer Filter */}
        <select
          value={assigneeFilter}
          onChange={(e) => setAssigneeFilter(e.target.value)}
          className="text-xs px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-medium max-w-[170px]"
        >
          <option value="ALL">All Site Engineers</option>
          {projectAssignees.map((a) => (
            <option key={a.id} value={a.id}>
              {a.fullName}
            </option>
          ))}
        </select>

        {/* Schedule Activity Filter */}
        <select
          value={activityFilter}
          onChange={(e) => setActivityFilter(e.target.value)}
          className="text-xs px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-medium max-w-[170px]"
        >
          <option value="ALL">All Activities</option>
          {projectActivities.map((act) => (
            <option key={act.id} value={act.id}>
              {act.taskName || act.name}
            </option>
          ))}
        </select>

        {/* Milestone Filter */}
        <select
          value={milestoneFilter}
          onChange={(e) => setMilestoneFilter(e.target.value)}
          className="text-xs px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-medium max-w-[170px]"
        >
          <option value="ALL">All Milestones</option>
          {projectMilestones.map((m) => (
            <option key={m.id} value={m.id}>
              {m.milestoneName}
            </option>
          ))}
        </select>

        {/* Status Filter */}
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="text-xs px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-medium"
        >
          <option value="ALL">All Statuses</option>
          <option value="NOT_STARTED">Not Started</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="UNDER_REVIEW">Submitted for Review</option>
          <option value="COMPLETED">Completed</option>
          <option value="OVERDUE">Overdue</option>
        </select>

        {/* Priority Filter */}
        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="text-xs px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-medium"
        >
          <option value="ALL">All Priorities</option>
          <option value="LOW">Low</option>
          <option value="MEDIUM">Medium</option>
          <option value="HIGH">High</option>
          <option value="URGENT">Urgent</option>
        </select>

        {(searchQuery ||
          statusFilter !== "ALL" ||
          priorityFilter !== "ALL" ||
          assigneeFilter !== "ALL" ||
          activityFilter !== "ALL" ||
          milestoneFilter !== "ALL") && (
          <button
            onClick={() => {
              setSearchQuery("");
              setStatusFilter("ALL");
              setPriorityFilter("ALL");
              setAssigneeFilter("ALL");
              setActivityFilter("ALL");
              setMilestoneFilter("ALL");
            }}
            className="text-xs px-2 py-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 font-medium flex items-center gap-1"
          >
            <X className="w-3 h-3" />
            Reset
          </button>
        )}
      </div>

      {/* Main Tasks Table */}
      <DataTable
        title="Tasks & Assignments"
        subtitle={`Actionable work assignments for ${currentProject?.projectName || "Selected Project"}`}
        columns={columns}
        data={filteredTasks}
        loading={loading}
        error={error}
        onRetry={fetchTasks}
      />

      {/* Create / Edit Task Modal */}
      <CreateEditModal
        isOpen={taskModal.isOpen}
        onClose={() => setTaskModal((prev) => ({ ...prev, isOpen: false }))}
        title={taskModal.isEdit ? "Edit Task Assignment" : "Create New Task"}
        subtitle="Assign actionable work to Site Engineers"
        submitLabel={taskModal.isEdit ? "Update Task" : "Assign Task"}
        submitting={submittingTask}
        onSubmit={handleSaveTask}
      >
        <div className="space-y-4">
          {taskFormError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-semibold">
              {taskFormError}
            </div>
          )}

          {/* Project Selector */}
          <FormField label="Target Project" required>
            <select
              value={taskModal.projectId || selectedProjectId}
              onChange={(e) => handleModalProjectChange(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.projectName} ({p.projectCode})
                </option>
              ))}
            </select>
          </FormField>

          {/* Schedule Activity & Milestone */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Schedule Activity (Optional)">
              <select
                value={taskModal.parentTaskId}
                onChange={(e) => setTaskModal((prev) => ({ ...prev, parentTaskId: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              >
                <option value="">None (Independent Task)</option>
                {modalActivities.map((act) => (
                  <option key={act.id} value={act.id}>
                    {act.taskName || act.name}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Related Milestone (Optional)">
              <select
                value={taskModal.milestoneId}
                onChange={(e) => setTaskModal((prev) => ({ ...prev, milestoneId: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              >
                <option value="">None</option>
                {modalMilestones.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.milestoneName}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          {/* Task Title */}
          <FormField label="Task Title" required>
            <input
              type="text"
              value={taskModal.taskName}
              onChange={(e) => setTaskModal((prev) => ({ ...prev, taskName: e.target.value }))}
              placeholder="e.g. Inspect foundation rebar placement & verify spacing"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
            />
          </FormField>

          {/* Assigned Site Engineer - STRICT CONSTRAINT */}
          <FormField label="Assigned Site Engineer" required>
            {modalAssignees.length === 0 ? (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 text-amber-800 dark:text-amber-200 text-xs space-y-1">
                <div className="flex items-center gap-1.5 font-bold">
                  <ShieldAlert className="w-4 h-4 text-amber-600" />
                  <span>No Site Engineers Assigned to this Project</span>
                </div>
                <p className="text-[11px] leading-relaxed">
                  The General Manager has not assigned any Site Engineers to this project yet. In accordance with
                  construction governance rules, tasks can only be assigned to staff members officially allocated to
                  this project by the General Manager.
                </p>
              </div>
            ) : (
              <select
                value={taskModal.assignedToId}
                onChange={(e) => setTaskModal((prev) => ({ ...prev, assignedToId: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
              >
                <option value="">Select Eligible Site Engineer...</option>
                {modalAssignees.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.fullName} ({u.email})
                  </option>
                ))}
              </select>
            )}
          </FormField>

          {/* Dates & Priority */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <FormField label="Start Date">
              <input
                type="date"
                value={taskModal.startDate}
                onChange={(e) => setTaskModal((prev) => ({ ...prev, startDate: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </FormField>

            <FormField label="Due Date" required>
              <input
                type="date"
                value={taskModal.dueDate}
                onChange={(e) => setTaskModal((prev) => ({ ...prev, dueDate: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </FormField>

            <FormField label="Priority">
              <select
                value={taskModal.priority}
                onChange={(e) => setTaskModal((prev) => ({ ...prev, priority: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </select>
            </FormField>
          </div>

          {/* Description & Technical Instructions */}
          <FormField label="Task Description">
            <textarea
              rows={2}
              value={taskModal.description}
              onChange={(e) => setTaskModal((prev) => ({ ...prev, description: e.target.value }))}
              placeholder="Overview of scope and deliverables..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>

          <FormField label="Technical Instructions for Site Engineer">
            <textarea
              rows={2}
              value={taskModal.instructions}
              onChange={(e) => setTaskModal((prev) => ({ ...prev, instructions: e.target.value }))}
              placeholder="Precise technical standards, tolerances, QA checkpoints, or safety measures..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>
        </div>
      </CreateEditModal>

      {/* View Task Modal */}
      {viewTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">{viewTask.taskName}</h3>
                <p className="text-xs text-slate-500">
                  Project: {viewTask.project?.projectName || currentProject?.projectName}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={viewTask.status} />
                <button
                  onClick={() => setViewTask(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="p-6 space-y-4">
              {/* Progress & Priority */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Current Progress: {viewTask.progressPercent ?? 0}%
                  </span>
                  <StatusBadge status={viewTask.priority || "MEDIUM"} size="sm" />
                </div>
                <div className="h-2 w-full bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 rounded-full"
                    style={{ width: `${Math.min(100, Math.max(0, viewTask.progressPercent || 0))}%` }}
                  />
                </div>
              </div>

              {/* Assignment & Dates */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-400 block mb-0.5 text-[11px]">Assigned Site Engineer</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200 block">
                    {viewTask.assignedTo?.fullName || "Unassigned"}
                  </span>
                  <span className="text-[10px] text-slate-400">{viewTask.assignedTo?.email || "—"}</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-400 block mb-0.5 text-[11px]">Schedule Activity & Milestone</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200 block">
                    {viewTask.parentTask?.taskName || "Independent Task"}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {viewTask.milestone?.milestoneName || "No Milestone Link"}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-400 block mb-0.5 text-[11px]">Planned Start</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {viewTask.startDate ? String(viewTask.startDate).split("T")[0] : "—"}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-400 block mb-0.5 text-[11px]">Due Date</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {viewTask.dueDate ? String(viewTask.dueDate).split("T")[0] : "—"}
                  </span>
                </div>
              </div>

              {/* Instructions */}
              {viewTask.instructions && (
                <div>
                  <h4 className="text-xs font-bold text-blue-700 dark:text-cyan-400 uppercase tracking-wider mb-1">
                    Technical Instructions
                  </h4>
                  <p className="text-xs text-blue-900 dark:text-blue-200 bg-blue-50/60 dark:bg-blue-950/30 p-3 rounded-xl border border-blue-100 dark:border-blue-900/40">
                    {viewTask.instructions}
                  </p>
                </div>
              )}

              {/* Completion Notes / Blockers */}
              {(viewTask.completionNotes || viewTask.issues) && (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 text-xs space-y-1.5">
                  {viewTask.completionNotes && (
                    <div>
                      <span className="text-slate-400 block text-[11px]">Latest Execution Notes:</span>
                      <span className="font-medium text-slate-800 dark:text-slate-200">{viewTask.completionNotes}</span>
                    </div>
                  )}
                  {viewTask.issues && (
                    <div>
                      <span className="text-rose-500 font-bold block text-[11px]">Reported Site Roadblocks / Issues:</span>
                      <span className="text-rose-700 dark:text-rose-300 font-medium">{viewTask.issues}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Progress Update History */}
              <div>
                <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-blue-600" />
                  <span>Progress History Logs</span>
                </h4>
                {Array.isArray(viewTask.progressUpdates) && viewTask.progressUpdates.length > 0 ? (
                  <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                    {viewTask.progressUpdates.map((up, idx) => (
                      <div
                        key={up.id || idx}
                        className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs bg-slate-50/50 dark:bg-slate-800/30 flex items-start justify-between"
                      >
                        <div>
                          <div className="font-semibold text-slate-800 dark:text-slate-200">
                            {up.notes || "Progress recorded on site"}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {up.submittedBy?.fullName || "Site Engineer"} •{" "}
                            {up.createdAt ? new Date(up.createdAt).toLocaleDateString() : ""}
                          </div>
                        </div>
                        <span className="font-bold text-blue-600 dark:text-cyan-400">
                          {up.progressPercent}%
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 italic">No progress logs recorded yet.</p>
                )}
              </div>

              {/* Reassignment History */}
              {Array.isArray(viewTask.reassignmentHistory) && viewTask.reassignmentHistory.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <UserCheck className="w-3.5 h-3.5 text-blue-600" />
                    <span>Reassignment Audit Trail</span>
                  </h4>
                  <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
                    {viewTask.reassignmentHistory.map((rh, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs bg-slate-50/50 dark:bg-slate-800/30"
                      >
                        <div className="flex items-center justify-between text-slate-800 dark:text-slate-200 font-medium">
                          <span>
                            {rh.fromUserName || "Unassigned"} → <strong>{rh.toUserName}</strong>
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {rh.reassignedAt ? new Date(rh.reassignedAt).toLocaleDateString() : ""}
                          </span>
                        </div>
                        {rh.reason && (
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            Reason: {rh.reason}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-6 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const t = viewTask;
                    setViewTask(null);
                    setReassignFormError("");
                    setReassignModal({
                      isOpen: true,
                      task: t,
                      newAssigneeId: t.assignedToId || "",
                      reason: "",
                    });
                  }}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold text-blue-600 dark:text-cyan-400 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-900 hover:bg-blue-100 transition-colors"
                >
                  Reassign
                </button>

                {viewTask.status === "UNDER_REVIEW" && (
                  <button
                    onClick={() => {
                      const t = viewTask;
                      setViewTask(null);
                      setReviewModal({
                        isOpen: true,
                        task: t,
                        decision: "APPROVE",
                        notes: "",
                      });
                    }}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-amber-500 hover:bg-amber-600 transition-colors shadow-xs"
                  >
                    Review Submission
                  </button>
                )}
              </div>

              <button
                onClick={() => setViewTask(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reassign Task Modal */}
      {reassignModal.isOpen && reassignModal.task && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-blue-600 dark:text-cyan-400" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Reassign Task</h3>
              </div>
              <button
                onClick={() => setReassignModal({ isOpen: false, task: null, newAssigneeId: "", reason: "" })}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {reassignFormError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-semibold">
                  {reassignFormError}
                </div>
              )}

              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs space-y-1">
                <span className="text-slate-400 block text-[11px]">Task:</span>
                <span className="font-bold text-slate-900 dark:text-white">{reassignModal.task.taskName}</span>
                <span className="text-slate-500 block pt-1">
                  Current Assignee: <strong>{reassignModal.task.assignedTo?.fullName || "Unassigned"}</strong>
                </span>
              </div>

              <FormField label="New Site Engineer" required>
                <select
                  value={reassignModal.newAssigneeId}
                  onChange={(e) => setReassignModal((prev) => ({ ...prev, newAssigneeId: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                >
                  <option value="">Select Eligible Site Engineer...</option>
                  {projectAssignees
                    .filter((a) => a.id !== reassignModal.task.assignedToId)
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.fullName} ({a.email})
                      </option>
                    ))}
                </select>
              </FormField>

              <FormField label="Mandatory Reassignment Reason" required>
                <textarea
                  rows={3}
                  value={reassignModal.reason}
                  onChange={(e) => setReassignModal((prev) => ({ ...prev, reason: e.target.value }))}
                  placeholder="Explain why this task is being reassigned (e.g. Workload redistribution, on-site specialization, leave)..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </FormField>
            </div>

            <div className="px-6 py-3 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReassignModal({ isOpen: false, task: null, newAssigneeId: "", reason: "" })}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submittingReassign}
                onClick={handleReassignSubmit}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-all shadow-xs"
              >
                {submittingReassign ? "Reassigning..." : "Confirm Reassignment"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Review Task Modal (Approve completion / Request revision / Cancel) */}
      {reviewModal.isOpen && reviewModal.task && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-lg">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckSquare className="w-5 h-5 text-blue-600 dark:text-cyan-400" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Task Review & Decision</h3>
              </div>
              <button
                onClick={() => setReviewModal({ isOpen: false, task: null, decision: "APPROVE", notes: "" })}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs space-y-1.5">
                <div className="font-bold text-slate-900 dark:text-white">{reviewModal.task.taskName}</div>
                <div className="text-slate-500">
                  Submitted by: <strong>{reviewModal.task.assignedTo?.fullName || "Site Engineer"}</strong>
                </div>
                {reviewModal.task.completionNotes && (
                  <div className="text-slate-700 dark:text-slate-300 pt-1 font-medium">
                    Submission Notes: {reviewModal.task.completionNotes}
                  </div>
                )}
              </div>

              <FormField label="Review Action" required>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setReviewModal((prev) => ({ ...prev, decision: "APPROVE" }))}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all text-center ${
                      reviewModal.decision === "APPROVE"
                        ? "border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200 shadow-xs"
                        : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    ✓ Approve Completion
                  </button>
                  <button
                    type="button"
                    onClick={() => setReviewModal((prev) => ({ ...prev, decision: "REQUEST_REVISION" }))}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all text-center ${
                      reviewModal.decision === "REQUEST_REVISION"
                        ? "border-amber-500 bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200 shadow-xs"
                        : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    ↺ Request Revision
                  </button>
                </div>
              </FormField>

              <FormField
                label={reviewModal.decision === "REQUEST_REVISION" ? "Mandatory Revision Notes" : "Approval Notes"}
                required={reviewModal.decision === "REQUEST_REVISION"}
              >
                <textarea
                  rows={3}
                  value={reviewModal.notes}
                  onChange={(e) => setReviewModal((prev) => ({ ...prev, notes: e.target.value }))}
                  placeholder={
                    reviewModal.decision === "REQUEST_REVISION"
                      ? "Explain what is missing, incomplete, or requires re-inspection..."
                      : "Optional verification or sign-off remarks..."
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </FormField>
            </div>

            <div className="px-6 py-3 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewModal({ isOpen: false, task: null, decision: "APPROVE", notes: "" })}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submittingReview}
                onClick={handleReviewSubmit}
                className={`px-4 py-2 rounded-xl text-xs font-bold text-white transition-all shadow-xs ${
                  reviewModal.decision === "APPROVE"
                    ? "bg-emerald-600 hover:bg-emerald-700"
                    : "bg-amber-600 hover:bg-amber-700"
                }`}
              >
                {submittingReview ? "Processing..." : "Submit Decision"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cancel Task Dialog */}
      {cancelDialog.isOpen && cancelDialog.task && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Ban className="w-5 h-5 text-rose-600" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Cancel Task</h3>
              </div>
              <button
                onClick={() => setCancelDialog({ isOpen: false, task: null, reason: "" })}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Are you sure you want to cancel task <strong>"{cancelDialog.task.taskName}"</strong>? This will cease site
                execution and notify the assigned engineer.
              </p>

              <FormField label="Cancellation Reason" required>
                <textarea
                  rows={3}
                  value={cancelDialog.reason}
                  onChange={(e) => setCancelDialog((prev) => ({ ...prev, reason: e.target.value }))}
                  placeholder="State the reason for cancelling this task..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </FormField>
            </div>

            <div className="px-6 py-3 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCancelDialog({ isOpen: false, task: null, reason: "" })}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 transition-colors"
              >
                Dismiss
              </button>
              <button
                type="button"
                disabled={cancellingTask}
                onClick={handleCancelTask}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 transition-all shadow-xs"
              >
                {cancellingTask ? "Cancelling..." : "Confirm Cancellation"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
