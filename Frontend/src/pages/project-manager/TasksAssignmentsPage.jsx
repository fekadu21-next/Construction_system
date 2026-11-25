import React, { useState, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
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
  Paperclip,
  History,
  RotateCcw,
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

export default function PMTasksAssignmentsPage() {
  const [searchParams] = useSearchParams();
  const initialProjectId = searchParams.get("projectId") || "";

  // Data states
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [assignees, setAssignees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters
  const [selectedProjectId, setSelectedProjectId] = useState(initialProjectId);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");

  // Interaction Drawer
  const [selectedTask, setSelectedTask] = useState(null);

  // Create / Edit Task Modal
  const [taskModal, setTaskModal] = useState({
    isOpen: false,
    isEdit: false,
    id: null,
    taskName: "",
    description: "",
    projectId: "",
    assignedToId: "",
    milestoneId: "",
    startDate: "",
    dueDate: "",
    priority: "MEDIUM",
    instructions: "",
  });
  const [submittingTask, setSubmittingTask] = useState(false);

  // Reassign Task Modal
  const [reassignModal, setReassignModal] = useState({
    isOpen: false,
    task: null,
    newAssigneeId: "",
    reason: "",
  });
  const [submittingReassign, setSubmittingReassign] = useState(false);

  // Review Task Modal (Approve completion / Request revision / Cancel)
  const [reviewModal, setReviewModal] = useState({
    isOpen: false,
    task: null,
    decision: "APPROVE", // "APPROVE" | "REQUEST_REVISION" | "CANCEL"
    notes: "",
  });
  const [submittingReview, setSubmittingReview] = useState(false);

  // Notification Banner
  const [feedback, setFeedback] = useState(null);

  const showFeedback = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  // Initial load
  const loadInitialData = async () => {
    try {
      const [projRes, assRes] = await Promise.all([
        projectManagerService.getProjects(),
        projectManagerService.getAssignees(),
      ]);

      if (projRes && projRes.success) {
        setProjects(projRes.data.projects || []);
      }
      if (assRes && assRes.success) {
        setAssignees(assRes.data || []);
      }
    } catch (err) {
      console.error("Failed to load initial task dropdown options:", err);
    }
  };

  const fetchTasks = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {};
      if (selectedProjectId && selectedProjectId !== "ALL") params.projectId = selectedProjectId;
      if (statusFilter && statusFilter !== "ALL") params.status = statusFilter;
      if (priorityFilter && priorityFilter !== "ALL") params.priority = priorityFilter;

      const res = await projectManagerService.getTasks(params);
      if (res && res.success) {
        setTasks(res.data.tasks || []);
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
    loadInitialData();
  }, []);

  useEffect(() => {
    fetchTasks();
  }, [selectedProjectId, statusFilter, priorityFilter]);

  // Statistics calculation
  const statistics = useMemo(() => {
    const total = tasks.length;
    let pending = 0;
    let inProgress = 0;
    let underReview = 0;
    let completed = 0;
    let overdue = 0;

    const now = new Date();
    tasks.forEach((t) => {
      const st = String(t.status).toUpperCase();
      if (st === "PENDING") pending++;
      else if (st === "IN_PROGRESS") inProgress++;
      else if (st === "UNDER_REVIEW") underReview++;
      else if (st === "COMPLETED") completed++;

      if (st !== "COMPLETED" && t.dueDate && new Date(t.dueDate) < now) {
        overdue++;
      }
    });

    return { total, pending, inProgress, underReview, completed, overdue };
  }, [tasks]);

  // Create / Edit Task Submit
  const handleSaveTask = async () => {
    const { isEdit, id, taskName, description, projectId, assignedToId, milestoneId, startDate, dueDate, priority, instructions } = taskModal;

    if (!taskName.trim()) {
      showFeedback("error", "Task title is required.");
      return;
    }
    const targetProjId = projectId || selectedProjectId;
    if (!targetProjId || targetProjId === "ALL") {
      showFeedback("error", "Please select a specific project.");
      return;
    }

    setSubmittingTask(true);
    try {
      const payload = {
        taskName: taskName.trim(),
        description: description.trim() || null,
        projectId: targetProjId,
        assignedToId: assignedToId || null,
        milestoneId: milestoneId || null,
        startDate: startDate || null,
        dueDate: dueDate || null,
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
        showFeedback("success", isEdit ? "Task updated successfully." : "Task created and assigned successfully.");
        setTaskModal((prev) => ({ ...prev, isOpen: false }));
        await fetchTasks();
      } else {
        showFeedback("error", res?.error || "Failed to save task.");
      }
    } catch {
      showFeedback("error", "An error occurred while saving task.");
    } finally {
      setSubmittingTask(false);
    }
  };

  // Reassign Task Submit
  const handleReassignSubmit = async () => {
    const { task, newAssigneeId, reason } = reassignModal;
    if (!task || !newAssigneeId) {
      showFeedback("error", "Please select a new Site Engineer.");
      return;
    }

    setSubmittingReassign(true);
    try {
      const res = await projectManagerService.reassignTask(task.id, {
        assignedToId: newAssigneeId,
        reason: reason.trim() || "Workload redistribution by PM",
      });

      if (res && res.success) {
        showFeedback("success", "Task reassigned successfully.");
        setReassignModal({ isOpen: false, task: null, newAssigneeId: "", reason: "" });
        await fetchTasks();
      } else {
        showFeedback("error", res?.error || "Failed to reassign task.");
      }
    } catch {
      showFeedback("error", "An error occurred while reassigning task.");
    } finally {
      setSubmittingReassign(false);
    }
  };

  // Review Task Submit (Approve completion / Request revision / Cancel)
  const handleReviewSubmit = async () => {
    const { task, decision, notes } = reviewModal;
    if (!task) return;

    setSubmittingReview(true);
    try {
      let res;
      if (decision === "CANCEL") {
        res = await projectManagerService.cancelTask(task.id, notes || "Cancelled by Project Manager");
      } else {
        res = await projectManagerService.reviewTask(task.id, {
          decision: decision === "APPROVE" ? "APPROVED" : "REVISION_REQUESTED",
          notes: notes || (decision === "APPROVE" ? "Task completion verified and approved." : "Please revise work per comments."),
        });
      }

      if (res && res.success) {
        showFeedback("success", res.message || "Task review decision applied.");
        setReviewModal({ isOpen: false, task: null, decision: "APPROVE", notes: "" });
        if (selectedTask && selectedTask.id === task.id) {
          setSelectedTask(null);
        }
        await fetchTasks();
      } else {
        showFeedback("error", res?.error || "Failed to apply review decision.");
      }
    } catch {
      showFeedback("error", "An error occurred while reviewing task.");
    } finally {
      setSubmittingReview(false);
    }
  };

  // Columns definition matching Part 2.E
  const columns = [
    {
      key: "code",
      label: "Task ID",
      sortable: true,
      render: (row) => (
        <span className="font-mono text-xs font-bold text-blue-600 dark:text-cyan-400">
          {row.wbsCode || (row.id ? row.id.substring(0, 8).toUpperCase() : "—")}
        </span>
      ),
    },
    {
      key: "name",
      label: "Task Title",
      sortable: true,
      sortKey: "taskName",
      render: (row) => (
        <div>
          <div className="font-bold text-slate-900 dark:text-white">
            {row.taskName}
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
      sortable: true,
      sortKey: "project.projectName",
      render: (row) => (
        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
          {row.project?.projectName || "Construction Project"}
        </span>
      ),
    },
    {
      key: "assignedTo",
      label: "Assigned Site Engineer",
      render: (row) => (
        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
          {row.assignedTo?.fullName || "Unassigned"}
        </span>
      ),
    },
    {
      key: "milestone",
      label: "Related Activity / Milestone",
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {row.milestone?.milestoneName || "General Construction"}
        </span>
      ),
    },
    {
      key: "priority",
      label: "Priority",
      sortable: true,
      render: (row) => <StatusBadge status={row.priority} size="sm" />,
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
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {row.dueDate ? String(row.dueDate).split("T")[0] : "—"}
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
              className={`h-full rounded-full ${
                (row.progressPercent || 0) >= 100
                  ? "bg-emerald-500"
                  : (row.progressPercent || 0) >= 50
                  ? "bg-blue-600"
                  : "bg-amber-500"
              }`}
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
            onClick={() => setSelectedTask(row)}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="View Details"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() =>
              setTaskModal({
                isOpen: true,
                isEdit: true,
                id: row.id,
                taskName: row.taskName || "",
                description: row.description || "",
                projectId: row.projectId || "",
                assignedToId: row.assignedToId || "",
                milestoneId: row.milestoneId || "",
                startDate: row.startDate ? String(row.startDate).split("T")[0] : "",
                dueDate: row.dueDate ? String(row.dueDate).split("T")[0] : "",
                priority: row.priority || "MEDIUM",
                instructions: row.instructions || "",
              })
            }
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="Edit Task"
          >
            <Edit2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() =>
              setReassignModal({
                isOpen: true,
                task: row,
                newAssigneeId: row.assignedToId || "",
                reason: "",
              })
            }
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-blue-600 dark:text-cyan-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
            title="Reassign Task"
          >
            <UserCheck className="w-3.5 h-3.5" />
          </button>
          {row.status === "UNDER_REVIEW" && (
            <button
              onClick={() =>
                setReviewModal({
                  isOpen: true,
                  task: row,
                  decision: "APPROVE",
                  notes: "",
                })
              }
              className="px-2 py-1 rounded-lg text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-colors"
              title="Review Progress"
            >
              Review
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Page Header */}
      <PageHeader
        title="Tasks & Assignments"
        subtitle="Create, assign, monitor construction tasks, and review engineering deliverables"
        badge={
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-cyan-400 border border-blue-200 dark:border-blue-900/60 font-bold">
            Task Orchestration
          </span>
        }
        actions={
          <div className="flex items-center gap-2">
            <button
              onClick={() =>
                setTaskModal({
                  isOpen: true,
                  isEdit: false,
                  id: null,
                  taskName: "",
                  description: "",
                  projectId: selectedProjectId !== "ALL" ? selectedProjectId : projects[0]?.id || "",
                  assignedToId: "",
                  milestoneId: "",
                  startDate: "",
                  dueDate: "",
                  priority: "MEDIUM",
                  instructions: "",
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-all shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Task</span>
            </button>
          </div>
        }
      />

      {/* Feedback Toast */}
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

      {/* Top 6 Statistics Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <StatisticsCard
          title="Total Tasks"
          value={statistics.total}
          subtitle="All tasks"
          icon={CheckSquare}
          color="blue"
          onClick={() => setStatusFilter("ALL")}
          active={statusFilter === "ALL"}
        />
        <StatisticsCard
          title="Pending"
          value={statistics.pending}
          subtitle="Not yet started"
          icon={Clock}
          color="slate"
          onClick={() => setStatusFilter("PENDING")}
          active={statusFilter === "PENDING"}
        />
        <StatisticsCard
          title="In Progress"
          value={statistics.inProgress}
          subtitle="Active execution"
          icon={Clock}
          color="blue"
          onClick={() => setStatusFilter("IN_PROGRESS")}
          active={statusFilter === "IN_PROGRESS"}
        />
        <StatisticsCard
          title="Under Review"
          value={statistics.underReview}
          subtitle="Awaiting PM signoff"
          icon={CheckSquare}
          color={statistics.underReview > 0 ? "amber" : "slate"}
          onClick={() => setStatusFilter("UNDER_REVIEW")}
          active={statusFilter === "UNDER_REVIEW"}
        />
        <StatisticsCard
          title="Completed"
          value={statistics.completed}
          subtitle="Verified complete"
          icon={CheckCircle2}
          color="emerald"
          onClick={() => setStatusFilter("COMPLETED")}
          active={statusFilter === "COMPLETED"}
        />
        <StatisticsCard
          title="Overdue"
          value={statistics.overdue}
          subtitle="Passed deadline"
          icon={AlertTriangle}
          color={statistics.overdue > 0 ? "rose" : "slate"}
          onClick={() => setStatusFilter("ALL")}
        />
      </div>

      {/* Main Tasks Table */}
      <DataTable
        title="Construction Tasks & Assignments"
        subtitle="Manage work orders assigned to Site Engineers across active construction sites"
        columns={columns}
        data={tasks}
        loading={loading}
        error={error}
        onRetry={fetchTasks}
        searchPlaceholder="Search tasks by name or code..."
        searchFields={["taskName", "wbsCode", "description", "assignedTo.fullName"]}
        filters={[
          {
            id: "project",
            label: "Filter Project",
            value: selectedProjectId,
            options: [
              { value: "ALL", label: "All Projects" },
              ...projects.map((p) => ({ value: p.id, label: p.projectName })),
            ],
            onChange: (val) => setSelectedProjectId(val),
          },
          {
            id: "status",
            label: "Filter Status",
            value: statusFilter,
            options: [
              { value: "ALL", label: "All Statuses" },
              { value: "PENDING", label: "Pending" },
              { value: "IN_PROGRESS", label: "In Progress" },
              { value: "UNDER_REVIEW", label: "Under Review" },
              { value: "COMPLETED", label: "Completed" },
              { value: "BLOCKED", label: "Blocked" },
            ],
            onChange: (val) => setStatusFilter(val),
          },
          {
            id: "priority",
            label: "Filter Priority",
            value: priorityFilter,
            options: [
              { value: "ALL", label: "All Priorities" },
              { value: "LOW", label: "Low" },
              { value: "MEDIUM", label: "Medium" },
              { value: "HIGH", label: "High" },
              { value: "URGENT", label: "Urgent" },
            ],
            onChange: (val) => setPriorityFilter(val),
          },
        ]}
      />

      {/* Task Details Drawer */}
      <DetailDrawer
        isOpen={Boolean(selectedTask)}
        onClose={() => setSelectedTask(null)}
        title={selectedTask?.taskName || "Task Details"}
        subtitle={`WBS Code: ${selectedTask?.wbsCode || selectedTask?.id?.substring(0, 8)}`}
        badge={<StatusBadge status={selectedTask?.status} />}
        actions={
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                const t = selectedTask;
                setSelectedTask(null);
                setReassignModal({
                  isOpen: true,
                  task: t,
                  newAssigneeId: t.assignedToId || "",
                  reason: "",
                });
              }}
              className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 transition-colors"
            >
              Reassign
            </button>
            <button
              onClick={() => {
                const t = selectedTask;
                setSelectedTask(null);
                setReviewModal({
                  isOpen: true,
                  task: t,
                  decision: "APPROVE",
                  notes: "",
                });
              }}
              className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-colors"
            >
              Review / Decision
            </button>
          </div>
        }
      >
        {selectedTask && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
              <div>
                <span className="text-[11px] text-slate-400 block">Assigned Site Engineer</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {selectedTask.assignedTo?.fullName || "Unassigned"}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Project</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {selectedTask.project?.projectName || "Construction Project"}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Planned Start</span>
                <span className="text-xs text-slate-700 dark:text-slate-300">
                  {selectedTask.startDate ? String(selectedTask.startDate).split("T")[0] : "—"}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Due Date</span>
                <span className="text-xs text-slate-700 dark:text-slate-300">
                  {selectedTask.dueDate ? String(selectedTask.dueDate).split("T")[0] : "—"}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Current Progress</span>
                <span className="font-bold text-blue-600 dark:text-cyan-400">
                  {selectedTask.progressPercent ?? 0}%
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Priority</span>
                <StatusBadge status={selectedTask.priority} size="sm" />
              </div>
            </div>

            {selectedTask.description && (
              <div>
                <h5 className="font-bold text-slate-900 dark:text-white mb-1 text-xs">Task Scope</h5>
                <p className="text-slate-600 dark:text-slate-400 text-xs leading-relaxed">
                  {selectedTask.description}
                </p>
              </div>
            )}

            {selectedTask.instructions && (
              <div className="p-3 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/40">
                <h5 className="font-bold text-blue-900 dark:text-blue-300 mb-1 text-xs">
                  Instructions for Site Engineer
                </h5>
                <p className="text-blue-800 dark:text-blue-300 text-xs">
                  {selectedTask.instructions}
                </p>
              </div>
            )}

            {/* Progress Update History */}
            {selectedTask.progressUpdates && selectedTask.progressUpdates.length > 0 && (
              <div>
                <h5 className="font-bold text-slate-900 dark:text-white text-xs mb-2">
                  Progress Update History ({selectedTask.progressUpdates.length})
                </h5>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border rounded-xl overflow-hidden">
                  {selectedTask.progressUpdates.map((u) => (
                    <div key={u.id} className="p-2.5 text-xs space-y-1">
                      <div className="flex justify-between font-semibold">
                        <span className="text-blue-600 dark:text-cyan-400">{u.progressPercent}% recorded</span>
                        <span className="text-slate-400 text-[11px]">{String(u.createdAt).split("T")[0]}</span>
                      </div>
                      {u.notes && <p className="text-slate-600 dark:text-slate-300 text-[11px]">{u.notes}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </DetailDrawer>

      {/* Create / Edit Task Modal */}
      <CreateEditModal
        isOpen={taskModal.isOpen}
        onClose={() => setTaskModal((prev) => ({ ...prev, isOpen: false }))}
        title={taskModal.isEdit ? "Edit Task" : "Create New Task"}
        subtitle="Define task parameters, assign technical lead, and schedule deadlines"
        submitLabel={taskModal.isEdit ? "Update Task" : "Assign Task"}
        submitting={submittingTask}
        onSubmit={handleSaveTask}
      >
        <div className="space-y-4">
          <FormField label="Task Title" required>
            <input
              type="text"
              value={taskModal.taskName}
              onChange={(e) =>
                setTaskModal((prev) => ({ ...prev, taskName: e.target.value }))
              }
              placeholder="e.g. Reinforcement Rebar Tying & Formwork Inspection"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Project" required>
              <select
                value={taskModal.projectId}
                onChange={(e) =>
                  setTaskModal((prev) => ({ ...prev, projectId: e.target.value }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
              >
                <option value="">Select Project</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.projectName}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Assigned Site Engineer">
              <select
                value={taskModal.assignedToId}
                onChange={(e) =>
                  setTaskModal((prev) => ({ ...prev, assignedToId: e.target.value }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <FormField label="Start Date">
              <input
                type="date"
                value={taskModal.startDate}
                onChange={(e) =>
                  setTaskModal((prev) => ({ ...prev, startDate: e.target.value }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </FormField>

            <FormField label="Due Date">
              <input
                type="date"
                value={taskModal.dueDate}
                onChange={(e) =>
                  setTaskModal((prev) => ({ ...prev, dueDate: e.target.value }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </FormField>

            <FormField label="Priority">
              <select
                value={taskModal.priority}
                onChange={(e) =>
                  setTaskModal((prev) => ({ ...prev, priority: e.target.value }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </select>
            </FormField>
          </div>

          <FormField label="Task Description">
            <textarea
              rows={2}
              value={taskModal.description}
              onChange={(e) =>
                setTaskModal((prev) => ({ ...prev, description: e.target.value }))
              }
              placeholder="Provide context and technical scope of this task..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>

          <FormField label="Instructions for Site Engineer">
            <textarea
              rows={2}
              value={taskModal.instructions}
              onChange={(e) =>
                setTaskModal((prev) => ({ ...prev, instructions: e.target.value }))
              }
              placeholder="Specific execution guidelines, safety observations, or checklist criteria..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>
        </div>
      </CreateEditModal>

      {/* Reassign Task Modal */}
      <CreateEditModal
        isOpen={reassignModal.isOpen}
        onClose={() => setReassignModal({ isOpen: false, task: null, newAssigneeId: "", reason: "" })}
        title="Reassign Task"
        subtitle={`Reassign "${reassignModal.task?.taskName}" to another Site Engineer`}
        submitLabel="Confirm Reassignment"
        submitting={submittingReassign}
        onSubmit={handleReassignSubmit}
      >
        <div className="space-y-4">
          <FormField label="New Site Engineer" required>
            <select
              value={reassignModal.newAssigneeId}
              onChange={(e) =>
                setReassignModal((prev) => ({ ...prev, newAssigneeId: e.target.value }))
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
            >
              <option value="">Select Site Engineer</option>
              {assignees.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.fullName} ({a.email})
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Reason for Reassignment">
            <textarea
              rows={3}
              value={reassignModal.reason}
              onChange={(e) =>
                setReassignModal((prev) => ({ ...prev, reason: e.target.value }))
              }
              placeholder="Explain why this task is being reassigned..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>
        </div>
      </CreateEditModal>

      {/* Review Task Modal (Approve / Request Revision / Cancel) */}
      <CreateEditModal
        isOpen={reviewModal.isOpen}
        onClose={() => setReviewModal({ isOpen: false, task: null, decision: "APPROVE", notes: "" })}
        title="Review Task Progress"
        subtitle={`Reviewing execution submission for "${reviewModal.task?.taskName}"`}
        submitLabel="Submit Decision"
        submitting={submittingReview}
        onSubmit={handleReviewSubmit}
      >
        <div className="space-y-4">
          <FormField label="Review Decision" required>
            <select
              value={reviewModal.decision}
              onChange={(e) =>
                setReviewModal((prev) => ({ ...prev, decision: e.target.value }))
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
            >
              <option value="APPROVE">Approve Completion (100% Verified)</option>
              <option value="REQUEST_REVISION">Request Revision / Rectification</option>
              <option value="CANCEL">Cancel Task</option>
            </select>
          </FormField>

          <FormField label="Review Comments & Instructions">
            <textarea
              rows={4}
              value={reviewModal.notes}
              onChange={(e) =>
                setReviewModal((prev) => ({ ...prev, notes: e.target.value }))
              }
              placeholder="Provide comments, feedback, or instructions for the Site Engineer..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>
        </div>
      </CreateEditModal>
    </div>
  );
}
