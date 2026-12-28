import { useState, useEffect, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Briefcase,
  Calculator,
  CreditCard,
  ShieldCheck,
  Users,
  ShoppingCart,
  Building,
  ChevronDown,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  RefreshCw,
  BarChart3,
  Clock,
} from "lucide-react";
import { accountantApi } from "../../services/accountant/accountantApi.js";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { useAuth } from "../../contexts/AuthContext.jsx";
import {
  CategoryDonutChart,
  MonthlyBurnTrendChart,
} from "../../components/accountant/AccountantCharts.jsx";
import AccountantKpiCard from "../../components/accountant/AccountantKpiCard.jsx";

export default function AccountantDashboardPage() {
  const { isDark } = useTheme();
  const { user } = useAuth();
  const navigate = useNavigate();

  const isGM = ["GENERAL_MANAGER", "ADMIN"].includes((user?.role || "").toUpperCase());

  const [metrics, setMetrics] = useState(null);
  const [projectsList, setProjectsList] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    loadProjects();
  }, []);

  useEffect(() => {
    fetchFinancialData();
  }, [selectedProjectId]);

  const loadProjects = async () => {
    const res = await accountantApi.getBudgets();
    if (res.success && res.data?.projects) {
      const list = res.data.projects;
      setProjectsList(list);
      if (!isGM && list.length === 1) {
        setSelectedProjectId(list[0].id);
      }
    }
  };

  const fetchFinancialData = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await accountantApi.getDashboard(selectedProjectId);
      if (res.success && res.data) {
        setMetrics(res.data);
      } else {
        setError(res.error || "Failed to load financial overview");
      }
    } catch {
      setError("Failed to load financial dashboard from database");
    } finally {
      setLoading(false);
    }
  };

  const fmtETB = (val) => `ETB ${Number(val || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
  const fmtShortDate = (dateStr) => {
    if (!dateStr) return "—";
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return "—";
    return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
  };

  const totalProjects = Number(metrics?.totalProjects ?? metrics?.projects?.length ?? 0);
  const totalBudget = Number(metrics?.totalBudget || 0);
  const actualExpenses = Number(metrics?.actualExpenses || 0);
  const remainingBudget = Number(metrics?.remainingBudget ?? Math.max(0, totalBudget - actualExpenses));
  const totalLaborCosts = Number(metrics?.totalLaborCosts ?? metrics?.categoryTotals?.labor ?? 0);
  const totalProcurementCosts = Number(metrics?.totalProcurementCosts ?? metrics?.categoryTotals?.materials ?? 0);
  const budgetUtilization = Number(metrics?.budgetUtilization || 0);

  const projectBudgetRows = useMemo(() => {
    return (metrics?.projects || []).map((p) => {
      const util = Number(p.utilization || 0);
      let statusLabel = "Within Budget";
      let statusClass =
        "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/30";
      if (util > 100) {
        statusLabel = "Over Budget";
        statusClass =
          "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-400 dark:border-rose-500/30";
      } else if (util >= 85) {
        statusLabel = "Near Limit";
        statusClass =
          "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-400 dark:border-amber-500/30";
      }
      return { ...p, util, statusLabel, statusClass };
    });
  }, [metrics]);

  const recentTransactions = metrics?.recentTransactions || [];
  const financialAlerts = metrics?.financialAlerts || [];
  const monthlyTrends = metrics?.monthlyTrends || [];

  const categorySegments = useMemo(() => {
    const ct = metrics?.categoryTotals || {};
    const palette = [
      { key: "materials", label: "Materials", color: "#2563eb" },
      { key: "labor", label: "Labor", color: "#16a34a" },
      { key: "equipment", label: "Equipment", color: "#0ea5e9" },
      { key: "transportation", label: "Transportation", color: "#f59e0b" },
      { key: "fuel", label: "Fuel", color: "#8b5cf6" },
      { key: "maintenance", label: "Maintenance", color: "#ec4899" },
      { key: "utilities", label: "Utilities", color: "#14b8a6" },
      { key: "other", label: "Other", color: "#64748b" },
    ];
    const items = palette
      .map((p) => ({ category: p.label, amount: Number(ct[p.key] || 0), color: p.color }))
      .filter((i) => i.amount > 0)
      .sort((a, b) => b.amount - a.amount);
    const total = items.reduce((s, i) => s + i.amount, 0);
    return {
      total,
      segments: items.map((i) => ({
        ...i,
        pct: total > 0 ? Math.round((i.amount / total) * 100) : 0,
      })),
    };
  }, [metrics]);

  const plannedVsActualItems = useMemo(() => {
    return projectBudgetRows.map((p) => ({
      id: p.id,
      projectName: p.projectName,
      projectCode: p.projectCode,
      plannedBudget: Number(p.budget || 0),
      actualSpent: Number(p.spent || 0),
      utilizationPct: Number(p.util || 0),
    }));
  }, [projectBudgetRows]);

  const kpis = [
    {
      label: !isGM && projectsList.length === 1 ? "Assigned Project" : !isGM ? "Assigned Projects" : "Total Projects",
      value: !isGM && projectsList.length === 1 ? projectsList[0].projectName : totalProjects,
      icon: Briefcase,
      tone: "indigo",
    },
    {
      label: "Total Allocated Budget",
      value: fmtETB(totalBudget),
      icon: Calculator,
      tone: "blue",
    },
    {
      label: "Total Project Expenses",
      value: fmtETB(actualExpenses),
      icon: CreditCard,
      tone: "rose",
    },
    {
      label: "Remaining Budget",
      value: fmtETB(remainingBudget),
      icon: ShieldCheck,
      tone: "emerald",
    },
    {
      label: "Total Labor Costs",
      value: fmtETB(totalLaborCosts),
      icon: Users,
      tone: "indigo",
    },
    {
      label: "Total Procurement Costs",
      value: fmtETB(totalProcurementCosts),
      icon: ShoppingCart,
      tone: "amber",
    },
    {
      label: "Pending Financial Reviews",
      value: `${Number(metrics?.pendingExpensesCount || 0)} (${fmtETB(metrics?.pendingExpensesAmount || 0)})`,
      icon: Clock,
      tone: "amber",
    },
  ];

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-10">
      {/* Top Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-500 dark:text-slate-400">
          <span>Overall Utilization:</span>
          <span
            className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${
              budgetUtilization > 100
                ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-400"
                : budgetUtilization >= 85
                ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-400"
                : "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-400"
            }`}
          >
            {budgetUtilization}%
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative">
            <Building className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
            <select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              disabled={!isGM && projectsList.length <= 1}
              className={`pl-9 pr-8 py-2 rounded-xl border text-sm font-semibold outline-none appearance-none transition cursor-pointer disabled:opacity-80 disabled:cursor-default ${
                isDark
                  ? "bg-[#0d1c33] border-slate-700 text-slate-100 focus:border-blue-500"
                  : "bg-white border-slate-200 text-slate-800 focus:border-blue-500 shadow-2xs"
              }`}
            >
              {(isGM || projectsList.length > 1) && (
                <option value="all">{isGM ? "All Projects" : "All Assigned Projects"}</option>
              )}
              {projectsList.length === 0 && <option value="all">No Project Assigned</option>}
              {projectsList.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.projectName}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
          </div>

          <button
            type="button"
            onClick={fetchFinancialData}
            disabled={loading}
            className={`px-3.5 py-2 rounded-xl border text-sm font-semibold flex items-center gap-1.5 cursor-pointer transition ${
              isDark
                ? "bg-[#0d1c33] border-slate-700 text-slate-200 hover:bg-slate-800"
                : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50 shadow-2xs"
            }`}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin text-blue-500" : "text-slate-400"}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl border border-rose-300 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300 text-sm flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button onClick={fetchFinancialData} className="underline font-bold text-xs cursor-pointer">
            Retry
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {kpis.map((kpi) => (
          <AccountantKpiCard
            key={kpi.label}
            label={kpi.label}
            value={loading ? "—" : kpi.value}
            icon={kpi.icon}
            tone={kpi.tone}
            isDark={isDark}
          />
        ))}
      </div>

      {/* Cost Distribution + Planned vs Actual Spend (Actual Accountant Data) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className={`p-5 rounded-2xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"} space-y-4`}>
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">Cost Distribution by Category</h2>
              <p className="text-xs text-slate-400">Spend share from approved project expenses</p>
            </div>
            <Link to="/accountant/analysis" className="text-xs font-bold text-blue-600 dark:text-cyan-400 hover:underline flex items-center gap-1">
              <span>Analyze</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {loading ? (
            <div className="py-12 text-center text-sm text-slate-400 animate-pulse">Loading chart data...</div>
          ) : (
            <CategoryDonutChart segments={categorySegments.segments} totalSpend={categorySegments.total} isDark={isDark} />
          )}
        </div>

        <div className={`p-5 rounded-2xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"} space-y-4`}>
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">Site Information</h2>
              <p className="text-xs text-slate-400">Assigned project site &amp; leadership details</p>
            </div>
          </div>
          {loading ? (
            <div className="py-12 text-center text-sm text-slate-400 animate-pulse">Loading site information...</div>
          ) : (() => {
            const siteSource = (metrics?.projects && metrics.projects.length > 0) ? metrics.projects : projectsList;
            const activeSite =
              (selectedProjectId !== "ALL" && selectedProjectId !== "all"
                ? siteSource.find((p) => p.id === selectedProjectId)
                : null) || siteSource[0];

            if (!activeSite) {
              return (
                <div className="py-12 text-center text-sm text-slate-400">
                  No assigned project site found.
                </div>
              );
            }

            const statusCls =
              activeSite.status === "IN_PROGRESS"
                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                : activeSite.status === "ON_HOLD"
                ? "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30"
                : "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30";

            return (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      <th className="py-2.5 pr-4">Information</th>
                      <th className="py-2.5">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    <tr>
                      <td className="py-3 pr-4 font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">Project</td>
                      <td className="py-3 font-bold text-slate-900 dark:text-white">
                        <span>{activeSite.projectName}</span>
                        {activeSite.projectCode && (
                          <span className="ml-2 font-mono text-[11px] text-slate-400">{activeSite.projectCode}</span>
                        )}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">Site location</td>
                      <td className="py-3 font-medium text-slate-800 dark:text-slate-200">{activeSite.location || "—"}</td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">Assigned supervisor</td>
                      <td className="py-3 font-medium text-slate-800 dark:text-slate-200">{activeSite.supervisorName || "Unassigned"}</td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">Project manager</td>
                      <td className="py-3 font-medium text-slate-800 dark:text-slate-200">{activeSite.projectManagerName || "Unassigned"}</td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">Project status</td>
                      <td className="py-3">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${statusCls}`}>
                          {activeSite.status || "PLANNED"}
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            );
          })()}
        </div>
      </div>

      {/* Monthly Burn Rate + Financial Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className={`lg:col-span-2 p-5 rounded-2xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"} space-y-4`}>
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              <div>
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white">Monthly Expense Trend</h2>
                <p className="text-xs text-slate-400">Approved monthly expenses vs. labor outflow</p>
              </div>
            </div>
            <div className="flex items-center gap-3 text-xs font-bold">
              <span className="inline-flex items-center gap-1.5 text-slate-500"><span className="w-2.5 h-2.5 rounded-full bg-[#2563eb]" />Total</span>
              <span className="inline-flex items-center gap-1.5 text-slate-500"><span className="w-2.5 h-2.5 rounded-full bg-[#16a34a]" />Labor</span>
            </div>
          </div>
          {loading ? (
            <div className="py-12 text-center text-sm text-slate-400 animate-pulse">Loading monthly trend...</div>
          ) : (
            <MonthlyBurnTrendChart months={monthlyTrends} isDark={isDark} secondaryKey="labor" secondaryLabel="Labor" />
          )}
        </div>

        {/* Financial Alerts */}
        <div
          className={`p-5 rounded-2xl border ${
            isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
          } flex flex-col justify-between space-y-4`}
        >
          <div>
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 mb-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-amber-500" />
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                  Financial Alerts
                </h2>
              </div>
              <Link
                to="/accountant/notifications"
                className="text-xs font-bold text-blue-600 dark:text-cyan-400 hover:underline flex items-center gap-1"
              >
                <span>View All</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="space-y-2.5">
              {loading ? (
                <div className="py-8 text-center text-sm text-slate-400 animate-pulse">Checking alerts...</div>
              ) : financialAlerts.length === 0 ? (
                <div className="p-4 rounded-xl border border-emerald-200/70 bg-emerald-50/50 dark:border-emerald-800/40 dark:bg-emerald-950/20 flex items-center gap-2.5 text-sm text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>All project budgets are within healthy limits.</span>
                </div>
              ) : (
                financialAlerts.slice(0, 5).map((alert) => (
                  <button
                    key={alert.id}
                    type="button"
                    onClick={() => alert.link && navigate(alert.link)}
                    className={`w-full text-left p-3 rounded-xl border transition cursor-pointer ${
                      alert.severity === "CRITICAL"
                        ? "border-rose-200 bg-rose-50/70 dark:border-rose-800/60 dark:bg-rose-950/30"
                        : alert.severity === "WARNING"
                        ? "border-amber-200 bg-amber-50/70 dark:border-amber-800/60 dark:bg-amber-950/30"
                        : "border-blue-200 bg-blue-50/70 dark:border-blue-800/60 dark:bg-blue-950/30"
                    }`}
                  >
                    <div className="text-xs font-bold text-slate-900 dark:text-white">{alert.title}</div>
                    <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{alert.message}</div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Project Budget Overview Table */}
      <div
        className={`p-5 rounded-2xl border ${
          isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
        } space-y-4`}
      >
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Briefcase className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
              Project Budget Overview
            </h2>
          </div>
          <Link
            to="/accountant/budgets"
            className="text-xs font-bold text-blue-600 dark:text-cyan-400 hover:underline flex items-center gap-1"
          >
            <span>View All</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className={`overflow-x-auto rounded-xl border ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <table className="w-full text-left text-sm border-collapse">
            <thead className={isDark ? "bg-[#0e1d35]" : "bg-slate-50"}>
              <tr
                className={`border-b text-xs font-bold uppercase tracking-wider whitespace-nowrap ${
                  isDark ? "border-slate-800 text-slate-300" : "border-slate-200 text-slate-600"
                }`}
              >
                <th className="py-2.5 px-3">Project Name</th>
                <th className="py-2.5 px-3">Project Code</th>
                <th className="py-2.5 px-3 text-right">Allocated Budget</th>
                <th className="py-2.5 px-3 text-right">Total Expenses</th>
                <th className="py-2.5 px-3 text-center">Utilization</th>
                <th className="py-2.5 px-3 text-right">Remaining Budget</th>
                <th className="py-2.5 px-3 text-center">Budget Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {loading ? (
                <tr>
                  <td colSpan="7" className="py-10 text-center text-sm text-slate-400 animate-pulse">
                    Loading project budgets...
                  </td>
                </tr>
              ) : projectBudgetRows.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-10 text-center text-sm text-slate-500">
                    No active projects found.
                  </td>
                </tr>
              ) : (
                projectBudgetRows.slice(0, 6).map((p) => (
                  <tr
                    key={p.id}
                    onClick={() => navigate(`/accountant/budgets?projectId=${p.id}`)}
                    className="whitespace-nowrap hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                  >
                    <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-slate-100 max-w-[220px]">
                      <span className="block truncate" title={p.projectName}>{p.projectName}</span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-500 dark:text-slate-400">{p.projectCode}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{fmtETB(p.budget)}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-rose-600 dark:text-rose-400 font-semibold">
                      {fmtETB(p.spent)}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono font-bold">{p.util}%</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400 font-semibold">
                      {fmtETB(p.remaining)}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold border ${p.statusClass}`}>
                        {p.statusLabel}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Financial Transactions */}
      <div
        className={`p-5 rounded-2xl border ${
          isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
        } space-y-4`}
      >
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
              Recent Financial Transactions
            </h2>
          </div>
          <Link
            to="/accountant/expenses"
            className="text-xs font-bold text-blue-600 dark:text-cyan-400 hover:underline flex items-center gap-1"
          >
            <span>View All</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className={`overflow-x-auto rounded-xl border ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <table className="w-full text-left text-sm border-collapse">
            <thead className={isDark ? "bg-[#0e1d35]" : "bg-slate-50"}>
              <tr
                className={`border-b text-xs font-bold uppercase tracking-wider whitespace-nowrap ${
                  isDark ? "border-slate-800 text-slate-300" : "border-slate-200 text-slate-600"
                }`}
              >
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Project</th>
                <th className="py-2.5 px-3">Category</th>
                <th className="py-2.5 px-3">Description</th>
                <th className="py-2.5 px-3 text-right">Amount</th>
                <th className="py-2.5 px-3">Recorded By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {loading ? (
                <tr>
                  <td colSpan="6" className="py-10 text-center text-sm text-slate-400 animate-pulse">
                    Loading recent transactions...
                  </td>
                </tr>
              ) : recentTransactions.length === 0 ? (
                <tr>
                  <td colSpan="6" className="py-10 text-center text-sm text-slate-500">
                    No financial transactions recorded yet.
                  </td>
                </tr>
              ) : (
                recentTransactions.map((tx) => (
                  <tr key={tx.id} className="whitespace-nowrap hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-300">
                      {fmtShortDate(tx.transactionDate)}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-slate-100 max-w-[180px]">
                      <span className="block truncate" title={tx.projectName}>{tx.projectName}</span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {tx.category}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 max-w-[240px]">
                      <span className="block truncate" title={tx.description}>{tx.description}</span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                      {fmtETB(tx.amount)}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">{tx.recordedBy}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
