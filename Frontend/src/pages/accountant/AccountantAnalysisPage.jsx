import { useState, useEffect } from "react";
import {
  BarChart3,
  Calculator,
  CreditCard,
  ShieldCheck,
  TrendingUp,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { accountantApi } from "../../services/accountant/accountantApi.js";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import {
  CategoryDonutChart,
  PlannedVsActualChart,
  MonthlyBurnTrendChart,
} from "../../components/accountant/AccountantCharts.jsx";
import AccountantKpiCard from "../../components/accountant/AccountantKpiCard.jsx";

export default function AccountantAnalysisPage() {
  const { isDark } = useTheme();

  const [projects, setProjects] = useState([]);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Filters
  const [projectId, setProjectId] = useState("all");
  const [category, setCategory] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  useEffect(() => {
    loadProjects();
  }, []);

  useEffect(() => {
    fetchAnalysis();
  }, [projectId, category, startDate, endDate]);

  const loadProjects = async () => {
    const res = await accountantApi.getBudgets();
    if (res.success && res.data?.projects) {
      const list = res.data.projects;
      setProjects(list);
      if (list.length === 1) setProjectId(list[0].id);
    }
  };

  const fetchAnalysis = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await accountantApi.getFinancialAnalysis({
        projectId,
        category,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      if (res.success && res.data) {
        setData(res.data);
      } else {
        setError(res.error || "Failed to load financial analysis");
      }
    } catch {
      setError("Failed to load financial analysis");
    } finally {
      setLoading(false);
    }
  };

  const summary = data?.summary || { totalBudget: 0, totalExpenses: 0, remainingBudget: 0, overallUtilization: 0 };
  const catComp = data?.categoryComparison || { labor: 0, procurement: 0, equipment: 0, other: 0 };
  const monthlyTrends = data?.monthlyTrends || [];
  const performance = data?.projectPerformance || [];

  const totalCatSum = catComp.labor + catComp.procurement + catComp.equipment + catComp.other;
  const analysisSegments = [
    { category: "Labor", amount: Number(catComp.labor || 0), color: "#2563eb" },
    { category: "Procurement", amount: Number(catComp.procurement || 0), color: "#f59e0b" },
    { category: "Equipment", amount: Number(catComp.equipment || 0), color: "#8b5cf6" },
    { category: "Other", amount: Number(catComp.other || 0), color: "#16a34a" },
  ]
    .filter((s) => s.amount > 0)
    .map((s) => ({
      ...s,
      pct: totalCatSum > 0 ? Math.round((s.amount / totalCatSum) * 100) : 0,
    }));

  const plannedVsActualItems = performance.map((p) => ({
    id: p.id,
    projectName: p.projectName,
    projectCode: p.projectCode,
    plannedBudget: Number(p.allocatedBudget || 0),
    actualSpent: Number(p.totalExpenses || 0),
    utilizationPct: Number(p.utilization || 0),
  }));

  const fmtETB = (v) => `ETB ${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-10">
      {/* Filters */}
      <div className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}>
        <div className="flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-blue-600 dark:text-blue-400" />
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">Financial Analysis</h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className={`px-3 py-1.5 rounded-xl border text-sm font-semibold ${isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"}`}>
            {projects.length > 1 && <option value="all">All Projects</option>}
            {projects.length === 0 && <option value="all">No Project Assigned</option>}
            {projects.map((p) => (<option key={p.id} value={p.id}>{p.projectName}</option>))}
          </select>

          <select value={category} onChange={(e) => setCategory(e.target.value)} className={`px-3 py-1.5 rounded-xl border text-sm font-semibold ${isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"}`}>
            <option value="all">All Categories</option>
            <option value="LABOR">Labor</option>
            <option value="MATERIALS">Procurement / Materials</option>
            <option value="EQUIPMENT">Equipment</option>
            <option value="OTHER">Other</option>
          </select>

          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={`px-2.5 py-1.5 rounded-xl border text-sm ${isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"}`} />
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className={`px-2.5 py-1.5 rounded-xl border text-sm ${isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"}`} />

          <button type="button" onClick={fetchAnalysis} className={`px-3 py-1.5 rounded-xl border text-sm font-semibold flex items-center gap-1.5 cursor-pointer ${isDark ? "border-slate-700 bg-slate-800 text-slate-200" : "border-slate-200 bg-white text-slate-700"}`}>
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin text-blue-500" : "text-slate-400"}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl border border-rose-300 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300 text-sm flex items-center justify-between">
          <span className="flex items-center gap-2"><AlertCircle className="h-4 w-4" />{error}</span>
          <button onClick={fetchAnalysis} className="underline font-bold text-xs cursor-pointer">Retry</button>
        </div>
      )}

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <AccountantKpiCard label="Total Project Budget" value={fmtETB(summary.totalBudget)} icon={Calculator} tone="blue" isDark={isDark} />
        <AccountantKpiCard label="Total Expenses" value={fmtETB(summary.totalExpenses)} icon={CreditCard} tone="rose" isDark={isDark} />
        <AccountantKpiCard label="Remaining Budget" value={fmtETB(summary.remainingBudget)} icon={ShieldCheck} tone="emerald" isDark={isDark} />
        <AccountantKpiCard
          label="Overall Utilization"
          value={`${summary.overallUtilization}%`}
          subtitle={`Variance: ${fmtETB(Number(summary.totalBudget || 0) - Number(summary.totalExpenses || 0))}`}
          icon={TrendingUp}
          tone="indigo"
          isDark={isDark}
        />
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className={`p-5 rounded-2xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"} space-y-4`}>
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">Cost Distribution by Category</h3>
              <p className="text-xs text-slate-400">Approved expenses across Labor, Procurement, Equipment & Other</p>
            </div>
          </div>
          {loading ? (
            <div className="py-10 text-center text-sm text-slate-400 animate-pulse">Loading distribution...</div>
          ) : (
            <CategoryDonutChart segments={analysisSegments} totalSpend={totalCatSum} isDark={isDark} />
          )}
        </div>

        <div className={`p-5 rounded-2xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"} space-y-4`}>
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">Planned vs. Actual Spend</h3>
              <p className="text-xs text-slate-400">Project budget vs. approved expenditure</p>
            </div>
            <div className="flex items-center gap-3 text-xs font-bold">
              <span className="inline-flex items-center gap-1.5 text-slate-500"><span className="w-2.5 h-2.5 rounded-full bg-[#2563eb]" />Planned</span>
              <span className="inline-flex items-center gap-1.5 text-slate-500"><span className="w-2.5 h-2.5 rounded-full bg-[#2daebf]" />Actual</span>
            </div>
          </div>
          {loading ? (
            <div className="py-10 text-center text-sm text-slate-400 animate-pulse">Loading comparison...</div>
          ) : (
            <PlannedVsActualChart items={plannedVsActualItems} isDark={isDark} />
          )}
        </div>
      </div>

      {/* Monthly Expense Trends */}
      <div className={`p-5 rounded-2xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"} space-y-4`}>
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">Monthly Expense Trends</h3>
            <p className="text-xs text-slate-400">Monthly approved expenditure vs. labor outflow</p>
          </div>
          <div className="flex items-center gap-3 text-xs font-bold">
            <span className="inline-flex items-center gap-1.5 text-slate-500"><span className="w-2.5 h-2.5 rounded-full bg-[#2563eb]" />Total</span>
            <span className="inline-flex items-center gap-1.5 text-slate-500"><span className="w-2.5 h-2.5 rounded-full bg-[#16a34a]" />Labor</span>
          </div>
        </div>
        {loading ? (
          <div className="py-10 text-center text-sm text-slate-400 animate-pulse">Loading monthly trends...</div>
        ) : (
          <MonthlyBurnTrendChart months={monthlyTrends} isDark={isDark} secondaryKey="labor" secondaryLabel="Labor" />
        )}
      </div>

      {/* Project Financial Performance Table */}
      <div className={`p-5 rounded-2xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"} space-y-4`}>
        <h3 className="text-base font-extrabold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3">
          Project Financial Performance
        </h3>
        <div className={`overflow-x-auto rounded-xl border ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <table className="w-full text-left text-sm border-collapse">
            <thead className={isDark ? "bg-[#0e1d35]" : "bg-slate-50"}>
              <tr className={`border-b text-xs font-bold uppercase tracking-wider whitespace-nowrap ${isDark ? "border-slate-800 text-slate-300" : "border-slate-200 text-slate-600"}`}>
                <th className="py-2.5 px-3">Project Name</th>
                <th className="py-2.5 px-3 text-right">Allocated Budget</th>
                <th className="py-2.5 px-3 text-right">Labor Costs</th>
                <th className="py-2.5 px-3 text-right">Procurement</th>
                <th className="py-2.5 px-3 text-right">Equipment</th>
                <th className="py-2.5 px-3 text-right">Other</th>
                <th className="py-2.5 px-3 text-right">Total Expenses</th>
                <th className="py-2.5 px-3 text-right">Remaining</th>
                <th className="py-2.5 px-3 text-center">Utilization</th>
                <th className="py-2.5 px-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {loading ? (
                <tr><td colSpan="10" className="py-10 text-center text-sm text-slate-400 animate-pulse">Loading performance table...</td></tr>
              ) : performance.length === 0 ? (
                <tr><td colSpan="10" className="py-10 text-center text-sm text-slate-500">No financial records found.</td></tr>
              ) : (
                performance.map((p) => {
                  const statusCls =
                    p.financialStatus === "OVER_BUDGET"
                      ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-400"
                      : p.financialStatus === "WARNING"
                      ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-400"
                      : "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-400";
                  return (
                    <tr key={p.id} className="whitespace-nowrap hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-slate-100 max-w-[190px]">
                        <span className="block truncate" title={p.projectName}>{p.projectName}</span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">{Number(p.allocatedBudget).toLocaleString()}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">{Number(p.laborCosts).toLocaleString()}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">{Number(p.procurementCosts).toLocaleString()}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">{Number(p.equipmentCosts).toLocaleString()}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">{Number(p.otherCosts).toLocaleString()}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-rose-600 dark:text-rose-400">{Number(p.totalExpenses).toLocaleString()}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400">{Number(p.remainingBudget).toLocaleString()}</td>
                      <td className="py-2.5 px-3 text-center font-mono font-bold">{p.utilization}%</td>
                      <td className="py-2.5 px-3 text-center">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold border ${statusCls}`}>
                          {p.financialStatus === "OVER_BUDGET" ? "Over Budget" : p.financialStatus === "WARNING" ? "Warning" : "Healthy"}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
