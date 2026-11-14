import { useState, useEffect, useMemo } from "react";
import {
  Wallet,
  FileSpreadsheet,
  PiggyBank,
  AlertTriangle,
  Search,
  Calendar,
  ChevronRight,
  ChevronLeft,
  X,
  TrendingUp,
  BarChart3,
  PieChart as PieChartIcon,
  RefreshCw,
  Loader2,
  DollarSign,
  PlusCircle,
  FileText,
  CheckCircle2,
  Lightbulb,
  Building2,
  AlertCircle,
  ShieldCheck,
  Send,
  ArrowRight,
  ExternalLink,
  History,
  Layers,
} from "lucide-react";
import { projectManagerService } from "../../services/project-manager/projectManagerService.js";
import { useTheme } from "../../contexts/ThemeContext.jsx";

export default function BudgetExpensesPage() {
  const { isDark } = useTheme();

  // --- Main State ---
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  // Filters
  const [selectedProject, setSelectedProject] = useState("ALL");
  const [dateRange, setDateRange] = useState("6months"); // "3months" | "6months" | "year" | "all"
  const [searchQuery, setSearchQuery] = useState("");

  // Dashboard Data from API
  const [dashboardData, setDashboardData] = useState({
    summary: {
      totalBudget: 1000000,
      totalExpenses: 640000,
      remainingBudget: 360000,
      utilizationPercentage: 64,
      overBudgetProjectsCount: 1,
      currency: "USD",
    },
    budgetVsActual: [],
    expenseBreakdown: { categories: [], totalAmount: 640000 },
    recentExpenses: [],
    alerts: [],
    projectSummary: [],
    insights: [],
    projects: [],
  });

  // --- Modals & Drawers State ---
  const [adjustmentModalOpen, setAdjustmentModalOpen] = useState(false);
  const [adjustmentSubmitting, setAdjustmentSubmitting] = useState(false);
  const [adjustmentSuccessMsg, setAdjustmentSuccessMsg] = useState("");
  const [adjustmentForm, setAdjustmentForm] = useState({
    projectId: "",
    currentBudget: 0,
    requestedAmount: "",
    reason: "",
    materialsAllocation: "",
    laborAllocation: "",
    equipmentAllocation: "",
    transportationAllocation: "",
    otherAllocation: "",
  });

  // Project Details Drawer State
  const [projectDrawerOpen, setProjectDrawerOpen] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [projectDetails, setProjectDetails] = useState(null);
  const [projectDetailsLoading, setProjectDetailsLoading] = useState(false);

  // Expense Details Drawer State (Read-Only)
  const [expenseDrawerOpen, setExpenseDrawerOpen] = useState(false);
  const [selectedExpense, setSelectedExpense] = useState(null);

  // All Alerts Modal State
  const [alertsModalOpen, setAlertsModalOpen] = useState(false);
  const [alertsFilter, setAlertsFilter] = useState("ALL");

  // Chart Tooltip Hover State
  const [hoveredBarIndex, setHoveredBarIndex] = useState(null);
  const [hoveredSlice, setHoveredSlice] = useState(null);

  // --- Currency Formatter ---
  const formatCurrency = (val, prefix = "$") => {
    const num = Number(val || 0);
    if (num < 0) {
      return `-${prefix}${Math.abs(num).toLocaleString()}`;
    }
    return `${prefix}${num.toLocaleString()}`;
  };

  // --- Fetch Dashboard Data ---
  const fetchDashboard = async (isManualRefresh = false) => {
    try {
      if (isManualRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);

      const params = {
        projectId: selectedProject !== "ALL" ? selectedProject : undefined,
        dateRange,
        search: searchQuery,
      };

      const res = await projectManagerService.getBudgetSummary(params);

      if (res?.success && res.data) {
        setDashboardData(res.data);
        // Default adjustment modal project if not set
        if (!adjustmentForm.projectId && res.data.projects?.length > 0) {
          const firstProj = res.data.projects[0];
          setAdjustmentForm((prev) => ({
            ...prev,
            projectId: firstProj.id,
            currentBudget: Number(firstProj.budget || 0),
          }));
        }
      } else {
        setError(res?.message || "Failed to load budget data.");
      }
    } catch (err) {
      console.error("Budget fetch error:", err);
      setError("Unable to connect to financial monitoring service.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, [selectedProject, dateRange]);

  // --- Open Project Details Drawer ---
  const handleOpenProjectDetails = async (projectId) => {
    setSelectedProjectId(projectId);
    setProjectDrawerOpen(true);
    setProjectDetailsLoading(true);
    try {
      const res = await projectManagerService.getProjectBudgetDetails(projectId);
      if (res?.success && res.data) {
        setProjectDetails(res.data);
      }
    } catch (err) {
      console.error("Project budget details error:", err);
    } finally {
      setProjectDetailsLoading(false);
    }
  };

  // --- Open Adjustment Modal for a specific project ---
  const handleOpenAdjustmentModal = (proj = null) => {
    const targetProj = proj || (dashboardData.projects || [])[0];
    if (targetProj) {
      setAdjustmentForm({
        projectId: targetProj.id,
        currentBudget: Number(targetProj.budget || 0),
        requestedAmount: "",
        reason: "",
        materialsAllocation: "",
        laborAllocation: "",
        equipmentAllocation: "",
        transportationAllocation: "",
        otherAllocation: "",
      });
    }
    setAdjustmentSuccessMsg("");
    setAdjustmentModalOpen(true);
  };

  // --- Handle Adjustment Form Submission ---
  const handleSubmitAdjustment = async (e) => {
    e.preventDefault();
    try {
      setAdjustmentSubmitting(true);
      const payload = {
        projectId: adjustmentForm.projectId,
        requestedAmount: parseFloat(adjustmentForm.requestedAmount),
        reason: adjustmentForm.reason,
        categoryAllocations: {
          materials: parseFloat(adjustmentForm.materialsAllocation || 0),
          labor: parseFloat(adjustmentForm.laborAllocation || 0),
          equipment: parseFloat(adjustmentForm.equipmentAllocation || 0),
          transportation: parseFloat(adjustmentForm.transportationAllocation || 0),
          other: parseFloat(adjustmentForm.otherAllocation || 0),
        },
      };

      const res = await projectManagerService.submitBudgetAdjustmentRequest(payload);
      if (res?.success) {
        setAdjustmentSuccessMsg(res.message || "Adjustment request submitted successfully.");
        setTimeout(() => {
          setAdjustmentModalOpen(false);
          fetchDashboard();
        }, 1800);
      } else {
        alert(res?.message || "Failed to submit adjustment request.");
      }
    } catch (err) {
      alert(err.message || "Error submitting adjustment request.");
    } finally {
      setAdjustmentSubmitting(false);
    }
  };

  // --- Donut Chart Geometry ---
  const donutData = dashboardData.expenseBreakdown?.categories || [
    { name: "Materials", amount: 256000, percentage: 40, color: "#2563eb" },
    { name: "Labor", amount: 179200, percentage: 28, color: "#10b981" },
    { name: "Equipment", amount: 96000, percentage: 15, color: "#f59e0b" },
    { name: "Transportation", amount: 64000, percentage: 10, color: "#8b5cf6" },
    { name: "Other", amount: 44800, percentage: 7, color: "#06b6d4" },
  ];

  const totalBreakdownAmt = dashboardData.expenseBreakdown?.totalAmount || 640000;

  // Build SVG arc paths for donut
  const donutArcs = useMemo(() => {
    let cumulative = 0;
    const radius = 68;
    const innerRadius = 46;
    const cx = 85;
    const cy = 85;

    return donutData.map((slice) => {
      const startAngle = (cumulative / 100) * 2 * Math.PI - Math.PI / 2;
      cumulative += slice.percentage;
      const endAngle = (cumulative / 100) * 2 * Math.PI - Math.PI / 2;

      const x1 = cx + radius * Math.cos(startAngle);
      const y1 = cy + radius * Math.sin(startAngle);
      const x2 = cx + radius * Math.cos(endAngle);
      const y2 = cy + radius * Math.sin(endAngle);

      const ix1 = cx + innerRadius * Math.cos(endAngle);
      const iy1 = cy + innerRadius * Math.sin(endAngle);
      const ix2 = cx + innerRadius * Math.cos(startAngle);
      const iy2 = cy + innerRadius * Math.sin(startAngle);

      const largeArc = slice.percentage > 50 ? 1 : 0;

      const pathData = `M ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} L ${ix1} ${iy1} A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${ix2} ${iy2} Z`;

      return {
        ...slice,
        pathData,
      };
    });
  }, [donutData]);

  // --- Bar Chart Geometry ---
  const barChartProjects = (dashboardData.budgetVsActual || []).length > 0
    ? dashboardData.budgetVsActual
    : [
        { name: "Building A", budget: 500000, actual: 320000 },
        { name: "Road Project B", budget: 300000, actual: 310000 },
        { name: "Building C", budget: 200000, actual: 150000 },
      ];

  const maxBarValue = 500000; // 500K scale matching mockup
  const chartHeight = 150;

  return (
    <div className="space-y-6 pb-14 transition-colors duration-200">
      {/* =========================================================================
          1. PAGE HEADER & FILTER CONTROLS
          ========================================================================= */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Budget & Expenses
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Monitor project budgets, track expenses, and analyze financial performance.
          </p>
        </div>

        {/* Top Controls: Project Filter, Date Range, Request Adjustment Button */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Project Selector */}
          <div className="relative">
            <select
              value={selectedProject}
              onChange={(e) => setSelectedProject(e.target.value)}
              className="appearance-none bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium rounded-xl px-3 py-2 pr-8 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
            >
              <option value="ALL">All Projects</option>
              {(dashboardData.projects || []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.projectName}
                </option>
              ))}
            </select>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 rotate-90 pointer-events-none" />
          </div>

          {/* Date Range Selector matching mockup */}
          <div className="relative">
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              className="appearance-none bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium rounded-xl pl-8 pr-7 py-2 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
            >
              <option value="6months">Last 6 Months</option>
              <option value="3months">Last 3 Months</option>
              <option value="year">This Year</option>
              <option value="all">All Dates</option>
            </select>
            <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 rotate-90 pointer-events-none" />
          </div>

          {/* Request Adjustment Button */}
          <button
            onClick={() => handleOpenAdjustmentModal()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-sm transition-colors"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Request Adjustment</span>
          </button>

          {/* Refresh Button */}
          <button
            onClick={() => fetchDashboard(true)}
            disabled={refreshing}
            className="p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700 shadow-sm transition-colors"
            title="Refresh Data"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin text-blue-600" : ""}`} />
          </button>
        </div>
      </div>

      {/* Error Notice */}
      {error && (
        <div className="p-4 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 rounded-2xl flex items-center justify-between text-rose-800 dark:text-rose-300 text-xs">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
            <span>{error}</span>
          </div>
          <button onClick={() => fetchDashboard()} className="font-bold underline">
            Retry
          </button>
        </div>
      )}

      {/* =========================================================================
          2. FIVE FINANCIAL SUMMARY CARDS (Matching Mockup Precisely)
          ========================================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        {/* Card 1: Total Budget */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl p-4.5 border border-slate-200/80 dark:border-slate-700/80 shadow-xs flex items-center gap-3.5 hover:shadow-md transition-shadow">
          <div className="p-3 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-xl shrink-0">
            <Wallet className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Total Budget</span>
            <div className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
              {loading ? (
                <div className="h-6 w-20 bg-slate-200 dark:bg-slate-700 animate-pulse rounded" />
              ) : (
                formatCurrency(dashboardData.summary?.totalBudget || 1000000)
              )}
            </div>
          </div>
        </div>

        {/* Card 2: Total Expenses */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl p-4.5 border border-slate-200/80 dark:border-slate-700/80 shadow-xs flex items-center gap-3.5 hover:shadow-md transition-shadow">
          <div className="p-3 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-xl shrink-0">
            <FileSpreadsheet className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Total Expenses</span>
            <div className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
              {loading ? (
                <div className="h-6 w-20 bg-slate-200 dark:bg-slate-700 animate-pulse rounded" />
              ) : (
                formatCurrency(dashboardData.summary?.totalExpenses || 640000)
              )}
            </div>
          </div>
        </div>

        {/* Card 3: Remaining Budget */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl p-4.5 border border-slate-200/80 dark:border-slate-700/80 shadow-xs flex items-center gap-3.5 hover:shadow-md transition-shadow">
          <div className="p-3 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-xl shrink-0">
            <PiggyBank className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Remaining Budget</span>
            <div className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
              {loading ? (
                <div className="h-6 w-20 bg-slate-200 dark:bg-slate-700 animate-pulse rounded" />
              ) : (
                formatCurrency(dashboardData.summary?.remainingBudget || 360000)
              )}
            </div>
          </div>
        </div>

        {/* Card 4: Budget Utilization (Circular Progress Ring matching Mockup) */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl p-4.5 border border-slate-200/80 dark:border-slate-700/80 shadow-xs flex items-center gap-3.5 hover:shadow-md transition-shadow">
          {/* Circular SVG Ring */}
          <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
            <svg className="w-12 h-12 transform -rotate-90">
              <circle
                cx="24"
                cy="24"
                r="19"
                stroke="currentColor"
                strokeWidth="4"
                className="text-slate-100 dark:text-slate-700"
                fill="transparent"
              />
              <circle
                cx="24"
                cy="24"
                r="19"
                stroke="#6366f1"
                strokeWidth="4"
                fill="transparent"
                strokeDasharray={119.38}
                strokeDashoffset={119.38 - (119.38 * (dashboardData.summary?.utilizationPercentage || 64)) / 100}
                strokeLinecap="round"
              />
            </svg>
            <span className="absolute text-[11px] font-bold text-slate-800 dark:text-slate-100">
              {dashboardData.summary?.utilizationPercentage || 64}%
            </span>
          </div>
          <div>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Budget Utilization</span>
            <div className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
              {dashboardData.summary?.utilizationPercentage || 64}%
            </div>
          </div>
        </div>

        {/* Card 5: Over Budget Projects */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl p-4.5 border border-slate-200/80 dark:border-slate-700/80 shadow-xs flex items-center gap-3.5 hover:shadow-md transition-shadow">
          <div className="p-3 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 rounded-xl shrink-0">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Over Budget Projects</span>
            <div className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
              {loading ? (
                <div className="h-6 w-8 bg-slate-200 dark:bg-slate-700 animate-pulse rounded" />
              ) : (
                dashboardData.summary?.overBudgetProjectsCount ?? 1
              )}
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================================
          3. MIDDLE SECTION: BUDGET VS ACTUAL (BAR) & EXPENSE BREAKDOWN (DONUT)
          ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Budget vs Actual Expenses Bar Chart (7 cols) */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-200/80 dark:border-slate-700/80 shadow-xs flex flex-col justify-between">
          <div>
            {/* Header with Title and Legend */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-blue-600" />
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Budget vs Actual Expenses
                </h2>
              </div>
              <div className="flex items-center gap-4 text-xs font-medium">
                <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block" />
                  <span>Budget</span>
                </div>
                <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
                  <span>Actual</span>
                </div>
              </div>
            </div>

            {/* Bar Chart Area */}
            <div className="relative pt-4 pb-2">
              {/* Y-axis Grid Lines */}
              <div className="space-y-6 text-[10px] text-slate-400 dark:text-slate-500 font-mono">
                {["400K", "300K", "200K", "100K", "0K"].map((tick, i) => (
                  <div key={tick} className="flex items-center gap-3">
                    <span className="w-8 text-right shrink-0">{tick}</span>
                    <div className="w-full border-b border-slate-100 dark:border-slate-700/60" />
                  </div>
                ))}
              </div>

              {/* Bar Columns Container */}
              <div className="absolute inset-x-0 bottom-6 left-12 flex items-end justify-around px-4 h-40">
                {barChartProjects.map((proj, idx) => {
                  const budgetHeight = Math.min(100, Math.round((proj.budget / maxBarValue) * 100));
                  const actualHeight = Math.min(100, Math.round((proj.actual / maxBarValue) * 100));

                  const isHovered = hoveredBarIndex === idx;

                  return (
                    <div
                      key={proj.name}
                      onMouseEnter={() => setHoveredBarIndex(idx)}
                      onMouseLeave={() => setHoveredBarIndex(null)}
                      className="flex flex-col items-center gap-2 cursor-pointer group"
                    >
                      {/* Paired Bars (Budget: Blue, Actual: Amber/Orange) */}
                      <div className="flex items-end gap-1.5 h-36">
                        {/* Budget Bar */}
                        <div className="flex flex-col items-center">
                          <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 mb-1 opacity-90">
                            {Math.round(proj.budget / 1000)}K
                          </span>
                          <div
                            style={{ height: `${budgetHeight}%` }}
                            className="w-11 bg-blue-600 rounded-t-sm transition-all duration-300 group-hover:brightness-110 shadow-xs"
                          />
                        </div>

                        {/* Actual Bar */}
                        <div className="flex flex-col items-center">
                          <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 mb-1 opacity-90">
                            {Math.round(proj.actual / 1000)}K
                          </span>
                          <div
                            style={{ height: `${actualHeight}%` }}
                            className={`w-11 rounded-t-sm transition-all duration-300 group-hover:brightness-110 shadow-xs ${
                              proj.actual > proj.budget ? "bg-amber-500" : "bg-amber-500"
                            }`}
                          />
                        </div>
                      </div>

                      {/* Project Label below */}
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 truncate max-w-[120px] text-center mt-1">
                        {proj.name}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Expense Breakdown Donut Chart (5 cols) */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-200/80 dark:border-slate-700/80 shadow-xs flex flex-col justify-between">
          <div>
            {/* Header */}
            <div className="flex items-center gap-2 mb-4">
              <PieChartIcon className="w-5 h-5 text-blue-600" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Expense Breakdown
              </h2>
            </div>

            {/* Donut and Legend Grid matching Mockup */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center mt-2">
              {/* Donut SVG with Center Text */}
              <div className="sm:col-span-6 flex justify-center relative">
                <svg viewBox="0 0 170 170" className="w-44 h-44 transform -rotate-90">
                  {donutArcs.map((arc) => (
                    <path
                      key={arc.name}
                      d={arc.pathData}
                      fill={arc.color}
                      className="transition-transform duration-200 hover:opacity-90 cursor-pointer"
                      onMouseEnter={() => setHoveredSlice(arc)}
                      onMouseLeave={() => setHoveredSlice(null)}
                    />
                  ))}
                </svg>

                {/* Center Value */}
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-lg font-black text-slate-900 dark:text-white leading-none">
                    ${Math.round(totalBreakdownAmt / 1000)}K
                  </span>
                  <span className="text-[10px] text-slate-400 font-medium mt-0.5">
                    Total
                  </span>
                </div>
              </div>

              {/* Legend List on Right matching Mockup */}
              <div className="sm:col-span-6 space-y-2.5">
                {donutData.map((cat) => (
                  <div key={cat.name} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span className="text-slate-600 dark:text-slate-300 font-medium">
                        {cat.name}
                      </span>
                    </div>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {cat.percentage}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================================
          4. THIRD SECTION: RECENT EXPENSES TABLE & BUDGET ALERTS
          ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Recent Expenses Table (7 cols) */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 shadow-xs overflow-hidden">
          <div className="p-5 border-b border-slate-200/80 dark:border-slate-700 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-blue-600" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Recent Expenses
              </h2>
            </div>
            <button
              onClick={() => {
                // Open all expenses view
                const firstExp = (dashboardData.recentExpenses || [])[0];
                if (firstExp) {
                  setSelectedExpense(firstExp);
                  setExpenseDrawerOpen(true);
                }
              }}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 flex items-center gap-1 transition-colors"
            >
              View All <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-700 font-semibold text-slate-400 uppercase tracking-wider bg-slate-50/50 dark:bg-slate-800/50">
                  <th className="py-3 px-5">ID</th>
                  <th className="py-3 px-5">Description</th>
                  <th className="py-3 px-5">Category</th>
                  <th className="py-3 px-5">Amount</th>
                  <th className="py-3 px-5">Date</th>
                  <th className="py-3 px-5 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60 font-medium">
                {loading ? (
                  [...Array(4)].map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td colSpan={6} className="py-3.5 px-5">
                        <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded w-full" />
                      </td>
                    </tr>
                  ))
                ) : (dashboardData.recentExpenses || []).length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400">
                      No expense records found.
                    </td>
                  </tr>
                ) : (
                  (dashboardData.recentExpenses || []).slice(0, 4).map((exp) => (
                    <tr
                      key={exp.id}
                      onClick={() => {
                        setSelectedExpense(exp);
                        setExpenseDrawerOpen(true);
                      }}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-750/50 transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 px-5 font-mono font-bold text-slate-900 dark:text-white">
                        {exp.id}
                      </td>
                      <td className="py-3.5 px-5 text-slate-800 dark:text-slate-200 truncate max-w-[170px]">
                        {exp.description}
                      </td>
                      <td className="py-3.5 px-5 text-slate-600 dark:text-slate-300">
                        {exp.category}
                      </td>
                      <td className="py-3.5 px-5 font-bold text-slate-900 dark:text-white">
                        ${exp.amount?.toLocaleString()}
                      </td>
                      <td className="py-3.5 px-5 text-slate-500 dark:text-slate-400">
                        {exp.dateFormatted}
                      </td>
                      <td className="py-3.5 px-5 text-center">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
                          Recorded
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: Budget Alerts (5 cols matching Mockup) */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-200/80 dark:border-slate-700/80 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-5 h-5 text-amber-500" />
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Budget Alerts
                </h2>
              </div>
              <button
                onClick={() => setAlertsModalOpen(true)}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 flex items-center gap-1 transition-colors"
              >
                View All <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Alerts List matching mockup */}
            <div className="space-y-4">
              {(dashboardData.alerts || []).slice(0, 3).map((alert) => {
                let iconColor = "bg-amber-100 text-amber-600";
                if (alert.severity === "INFO") iconColor = "bg-blue-100 text-blue-600";
                if (alert.severity === "CRITICAL") iconColor = "bg-rose-100 text-rose-600";

                return (
                  <div
                    key={alert.id}
                    onClick={() => setAlertsModalOpen(true)}
                    className="flex items-start gap-3 p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700/50 cursor-pointer transition-colors"
                  >
                    <div className={`w-5 h-5 rounded-full ${iconColor} flex items-center justify-center shrink-0 mt-0.5 text-xs font-bold`}>
                      !
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white leading-tight truncate">
                        {alert.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                        {alert.description}
                      </div>
                    </div>
                    <span className="text-[10px] text-slate-400 shrink-0 font-medium">
                      {alert.dateFormatted}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================================
          5. BOTTOM SECTION: PROJECT FINANCIAL SUMMARY & KEY INSIGHTS
          ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Project Financial Summary Table (7 cols) */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 shadow-xs overflow-hidden">
          <div className="p-5 border-b border-slate-200/80 dark:border-slate-700 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-blue-600" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Project Financial Summary
              </h2>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-700 font-semibold text-slate-400 uppercase tracking-wider bg-slate-50/50 dark:bg-slate-800/50">
                  <th className="py-3 px-5">Project</th>
                  <th className="py-3 px-5">Budget</th>
                  <th className="py-3 px-5">Expenses</th>
                  <th className="py-3 px-5">Remaining</th>
                  <th className="py-3 px-5 text-center">Utilization</th>
                  <th className="py-3 px-5 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60 font-medium">
                {(dashboardData.projectSummary || []).slice(0, 3).map((p) => {
                  const isOver = p.remaining < 0;
                  return (
                    <tr
                      key={p.projectId}
                      onClick={() => handleOpenProjectDetails(p.projectId)}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-750/50 transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 px-5 font-bold text-slate-900 dark:text-white">
                        {p.shortName}
                      </td>
                      <td className="py-3.5 px-5 text-slate-800 dark:text-slate-200">
                        ${p.budget.toLocaleString()}
                      </td>
                      <td className="py-3.5 px-5 text-slate-800 dark:text-slate-200">
                        ${p.expenses.toLocaleString()}
                      </td>
                      <td className={`py-3.5 px-5 font-bold ${isOver ? "text-rose-600 dark:text-rose-400" : "text-slate-900 dark:text-white"}`}>
                        {formatCurrency(p.remaining)}
                      </td>
                      <td className="py-3.5 px-5 text-center font-bold text-slate-800 dark:text-slate-200">
                        {p.utilization}%
                      </td>
                      <td className="py-3.5 px-5 text-center">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                            p.status === "Over Budget"
                              ? "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300"
                              : "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300"
                          }`}
                        >
                          {p.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: Key Insights Card with Crane Illustration (5 cols) */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-200/80 dark:border-slate-700/80 shadow-xs relative overflow-hidden flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-4">
              <Lightbulb className="w-5 h-5 text-amber-500" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Key Insights
              </h2>
            </div>

            {/* Bullets with green checks matching Mockup */}
            <div className="space-y-3.5 pr-16 z-10 relative">
              <div className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>Overall budget utilization is 64%, which is healthy.</span>
              </div>
              <div className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>Road Project B is over budget. Review recent expenses.</span>
              </div>
              <div className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>Material costs are increasing, consider bulk purchase.</span>
              </div>
            </div>
          </div>

          {/* Construction Crane & Building Illustration matching Mockup */}
          <div className="absolute right-2 bottom-1 w-32 h-28 pointer-events-none opacity-80 dark:opacity-60 flex items-end justify-end">
            <svg viewBox="0 0 140 120" className="w-full h-full">
              {/* Building silhouettes */}
              <rect x="75" y="55" width="40" height="60" fill="#93c5fd" rx="2" />
              <rect x="85" y="65" width="6" height="8" fill="#ffffff" opacity="0.8" />
              <rect x="98" y="65" width="6" height="8" fill="#ffffff" opacity="0.8" />
              <rect x="85" y="80" width="6" height="8" fill="#ffffff" opacity="0.8" />
              <rect x="98" y="80" width="6" height="8" fill="#ffffff" opacity="0.8" />
              <rect x="85" y="95" width="6" height="8" fill="#ffffff" opacity="0.8" />
              <rect x="98" y="95" width="6" height="8" fill="#ffffff" opacity="0.8" />

              <rect x="110" y="70" width="25" height="45" fill="#60a5fa" rx="2" />
              <rect x="116" y="80" width="5" height="6" fill="#ffffff" opacity="0.8" />
              <rect x="125" y="80" width="5" height="6" fill="#ffffff" opacity="0.8" />

              {/* Crane tower & jib */}
              <line x1="125" y1="115" x2="125" y2="15" stroke="#f59e0b" strokeWidth="3" />
              <line x1="85" y1="20" x2="135" y2="20" stroke="#f59e0b" strokeWidth="2.5" />
              <line x1="100" y1="20" x2="125" y2="8" stroke="#f59e0b" strokeWidth="1.5" />
              <line x1="125" y1="8" x2="135" y2="20" stroke="#f59e0b" strokeWidth="1.5" />
              {/* Cable and hook */}
              <line x1="95" y1="20" x2="95" y2="48" stroke="#94a3b8" strokeWidth="1" strokeDasharray="1 1" />
              <rect x="92" y="48" width="6" height="6" fill="#f59e0b" />
            </svg>
          </div>
        </div>
      </div>

      {/* =========================================================================
          6. MODAL: BUDGET ADJUSTMENT REQUEST (Section 9)
          ========================================================================= */}
      {adjustmentModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setAdjustmentModalOpen(false)}
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-xs"
          />

          <div className="relative w-full max-w-xl bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col max-h-[90vh]">
            {/* Header */}
            <div className="p-5 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-blue-50 dark:bg-blue-900/30 text-blue-600 rounded-xl">
                  <PlusCircle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Submit Budget Adjustment Request
                  </h3>
                  <p className="text-xs text-slate-400">
                    Request additional funds or reallocate budget across project categories
                  </p>
                </div>
              </div>
              <button
                onClick={() => setAdjustmentModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmitAdjustment} className="p-6 overflow-y-auto space-y-4 text-xs">
              {adjustmentSuccessMsg && (
                <div className="p-3 bg-emerald-50 text-emerald-800 rounded-xl border border-emerald-200 flex items-center gap-2 font-medium">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{adjustmentSuccessMsg}</span>
                </div>
              )}

              {/* Project Selection */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Project <span className="text-rose-500">*</span>
                </label>
                <select
                  value={adjustmentForm.projectId}
                  onChange={(e) => {
                    const pId = e.target.value;
                    const p = (dashboardData.projects || []).find((x) => x.id === pId);
                    setAdjustmentForm((prev) => ({
                      ...prev,
                      projectId: pId,
                      currentBudget: Number(p?.budget || 0),
                    }));
                  }}
                  required
                  className="w-full p-2.5 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl text-slate-800 dark:text-slate-200 font-medium"
                >
                  {(dashboardData.projects || []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.projectName}
                    </option>
                  ))}
                </select>
              </div>

              {/* Current Budget & Requested Amount */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-500 mb-1">Current Approved Budget</label>
                  <div className="p-2.5 bg-slate-100 dark:bg-slate-750 border border-slate-200 dark:border-slate-600 rounded-xl font-bold text-slate-900 dark:text-white">
                    ${adjustmentForm.currentBudget.toLocaleString()}
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Requested Additional ($) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    placeholder="e.g. 25000"
                    value={adjustmentForm.requestedAmount}
                    onChange={(e) => setAdjustmentForm({ ...adjustmentForm, requestedAmount: e.target.value })}
                    required
                    className="w-full p-2.5 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl text-slate-800 dark:text-slate-200 font-bold"
                  />
                </div>
              </div>

              {/* Proposed Revised Budget Preview */}
              {adjustmentForm.requestedAmount && !isNaN(parseFloat(adjustmentForm.requestedAmount)) && (
                <div className="p-3 bg-blue-50 dark:bg-blue-900/30 rounded-xl flex items-center justify-between text-blue-800 dark:text-blue-300 font-semibold">
                  <span>Proposed New Project Budget:</span>
                  <span className="text-sm font-black">
                    ${(adjustmentForm.currentBudget + parseFloat(adjustmentForm.requestedAmount)).toLocaleString()}
                  </span>
                </div>
              )}

              {/* Justification Reason */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Reason for Adjustment <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={3}
                  placeholder="Explain scope changes, unexpected site conditions, or material price increases..."
                  value={adjustmentForm.reason}
                  onChange={(e) => setAdjustmentForm({ ...adjustmentForm, reason: e.target.value })}
                  required
                  className="w-full p-2.5 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl text-slate-800 dark:text-slate-200"
                />
              </div>

              {/* Proposed Category Allocation Adjustments */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Proposed Category Additions (Optional)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    placeholder="Materials ($)"
                    value={adjustmentForm.materialsAllocation}
                    onChange={(e) => setAdjustmentForm({ ...adjustmentForm, materialsAllocation: e.target.value })}
                    className="p-2 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg text-slate-800 dark:text-slate-200"
                  />
                  <input
                    type="number"
                    placeholder="Labor ($)"
                    value={adjustmentForm.laborAllocation}
                    onChange={(e) => setAdjustmentForm({ ...adjustmentForm, laborAllocation: e.target.value })}
                    className="p-2 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg text-slate-800 dark:text-slate-200"
                  />
                  <input
                    type="number"
                    placeholder="Equipment ($)"
                    value={adjustmentForm.equipmentAllocation}
                    onChange={(e) => setAdjustmentForm({ ...adjustmentForm, equipmentAllocation: e.target.value })}
                    className="p-2 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg text-slate-800 dark:text-slate-200"
                  />
                  <input
                    type="number"
                    placeholder="Transportation ($)"
                    value={adjustmentForm.transportationAllocation}
                    onChange={(e) => setAdjustmentForm({ ...adjustmentForm, transportationAllocation: e.target.value })}
                    className="p-2 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg text-slate-800 dark:text-slate-200"
                  />
                </div>
              </div>

              {/* Informative notice */}
              <p className="text-[11px] text-slate-400 italic">
                * Adjustment requests are reviewed by the General Manager. Approved revisions are applied to the official ledger by Accounting with full audit logging.
              </p>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAdjustmentModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700 font-semibold text-slate-700 dark:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={adjustmentSubmitting}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold flex items-center gap-1.5"
                >
                  {adjustmentSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  <span>Submit Request</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          7. DRAWER: PROJECT FINANCIAL DETAILS (Section 8)
          ========================================================================= */}
      {projectDrawerOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          <div
            onClick={() => setProjectDrawerOpen(false)}
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs"
          />

          <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
            <div className="w-screen max-w-2xl bg-white dark:bg-slate-800 shadow-2xl flex flex-col border-l border-slate-200 dark:border-slate-700">
              {/* Header */}
              <div className="p-6 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                    {projectDetails?.project?.name || "Project Budget Details"}
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Code: {projectDetails?.project?.code} • Detailed Financial Performance
                  </p>
                </div>
                <button
                  onClick={() => setProjectDrawerOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Content */}
              <div className="flex-1 overflow-y-auto p-6 space-y-6 text-xs">
                {projectDetailsLoading ? (
                  <div className="py-20 flex flex-col items-center justify-center text-slate-400 gap-2">
                    <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
                    <span>Loading financial allocations and revisions...</span>
                  </div>
                ) : !projectDetails ? (
                  <div className="text-center py-10 text-slate-400">No project data available.</div>
                ) : (
                  <>
                    {/* Summary Cards */}
                    <div className="grid grid-cols-3 gap-3">
                      <div className="p-3.5 bg-slate-50 dark:bg-slate-700/50 rounded-xl border border-slate-200/60 dark:border-slate-600">
                        <span className="text-[10px] text-slate-400 font-bold uppercase">Approved Budget</span>
                        <div className="text-base font-black text-slate-900 dark:text-white mt-1">
                          ${projectDetails.project?.currentBudget?.toLocaleString()}
                        </div>
                      </div>
                      <div className="p-3.5 bg-slate-50 dark:bg-slate-700/50 rounded-xl border border-slate-200/60 dark:border-slate-600">
                        <span className="text-[10px] text-slate-400 font-bold uppercase">Total Expenses</span>
                        <div className="text-base font-black text-slate-900 dark:text-white mt-1">
                          ${projectDetails.project?.totalExpenses?.toLocaleString()}
                        </div>
                      </div>
                      <div className="p-3.5 bg-blue-50 dark:bg-blue-900/30 rounded-xl border border-blue-200 dark:border-blue-800">
                        <span className="text-[10px] text-blue-600 dark:text-blue-300 font-bold uppercase">Remaining</span>
                        <div className="text-base font-black text-blue-700 dark:text-blue-200 mt-1">
                          {formatCurrency(projectDetails.project?.remainingBudget)}
                        </div>
                      </div>
                    </div>

                    {/* Category Allocations vs Actuals Table */}
                    <div>
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white mb-2">
                        Category Allocations vs Actual Spending
                      </h4>
                      <table className="w-full text-left border-collapse border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
                        <thead>
                          <tr className="bg-slate-50 dark:bg-slate-700/60 text-[10px] text-slate-400 font-semibold uppercase">
                            <th className="p-2.5">Category</th>
                            <th className="p-2.5 text-right">Allocated</th>
                            <th className="p-2.5 text-right">Actual</th>
                            <th className="p-2.5 text-right">Remaining</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                          {projectDetails.categories?.map((c) => (
                            <tr key={c.name}>
                              <td className="p-2.5 font-semibold text-slate-800 dark:text-slate-200">{c.name}</td>
                              <td className="p-2.5 text-right font-medium">${c.allocated.toLocaleString()}</td>
                              <td className="p-2.5 text-right font-medium">${c.actual.toLocaleString()}</td>
                              <td className={`p-2.5 text-right font-bold ${c.remaining < 0 ? "text-rose-600" : "text-emerald-600"}`}>
                                {formatCurrency(c.remaining)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Budget Revision History (Section 8) */}
                    <div>
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white mb-2 flex items-center gap-1.5">
                        <History className="w-4 h-4 text-blue-600" />
                        <span>Budget Revision History</span>
                      </h4>
                      {(projectDetails.revisions || []).length === 0 ? (
                        <p className="text-slate-400 italic">No formal revisions recorded. Budget remains at initial approved level.</p>
                      ) : (
                        <div className="space-y-2">
                          {projectDetails.revisions.map((r) => (
                            <div key={r.id} className="p-3 bg-slate-50 dark:bg-slate-700/40 rounded-xl border border-slate-200 dark:border-slate-600">
                              <div className="flex items-center justify-between font-bold">
                                <span>${r.previousBudget.toLocaleString()} → ${r.revisedBudget.toLocaleString()}</span>
                                <span className="text-emerald-600">+${r.changeAmount.toLocaleString()}</span>
                              </div>
                              <p className="text-slate-600 dark:text-slate-300 mt-1">{r.reason}</p>
                              <div className="text-[10px] text-slate-400 mt-1 flex justify-between">
                                <span>Approved by: {r.approvedByName}</span>
                                <span>{new Date(r.revisionDate).toLocaleDateString()}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          8. DRAWER: EXPENSE DETAILS DRAWER (Read-Only for PM)
          ========================================================================= */}
      {expenseDrawerOpen && selectedExpense && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          <div
            onClick={() => setExpenseDrawerOpen(false)}
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs"
          />

          <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
            <div className="w-screen max-w-md bg-white dark:bg-slate-800 shadow-2xl flex flex-col border-l border-slate-200 dark:border-slate-700">
              <div className="p-5 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between bg-slate-50 dark:bg-slate-750">
                <div>
                  <span className="font-mono text-xs font-bold text-blue-600 dark:text-blue-400">
                    {selectedExpense.id}
                  </span>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                    {selectedExpense.description}
                  </h3>
                </div>
                <button
                  onClick={() => setExpenseDrawerOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-4 text-xs flex-1 overflow-y-auto">
                <div className="p-3 bg-slate-50 dark:bg-slate-700/50 rounded-xl space-y-2">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Amount:</span>
                    <span className="font-bold text-sm text-slate-900 dark:text-white">${selectedExpense.amount?.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Category:</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{selectedExpense.category}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Date:</span>
                    <span>{new Date(selectedExpense.date).toLocaleDateString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Status:</span>
                    <span className="text-emerald-600 font-bold">{selectedExpense.status}</span>
                  </div>
                </div>

                <div className="space-y-2 border-t border-slate-100 dark:border-slate-700 pt-3">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Project:</span>
                    <span className="font-medium text-slate-700 dark:text-slate-200">{selectedExpense.projectName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Vendor / Payee:</span>
                    <span className="font-medium text-slate-700 dark:text-slate-200">{selectedExpense.vendor}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Invoice Ref:</span>
                    <span className="font-mono text-slate-700 dark:text-slate-200">{selectedExpense.invoiceNumber}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Payment Method:</span>
                    <span className="text-slate-700 dark:text-slate-200">{selectedExpense.paymentMethod}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Recorded By:</span>
                    <span className="text-slate-700 dark:text-slate-200">{selectedExpense.recordedBy}</span>
                  </div>
                </div>

                {selectedExpense.notes && (
                  <div className="p-3 bg-slate-50 dark:bg-slate-700/30 rounded-xl">
                    <span className="font-semibold text-slate-500 block mb-1">Auditor Notes:</span>
                    <p className="text-slate-600 dark:text-slate-300 italic">"{selectedExpense.notes}"</p>
                  </div>
                )}
              </div>

              <div className="p-4 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex justify-end">
                <button
                  onClick={() => setExpenseDrawerOpen(false)}
                  className="px-4 py-2 bg-slate-200 dark:bg-slate-700 rounded-xl font-bold"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          9. MODAL: ALL ALERTS
          ========================================================================= */}
      {alertsModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setAlertsModalOpen(false)} className="absolute inset-0 bg-slate-900/50 backdrop-blur-xs" />
          <div className="relative w-full max-w-lg bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col max-h-[85vh]">
            <div className="p-5 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-5 h-5 text-amber-500" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Active Financial Alerts</h3>
              </div>
              <button onClick={() => setAlertsModalOpen(false)} className="p-1.5 text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-3 flex-1 text-xs">
              {(dashboardData.alerts || []).map((alert) => (
                <div key={alert.id} className="p-3.5 bg-slate-50 dark:bg-slate-750 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1.5">
                  <div className="flex items-center justify-between font-bold text-slate-900 dark:text-white">
                    <span>{alert.title}</span>
                    <span className="text-[10px] text-slate-400">{alert.dateFormatted}</span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300">{alert.details}</p>
                </div>
              ))}
            </div>
            <div className="p-4 border-t border-slate-200 dark:border-slate-700 flex justify-end">
              <button onClick={() => setAlertsModalOpen(false)} className="px-4 py-2 bg-blue-600 text-white rounded-xl font-bold">
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
