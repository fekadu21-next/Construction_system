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
  RefreshCw,
  ArrowRight,
  Filter,
  Check,
  X,
  ShieldAlert,
} from "lucide-react";
import {
  PageHeader,
  StatisticsCard,
  StatusBadge,
  CreateEditModal,
  DetailDrawer,
  FormField,
} from "../../components/common/index.js";
import { projectManagerService } from "../../services/project-manager/projectManagerService.js";

export default function PMDashboardPage() {
  const navigate = useNavigate();

  // Primary Data State
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Approval Hub Tab: "materials" | "reports"
  const [approvalTab, setApprovalTab] = useState("materials");

  // Portfolio Table Filter States
  const [projectSearch, setProjectSearch] = useState("");
  const [projectStatusFilter, setProjectStatusFilter] = useState("ALL");

  // Interaction States
  const [selectedProject, setSelectedProject] = useState(null);
  const [selectedReport, setSelectedReport] = useState(null);
  const [selectedMaterialRequest, setSelectedMaterialRequest] = useState(null);

  // Review / Decision Modal States
  const [reviewRequestModal, setReviewRequestModal] = useState({
    isOpen: false,
    request: null,
    decision: "APPROVE", // "APPROVE" | "PARTIAL_APPROVE" | "REJECT" | "REQUEST_CHANGES"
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
    setLoading(true);
    setError(null);
    try {
      const res = await projectManagerService.getDashboardOverview();
      if (res && res.success) {
        setData(res.data);
      } else {
        setError(res?.error || "Unable to fetch project manager dashboard data.");
      }
    } catch {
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
    const bo = data?.budgetOverview || {};
    const util = bo.utilizationPercentage ?? 0;

    return {
      assignedProjects: s.assignedProjects ?? (data?.projects || []).length,
      activeProjects: s.projectsInProgress ?? 0,
      delayedProjects: s.delayedProjects ?? 0,
      pendingApprovals: s.pendingApprovals ?? 0,
      totalBudget: bo.totalPlannedBudget ?? 0,
      actualExpenditure: bo.actualExpenditure ?? 0,
      budgetUtilization: util,
    };
  }, [data]);

  // Pending Material Requests
  const pendingRequests = useMemo(() => {
    return (data?.pendingMaterialRequests || []).filter((r) => r.status === "PENDING");
  }, [data]);

  // Pending Site Progress Reports
  const pendingReports = useMemo(() => {
    return (data?.recentProgressReports || []).filter(
      (r) => r.status === "PENDING_REVIEW" || r.reviewStatus === "Pending Review"
    );
  }, [data]);

  // Projects Needing Immediate Attention
  const attentionProjects = useMemo(() => {
    const list = [];
    const now = new Date();

    (data?.projects || []).forEach((p) => {
      const isPastDue = p.endDate && new Date(p.endDate) < now && p.status !== "COMPLETED";
      const spent = Number(p.actualExpenditure || 0);
      const budget = Number(p.plannedBudget || p.budget || 0);
      const util = budget > 0 ? (spent / budget) * 100 : 0;
      const isDelayed = p.status === "DELAYED" || p.scheduleStatus === "Delayed" || isPastDue;
      const isOverBudget = util > 100;
      const isNearBudgetLimit = util >= 90 && !isOverBudget;

      if (isDelayed || isOverBudget || isNearBudgetLimit || p.status === "ON_HOLD") {
        list.push({
          id: p.id,
          projectCode: p.projectCode || p.code,
          projectName: p.projectName || p.name,
          siteEngineer: p.siteEngineer?.fullName || "Unassigned",
          issueType: isOverBudget
            ? "OVER_BUDGET"
            : isDelayed
            ? "SCHEDULE_DELAY"
            : isNearBudgetLimit
            ? "BUDGET_WARNING"
            : "ON_HOLD",
          title: isOverBudget
            ? `Budget Exceeded (${util.toFixed(1)}%)`
            : isDelayed
            ? `Schedule Delay (${p.expectedEndDate || p.endDate || "Past deadline"})`
            : isNearBudgetLimit
            ? `Near Budget Limit (${util.toFixed(1)}%)`
            : "Project On Hold",
          description: isOverBudget
            ? `Expenditure of ETB ${spent.toLocaleString()} exceeds allocated ETB ${budget.toLocaleString()}.`
            : isDelayed
            ? `Milestone pace is behind planned schedule. Target completion was ${p.expectedEndDate || p.endDate}.`
            : isNearBudgetLimit
            ? `Expenditure has reached ${util.toFixed(1)}% of planned budget.`
            : "Project is currently on hold. Field operations paused.",
          actionText: isOverBudget || isNearBudgetLimit ? "View Budget" : "View Schedule",
          actionRoute: isOverBudget || isNearBudgetLimit ? `/project-manager/budget` : `/project-manager/schedule?projectId=${p.id}`,
        });
      }
    });

    return list;
  }, [data]);

  // Filtered Portfolio Projects
  const filteredProjects = useMemo(() => {
    let list = data?.projects || [];

    if (projectStatusFilter !== "ALL") {
      list = list.filter((p) => {
        if (projectStatusFilter === "DELAYED") {
          return p.status === "DELAYED" || p.scheduleStatus === "Delayed";
        }
        return p.status === projectStatusFilter;
      });
    }

    if (projectSearch.trim()) {
      const q = projectSearch.toLowerCase();
      list = list.filter(
        (p) =>
          (p.projectName && p.projectName.toLowerCase().includes(q)) ||
          (p.projectCode && p.projectCode.toLowerCase().includes(q)) ||
          (p.location && p.location.toLowerCase().includes(q)) ||
          (p.siteEngineer?.fullName && p.siteEngineer.fullName.toLowerCase().includes(q))
      );
    }

    return list;
  }, [data, projectSearch, projectStatusFilter]);

  // Handle Material Request Quick Decision
  const handleQuickApproveRequest = async (request) => {
    try {
      const res = await projectManagerService.approveMaterialRequest(
        request.id,
        "Approved via Project Manager Dashboard"
      );
      if (res && res.success) {
        showFeedback("success", `Requisition #${request.requestNumber || request.id.substring(0, 8)} approved and routed to procurement.`);
        await fetchDashboardData();
      } else {
        showFeedback("error", res?.error || "Failed to approve request.");
      }
    } catch {
      showFeedback("error", "Error approving material request.");
    }
  };

  // Handle Material Request Modal Submission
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

  // Handle Progress Report Review Modal Submission
  const handleProgressReportReview = async () => {
    const { report, decision, notes } = reviewReportModal;
    if (!report) return;

    setSubmittingReportReview(true);
    try {
      const res = await projectManagerService.reviewProgressReport(
        report.id,
        notes || (decision === "FLAGGED" ? "Flagged for technical clarification" : "Acknowledged by Project Manager"),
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

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Page Header */}
      <PageHeader
        title="Project Management Dashboard"
        subtitle="Portfolio oversight, critical project alerts, and pending approvals at a glance"
        badge={
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-cyan-400 border border-blue-200 dark:border-blue-900/60 font-bold">
            Management Cockpit
          </span>
        }
        actions={
          <div className="flex items-center gap-2">
            <button
              onClick={fetchDashboardData}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-xs"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
            <Link
              to="/project-manager/projects"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-colors shadow-xs"
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>All Projects</span>
            </Link>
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

      {/* Top 4 Executive KPI Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatisticsCard
          title="Assigned Projects"
          value={metrics.assignedProjects}
          subtitle={`${metrics.activeProjects} active in progress`}
          icon={Building2}
          color="blue"
          onClick={() => navigate("/project-manager/projects")}
        />
        <StatisticsCard
          title="Needs Attention"
          value={metrics.delayedProjects}
          subtitle="Behind schedule or delayed"
          icon={AlertTriangle}
          color={metrics.delayedProjects > 0 ? "rose" : "slate"}
          onClick={() => navigate("/project-manager/schedule")}
        />
        <StatisticsCard
          title="Pending Approvals"
          value={metrics.pendingApprovals}
          subtitle="Requisitions & site reports"
          icon={CheckSquare}
          color={metrics.pendingApprovals > 0 ? "amber" : "slate"}
          onClick={() => navigate("/project-manager/material-requests")}
        />
        <StatisticsCard
          title="Budget Utilization"
          value={`${metrics.budgetUtilization}%`}
          subtitle={`ETB ${metrics.actualExpenditure.toLocaleString()} spent`}
          icon={DollarSign}
          color={metrics.budgetUtilization > 90 ? "amber" : "emerald"}
          onClick={() => navigate("/project-manager/budget")}
        />
      </div>

      {/* Two-Column Decision Hub & Critical Attention Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Pending Approvals Hub (lg:col-span-7) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white dark:bg-slate-800/90 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 shadow-xs overflow-hidden">
            {/* Header with Sub-tabs */}
            <div className="p-4 sm:p-5 border-b border-slate-200/70 dark:border-slate-700/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-extrabold text-base text-slate-900 dark:text-white flex items-center gap-2">
                  <span>Pending Decisions & Approvals</span>
                  {metrics.pendingApprovals > 0 && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 font-bold">
                      {metrics.pendingApprovals}
                    </span>
                  )}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Field requests and progress reports submitted for your sign-off
                </p>
              </div>

              {/* Sub-tab Switcher */}
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-xl">
                <button
                  onClick={() => setApprovalTab("materials")}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                    approvalTab === "materials"
                      ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                  }`}
                >
                  Materials ({pendingRequests.length})
                </button>
                <button
                  onClick={() => setApprovalTab("reports")}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                    approvalTab === "reports"
                      ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                  }`}
                >
                  Reports ({pendingReports.length})
                </button>
              </div>
            </div>

            {/* Approval Items List */}
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {approvalTab === "materials" ? (
                pendingRequests.length === 0 ? (
                  <div className="p-8 text-center">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto mb-3">
                      <Check className="w-6 h-6" />
                    </div>
                    <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                      All material requests reviewed
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                      There are no pending material requisitions awaiting your decision.
                    </p>
                  </div>
                ) : (
                  pendingRequests.slice(0, 4).map((req) => (
                    <div
                      key={req.id}
                      className="p-4 sm:p-5 hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-xs font-bold text-blue-600 dark:text-cyan-400">
                              #{req.requestNumber || req.id?.substring(0, 8)}
                            </span>
                            <span className="font-bold text-sm text-slate-900 dark:text-white">
                              {req.projectName}
                            </span>
                            <StatusBadge status={req.urgency} size="sm" />
                          </div>
                          <span className="text-xs text-slate-500 dark:text-slate-400 block mt-0.5">
                            By {req.siteEngineer} • Needed by {req.requiredByDate || "ASAP"}
                          </span>
                        </div>
                      </div>

                      {/* Items Preview */}
                      <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/60 dark:border-slate-800 my-2.5">
                        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-0.5">
                          Requested Items
                        </span>
                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                          {req.requestedMaterials}
                        </p>
                        {req.justification && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 italic">
                            "{req.justification}"
                          </p>
                        )}
                      </div>

                      {/* Actions */}
                      <div className="flex items-center justify-between pt-1">
                        <button
                          onClick={() => setSelectedMaterialRequest(req)}
                          className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View Full Specs</span>
                        </button>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={() =>
                              setReviewRequestModal({
                                isOpen: true,
                                request: req,
                                decision: "PARTIAL_APPROVE",
                                notes: "",
                                approvedQuantity: req.items?.[0]?.quantity?.toString() || "",
                              })
                            }
                            className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                          >
                            Modify / Partial
                          </button>
                          <button
                            onClick={() =>
                              setReviewRequestModal({
                                isOpen: true,
                                request: req,
                                decision: "REJECT",
                                notes: "",
                                approvedQuantity: "",
                              })
                            }
                            className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-rose-600 border border-rose-200 dark:border-rose-900/60 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                          >
                            Reject
                          </button>
                          <button
                            onClick={() => handleQuickApproveRequest(req)}
                            className="px-3.5 py-1.5 rounded-lg text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-colors shadow-xs"
                          >
                            Quick Approve
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )
              ) : (
                pendingReports.length === 0 ? (
                  <div className="p-8 text-center">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto mb-3">
                      <Check className="w-6 h-6" />
                    </div>
                    <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                      All field progress reports reviewed
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                      All site progress reports submitted by engineers have been acknowledged.
                    </p>
                  </div>
                ) : (
                  pendingReports.slice(0, 4).map((rep) => (
                    <div
                      key={rep.id}
                      className="p-4 sm:p-5 hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <div>
                          <div className="font-bold text-sm text-slate-900 dark:text-white">
                            {rep.reportTitle}
                          </div>
                          <span className="text-xs text-slate-500 dark:text-slate-400 block mt-0.5">
                            {rep.projectName} • Submitted by {rep.siteEngineer} on {rep.submissionDate || "Recent"}
                          </span>
                        </div>
                        <StatusBadge status={rep.status || rep.reviewStatus} size="sm" />
                      </div>

                      <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 my-2 bg-slate-50 dark:bg-slate-900/60 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-800">
                        {rep.completedWork || "Structural works executed according to specifications."}
                      </p>

                      <div className="flex items-center justify-between pt-1">
                        <button
                          onClick={() => setSelectedReport(rep)}
                          className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View Full Report</span>
                        </button>
                        <button
                          onClick={() =>
                            setReviewReportModal({
                              isOpen: true,
                              report: rep,
                              notes: "",
                              decision: "REVIEWED",
                            })
                          }
                          className="px-3.5 py-1.5 rounded-lg text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-colors shadow-xs"
                        >
                          Review & Acknowledge
                        </button>
                      </div>
                    </div>
                  ))
                )
              )}
            </div>

            {/* Footer Navigation */}
            <div className="p-3.5 bg-slate-50/80 dark:bg-slate-900/50 border-t border-slate-200/70 dark:border-slate-700/70 text-center">
              <Link
                to={approvalTab === "materials" ? "/project-manager/material-requests" : "/project-manager/progress-reports"}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-cyan-400 hover:underline"
              >
                <span>
                  {approvalTab === "materials" ? "Open Material Requests Directory" : "Open Progress Reports Archive"}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>

        {/* Right Column: Projects Needing Attention & Critical Alerts (lg:col-span-5) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white dark:bg-slate-800/90 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 p-5 shadow-xs">
            <div className="flex items-center justify-between mb-3.5">
              <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-rose-500" />
                <span>Projects Needing Attention</span>
              </h3>
              {attentionProjects.length > 0 && (
                <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                  {attentionProjects.length} Issues Flagged
                </span>
              )}
            </div>

            {attentionProjects.length === 0 ? (
              <div className="p-5 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200/70 dark:border-slate-800 text-center">
                <CheckCircle2 className="w-6 h-6 text-emerald-500 mx-auto mb-2" />
                <h4 className="font-bold text-xs text-slate-800 dark:text-slate-200">
                  All projects are healthy
                </h4>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  No active projects are currently delayed or over budget.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {attentionProjects.slice(0, 4).map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-xl border border-rose-200/80 dark:border-rose-900/50 bg-rose-50/40 dark:bg-rose-950/20 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-bold text-xs text-slate-900 dark:text-white block">
                          {item.projectName}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {item.projectCode} • Lead: {item.siteEngineer}
                        </span>
                      </div>
                      <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 dark:bg-rose-900/60 dark:text-rose-300 shrink-0">
                        {item.title}
                      </span>
                    </div>

                    <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
                      {item.description}
                    </p>

                    <div className="pt-1 flex justify-end">
                      <Link
                        to={item.actionRoute}
                        className="text-xs font-bold text-blue-600 dark:text-cyan-400 hover:underline inline-flex items-center gap-1"
                      >
                        <span>{item.actionText}</span>
                        <ArrowRight className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Quick Schedule Milestones Snippet */}
          <div className="bg-white dark:bg-slate-800/90 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 p-5 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <Calendar className="w-4 h-4 text-blue-500" />
                <span>Upcoming Milestones</span>
              </h3>
              <Link
                to="/project-manager/schedule"
                className="text-xs font-bold text-blue-600 dark:text-cyan-400 hover:underline"
              >
                Schedule & Milestones →
              </Link>
            </div>

            <div className="space-y-2.5">
              {(data?.upcomingMilestones || []).slice(0, 3).map((m) => (
                <div
                  key={m.id}
                  className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-900/50 border border-slate-200/60 dark:border-slate-800 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <span className="font-bold text-xs text-slate-900 dark:text-white truncate block">
                      {m.milestoneName}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {m.projectName} • Target: {m.dueDate || "—"}
                    </span>
                  </div>
                  <div className="text-right shrink-0">
                    <StatusBadge status={m.status || m.completionStatus} size="sm" />
                    <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400 block mt-1">
                      {m.progressPercent ?? 0}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Project Portfolio & Performance Summary Table */}
      <div className="bg-white dark:bg-slate-800/90 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 shadow-xs overflow-hidden">
        {/* Table Header & Controls */}
        <div className="p-4 sm:p-5 border-b border-slate-200/70 dark:border-slate-700/70 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h3 className="font-extrabold text-base text-slate-900 dark:text-white flex items-center gap-2">
              <span>Project Portfolio & Overall Health</span>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-cyan-300 font-bold">
                {filteredProjects.length} Projects
              </span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Construction contracts under your direct project management supervision
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
            {/* Search Input */}
            <input
              type="text"
              placeholder="Search by code, name, location..."
              value={projectSearch}
              onChange={(e) => setProjectSearch(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs w-full sm:w-60 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
            />

            {/* Status Filter */}
            <select
              value={projectStatusFilter}
              onChange={(e) => setProjectStatusFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
            >
              <option value="ALL">All Statuses</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="DELAYED">Delayed</option>
              <option value="PLANNED">Planned</option>
              <option value="COMPLETED">Completed</option>
            </select>
          </div>
        </div>

        {/* Clean Responsive Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200/70 dark:border-slate-700/70 bg-slate-50/70 dark:bg-slate-900/40 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-4">Project</th>
                <th className="py-3 px-4">Lead Site Engineer</th>
                <th className="py-3 px-4">Completion Date</th>
                <th className="py-3 px-4 w-32">Progress</th>
                <th className="py-3 px-4 w-36">Budget Utilization</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {filteredProjects.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    No matching projects found.
                  </td>
                </tr>
              ) : (
                filteredProjects.map((p) => {
                  const pct = p.completionPercent ?? p.completionPercentage ?? 0;
                  const spent = Number(p.actualExpenditure || 0);
                  const budget = Number(p.plannedBudget || p.budget || 0);
                  const util = budget > 0 ? (spent / budget) * 100 : 0;
                  const isDelayed = p.status === "DELAYED" || p.scheduleStatus === "Delayed";

                  return (
                    <tr
                      key={p.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900 dark:text-white">
                          {p.projectName || p.name}
                        </div>
                        <div className="text-[11px] font-mono text-blue-600 dark:text-cyan-400">
                          {p.projectCode || p.code} • {p.location || "Location not set"}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="font-semibold text-slate-800 dark:text-slate-200 block">
                          {p.siteEngineer?.fullName || "Unassigned"}
                        </span>
                        {p.siteEngineer?.phone && (
                          <span className="text-[11px] text-slate-400">{p.siteEngineer.phone}</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">
                        {p.expectedEndDate || p.endDate || "—"}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="space-y-1">
                          <div className="flex justify-between font-mono font-bold text-[11px] text-slate-700 dark:text-slate-300">
                            <span>{pct}%</span>
                          </div>
                          <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                pct >= 100
                                  ? "bg-emerald-500"
                                  : pct >= 50
                                  ? "bg-blue-600"
                                  : isDelayed
                                  ? "bg-rose-500"
                                  : "bg-amber-500"
                              }`}
                              style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="space-y-1">
                          <div className="flex justify-between font-mono text-[11px] font-bold text-slate-700 dark:text-slate-300">
                            <span>{util.toFixed(0)}%</span>
                            <span className="text-slate-400 font-normal">
                              ETB {(spent / 1000).toFixed(0)}k
                            </span>
                          </div>
                          <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                util > 100
                                  ? "bg-rose-500"
                                  : util > 85
                                  ? "bg-amber-500"
                                  : "bg-emerald-500"
                              }`}
                              style={{ width: `${Math.min(100, Math.max(0, util))}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={p.status} />
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => setSelectedProject(p)}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            title="View Project Specs"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => navigate(`/project-manager/schedule?projectId=${p.id}`)}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-blue-600 dark:text-cyan-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
                            title="Open Schedule"
                          >
                            <Calendar className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Navigation */}
        <div className="p-3.5 bg-slate-50/80 dark:bg-slate-900/50 border-t border-slate-200/70 dark:border-slate-700/70 text-center">
          <Link
            to="/project-manager/projects"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-cyan-400 hover:underline"
          >
            <span>Open Comprehensive Project Portfolio Directory</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Review Material Request Modal */}
      <CreateEditModal
        isOpen={reviewRequestModal.isOpen}
        onClose={() =>
          setReviewRequestModal({ isOpen: false, request: null, decision: "APPROVE", notes: "", approvedQuantity: "" })
        }
        title="Review Material Requisition"
        subtitle={`Request #${reviewRequestModal.request?.requestNumber || reviewRequestModal.request?.id?.substring(0, 8)} • ${reviewRequestModal.request?.projectName}`}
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

          <FormField label="Decision Action" required>
            <select
              value={reviewRequestModal.decision}
              onChange={(e) =>
                setReviewRequestModal((prev) => ({ ...prev, decision: e.target.value }))
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold text-xs"
            >
              <option value="APPROVE">Approve Full Request</option>
              <option value="PARTIAL_APPROVE">Partially Approve (Specify Quantity)</option>
              <option value="REQUEST_CHANGES">Request Modification From Engineer</option>
              <option value="REJECT">Reject Requisition</option>
            </select>
          </FormField>

          {reviewRequestModal.decision === "PARTIAL_APPROVE" && (
            <FormField
              label="Approved Quantity"
              required
              helperText={`Requested quantity: ${reviewRequestModal.request?.items?.[0]?.quantity || 1}`}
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

          <FormField label="Review Remarks / Procurement Routing Notes">
            <textarea
              rows={3}
              value={reviewRequestModal.notes}
              onChange={(e) =>
                setReviewRequestModal((prev) => ({ ...prev, notes: e.target.value }))
              }
              placeholder="Provide delivery gate instructions, supplier requirements, or rejection rationale..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>
        </div>
      </CreateEditModal>

      {/* Review Progress Report Modal */}
      <CreateEditModal
        isOpen={reviewReportModal.isOpen}
        onClose={() => setReviewReportModal({ isOpen: false, report: null, notes: "", decision: "REVIEWED" })}
        title="Review Site Progress Report"
        subtitle={`Report from ${reviewReportModal.report?.siteEngineer} on ${reviewReportModal.report?.projectName}`}
        submitLabel="Confirm Review"
        submitting={submittingReportReview}
        onSubmit={handleProgressReportReview}
      >
        <div className="space-y-4">
          <FormField label="Review Outcome" required>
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
              placeholder="Provide technical feedback, milestone alignment notes, or engineering instructions..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>
        </div>
      </CreateEditModal>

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
            className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-colors shadow-xs"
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
                <span className="text-[11px] text-slate-400 block">Target Completion</span>
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {selectedProject.expectedEndDate || selectedProject.endDate || "—"}
                </span>
              </div>
            </div>

            <div>
              <h5 className="font-bold text-slate-900 dark:text-white text-xs mb-1">Scope & Description</h5>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {selectedProject.description || "No project description provided."}
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
              <span className="text-[11px] text-slate-400 block mb-1">Allocated Budget</span>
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
            </div>

            <div>
              <h5 className="font-bold text-slate-900 dark:text-white text-xs mb-1">Work Completed</h5>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed whitespace-pre-wrap">
                {selectedReport.completedWork || "Structural work executed according to specifications."}
              </p>
            </div>

            {selectedReport.issuesOrDelays && (
              <div>
                <h5 className="font-bold text-slate-900 dark:text-white text-xs mb-1">Issues or Delays Reported</h5>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {selectedReport.issuesOrDelays}
                </p>
              </div>
            )}
          </div>
        )}
      </DetailDrawer>

      {/* Material Request Details Drawer */}
      <DetailDrawer
        isOpen={Boolean(selectedMaterialRequest)}
        onClose={() => setSelectedMaterialRequest(null)}
        title={`Requisition #${selectedMaterialRequest?.requestNumber || selectedMaterialRequest?.id?.substring(0, 8)}`}
        subtitle={`Project: ${selectedMaterialRequest?.projectName}`}
        badge={<StatusBadge status={selectedMaterialRequest?.status} />}
        actions={
          selectedMaterialRequest?.status === "PENDING" && (
            <button
              onClick={() => {
                const req = selectedMaterialRequest;
                setSelectedMaterialRequest(null);
                setReviewRequestModal({
                  isOpen: true,
                  request: req,
                  decision: "APPROVE",
                  notes: "",
                  approvedQuantity: req.items?.[0]?.quantity?.toString() || "",
                });
              }}
              className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-colors shadow-xs"
            >
              Review Requisition
            </button>
          )
        }
      >
        {selectedMaterialRequest && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
              <div>
                <span className="text-[11px] text-slate-400 block">Requested By</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  {selectedMaterialRequest.siteEngineer}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Required By Date</span>
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {selectedMaterialRequest.requiredByDate || "ASAP"}
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
              <span className="text-[11px] text-slate-400 block mb-1.5">Material Items</span>
              <ul className="space-y-1.5">
                {(selectedMaterialRequest.items || []).map((it, idx) => (
                  <li key={idx} className="flex justify-between text-xs font-semibold">
                    <span className="text-slate-900 dark:text-white">
                      {it.itemName || it.materialName || "Material"}
                    </span>
                    <span className="font-mono text-blue-600 dark:text-cyan-400">
                      {it.quantity} {it.unit || "PCS"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {selectedMaterialRequest.justification && (
              <div>
                <h5 className="font-bold text-slate-900 dark:text-white text-xs mb-1">Field Justification</h5>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {selectedMaterialRequest.justification}
                </p>
              </div>
            )}
          </div>
        )}
      </DetailDrawer>
    </div>
  );
}
