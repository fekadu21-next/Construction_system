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

  const totalCatSum = Math.max(1, catComp.labor + catComp.procurement + catComp.equipment + catComp.other);
  const maxTrend = Math.max(1, ...monthlyTrends.map((m) => Number(m.total || 0)));
  const maxProjBudgetOrSpend = Math.max(
    1,
    ...performance.map((p) => Math.max(Number(p.allocatedBudget || 0), Number(p.totalExpenses || 0)))
  );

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
        <div className={`p-4 rounded-xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/90 shadow-2xs"}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Total Project Budget</span>
            <Calculator className="h-4 w-4 text-blue-500" />
          </div>
          <p className="text-2xl font-black text-blue-600 dark:text-blue-400 mt-1.5 font-mono truncate">{fmtETB(summary.totalBudget)}</p>
        </div>
        <div className={`p-4 rounded-xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/90 shadow-2xs"}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Total Expenses</span>
            <CreditCard className="h-4 w-4 text-rose-500" />
          </div>
          <p className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-1.5 font-mono truncate">{fmtETB(summary.totalExpenses)}</p>
        </div>
        <div className={`p-4 rounded-xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/90 shadow-2xs"}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Remaining Budget</span>
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1.5 font-mono truncate">{fmtETB(summary.remainingBudget)}</p>
        </div>
        <div className={`p-4 rounded-xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/90 shadow-2xs"}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Overall Utilization</span>
            <TrendingUp className="h-4 w-4 text-indigo-500" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 font-mono">{summary.overallUtilization}%</p>
          <p className="text-xs text-slate-500 mt-1 font-mono">
            Variance: {fmtETB(Number(summary.totalBudget || 0) - Number(summary.totalExpenses || 0))}
          </p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Chart 1: Budget vs Actual Expenses & Project Comparison */}
        <div className={`p-5 rounded-2xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"} space-y-4`}>
          <h3 className="text-base font-extrabold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3">
            Budget vs Actual Expenses (By Project)
          </h3>
          {loading ? (
            <div className="py-10 text-center text-sm text-slate-400 animate-pulse">Loading comparison...</div>
          ) : performance.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-400">No project data found.</div>
          ) : (
            <div className="space-y-3.5">
              {performance.slice(0, 6).map((p) => {
                const budgetW = Math.round((Number(p.allocatedBudget || 0) / maxProjBudgetOrSpend) * 100);
                const spentW = Math.round((Number(p.totalExpenses || 0) / maxProjBudgetOrSpend) * 100);
                return (
                  <div key={p.id} className="space-y-1">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="truncate max-w-[200px]" title={p.projectName}>{p.projectName}</span>
                      <span className="font-mono text-slate-500">{p.utilization}% utilized</span>
                    </div>
                    <div className="space-y-1">
                      <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div className="h-full bg-blue-500 rounded-full" style={{ width: `${budgetW}%` }} title={`Budget: ${fmtETB(p.allocatedBudget)}`} />
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div className={`h-full rounded-full ${p.utilization > 100 ? "bg-rose-500" : "bg-emerald-500"}`} style={{ width: `${spentW}%` }} title={`Actual: ${fmtETB(p.totalExpenses)}`} />
                      </div>
                    </div>
                  </div>
                );
              })}
              <div className="flex items-center gap-4 pt-2 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-blue-500" /> Allocated Budget</span>
                <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Actual Expenses</span>
              </div>
            </div>
          )}
        </div>

        {/* Chart 2: Labor vs Procurement vs Equipment & Monthly Trend */}
        <div className={`p-5 rounded-2xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"} space-y-5`}>
          <div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3 mb-4">
              Labor vs Procurement vs Equipment Costs
            </h3>
            <div className="h-4 rounded-full overflow-hidden flex bg-slate-100 dark:bg-slate-800">
              <div className="bg-blue-600 h-full" style={{ width: `${(catComp.labor / totalCatSum) * 100}%` }} title={`Labor: ${fmtETB(catComp.labor)}`} />
              <div className="bg-amber-500 h-full" style={{ width: `${(catComp.procurement / totalCatSum) * 100}%` }} title={`Procurement: ${fmtETB(catComp.procurement)}`} />
              <div className="bg-purple-600 h-full" style={{ width: `${(catComp.equipment / totalCatSum) * 100}%` }} title={`Equipment: ${fmtETB(catComp.equipment)}`} />
              <div className="bg-emerald-500 h-full" style={{ width: `${(catComp.other / totalCatSum) * 100}%` }} title={`Other: ${fmtETB(catComp.other)}`} />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-3 text-xs">
              <div className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-blue-600 font-bold block">Labor</span>
                <span className="font-mono font-bold">{fmtETB(catComp.labor)}</span>
              </div>
              <div className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-amber-600 font-bold block">Procurement</span>
                <span className="font-mono font-bold">{fmtETB(catComp.procurement)}</span>
              </div>
              <div className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-purple-600 font-bold block">Equipment</span>
                <span className="font-mono font-bold">{fmtETB(catComp.equipment)}</span>
              </div>
              <div className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-emerald-600 font-bold block">Other</span>
                <span className="font-mono font-bold">{fmtETB(catComp.other)}</span>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">Monthly Expense Trends</div>
            <div className="grid grid-cols-6 gap-2 items-end h-28">
              {monthlyTrends.map((m) => {
                const h = Math.max(6, Math.round((Number(m.total || 0) / maxTrend) * 100));
                return (
                  <div key={m.monthName} className="flex flex-col items-center justify-end h-full gap-1">
                    <span className="text-[11px] font-mono text-slate-500">
                      {Number(m.total || 0) >= 1000 ? `${(Number(m.total) / 1000).toFixed(0)}k` : Number(m.total || 0)}
                    </span>
                    <div className="w-full flex-1 flex items-end">
                      <div className="w-full bg-indigo-600/85 rounded-t-md" style={{ height: `${h}%` }} title={`${m.monthName}: ${fmtETB(m.total)}`} />
                    </div>
                    <span className="text-[11px] font-semibold text-slate-500">{m.monthName}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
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
