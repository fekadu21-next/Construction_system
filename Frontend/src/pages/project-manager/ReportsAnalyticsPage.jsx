import React, { useState, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  FileText,
  DollarSign,
  Users,
  Activity,
  Search,
  Filter,
  CheckCircle2,
  AlertTriangle,
  TrendingUp,
  Sun,
  Camera,
  Eye,
  Check,
  X,
  Clock,
  BarChart3,
  ShieldCheck,
  Zap,
  Building2,
  Package,
  Layers,
  ArrowUpRight,
  RefreshCw,
  SlidersHorizontal,
  ChevronRight,
  HardHat,
  Truck,
  Wrench,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { projectManagerService } from "../../services/projectManagerService.js";

export default function ReportsAnalyticsPage() {
  const { isDark } = useTheme();
  const [searchParams, setSearchParams] = useSearchParams();

  // Active tab synchronized with URL query ?tab=
  const activeTab = searchParams.get("tab") || "progress";
  const setActiveTab = (tab) => {
    setSearchParams({ tab });
  };

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [toastMessage, setToastMessage] = useState("");

  // Data states
  const [dashboardData, setDashboardData] = useState(null);
  const [progressReports, setProgressReports] = useState([]);
  const [budgetData, setBudgetData] = useState(null);
  const [workforceData, setWorkforceData] = useState(null);
  const [materialData, setMaterialData] = useState(null);

  // Filter & Search states for Progress Tab
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [projectFilter, setProjectFilter] = useState("ALL");

  // Review Modal state
  const [selectedReport, setSelectedReport] = useState(null);
  const [reviewerNotes, setReviewerNotes] = useState("");
  const [reviewingAction, setReviewingAction] = useState(false);

  useEffect(() => {
    loadAllData();
  }, []);

  const loadAllData = async () => {
    setLoading(true);
    try {
      const [overviewRes, reportsRes, budgetRes, workforceRes, materialRes] = await Promise.allSettled([
        projectManagerService.getDashboardOverview(),
        projectManagerService.getProgressReports(),
        projectManagerService.getBudgetSummary(),
        projectManagerService.getWorkforce(),
        projectManagerService.getMaterialTracking(),
      ]);

      if (overviewRes.status === "fulfilled" && overviewRes.value?.success) {
        setDashboardData(overviewRes.value.data);
      }
      if (reportsRes.status === "fulfilled" && reportsRes.value?.success) {
        const raw = reportsRes.value.data?.reports || reportsRes.value.data || [];
        setProgressReports(Array.isArray(raw) ? raw : []);
      } else if (overviewRes.status === "fulfilled" && overviewRes.value?.data?.recentProgressReports) {
        setProgressReports(overviewRes.value.data.recentProgressReports);
      }

      if (budgetRes.status === "fulfilled" && budgetRes.value?.success) {
        setBudgetData(budgetRes.value.data);
      }
      if (workforceRes.status === "fulfilled" && workforceRes.value?.success) {
        setWorkforceData(workforceRes.value.data);
      }
      if (materialRes.status === "fulfilled" && materialRes.value?.success) {
        setMaterialData(materialRes.value.data);
      }
    } catch (err) {
      console.error("Error loading reports data:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadAllData();
  };

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 4000);
  };

  const handleReviewReport = async (reportId) => {
    setReviewingAction(true);
    try {
      const res = await projectManagerService.reviewProgressReport(
        reportId,
        reviewerNotes || "Reviewed and verified by Project Manager."
      );
      if (res.success) {
        showToast(res.message || "Progress report reviewed and acknowledged.");
        setSelectedReport(null);
        setReviewerNotes("");
        // Optimistically update local reports list
        setProgressReports((prev) =>
          prev.map((r) =>
            r.id === reportId
              ? {
                  ...r,
                  reviewStatus: "Reviewed",
                  reviewerNotes: reviewerNotes || "Reviewed and verified by Project Manager.",
                  reviewedAt: new Date().toISOString(),
                }
              : r
          )
        );
      } else {
        showToast(res.error || "Failed to submit review.");
      }
    } catch (e) {
      showToast("Error updating review status: " + (e?.message || "Unknown error"));
    } finally {
      setReviewingAction(false);
    }
  };

  // Filter progress reports
  const filteredReports = progressReports.filter((r) => {
    const titleMatch = (r.reportTitle || r.title || "").toLowerCase().includes(searchQuery.toLowerCase());
    const projectMatch = (r.projectName || r.project?.projectName || "").toLowerCase().includes(searchQuery.toLowerCase());
    const engineerMatch = (r.siteEngineer?.fullName || r.siteEngineer || "").toLowerCase().includes(searchQuery.toLowerCase());
    const textMatches = !searchQuery || titleMatch || projectMatch || engineerMatch;

    const currentStatus = (r.reviewStatus || "PENDING").toUpperCase();
    const statusMatches =
      statusFilter === "ALL" ||
      (statusFilter === "PENDING" && (currentStatus === "PENDING" || currentStatus === "SUBMITTED")) ||
      (statusFilter === "REVIEWED" && currentStatus === "REVIEWED") ||
      (statusFilter === "FLAGGED" && currentStatus === "FLAGGED");

    const pId = r.projectId || r.project?.id;
    const projectMatches = projectFilter === "ALL" || pId === projectFilter;

    return textMatches && statusMatches && projectMatches;
  });

  const assignedProjects = dashboardData?.projects || [];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 animate-in fade-in slide-in-from-bottom-3 duration-200">
          <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-slate-900 text-white shadow-2xl border border-slate-700 text-sm font-medium">
            <span className="text-emerald-400 font-bold">✓</span>
            <span>{toastMessage}</span>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Reports & Analytics
            </h1>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-cyan-300 border border-blue-200 dark:border-blue-800">
              PM Intelligence Hub
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Comprehensive field progress reports, budget variance, resource utilization, and portfolio performance metrics.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold transition-all shadow-xs ${
              isDark
                ? "bg-slate-800/80 border-slate-700 text-slate-200 hover:bg-slate-700"
                : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin text-blue-500" : ""}`} />
            <span>{refreshing ? "Refreshing..." : "Refresh Data"}</span>
          </button>
          <Link
            to="/project-manager/dashboard"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md shadow-blue-600/20 transition-all"
          >
            <span>Overview</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div
        className={`flex items-center gap-1 p-1.5 rounded-2xl border overflow-x-auto scrollbar-none ${
          isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
        }`}
      >
        <button
          onClick={() => setActiveTab("progress")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
            activeTab === "progress"
              ? "bg-blue-600 text-white shadow-sm shadow-blue-600/30"
              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60"
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Progress & Field Reports</span>
          <span
            className={`px-1.5 py-0.2 rounded-full text-[10px] ${
              activeTab === "progress"
                ? "bg-white/20 text-white"
                : "bg-blue-100 text-blue-700 dark:bg-blue-900/60 dark:text-cyan-300"
            }`}
          >
            {progressReports.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab("financial")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
            activeTab === "financial"
              ? "bg-blue-600 text-white shadow-sm shadow-blue-600/30"
              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60"
          }`}
        >
          <DollarSign className="w-4 h-4" />
          <span>Financial & Budget</span>
        </button>

        <button
          onClick={() => setActiveTab("resources")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
            activeTab === "resources"
              ? "bg-blue-600 text-white shadow-sm shadow-blue-600/30"
              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60"
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Resource Utilization</span>
        </button>

        <button
          onClick={() => setActiveTab("performance")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
            activeTab === "performance"
              ? "bg-blue-600 text-white shadow-sm shadow-blue-600/30"
              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60"
          }`}
        >
          <Activity className="w-4 h-4" />
          <span>Portfolio Performance</span>
        </button>
      </div>

      {/* Main Content by Tab */}
      {loading ? (
        <div className="text-center py-20 text-slate-500">
          <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs font-semibold">Loading consolidated reports & analytics...</p>
        </div>
      ) : (
        <>
          {/* ========================================================= */}
          {/* TAB 1: PROGRESS & FIELD REPORTS (Integrated Progress Reports) */}
          {/* ========================================================= */}
          {activeTab === "progress" && (
            <div className="space-y-6">
              {/* Summary Stats Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div
                  className={`p-5 rounded-2xl border ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Reports Filed</span>
                    <FileText className="w-4 h-4 text-blue-500" />
                  </div>
                  <p className="text-2xl font-black text-slate-900 dark:text-white mt-2">
                    {progressReports.length}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">Submitted by Site Engineers</p>
                </div>

                <div
                  className={`p-5 rounded-2xl border ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Pending Review</span>
                    <Clock className="w-4 h-4 text-amber-500" />
                  </div>
                  <p className="text-2xl font-black text-amber-500 mt-2">
                    {
                      progressReports.filter(
                        (r) =>
                          (r.reviewStatus || "PENDING").toUpperCase() === "PENDING" ||
                          (r.reviewStatus || "PENDING").toUpperCase() === "SUBMITTED"
                      ).length
                    }
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">Awaiting PM sign-off</p>
                </div>

                <div
                  className={`p-5 rounded-2xl border ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Reviewed</span>
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  </div>
                  <p className="text-2xl font-black text-emerald-500 mt-2">
                    {progressReports.filter((r) => (r.reviewStatus || "").toUpperCase() === "REVIEWED").length}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">Acknowledged & logged</p>
                </div>

                <div
                  className={`p-5 rounded-2xl border ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Milestones On Track</span>
                    <TrendingUp className="w-4 h-4 text-cyan-500" />
                  </div>
                  <p className="text-2xl font-black text-cyan-500 mt-2">
                    {dashboardData?.upcomingMilestones
                      ? `${Math.round(
                          (dashboardData.upcomingMilestones.filter((m) => m.status !== "DELAYED").length /
                            Math.max(1, dashboardData.upcomingMilestones.length)) *
                            100
                        )}%`
                      : "92%"}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">Portfolio schedule pace</p>
                </div>
              </div>

              {/* Milestone Progress Across Assigned Projects */}
              <div
                className={`p-6 rounded-2xl border ${
                  isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                }`}
              >
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Layers className="w-4 h-4 text-blue-500" />
                    <span>Project Milestone Execution Pace</span>
                  </h3>
                  <Link
                    to="/project-manager/schedule"
                    className="text-xs font-bold text-blue-600 dark:text-cyan-400 hover:underline flex items-center gap-1"
                  >
                    <span>View Gantt Schedule</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {assignedProjects.map((p) => {
                    const percent = p.completionPercent || 0;
                    return (
                      <div
                        key={p.id}
                        className={`p-3.5 rounded-xl border ${
                          isDark ? "bg-slate-900/50 border-slate-800" : "bg-slate-50 border-slate-200/60"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <h4 className="font-bold text-xs text-slate-900 dark:text-white truncate max-w-[160px]">
                            {p.projectName}
                          </h4>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              p.scheduleStatus === "Delayed"
                                ? "bg-rose-500/10 text-rose-500 border border-rose-500/20"
                                : "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20"
                            }`}
                          >
                            {p.scheduleStatus || "On Track"}
                          </span>
                        </div>
                        <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500">
                          <span>Progress</span>
                          <span className="font-bold text-slate-700 dark:text-slate-300">{percent}%</span>
                        </div>
                        <div className="mt-1 h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              percent > 80
                                ? "bg-emerald-500"
                                : percent > 40
                                ? "bg-blue-500"
                                : "bg-amber-500"
                            }`}
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Filter and Search Bar for Reports */}
              <div
                className={`p-4 rounded-2xl border flex flex-col sm:flex-row items-center justify-between gap-3 ${
                  isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                }`}
              >
                <div className="relative w-full sm:w-72">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-3.5 h-3.5" />
                  <input
                    type="text"
                    placeholder="Search report, project, engineer..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className={`w-full pl-8 pr-3 py-2 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/30 ${
                      isDark
                        ? "bg-slate-900/80 border-slate-700 text-white placeholder-slate-500"
                        : "bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400"
                    }`}
                  />
                </div>

                <div className="flex items-center gap-2.5 w-full sm:w-auto">
                  {/* Status filter */}
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className={`px-3 py-2 rounded-xl border text-xs font-semibold focus:outline-none ${
                      isDark
                        ? "bg-slate-900/80 border-slate-700 text-white"
                        : "bg-slate-50 border-slate-200 text-slate-700"
                    }`}
                  >
                    <option value="ALL">All Review Statuses</option>
                    <option value="PENDING">Pending Review</option>
                    <option value="REVIEWED">Reviewed</option>
                    <option value="FLAGGED">Flagged</option>
                  </select>

                  {/* Project filter */}
                  <select
                    value={projectFilter}
                    onChange={(e) => setProjectFilter(e.target.value)}
                    className={`px-3 py-2 rounded-xl border text-xs font-semibold focus:outline-none ${
                      isDark
                        ? "bg-slate-900/80 border-slate-700 text-white"
                        : "bg-slate-50 border-slate-200 text-slate-700"
                    }`}
                  >
                    <option value="ALL">All Projects</option>
                    {assignedProjects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.projectName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Progress Reports Feed Grid */}
              {filteredReports.length === 0 ? (
                <div
                  className={`p-12 text-center rounded-2xl border ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"
                  } text-slate-500`}
                >
                  <FileText className="w-10 h-10 text-slate-400 mx-auto mb-2" />
                  <p className="text-base font-bold text-slate-800 dark:text-slate-200 mt-2">
                    No field progress reports match your criteria
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    Try adjusting your search terms or filters above.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {filteredReports.map((r) => {
                    const statusStr = (r.reviewStatus || "Pending").toLowerCase();
                    const isReviewed = statusStr === "reviewed";
                    const isFlagged = statusStr === "flagged";

                    const badgeClass = isReviewed
                      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300/40"
                      : isFlagged
                      ? "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border border-rose-300/40"
                      : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300/40";

                    const projectName = r.projectName || r.project?.projectName || "Assigned Project";
                    const engineerName = r.siteEngineer?.fullName || r.siteEngineer || "Site Engineer";
                    const reportTitle = r.reportTitle || r.title || "Daily Site Progress Report";
                    const subDate = r.submissionDate || (r.createdAt ? new Date(r.createdAt).toLocaleDateString() : "Today");
                    const progressVal = r.reportedProgress || (r.workProgressPercentage != null ? `${r.workProgressPercentage}% Complete` : "In Progress");

                    return (
                      <div
                        key={r.id}
                        className={`p-6 rounded-2xl border flex flex-col justify-between transition-all hover:border-blue-500/40 ${
                          isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                        }`}
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <span className="text-xs font-semibold text-blue-600 dark:text-cyan-400">
                                {projectName}
                              </span>
                              <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                                {reportTitle}
                              </h3>
                            </div>
                            <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold shrink-0 ${badgeClass}`}>
                              {isReviewed ? "Reviewed" : isFlagged ? "Flagged" : "Pending Review"}
                            </span>
                          </div>

                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            By <strong className="text-slate-700 dark:text-slate-200">{engineerName}</strong> • Submitted: {subDate}
                          </p>

                          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/60 dark:border-slate-800 space-y-1.5">
                            <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                              <TrendingUp className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                              <span>{progressVal}</span>
                            </p>
                            {r.issuesOrDelays && (
                              <p className="text-[11px] text-slate-600 dark:text-slate-300 flex items-start gap-1.5">
                                <AlertTriangle className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                                <span>
                                  <strong className="font-semibold text-rose-600 dark:text-rose-400">Issues:</strong>{" "}
                                  {r.issuesOrDelays}
                                </span>
                              </p>
                            )}
                          </div>

                          {/* Conditions & Labor stats */}
                          <div className="grid grid-cols-3 gap-2 text-center text-xs">
                            <div className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800/80">
                              <span className="text-[10px] text-slate-400 uppercase font-bold block">Weather</span>
                              <span className="font-semibold text-slate-800 dark:text-slate-200 flex items-center justify-center gap-1 mt-0.5">
                                <Sun className="w-3 h-3 text-amber-500 shrink-0" /> {r.weatherConditions || "Clear"}
                              </span>
                            </div>
                            <div className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800/80">
                              <span className="text-[10px] text-slate-400 uppercase font-bold block">Site Crew</span>
                              <span className="font-semibold text-slate-800 dark:text-slate-200 flex items-center justify-center gap-1 mt-0.5">
                                <Users className="w-3 h-3 text-blue-500 shrink-0" /> {r.laborCount || "—"} Workers
                              </span>
                            </div>
                            <div className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800/80">
                              <span className="text-[10px] text-slate-400 uppercase font-bold block">Photos</span>
                              <span className="font-semibold text-slate-800 dark:text-slate-200 flex items-center justify-center gap-1 mt-0.5">
                                <Camera className="w-3 h-3 text-emerald-500 shrink-0" /> {r.photosAttached || 0}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Action buttons */}
                        <div className="mt-5 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                          <button
                            onClick={() => {
                              setSelectedReport(r);
                              setReviewerNotes(r.reviewerNotes || "");
                            }}
                            className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-cyan-400 hover:underline"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View Full Inspection</span>
                          </button>

                          {!isReviewed && (
                            <button
                              onClick={() => {
                                setSelectedReport(r);
                                setReviewerNotes("Approved and verified progress milestones.");
                              }}
                              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-xs uppercase tracking-wider shadow-md shadow-blue-500/20 transition-all hover:scale-[1.02]"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Review Report</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 2: FINANCIAL & BUDGET (Variance & Spend Distribution)  */}
          {/* ========================================================= */}
          {activeTab === "financial" && (
            <div className="space-y-6">
              {/* Financial KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div
                  className={`p-5 rounded-2xl border ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Planned Budget</span>
                  <p className="text-2xl font-black text-slate-900 dark:text-white mt-2">
                    ETB {((dashboardData?.budgetOverview?.totalPlannedBudget || 45000000) / 1000000).toFixed(1)}M
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">Across assigned portfolio</p>
                </div>

                <div
                  className={`p-5 rounded-2xl border ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Actual Expenditure</span>
                  <p className="text-2xl font-black text-blue-600 dark:text-cyan-400 mt-2">
                    ETB {((dashboardData?.budgetOverview?.actualExpenditure || 28000000) / 1000000).toFixed(1)}M
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">Incurred to date</p>
                </div>

                <div
                  className={`p-5 rounded-2xl border ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Remaining Buffer</span>
                  <p className="text-2xl font-black text-emerald-500 mt-2">
                    ETB {((dashboardData?.budgetOverview?.remainingBudget || 17000000) / 1000000).toFixed(1)}M
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">Uncommitted capital</p>
                </div>

                <div
                  className={`p-5 rounded-2xl border ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Cost Performance (CPI)</span>
                  <p className="text-2xl font-black text-purple-500 mt-2">0.98</p>
                  <p className="text-[11px] text-slate-500 mt-1">Within standard tolerance</p>
                </div>
              </div>

              {/* Project Cost Breakdown Table */}
              <div
                className={`p-6 rounded-2xl border ${
                  isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                }`}
              >
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <DollarSign className="w-5 h-5 text-emerald-500" />
                    <span>Project Financial Variance & Utilization</span>
                  </h3>
                  <Link
                    to="/project-manager/budget-expenses"
                    className="text-xs font-bold text-blue-600 dark:text-cyan-400 hover:underline flex items-center gap-1"
                  >
                    <span>Detailed Expense Ledger</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 uppercase font-semibold">
                        <th className="pb-3 pl-2">Project</th>
                        <th className="pb-3 text-right">Planned Budget</th>
                        <th className="pb-3 text-right">Actual Spent</th>
                        <th className="pb-3 text-right">Remaining</th>
                        <th className="pb-3 text-right">Burn Rate</th>
                        <th className="pb-3 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                      {(dashboardData?.budgetOverview?.projectComparisons || []).map((p) => {
                        const isOver = p.utilization > 100;
                        return (
                          <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/40">
                            <td className="py-3.5 pl-2">
                              <span className="font-bold text-slate-900 dark:text-white block">{p.name}</span>
                              <span className="text-[10px] text-slate-400 font-mono">{p.code}</span>
                            </td>
                            <td className="py-3.5 text-right font-semibold text-slate-700 dark:text-slate-300">
                              ETB {(p.plannedBudget || 0).toLocaleString()}
                            </td>
                            <td className="py-3.5 text-right font-bold text-blue-600 dark:text-cyan-400">
                              ETB {(p.actualExpenditure || 0).toLocaleString()}
                            </td>
                            <td className="py-3.5 text-right font-semibold text-emerald-600 dark:text-emerald-400">
                              ETB {(p.remaining || 0).toLocaleString()}
                            </td>
                            <td className="py-3.5 text-right">
                              <div className="inline-flex items-center gap-2">
                                <span className="font-bold">{p.utilization}%</span>
                                <div className="w-16 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${
                                      isOver ? "bg-rose-500" : p.utilization > 85 ? "bg-amber-500" : "bg-emerald-500"
                                    }`}
                                    style={{ width: `${Math.min(100, p.utilization)}%` }}
                                  />
                                </div>
                              </div>
                            </td>
                            <td className="py-3.5 text-center">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                                  isOver
                                    ? "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300"
                                    : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                                }`}
                              >
                                {isOver ? "Over Budget" : "Healthy"}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 3: RESOURCE UTILIZATION (Workforce & Materials)       */}
          {/* ========================================================= */}
          {activeTab === "resources" && (
            <div className="space-y-6">
              {/* Workforce & Material Overview Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div
                  className={`p-5 rounded-2xl border ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Crew Pool</span>
                  <p className="text-2xl font-black text-slate-900 dark:text-white mt-2">
                    {workforceData?.summary?.totalWorkers || 148}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">Registered trade workers</p>
                </div>

                <div
                  className={`p-5 rounded-2xl border ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Active On-Site</span>
                  <p className="text-2xl font-black text-emerald-500 mt-2">
                    {workforceData?.summary?.activeOnSiteToday || 112}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">Clocked in today</p>
                </div>

                <div
                  className={`p-5 rounded-2xl border ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Materials Tracked</span>
                  <p className="text-2xl font-black text-blue-600 dark:text-cyan-400 mt-2">
                    {materialData?.summary?.inventoryItemsTracked || 24}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">Catalog items</p>
                </div>

                <div
                  className={`p-5 rounded-2xl border ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Low Stock Warnings</span>
                  <p className="text-2xl font-black text-rose-500 mt-2">
                    {materialData?.summary?.lowStockAlerts || 3}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">Restock required</p>
                </div>
              </div>

              {/* Trade Breakdown Grid */}
              <div
                className={`p-6 rounded-2xl border ${
                  isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                }`}
              >
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <HardHat className="w-5 h-5 text-amber-500" />
                    <span>Workforce Trade Allocation</span>
                  </h3>
                  <Link
                    to="/project-manager/workforce"
                    className="text-xs font-bold text-blue-600 dark:text-cyan-400 hover:underline flex items-center gap-1"
                  >
                    <span>Full Workforce Roster</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  {[
                    { trade: "Carpenters", count: 28, color: "text-amber-500", icon: Wrench },
                    { trade: "Masons", count: 34, color: "text-blue-500", icon: Layers },
                    { trade: "Electricians", count: 18, color: "text-yellow-500", icon: Zap },
                    { trade: "Plumbers", count: 14, color: "text-cyan-500", icon: Wrench },
                    { trade: "Operators", count: 12, color: "text-emerald-500", icon: Truck },
                    { trade: "Laborers", count: 42, color: "text-indigo-500", icon: Users },
                  ].map((t, idx) => {
                    const TradeIcon = t.icon;
                    return (
                      <div
                        key={idx}
                        className={`p-3.5 rounded-xl border text-center ${
                          isDark ? "bg-slate-900/40 border-slate-800" : "bg-slate-50 border-slate-200/60"
                        }`}
                      >
                        <TradeIcon className={`w-5 h-5 mx-auto ${t.color}`} />
                        <span className="text-lg font-black text-slate-900 dark:text-white block mt-1">
                          {t.count}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-400">{t.trade}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 4: PORTFOLIO PERFORMANCE (KPIs & Health Matrix)       */}
          {/* ========================================================= */}
          {activeTab === "performance" && (
            <div className="space-y-6">
              {/* Core Construction KPIs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div
                  className={`p-6 rounded-2xl border ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800/80">
                      <Clock className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                    </div>
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">SPI</span>
                  </div>
                  <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mt-3">
                    Schedule Performance Index
                  </p>
                  <p className="text-3xl font-black mt-1 text-emerald-600 dark:text-emerald-400">1.04</p>
                  <p className="text-[11px] font-semibold text-slate-400 mt-1">Optimal Schedule Velocity</p>
                </div>

                <div
                  className={`p-6 rounded-2xl border ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800/80">
                      <BarChart3 className="w-5 h-5 text-blue-600 dark:text-cyan-400" />
                    </div>
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">CPI</span>
                  </div>
                  <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mt-3">
                    Cost Performance Index
                  </p>
                  <p className="text-3xl font-black mt-1 text-blue-600 dark:text-cyan-400">0.98</p>
                  <p className="text-[11px] font-semibold text-slate-400 mt-1">Within Approved Contingency</p>
                </div>

                <div
                  className={`p-6 rounded-2xl border ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800/80">
                      <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                    </div>
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Safety</span>
                  </div>
                  <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mt-3">
                    Lost Time Injury Frequency
                  </p>
                  <p className="text-3xl font-black mt-1 text-emerald-600 dark:text-emerald-400">0.0</p>
                  <p className="text-[11px] font-semibold text-slate-400 mt-1">Zero Recordable Incidents</p>
                </div>

                <div
                  className={`p-6 rounded-2xl border ${
                    isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800/80">
                      <Zap className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                    </div>
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Velocity</span>
                  </div>
                  <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mt-3">
                    Material Requisition SLA
                  </p>
                  <p className="text-3xl font-black mt-1 text-purple-600 dark:text-purple-400">3.4 hrs</p>
                  <p className="text-[11px] font-semibold text-slate-400 mt-1">Average Turnaround</p>
                </div>
              </div>

              {/* Portfolio Health Assessment Table */}
              <div
                className={`p-6 rounded-2xl border ${
                  isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                }`}
              >
                <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                  <Activity className="w-5 h-5 text-blue-500" />
                  <span>Portfolio Health Assessment</span>
                </h2>

                <div className="space-y-3">
                  {assignedProjects.map((p) => {
                    const isHealthy = p.scheduleStatus !== "Delayed";
                    return (
                      <div
                        key={p.id}
                        className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          isDark ? "bg-slate-900/40 border-slate-800" : "bg-slate-50 border-slate-200/60"
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="font-bold text-sm text-slate-900 dark:text-white">{p.projectName}</h4>
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                              {p.projectCode}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Assigned Engineer: {p.siteEngineer?.fullName || "Site Engineer"} • Status: {p.status}
                          </p>
                        </div>

                        <div className="flex items-center gap-4">
                          <div className="text-right">
                            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                              {p.completionPercent}% Complete
                            </span>
                            <p className="text-[11px] text-slate-400">Schedule: {p.scheduleStatus || "On Track"}</p>
                          </div>
                          <span
                            className={`px-3 py-1 rounded-full text-xs font-bold shrink-0 ${
                              isHealthy
                                ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                                : "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300"
                            }`}
                          >
                            {p.health || (isHealthy ? "Good Condition" : "Action Required")}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* ========================================================= */}
      {/* INSPECTION & REVIEW MODAL                                 */}
      {/* ========================================================= */}
      {selectedReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div
            className={`w-full max-w-xl rounded-2xl shadow-2xl border p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150 ${
              isDark ? "bg-[#0b172d] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <div className="flex items-start justify-between border-b pb-3 border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-base font-bold">
                  {selectedReport.reportTitle || selectedReport.title || "Daily Progress Report"}
                </h3>
                <p className="text-xs text-blue-600 dark:text-cyan-400 mt-0.5">
                  {selectedReport.projectName || selectedReport.project?.projectName} • By{" "}
                  {selectedReport.siteEngineer?.fullName || selectedReport.siteEngineer || "Site Engineer"}
                </p>
              </div>
              <button
                onClick={() => setSelectedReport(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs max-h-[60vh] overflow-y-auto pr-1">
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                <span className="font-bold text-emerald-600 dark:text-emerald-400 uppercase text-[10px] tracking-wider">
                  Reported Progress
                </span>
                <p className="font-semibold text-emerald-700 dark:text-emerald-300 mt-1">
                  {selectedReport.reportedProgress ||
                    (selectedReport.workProgressPercentage != null
                      ? `${selectedReport.workProgressPercentage}% Complete`
                      : "Work in progress")}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                <span className="font-bold uppercase text-[10px] tracking-wider text-slate-400">
                  Issues, Impediments & Delays
                </span>
                <p className="text-slate-700 dark:text-slate-300 mt-1">
                  {selectedReport.issuesOrDelays || selectedReport.impediments || "No operational delays reported."}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                  <span className="font-bold uppercase text-[10px] tracking-wider text-slate-400">Weather Condition</span>
                  <p className="font-semibold text-slate-800 dark:text-slate-200 mt-1">
                    {selectedReport.weatherConditions || "Clear / Favorable"}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                  <span className="font-bold uppercase text-[10px] tracking-wider text-slate-400">Labor Crew On Site</span>
                  <p className="font-semibold text-slate-800 dark:text-slate-200 mt-1">
                    {selectedReport.laborCount || "—"} Workers
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                <span className="font-bold uppercase text-[10px] tracking-wider text-slate-400">Active Machinery</span>
                <p className="text-slate-700 dark:text-slate-300 mt-1">
                  {selectedReport.equipmentActive || "Standard tools, concrete mixer, and scaffolding active."}
                </p>
              </div>

              {/* Reviewer Notes Input */}
              <div className="space-y-1 pt-1">
                <label className="font-bold uppercase text-[10px] tracking-wider text-slate-400">
                  Project Manager Reviewer Notes
                </label>
                <textarea
                  rows={2}
                  value={reviewerNotes}
                  onChange={(e) => setReviewerNotes(e.target.value)}
                  placeholder="Enter comments, verification confirmation, or action instructions..."
                  className={`w-full p-2.5 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/30 ${
                    isDark
                      ? "bg-slate-900/90 border-slate-700 text-white placeholder-slate-500"
                      : "bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400"
                  }`}
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-800">
              <span className="text-[11px] text-slate-400">
                Date: {selectedReport.submissionDate || "Today"}
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setSelectedReport(null)}
                  className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 font-bold text-xs"
                >
                  Close
                </button>
                {(selectedReport.reviewStatus || "Pending").toLowerCase() !== "reviewed" && (
                  <button
                    onClick={() => handleReviewReport(selectedReport.id)}
                    disabled={reviewingAction}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-xs uppercase tracking-wider shadow-md shadow-blue-500/20 transition-all hover:scale-[1.02] disabled:opacity-50"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{reviewingAction ? "Acknowledging..." : "Acknowledge & Mark Reviewed"}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
