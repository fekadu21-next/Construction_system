import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  HardHat,
  ListChecks,
  CheckCircle2,
  AlertTriangle,
  Package,
  FileText,
  Clock,
  Eye,
  Edit2,
  Send,
  Calendar,
  ClipboardList,
  AlertCircle,
  ExternalLink,
} from "lucide-react";
import {
  DataTable,
  StatusBadge,
  StatisticsCard,
  PageHeader,
  CreateEditModal,
  DetailDrawer,
  FormField,
} from "../../components/common/index.js";
import { siteEngineerService } from "../../services/site-engineer/siteEngineerService.js";

export default function SEDashboardPage() {
  const navigate = useNavigate();

  // Primary Data
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Update Task Modal
  const [updateTaskModal, setUpdateTaskModal] = useState({
    isOpen: false,
    task: null,
    progressPercent: 0,
    status: "IN_PROGRESS",
    notes: "",
    issues: "",
  });
  const [submittingTaskUpdate, setSubmittingTaskUpdate] = useState(false);

  // Detail Drawers
  const [selectedTask, setSelectedTask] = useState(null);
  const [selectedActivity, setSelectedActivity] = useState(null);
  const [selectedReport, setSelectedReport] = useState(null);
  const [selectedRequest, setSelectedRequest] = useState(null);

  // Feedback Notification Banner
  const [feedback, setFeedback] = useState(null);

  const showFeedback = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  const fetchDashboardData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await siteEngineerService.getDashboardOverview();
      if (res && res.success) {
        setData(res.data);
      } else {
        setError(res?.error || "Failed to load site engineer dashboard data.");
      }
    } catch {
      setError("Failed to communicate with site operations service.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  // Statistics (Part 3.B)
  const metrics = useMemo(() => {
    const s = data?.summaryMetrics || {};
    const tasks = data?.allTasks || data?.activeTasks || [];
    const activeCount = s.activeTasksCount ?? tasks.filter((t) => t.status === "IN_PROGRESS" || t.status === "PENDING").length;
    const completedCount = s.completedTasksCount ?? tasks.filter((t) => t.status === "COMPLETED").length;
    const overdueCount = s.overdueTasksCount ?? tasks.filter((t) => t.dueDate && new Date(t.dueDate) < new Date() && t.status !== "COMPLETED").length;
    const pendingMatCount = s.pendingRequestsCount ?? (data?.materialRequests || []).filter((r) => r.status === "PENDING").length;
    const repCount = s.submittedReportsCount ?? (data?.reports || []).length;

    return {
      assignedProjects: s.assignedProjectsCount ?? (data?.assignedProjects || []).length,
      activeTasks: activeCount,
      completedTasks: completedCount,
      overdueTasks: overdueCount,
      pendingRequests: pendingMatCount,
      submittedReports: repCount,
    };
  }, [data]);

  // Handle Task Progress Update Submit
  const handleSaveTaskProgress = async () => {
    const { task, progressPercent, status, notes, issues } = updateTaskModal;
    if (!task) return;

    const pct = parseInt(progressPercent, 10);
    if (isNaN(pct) || pct < 0 || pct > 100) {
      showFeedback("error", "Progress percentage must be between 0 and 100.");
      return;
    }

    setSubmittingTaskUpdate(true);
    try {
      const res = await siteEngineerService.updateTaskProgress(task.id, {
        progressPercent: pct,
        status: pct === 100 && status === "IN_PROGRESS" ? "UNDER_REVIEW" : status,
        notes: notes.trim() || undefined,
        issues: issues.trim() || undefined,
      });

      if (res && res.success) {
        showFeedback("success", "Task progress updated successfully.");
        setUpdateTaskModal({
          isOpen: false,
          task: null,
          progressPercent: 0,
          status: "IN_PROGRESS",
          notes: "",
          issues: "",
        });
        await fetchDashboardData();
      } else {
        showFeedback("error", res?.error || "Failed to update task progress.");
      }
    } catch {
      showFeedback("error", "An error occurred while updating task.");
    } finally {
      setSubmittingTaskUpdate(false);
    }
  };

  // Submit Task For Review
  const handleSubmitTaskForReview = async (task) => {
    try {
      const res = await siteEngineerService.updateTaskProgress(task.id, {
        progressPercent: task.progressPercent || 100,
        status: "UNDER_REVIEW",
        notes: "Work completed at site and submitted for Project Manager review.",
      });

      if (res && res.success) {
        showFeedback("success", "Task submitted to Project Manager for formal sign-off.");
        await fetchDashboardData();
      } else {
        showFeedback("error", res?.error || "Failed to submit task for review.");
      }
    } catch {
      showFeedback("error", "An error occurred while submitting task.");
    }
  };

  // 1. My Active Tasks Columns
  const taskColumns = [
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
      key: "taskName",
      label: "Task Name",
      sortable: true,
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
      key: "priority",
      label: "Priority",
      sortable: true,
      render: (row) => <StatusBadge status={row.priority} size="sm" />,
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
              setUpdateTaskModal({
                isOpen: true,
                task: row,
                progressPercent: row.progressPercent || 0,
                status: row.status || "IN_PROGRESS",
                notes: row.completionNotes || "",
                issues: row.issues || "",
              })
            }
            className="px-2 py-1 rounded-lg text-xs font-semibold text-blue-600 dark:text-cyan-400 border border-blue-200 dark:border-blue-900/60 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
          >
            Update Progress
          </button>
          {row.status === "IN_PROGRESS" && (
            <button
              onClick={() => handleSubmitTaskForReview(row)}
              className="px-2 py-1 rounded-lg text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-colors"
              title="Submit for PM Review"
            >
              Submit
            </button>
          )}
        </div>
      ),
    },
  ];

  // 2. Upcoming Milestones Columns
  const milestoneColumns = [
    {
      key: "milestoneName",
      label: "Milestone Name",
      sortable: true,
      render: (row) => (
        <div className="font-bold text-slate-900 dark:text-white">
          {row.milestoneName || row.title}
        </div>
      ),
    },
    {
      key: "project",
      label: "Project",
      render: (row) => (
        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
          {row.project?.projectName || row.projectName || "Construction Project"}
        </span>
      ),
    },
    {
      key: "targetDate",
      label: "Target Date",
      sortable: true,
      sortKey: "dueDate",
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {row.dueDate ? String(row.dueDate).split("T")[0] : "—"}
        </span>
      ),
    },
    {
      key: "status",
      label: "Completion Status",
      sortable: true,
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => (
        <button
          onClick={() => navigate(`/site-engineer/tasks?milestoneId=${row.id}`)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-blue-600 dark:text-cyan-400 border border-blue-200 dark:border-blue-900/60 hover:bg-blue-50 transition-colors"
        >
          <span>View Tasks</span>
          <ExternalLink className="w-3 h-3" />
        </button>
      ),
    },
  ];

  // 3. Recent Daily Site Activities Columns
  const activityColumns = [
    {
      key: "code",
      label: "Activity ID",
      render: (row) => (
        <span className="font-mono text-xs font-bold text-blue-600 dark:text-cyan-400">
          {row.id ? row.id.substring(0, 8).toUpperCase() : "ACT-01"}
        </span>
      ),
    },
    {
      key: "activityName",
      label: "Activity Name",
      render: (row) => (
        <div>
          <div className="font-bold text-slate-900 dark:text-white">
            {row.task?.taskName || row.activityDescription?.substring(0, 30) || "Site Activity"}
          </div>
          <div className="text-[11px] text-slate-500 truncate max-w-xs">
            {row.workCompleted}
          </div>
        </div>
      ),
    },
    {
      key: "project",
      label: "Project",
      render: (row) => (
        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
          {row.project?.projectName || "Construction Project"}
        </span>
      ),
    },
    {
      key: "date",
      label: "Activity Date",
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {row.activityDate ? String(row.activityDate).split("T")[0] : "—"}
        </span>
      ),
    },
    {
      key: "status",
      label: "Review Status",
      render: (row) => <StatusBadge status={row.status || "SUBMITTED"} />,
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => (
        <button
          onClick={() => setSelectedActivity(row)}
          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title="Inspect Activity Log"
        >
          <Eye className="w-3.5 h-3.5" />
        </button>
      ),
    },
  ];

  // 4. Material Requests Columns
  const materialColumns = [
    {
      key: "requestNumber",
      label: "Request ID",
      render: (row) => (
        <span className="font-mono text-xs font-bold text-blue-600 dark:text-cyan-400">
          {row.requestNumber || (row.id ? row.id.substring(0, 8).toUpperCase() : "—")}
        </span>
      ),
    },
    {
      key: "material",
      label: "Material",
      render: (row) => (
        <span className="font-bold text-slate-900 dark:text-white truncate max-w-xs block">
          {row.items?.[0]?.itemName || row.requestedMaterials || "Materials"}
        </span>
      ),
    },
    {
      key: "project",
      label: "Project",
      render: (row) => (
        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
          {row.project?.projectName || "Construction Project"}
        </span>
      ),
    },
    {
      key: "quantity",
      label: "Quantity",
      render: (row) => {
        const it = row.items?.[0];
        return (
          <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
            {it ? `${it.quantity} ${it.unit || "PCS"}` : "1 Batch"}
          </span>
        );
      },
    },
    {
      key: "submissionDate",
      label: "Submission Date",
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {row.createdAt ? String(row.createdAt).split("T")[0] : "—"}
        </span>
      ),
    },
    {
      key: "status",
      label: "Approval Status",
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => (
        <button
          onClick={() => setSelectedRequest(row)}
          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title="Inspect Requisition"
        >
          <Eye className="w-3.5 h-3.5" />
        </button>
      ),
    },
  ];

  // 5. Recent Progress Reports Columns
  const reportColumns = [
    {
      key: "id",
      label: "Report ID",
      render: (row) => (
        <span className="font-mono text-xs font-bold text-blue-600 dark:text-cyan-400">
          {row.id ? row.id.substring(0, 8).toUpperCase() : "—"}
        </span>
      ),
    },
    {
      key: "project",
      label: "Project",
      render: (row) => (
        <div>
          <div className="font-bold text-slate-900 dark:text-white">
            {row.project?.projectName || "Construction Project"}
          </div>
          <div className="text-[11px] text-slate-500 truncate max-w-xs">
            {row.reportTitle}
          </div>
        </div>
      ),
    },
    {
      key: "submissionDate",
      label: "Submission Date",
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {row.createdAt ? String(row.createdAt).split("T")[0] : "—"}
        </span>
      ),
    },
    {
      key: "status",
      label: "Review Status",
      render: (row) => <StatusBadge status={row.reviewStatus} />,
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => (
        <button
          onClick={() => setSelectedReport(row)}
          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title="View Report"
        >
          <Eye className="w-3.5 h-3.5" />
        </button>
      ),
    },
  ];

  // 6. Site Alerts Data & Columns
  const siteAlerts = useMemo(() => {
    const list = [];
    (data?.allTasks || []).forEach((t) => {
      if (t.dueDate && new Date(t.dueDate) < new Date() && t.status !== "COMPLETED") {
        list.push({
          id: `alert-task-${t.id}`,
          title: `Overdue Task: "${t.taskName}"`,
          type: "OVERDUE",
          project: t.project?.projectName,
          dueDate: String(t.dueDate).split("T")[0],
          severity: "HIGH",
        });
      }
    });

    (data?.materialRequests || []).forEach((r) => {
      if (r.status === "CHANGES_REQUESTED" || r.status === "REJECTED") {
        list.push({
          id: `alert-mat-${r.id}`,
          title: `Material Request ${r.status === "REJECTED" ? "Rejected" : "Requires Modification"}: #${r.requestNumber}`,
          type: r.status,
          project: r.project?.projectName,
          dueDate: r.reviewNotes || "See feedback notes",
          severity: "MEDIUM",
        });
      }
    });

    return list;
  }, [data]);

  const alertColumns = [
    {
      key: "title",
      label: "Alert / Notification",
      render: (row) => (
        <span className="font-bold text-slate-900 dark:text-white">
          {row.title}
        </span>
      ),
    },
    {
      key: "project",
      label: "Project",
      render: (row) => (
        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
          {row.project || "—"}
        </span>
      ),
    },
    {
      key: "type",
      label: "Type",
      render: (row) => <StatusBadge status={row.type} size="sm" />,
    },
    {
      key: "info",
      label: "Details / Due Date",
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {row.dueDate}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Page Header */}
      <PageHeader
        title="Site Operations Overview"
        subtitle="Manage daily construction tasks, field progress logs, and requisitions under your engineering supervision"
        badge={
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-cyan-400 border border-blue-200 dark:border-blue-900/60 font-bold">
            Site Engineer Cockpit
          </span>
        }
        actions={
          <button
            onClick={fetchDashboardData}
            disabled={loading}
            className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 transition-colors shadow-xs"
          >
            Refresh Operations
          </button>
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

      {/* Top 6 Statistics Cards (Part 3.B) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <StatisticsCard
          title="Assigned Projects"
          value={metrics.assignedProjects}
          subtitle="Active project sites"
          icon={HardHat}
          color="blue"
          onClick={() => navigate("/site-engineer/projects")}
        />
        <StatisticsCard
          title="Active Tasks"
          value={metrics.activeTasks}
          subtitle="Work in progress"
          icon={ListChecks}
          color="blue"
          onClick={() => navigate("/site-engineer/tasks")}
        />
        <StatisticsCard
          title="Completed Tasks"
          value={metrics.completedTasks}
          subtitle="Handed over tasks"
          icon={CheckCircle2}
          color="emerald"
          onClick={() => navigate("/site-engineer/tasks")}
        />
        <StatisticsCard
          title="Overdue Tasks"
          value={metrics.overdueTasks}
          subtitle="Requires attention"
          icon={AlertTriangle}
          color={metrics.overdueTasks > 0 ? "rose" : "slate"}
          onClick={() => navigate("/site-engineer/tasks")}
        />
        <StatisticsCard
          title="Material Requests"
          value={metrics.pendingRequests}
          subtitle="Awaiting PM signoff"
          icon={Package}
          color="amber"
          onClick={() => navigate("/site-engineer/material-requests")}
        />
        <StatisticsCard
          title="Submitted Reports"
          value={metrics.submittedReports}
          subtitle="Field reports filed"
          icon={FileText}
          color="purple"
          onClick={() => navigate("/site-engineer/progress-reports")}
        />
      </div>

      {/* 1. My Active Tasks Table */}
      <DataTable
        title="My Active Tasks"
        subtitle="Construction tasks currently assigned to you for field execution"
        columns={taskColumns}
        data={data?.activeTasks || data?.allTasks?.filter((t) => t.status !== "COMPLETED") || []}
        loading={loading}
        error={error}
        onRetry={fetchDashboardData}
        searchPlaceholder="Search active tasks..."
        searchFields={["taskName", "wbsCode", "project.projectName"]}
      />

      {/* 2. Upcoming Milestones Table */}
      <DataTable
        title="Upcoming Milestones"
        subtitle="Critical schedule targets on your assigned construction sites"
        columns={milestoneColumns}
        data={data?.upcomingMilestones || []}
        loading={loading}
        searchPlaceholder="Search upcoming milestones..."
        searchFields={["milestoneName", "title"]}
      />

      {/* 3. Recent Daily Site Activities Table */}
      <DataTable
        title="Recent Daily Site Activities"
        subtitle="Daily site activity records filed from the field"
        columns={activityColumns}
        data={data?.recentActivities || []}
        loading={loading}
        searchPlaceholder="Search site activities..."
        searchFields={["workCompleted", "task.taskName"]}
        actions={
          <button
            onClick={() => navigate("/site-engineer/activities")}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-blue-600 dark:text-cyan-400 hover:bg-blue-50 transition-colors"
          >
            <span>Record Daily Activity</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        }
      />

      {/* 4. Material Requests Table */}
      <DataTable
        title="Material Requests Status"
        subtitle="Status of requisitions submitted to Project Manager for site delivery"
        columns={materialColumns}
        data={data?.materialRequests || []}
        loading={loading}
        searchPlaceholder="Search material requests..."
        searchFields={["requestNumber", "requestedMaterials"]}
        actions={
          <button
            onClick={() => navigate("/site-engineer/material-requests")}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-blue-600 dark:text-cyan-400 hover:bg-blue-50 transition-colors"
          >
            <span>New Requisition</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        }
      />

      {/* 5. Recent Progress Reports Table */}
      <DataTable
        title="Recent Progress Reports"
        subtitle="Field progress reports submitted to the Project Manager"
        columns={reportColumns}
        data={data?.reports || []}
        loading={loading}
        searchPlaceholder="Search progress reports..."
        searchFields={["reportTitle", "project.projectName"]}
        actions={
          <button
            onClick={() => navigate("/site-engineer/progress-reports")}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-blue-600 dark:text-cyan-400 hover:bg-blue-50 transition-colors"
          >
            <span>Prepare Report</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        }
      />

      {/* 6. Site Alerts Table */}
      <DataTable
        title="Site Alerts & PM Feedback"
        subtitle="Critical items requiring your attention: overdue tasks, PM request feedback, and material shortages"
        columns={alertColumns}
        data={siteAlerts}
        loading={loading}
        emptyTitle="No active alerts"
        emptyDescription="All tasks are on schedule and no material issues are flagged."
      />

      {/* Update Task Progress Modal */}
      <CreateEditModal
        isOpen={updateTaskModal.isOpen}
        onClose={() => setUpdateTaskModal((prev) => ({ ...prev, isOpen: false }))}
        title="Update Task Progress"
        subtitle={`Updating "${updateTaskModal.task?.taskName}"`}
        submitLabel="Save Progress"
        submitting={submittingTaskUpdate}
        onSubmit={handleSaveTaskProgress}
      >
        <div className="space-y-4">
          <FormField label="Current Progress Percentage (%)" required>
            <div className="space-y-1.5">
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={updateTaskModal.progressPercent}
                  onChange={(e) =>
                    setUpdateTaskModal((prev) => ({
                      ...prev,
                      progressPercent: parseInt(e.target.value, 10),
                    }))
                  }
                  className="flex-1 accent-blue-600"
                />
                <span className="font-mono text-sm font-black text-blue-600 dark:text-cyan-400 w-12 text-right">
                  {updateTaskModal.progressPercent}%
                </span>
              </div>
            </div>
          </FormField>

          <FormField label="Execution Status" required>
            <select
              value={updateTaskModal.status}
              onChange={(e) =>
                setUpdateTaskModal((prev) => ({ ...prev, status: e.target.value }))
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
            >
              <option value="IN_PROGRESS">IN_PROGRESS</option>
              <option value="UNDER_REVIEW">UNDER_REVIEW (Ready for PM Signoff)</option>
              <option value="BLOCKED">BLOCKED (Encountered Site Blocker)</option>
            </select>
          </FormField>

          <FormField label="Work Completed Description">
            <textarea
              rows={3}
              value={updateTaskModal.notes}
              onChange={(e) =>
                setUpdateTaskModal((prev) => ({ ...prev, notes: e.target.value }))
              }
              placeholder="Detail construction work executed on site..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>

          <FormField label="Site Issues or Delays (If Any)">
            <textarea
              rows={2}
              value={updateTaskModal.issues}
              onChange={(e) =>
                setUpdateTaskModal((prev) => ({ ...prev, issues: e.target.value }))
              }
              placeholder="Note any engineering bottlenecks, material delays, or weather disruptions..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>
        </div>
      </CreateEditModal>

      {/* Task Details Drawer */}
      <DetailDrawer
        isOpen={Boolean(selectedTask)}
        onClose={() => setSelectedTask(null)}
        title={selectedTask?.taskName || "Task Details"}
        subtitle={`WBS Code: ${selectedTask?.wbsCode || selectedTask?.id?.substring(0, 8)}`}
        badge={<StatusBadge status={selectedTask?.status} />}
        actions={
          <button
            onClick={() => {
              const t = selectedTask;
              setSelectedTask(null);
              setUpdateTaskModal({
                isOpen: true,
                task: t,
                progressPercent: t.progressPercent || 0,
                status: t.status || "IN_PROGRESS",
                notes: t.completionNotes || "",
                issues: t.issues || "",
              });
            }}
            className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-colors"
          >
            Update Progress
          </button>
        }
      >
        {selectedTask && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
              <div>
                <span className="text-[11px] text-slate-400 block">Project</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {selectedTask.project?.projectName || "—"}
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
                <span className="font-mono font-bold text-blue-600 dark:text-cyan-400">
                  {selectedTask.progressPercent ?? 0}%
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Priority</span>
                <StatusBadge status={selectedTask.priority} size="sm" />
              </div>
            </div>

            {selectedTask.instructions && (
              <div className="p-3 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/40">
                <h5 className="font-bold text-blue-900 dark:text-blue-300 text-xs mb-1">
                  PM Instructions
                </h5>
                <p className="text-blue-800 dark:text-blue-300 text-xs">
                  {selectedTask.instructions}
                </p>
              </div>
            )}
          </div>
        )}
      </DetailDrawer>
    </div>
  );
}
