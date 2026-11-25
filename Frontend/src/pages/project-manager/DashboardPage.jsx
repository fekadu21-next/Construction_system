import React, { useState, useEffect, useMemo } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  Building2,
  Calendar,
  AlertTriangle,
  Clock,
  Package,
  FileText,
  DollarSign,
  Eye,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ExternalLink,
  Send,
  CheckSquare,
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

export default function PMDashboardPage() {
  const navigate = useNavigate();

  // Data State
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Interaction States
  const [selectedProject, setSelectedProject] = useState(null);
  const [selectedReport, setSelectedReport] = useState(null);
  const [selectedMaterialRequest, setSelectedMaterialRequest] = useState(null);

  // Review / Decision Modal States
  const [reviewRequestModal, setReviewRequestModal] = useState({
    isOpen: false,
    request: null,
    decision: "APPROVE", // "APPROVE" | "PARTIAL_APPROVE" | "REJECT" | "REQUEST_CHANGES" | "PROCUREMENT"
    notes: "",
    approvedQuantity: "",
  });
  const [submittingDecision, setSubmittingDecision] = useState(false);

  const [reviewReportModal, setReviewReportModal] = useState({
    isOpen: false,
    report: null,
    notes: "",
    decision: "REVIEWED", // "REVIEWED" | "FLAGGED"
  });
  const [submittingReportReview, setSubmittingReportReview] = useState(false);

  // Notification Banner
  const [feedback, setFeedback] = useState(null);

  const showFeedback = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await projectManagerService.getDashboardOverview();
      if (res && res.success) {
        setData(res.data);
      } else {
        setError(res?.error || "Unable to fetch project manager dashboard data");
      }
    } catch (err) {
      setError("Failed to communicate with project manager service.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  // Summary Metrics
  const metrics = useMemo(() => {
    const s = data?.summaryMetrics || {};
    return {
      assignedProjects: s.assignedProjects ?? data?.projects?.length ?? 0,
      activeProjects: s.projectsInProgress ?? 0,
      delayedProjects: s.delayedProjects ?? 0,
      pendingApprovals: s.pendingApprovals ?? 0,
    };
  }, [data]);

  // Projects list
  const projectsList = useMemo(() => data?.projects || [], [data]);

  // Upcoming Milestones
  const upcomingMilestonesList = useMemo(() => data?.upcomingMilestones || [], [data]);

  // Recent Progress Reports
  const recentReportsList = useMemo(() => data?.recentProgressReports || [], [data]);

  // Pending Material Requests
  const pendingRequestsList = useMemo(() => data?.pendingMaterialRequests || [], [data]);

  // Budget Summary
  const budgetSummaryList = useMemo(() => {
    const comparisons = data?.budgetOverview?.projectComparisons;
    if (comparisons && comparisons.length > 0) return comparisons;

    return (data?.projects || []).map((p) => {
      const planned = Number(p.plannedBudget || p.budget || 0);
      const spent = Number(p.actualExpenditure || 0);
      const remaining = Math.max(0, planned - spent);
      const util = planned > 0 ? parseFloat(((spent / planned) * 100).toFixed(1)) : 0;
      return {
        id: p.id,
        code: p.projectCode || p.code,
        name: p.projectName || p.name,
        plannedBudget: planned,
        actualExpenditure: spent,
        remaining,
        utilization: util,
        status: util > 100 ? "OVER_BUDGET" : util > 85 ? "NEEDS_ATTENTION" : "HEALTHY",
      };
    });
  }, [data]);

  // Handle Material Request Decision Submit
  const handleMaterialRequestDecision = async () => {
    const { request, decision, notes, approvedQuantity } = reviewRequestModal;
    if (!request) return;

    setSubmittingDecision(true);
    try {
      let res;
      if (decision === "APPROVE") {
        res = await projectManagerService.approveMaterialRequest(request.id, notes);
      } else if (decision === "PARTIAL_APPROVE") {
        const qty = parseFloat(approvedQuantity);
        if (isNaN(qty) || qty <= 0) {
          showFeedback("error", "Please provide a valid partial quantity greater than zero.");
          setSubmittingDecision(false);
          return;
        }
        res = await projectManagerService.partiallyApproveMaterialRequest(request.id, {
          approvedItems: request.items?.map((it) => ({
            id: it.id,
            approvedQuantity: Math.min(qty, Number(it.quantity || 1)),
          })),
          notes,
        });
      } else if (decision === "REQUEST_CHANGES") {
        res = await projectManagerService.requestChangesMaterialRequest(request.id, notes);
      } else {
        res = await projectManagerService.rejectMaterialRequest(request.id, notes);
      }

      if (res && res.success) {
        showFeedback("success", res.message || "Material request decision processed.");
        setReviewRequestModal({ isOpen: false, request: null, decision: "APPROVE", notes: "", approvedQuantity: "" });
        await fetchDashboardData();
      } else {
        showFeedback("error", res?.error || "Failed to process decision.");
      }
    } catch {
      showFeedback("error", "An error occurred while saving decision.");
    } finally {
      setSubmittingDecision(false);
    }
  };

  // Handle Progress Report Review Submit
  const handleProgressReportReview = async () => {
    const { report, decision, notes } = reviewReportModal;
    if (!report) return;

    setSubmittingReportReview(true);
    try {
      const res = await projectManagerService.reviewProgressReport(
        report.id,
        notes || (decision === "FLAGGED" ? "Flagged for revision" : "Acknowledged by Project Manager"),
        decision
      );

      if (res && res.success) {
        showFeedback("success", res.message || "Progress report review saved.");
        setReviewReportModal({ isOpen: false, report: null, notes: "", decision: "REVIEWED" });
        await fetchDashboardData();
      } else {
        showFeedback("error", res?.error || "Failed to review report.");
      }
    } catch {
      showFeedback("error", "An error occurred while reviewing report.");
    } finally {
      setSubmittingReportReview(false);
    }
  };

  // Table Column Definitions
  // 1. My Assigned Projects
  const projectColumns = [
    {
      key: "code",
      label: "Project ID",
      sortable: true,
      sortKey: "projectCode",
      render: (row) => (
        <span className="font-mono text-xs font-bold text-blue-600 dark:text-cyan-400">
          {row.projectCode || row.code || "—"}
        </span>
      ),
    },
    {
      key: "name",
      label: "Project Name",
      sortable: true,
      sortKey: "projectName",
      render: (row) => (
        <div>
          <div className="font-bold text-slate-900 dark:text-white truncate max-w-xs">
            {row.projectName || row.name}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {row.location || "Location not specified"}
          </div>
        </div>
      ),
    },
    {
      key: "siteEngineer",
      label: "Site Engineer",
      render: (row) => (
        <div className="text-xs">
          <div className="font-semibold text-slate-800 dark:text-slate-200">
            {row.siteEngineer?.fullName || "Unassigned"}
          </div>
          {row.siteEngineer?.phone && (
            <div className="text-[11px] text-slate-400">{row.siteEngineer.phone}</div>
          )}
        </div>
      ),
    },
    {
      key: "startDate",
      label: "Start Date",
      sortable: true,
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-300">
          {row.startDate || "—"}
        </span>
      ),
    },
    {
      key: "endDate",
      label: "Expected Completion",
      sortable: true,
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-300">
          {row.expectedEndDate || row.endDate || "—"}
        </span>
      ),
    },
    {
      key: "status",
      label: "Project Status",
      sortable: true,
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "progress",
      label: "Overall Progress",
      sortable: true,
      sortKey: "completionPercent",
      render: (row) => {
        const pct = row.completionPercent ?? row.completionPercentage ?? 0;
        return (
          <div className="w-28 space-y-1">
            <div className="flex justify-between text-[11px] font-bold text-slate-700 dark:text-slate-300">
              <span>{pct}%</span>
            </div>
            <div className="h-1.5 w-full bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  pct >= 100
                    ? "bg-emerald-500"
                    : pct >= 50
                    ? "bg-blue-600"
                    : "bg-amber-500"
                }`}
                style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
              />
            </div>
          </div>
        );
      },
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => (
        <div className="flex items-center justify-end gap-1.5">
          <button
            onClick={() => setSelectedProject(row)}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="View Details"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => navigate(`/project-manager/schedule?projectId=${row.id}`)}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-blue-600 dark:text-cyan-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors"
            title="View Project Schedule"
          >
            <Calendar className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
  ];

  // 2. Upcoming Milestones
  const milestoneColumns = [
    {
      key: "name",
      label: "Milestone Name",
      sortable: true,
      sortKey: "milestoneName",
      render: (row) => (
        <div>
          <div className="font-bold text-slate-900 dark:text-white">
            {row.milestoneName || row.name}
          </div>
          {row.assignedEngineer && (
            <div className="text-[11px] text-slate-400">
              Assigned: {row.assignedEngineer}
            </div>
          )}
        </div>
      ),
    },
    {
      key: "project",
      label: "Project",
      sortable: true,
      sortKey: "projectName",
      render: (row) => (
        <span className="font-semibold text-slate-800 dark:text-slate-200">
          {row.projectName || row.project?.projectName || "—"}
        </span>
      ),
    },
    {
      key: "targetDate",
      label: "Target Date",
      sortable: true,
      sortKey: "dueDate",
      render: (row) => (
        <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
          {row.dueDate || "—"}
        </span>
      ),
    },
    {
      key: "status",
      label: "Current Status",
      sortable: true,
      render: (row) => <StatusBadge status={row.status || row.completionStatus} />,
    },
    {
      key: "progress",
      label: "Progress",
      render: (row) => (
        <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
          {row.progressPercent ?? 0}%
        </span>
      ),
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => (
        <button
          onClick={() => navigate(`/project-manager/schedule?projectId=${row.projectId}`)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-blue-600 dark:text-cyan-400 border border-blue-200 dark:border-blue-900/60 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
        >
          <span>View in Schedule</span>
          <ExternalLink className="w-3 h-3" />
        </button>
      ),
    },
  ];

  // 3. Recent Progress Reports
  const reportColumns = [
    {
      key: "reportId",
      label: "Report ID",
      render: (row) => (
        <span className="font-mono text-xs font-bold text-slate-700 dark:text-slate-300">
          {row.id ? row.id.substring(0, 8).toUpperCase() : "—"}
        </span>
      ),
    },
    {
      key: "project",
      label: "Project",
      sortable: true,
      sortKey: "projectName",
      render: (row) => (
        <div>
          <div className="font-bold text-slate-900 dark:text-white">
            {row.projectName || row.project?.projectName || "—"}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-xs">
            {row.reportTitle}
          </div>
        </div>
      ),
    },
    {
      key: "submittedBy",
      label: "Submitted By",
      render: (row) => (
        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
          {row.siteEngineer || "Site Engineer"}
        </span>
      ),
    },
    {
      key: "reportedProgress",
      label: "Reported Progress",
      render: (row) => (
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          {row.reportedProgress || "Recorded"}
        </span>
      ),
    },
    {
      key: "status",
      label: "Report Status",
      sortable: true,
      render: (row) => <StatusBadge status={row.status || row.reviewStatus} />,
    },
    {
      key: "submissionDate",
      label: "Submission Date",
      sortable: true,
      render: (row) => (
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {row.submissionDate || "—"}
        </span>
      ),
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => (
        <div className="flex items-center justify-end gap-1.5">
          <button
            onClick={() => setSelectedReport(row)}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="View Full Report"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          {row.status === "PENDING_REVIEW" && (
            <button
              onClick={() =>
                setReviewReportModal({
                  isOpen: true,
                  report: row,
                  notes: "",
                  decision: "REVIEWED",
                })
              }
              className="px-2.5 py-1 rounded-lg text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-colors"
            >
              Review
            </button>
          )}
        </div>
      ),
    },
  ];

  // 4. Pending Material Requests
  const materialRequestColumns = [
    {
      key: "requestNumber",
      label: "Request ID",
      sortable: true,
      render: (row) => (
        <span className="font-mono text-xs font-bold text-blue-600 dark:text-cyan-400">
          {row.requestNumber || (row.id ? row.id.substring(0, 8).toUpperCase() : "—")}
        </span>
      ),
    },
    {
      key: "project",
      label: "Project",
      sortable: true,
      sortKey: "projectName",
      render: (row) => (
        <span className="font-semibold text-slate-900 dark:text-white">
          {row.projectName || row.project?.projectName || "—"}
        </span>
      ),
    },
    {
      key: "requestedBy",
      label: "Requested By",
      render: (row) => (
        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
          {row.siteEngineer || row.requestedBy?.fullName || "Site Engineer"}
        </span>
      ),
    },
    {
      key: "material",
      label: "Material",
      render: (row) => (
        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate max-w-xs block">
          {row.requestedMaterials || "Materials"}
        </span>
      ),
    },
    {
      key: "quantity",
      label: "Quantity",
      render: (row) => {
        const firstItem = row.items?.[0] || row.quantityDetails?.[0];
        if (!firstItem) return <span className="text-xs text-slate-400">—</span>;
        const extraCount = (row.items?.length || row.quantityDetails?.length || 1) - 1;
        return (
          <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
            {firstItem.quantity} {firstItem.unit || "Units"}{" "}
            {extraCount > 0 && <span className="text-slate-400 font-normal">+{extraCount} more</span>}
          </span>
        );
      },
    },
    {
      key: "requiredDate",
      label: "Required Date",
      sortable: true,
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {row.requiredByDate || row.requiredDate || "—"}
        </span>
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
        <div className="flex items-center justify-end gap-1.5">
          <button
            onClick={() => setSelectedMaterialRequest(row)}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="View Details"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          {row.status === "PENDING" && (
            <>
              <button
                onClick={() =>
                  setReviewRequestModal({
                    isOpen: true,
                    request: row,
                    decision: "APPROVE",
                    notes: "",
                    approvedQuantity: row.items?.[0]?.quantity?.toString() || "",
                  })
                }
                className="px-2.5 py-1 rounded-lg text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-colors"
              >
                Approve
              </button>
              <button
                onClick={() =>
                  setReviewRequestModal({
                    isOpen: true,
                    request: row,
                    decision: "REJECT",
                    notes: "",
                    approvedQuantity: "",
                  })
                }
                className="px-2 py-1 rounded-lg text-xs font-semibold text-rose-600 border border-rose-200 dark:border-rose-900/60 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
              >
                Reject
              </button>
            </>
          )}
        </div>
      ),
    },
  ];

  // 5. Budget Summary
  const budgetColumns = [
    {
      key: "project",
      label: "Project",
      sortable: true,
      sortKey: "name",
      render: (row) => (
        <div>
          <div className="font-bold text-slate-900 dark:text-white">
            {row.name}
          </div>
          <div className="font-mono text-[11px] text-slate-400">
            {row.code}
          </div>
        </div>
      ),
    },
    {
      key: "allocatedBudget",
      label: "Allocated Budget",
      sortable: true,
      sortKey: "plannedBudget",
      align: "right",
      render: (row) => (
        <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
          ETB {Number(row.plannedBudget || 0).toLocaleString()}
        </span>
      ),
    },
    {
      key: "actualExpenses",
      label: "Actual Expenses",
      sortable: true,
      sortKey: "actualExpenditure",
      align: "right",
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
          ETB {Number(row.actualExpenditure || 0).toLocaleString()}
        </span>
      ),
    },
    {
      key: "remainingBudget",
      label: "Remaining Budget",
      sortable: true,
      sortKey: "remaining",
      align: "right",
      render: (row) => (
        <span
          className={`font-mono text-xs font-bold ${
            row.remaining <= 0
              ? "text-rose-600 dark:text-rose-400"
              : "text-emerald-600 dark:text-emerald-400"
          }`}
        >
          ETB {Number(row.remaining || 0).toLocaleString()}
        </span>
      ),
    },
    {
      key: "utilization",
      label: "Budget Utilization",
      sortable: true,
      sortKey: "utilization",
      render: (row) => {
        const util = row.utilization ?? 0;
        return (
          <div className="w-28 space-y-1">
            <div className="flex justify-between text-[11px] font-bold text-slate-700 dark:text-slate-300">
              <span>{util}%</span>
            </div>
            <div className="h-1.5 w-full bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  util > 100
                    ? "bg-rose-500"
                    : util > 80
                    ? "bg-amber-500"
                    : "bg-blue-600"
                }`}
                style={{ width: `${Math.min(100, Math.max(0, util))}%` }}
              />
            </div>
          </div>
        );
      },
    },
    {
      key: "financialStatus",
      label: "Financial Status",
      render: (row) => {
        const util = row.utilization ?? 0;
        const status = util > 100 ? "OVER_BUDGET" : util > 85 ? "LOW_STOCK" : "HEALTHY";
        return (
          <StatusBadge
            status={status}
            label={util > 100 ? "Over Budget" : util > 85 ? "Near Limit" : "On Track"}
          />
        );
      },
    },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Page Header */}
      <PageHeader
        title="Project Manager Overview"
        subtitle="Manage assigned construction projects, review urgent submissions, and monitor execution performance"
        badge={
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-cyan-400 border border-blue-200 dark:border-blue-900/60 font-bold">
            Management Workspace
          </span>
        }
        actions={
          <button
            onClick={fetchDashboardData}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/80 transition-colors shadow-xs"
          >
            <span>Refresh Overview</span>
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

      {/* Top 4 Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatisticsCard
          title="Total Assigned Projects"
          value={metrics.assignedProjects}
          subtitle="Portfolio projects"
          icon={Building2}
          color="blue"
          onClick={() => navigate("/project-manager/projects")}
        />
        <StatisticsCard
          title="Active Projects"
          value={metrics.activeProjects}
          subtitle="Currently in progress"
          icon={Clock}
          color="emerald"
          onClick={() => navigate("/project-manager/projects")}
        />
        <StatisticsCard
          title="Delayed Projects"
          value={metrics.delayedProjects}
          subtitle="Behind milestone schedule"
          icon={AlertTriangle}
          color={metrics.delayedProjects > 0 ? "rose" : "slate"}
          onClick={() => navigate("/project-manager/schedule")}
        />
        <StatisticsCard
          title="Pending Approvals"
          value={metrics.pendingApprovals}
          subtitle="Awaiting PM review"
          icon={CheckSquare}
          color={metrics.pendingApprovals > 0 ? "amber" : "slate"}
          onClick={() => navigate("/project-manager/material-requests")}
        />
      </div>

      {/* 1. My Assigned Projects Table */}
      <DataTable
        title="My Assigned Projects"
        subtitle="Active construction contracts under your management supervision"
        columns={projectColumns}
        data={projectsList}
        loading={loading}
        error={error}
        onRetry={fetchDashboardData}
        searchPlaceholder="Search projects by name, code, location..."
        searchFields={["projectName", "projectCode", "location"]}
        defaultSortKey="projectCode"
        actions={
          <button
            onClick={() => navigate("/project-manager/projects")}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-blue-600 dark:text-cyan-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors"
          >
            <span>View All Projects</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        }
      />

      {/* 2. Upcoming Milestones Table */}
      <DataTable
        title="Upcoming Milestones"
        subtitle="Critical schedule targets requiring technical oversight"
        columns={milestoneColumns}
        data={upcomingMilestonesList}
        loading={loading}
        searchPlaceholder="Search milestones..."
        searchFields={["milestoneName", "projectName"]}
        defaultSortKey="dueDate"
        actions={
          <button
            onClick={() => navigate("/project-manager/schedule")}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-blue-600 dark:text-cyan-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors"
          >
            <span>Manage Milestones</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        }
      />

      {/* 3. Recent Progress Reports Table */}
      <DataTable
        title="Recent Progress Reports"
        subtitle="Technical construction reports submitted by Site Engineers"
        columns={reportColumns}
        data={recentReportsList}
        loading={loading}
        searchPlaceholder="Search reports by title, project, engineer..."
        searchFields={["reportTitle", "projectName", "siteEngineer"]}
      />

      {/* 4. Pending Material Requests Table */}
      <DataTable
        title="Pending Material Requests"
        subtitle="Resource requisitions submitted from the site requiring PM approval"
        columns={materialRequestColumns}
        data={pendingRequestsList}
        loading={loading}
        searchPlaceholder="Search material requests..."
        searchFields={["requestNumber", "projectName", "requestedMaterials"]}
        actions={
          <button
            onClick={() => navigate("/project-manager/material-requests")}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-blue-600 dark:text-cyan-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors"
          >
            <span>All Requests</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        }
      />

      {/* 5. Budget Summary Table */}
      <DataTable
        title="Budget Summary"
        subtitle="Financial allocation and expense performance across assigned projects"
        columns={budgetColumns}
        data={budgetSummaryList}
        loading={loading}
        searchPlaceholder="Search budget records..."
        searchFields={["name", "code"]}
        actions={
          <button
            onClick={() => navigate("/project-manager/budget-expenses")}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-blue-600 dark:text-cyan-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors"
          >
            <span>Financial Ledger</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        }
      />

      {/* Project Details Drawer */}
      <DetailDrawer
        isOpen={Boolean(selectedProject)}
        onClose={() => setSelectedProject(null)}
        title={selectedProject?.projectName || selectedProject?.name || "Project Details"}
        subtitle={`Code: ${selectedProject?.projectCode || selectedProject?.code || "—"}`}
        badge={<StatusBadge status={selectedProject?.status} />}
        actions={
          <button
            onClick={() => {
              const pId = selectedProject?.id;
              setSelectedProject(null);
              navigate(`/project-manager/schedule?projectId=${pId}`);
            }}
            className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-colors"
          >
            Open Project Schedule
          </button>
        }
      >
        {selectedProject && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
              <div>
                <span className="text-[11px] text-slate-400 block">Site Location</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  {selectedProject.location || "—"}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Lead Site Engineer</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  {selectedProject.siteEngineer?.fullName || "Unassigned"}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Start Date</span>
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {selectedProject.startDate || "—"}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Expected End Date</span>
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {selectedProject.expectedEndDate || selectedProject.endDate || "—"}
                </span>
              </div>
            </div>

            <div>
              <h5 className="font-bold text-slate-900 dark:text-white mb-1">Project Description</h5>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                {selectedProject.description || "No project description provided."}
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
              <span className="text-[11px] text-slate-400 block mb-1">Planned Budget</span>
              <span className="text-base font-black text-slate-900 dark:text-white font-mono">
                ETB {Number(selectedProject.plannedBudget || selectedProject.budget || 0).toLocaleString()}
              </span>
            </div>
          </div>
        )}
      </DetailDrawer>

      {/* Progress Report Details Drawer */}
      <DetailDrawer
        isOpen={Boolean(selectedReport)}
        onClose={() => setSelectedReport(null)}
        title={selectedReport?.reportTitle || "Progress Report Details"}
        subtitle={`Project: ${selectedReport?.projectName || "Construction Project"}`}
        badge={<StatusBadge status={selectedReport?.status || selectedReport?.reviewStatus} />}
      >
        {selectedReport && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
              <div>
                <span className="text-[11px] text-slate-400 block">Submitted By</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  {selectedReport.siteEngineer}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Submission Date</span>
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {selectedReport.submissionDate}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Weather Conditions</span>
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {selectedReport.weatherConditions || "Clear"}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Active Workforce</span>
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {selectedReport.laborCount || "—"} Workers
                </span>
              </div>
            </div>

            <div>
              <h5 className="font-bold text-slate-900 dark:text-white mb-1">Work Completed</h5>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed whitespace-pre-wrap">
                {selectedReport.completedWork || "Structural work executed according to specifications."}
              </p>
            </div>

            <div>
              <h5 className="font-bold text-slate-900 dark:text-white mb-1">Issues or Delays</h5>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                {selectedReport.issuesOrDelays || "None reported"}
              </p>
            </div>
          </div>
        )}
      </DetailDrawer>

      {/* Review Material Request Modal */}
      <CreateEditModal
        isOpen={reviewRequestModal.isOpen}
        onClose={() =>
          setReviewRequestModal({ isOpen: false, request: null, decision: "APPROVE", notes: "", approvedQuantity: "" })
        }
        title="Review Material Request"
        subtitle={`Request #${reviewRequestModal.request?.requestNumber || reviewRequestModal.request?.id?.substring(0, 8)} - ${reviewRequestModal.request?.projectName}`}
        submitLabel="Submit Decision"
        submitting={submittingDecision}
        onSubmit={handleMaterialRequestDecision}
      >
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 space-y-1">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
              Requested Materials
            </span>
            <p className="font-semibold text-slate-900 dark:text-white">
              {reviewRequestModal.request?.requestedMaterials}
            </p>
            {reviewRequestModal.request?.justification && (
              <p className="text-slate-500 dark:text-slate-400 text-[11px] mt-1">
                Reason: {reviewRequestModal.request.justification}
              </p>
            )}
          </div>

          <FormField label="Decision" required>
            <select
              value={reviewRequestModal.decision}
              onChange={(e) =>
                setReviewRequestModal((prev) => ({ ...prev, decision: e.target.value }))
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold text-xs"
            >
              <option value="APPROVE">Approve Full Request</option>
              <option value="PARTIAL_APPROVE">Partially Approve</option>
              <option value="REQUEST_CHANGES">Request Modification</option>
              <option value="REJECT">Reject Request</option>
            </select>
          </FormField>

          {reviewRequestModal.decision === "PARTIAL_APPROVE" && (
            <FormField
              label="Approved Quantity"
              required
              helperText={`Cannot exceed requested quantity: ${reviewRequestModal.request?.items?.[0]?.quantity || 1}`}
            >
              <input
                type="number"
                step="any"
                min="0.01"
                max={Number(reviewRequestModal.request?.items?.[0]?.quantity || 999999)}
                value={reviewRequestModal.approvedQuantity}
                onChange={(e) =>
                  setReviewRequestModal((prev) => ({
                    ...prev,
                    approvedQuantity: e.target.value,
                  }))
                }
                placeholder="Enter approved quantity"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs"
              />
            </FormField>
          )}

          <FormField label="Review Comments / Justification">
            <textarea
              rows={3}
              value={reviewRequestModal.notes}
              onChange={(e) =>
                setReviewRequestModal((prev) => ({ ...prev, notes: e.target.value }))
              }
              placeholder="Add review notes, delivery location instructions, or rejection reasons..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>
        </div>
      </CreateEditModal>

      {/* Review Progress Report Modal */}
      <CreateEditModal
        isOpen={reviewReportModal.isOpen}
        onClose={() => setReviewReportModal({ isOpen: false, report: null, notes: "", decision: "REVIEWED" })}
        title="Review Progress Report"
        subtitle={`Report from ${reviewReportModal.report?.siteEngineer} on ${reviewReportModal.report?.projectName}`}
        submitLabel="Confirm Review"
        submitting={submittingReportReview}
        onSubmit={handleProgressReportReview}
      >
        <div className="space-y-4">
          <FormField label="Review Status" required>
            <select
              value={reviewReportModal.decision}
              onChange={(e) =>
                setReviewReportModal((prev) => ({ ...prev, decision: e.target.value }))
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold text-xs"
            >
              <option value="REVIEWED">Acknowledge & Mark Reviewed</option>
              <option value="FLAGGED">Flag for Technical Clarification</option>
            </select>
          </FormField>

          <FormField label="Project Manager Feedback">
            <textarea
              rows={3}
              value={reviewReportModal.notes}
              onChange={(e) =>
                setReviewReportModal((prev) => ({ ...prev, notes: e.target.value }))
              }
              placeholder="Provide comments, technical advice, or instructions for the Site Engineer..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>
        </div>
      </CreateEditModal>
    </div>
  );
}
