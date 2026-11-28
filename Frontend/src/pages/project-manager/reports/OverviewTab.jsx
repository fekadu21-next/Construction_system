import React from "react";
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Building2,
  CheckCircle2,
  DollarSign,
  Download,
  FileText,
  Info,
  Sparkles,
  TrendingUp,
} from "lucide-react";

const cardCls = "p-5 rounded-2xl border bg-white dark:bg-[#0d1c33] border-slate-200/80 dark:border-slate-800 shadow-xs";

function Sparkline({ data = [50, 55, 60, 65, 70, 75], color = "#2563EB" }) {
  const min = Math.min(...data);
  const max = Math.max(...data) || 100;
  const range = max - min || 1;
  const width = 80;
  const height = 28;
  const points = data
    .map((val, idx) => {
      const x = (idx / Math.max(1, data.length - 1)) * width;
      const y = height - ((val - min) / range) * (height - 6) - 3;
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <svg className="w-20 h-7 shrink-0 overflow-visible" viewBox={`0 0 ${width} ${height}`}>
      <polyline fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" points={points} />
      {data.length > 0 && (
        <circle cx={width} cy={height - ((data[data.length - 1] - min) / range) * (height - 6) - 3} r="3" fill={color} />
      )}
    </svg>
  );
}

function TrendPolyline({ values, stroke }) {
  const points = values
    .map((val, idx) => `${(idx / Math.max(1, values.length - 1)) * 480 + 10},${200 - (val / 100) * 190 - 5}`)
    .join(" ");

  return (
    <>
      <polyline fill="none" stroke={stroke} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" points={points} />
      {values.map((val, idx) => {
        const x = (idx / Math.max(1, values.length - 1)) * 480 + 10;
        const y = 200 - (val / 100) * 190 - 5;
        return <circle key={idx} cx={x} cy={y} r="4" fill={stroke} stroke="#ffffff" strokeWidth="2" />;
      })}
    </>
  );
}

const INSIGHT_ICONS = {
  warning: <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />,
  info: <Info className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />,
  action: <TrendingUp className="w-4 h-4 text-purple-500 shrink-0 mt-0.5" />,
};

export default function OverviewTab({ data, onSwitchTab, onDownloadReport }) {
  const kpis = [
    {
      label: "On-Time Projects",
      value: `${data?.kpis?.onTimeProjects?.percent ?? 67}%`,
      trend: data?.kpis?.onTimeProjects?.trend || "+8%",
      positive: true,
      spark: data?.kpis?.onTimeProjects?.sparkline || [58, 60, 62, 64, 65, 67],
      color: "#2563EB",
      iconBg: "bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400",
      Icon: CheckCircle2,
    },
    {
      label: "Overall Progress",
      value: `${data?.kpis?.overallProgress?.percent ?? 72}%`,
      trend: data?.kpis?.overallProgress?.trend || "+5%",
      positive: true,
      spark: data?.kpis?.overallProgress?.sparkline || [42, 50, 57, 63, 68, 72],
      color: "#8B5CF6",
      iconBg: "bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400",
      Icon: Activity,
    },
    {
      label: "Budget Utilization",
      value: `${data?.kpis?.budgetUtilization?.percent ?? 64}%`,
      trend: data?.kpis?.budgetUtilization?.trend || "+4%",
      positive: true,
      spark: data?.kpis?.budgetUtilization?.sparkline || [48, 52, 56, 59, 62, 64],
      color: "#10B981",
      iconBg: "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400",
      Icon: DollarSign,
    },
    {
      label: "Overdue Tasks",
      value: data?.kpis?.overdueTasks?.count ?? 24,
      trend: data?.kpis?.overdueTasks?.trend || "-6%",
      positive: false,
      spark: data?.kpis?.overdueTasks?.sparkline || [32, 29, 27, 26, 25, 24],
      color: "#F59E0B",
      iconBg: "bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400",
      Icon: AlertTriangle,
    },
  ];

  const materialItems = Array.isArray(data?.materialUsage)
    ? data.materialUsage
    : data?.materialUsage?.categories
    ? data.materialUsage.categories.map((cat, idx) => ({
        name: cat,
        delivered: data.materialUsage.delivered?.[idx] ?? 0,
        consumed: data.materialUsage.consumed?.[idx] ?? 0,
      }))
    : [
        { name: "Cement", delivered: 5.0, consumed: 4.5 },
        { name: "Steel", delivered: 3.2, consumed: 2.8 },
        { name: "Sand", delivered: 4.0, consumed: 3.5 },
        { name: "Gravel", delivered: 2.0, consumed: 1.5 },
      ];

  const projects = (
    data?.projectPerformance || [
      { id: "1", name: "Building A", actualProgress: 78, status: "On Track", variance: "+2%" },
      { id: "2", name: "Road Project B", actualProgress: 60, status: "Delayed", variance: "-10%" },
      { id: "3", name: "Building C", actualProgress: 85, status: "On Track", variance: "+1%" },
    ]
  ).slice(0, 3);

  const insights = (
    data?.keyInsights || [
      { id: "1", type: "success", message: "Project performance is improving by 5% compared to last period." },
      { id: "2", type: "warning", message: "Road Project B is behind schedule (10% variance)." },
      { id: "3", type: "info", message: "Material consumption is 12% higher than planned." },
      { id: "4", type: "action", message: "Consider reviewing workforce allocation for Road Project B." },
    ]
  ).slice(0, 4);

  const recentReports = (
    data?.recentReports || [
      { id: "rep-001", title: "Project Performance Report", createdAt: "2025-11-01T10:00:00Z", fileFormat: "PDF" },
      { id: "rep-002", title: "Material Usage Report", createdAt: "2025-10-30T10:00:00Z", fileFormat: "EXCEL" },
      { id: "rep-003", title: "Financial Summary", createdAt: "2025-10-28T10:00:00Z", fileFormat: "PDF" },
    ]
  ).slice(0, 3);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map(({ label, value, trend, positive, spark, color, iconBg, Icon }) => (
          <div key={label} className={`${cardCls} transition-all`}>
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${iconBg}`}>
                  <Icon className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{label}</p>
                  <p className="text-2xl font-black text-slate-900 dark:text-white mt-0.5">{value}</p>
                </div>
              </div>
              <div className="text-right">
                <span className={`inline-flex items-center gap-0.5 text-xs font-bold ${positive ? "text-emerald-500" : "text-rose-500"}`}>
                  {positive ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                  {trend}
                </span>
                <div className="mt-1">
                  <Sparkline data={spark} color={color} />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className={`lg:col-span-5 ${cardCls} flex flex-col justify-between`}>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-blue-600" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Project Progress Trend</h3>
            </div>
            <div className="flex items-center gap-4 text-xs font-medium text-slate-600 dark:text-slate-300">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-600" /> Planned
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Actual
              </span>
            </div>
          </div>

          <div className="relative w-full h-56 pt-2 pb-6">
            <div className="absolute inset-x-0 inset-y-2 flex flex-col justify-between pointer-events-none text-[10px] text-slate-400">
              {[100, 80, 60, 40, 20, 0].map((val) => (
                <div key={val} className="flex items-center w-full">
                  <span className="w-8 shrink-0">{val}%</span>
                  <div className="flex-1 border-b border-slate-100 dark:border-slate-800" />
                </div>
              ))}
            </div>
            <svg className="w-full h-full pl-8 overflow-visible" viewBox="0 0 500 200" preserveAspectRatio="none">
              <TrendPolyline values={data?.progressTrend?.planned || [40, 52, 60, 68, 74, 78]} stroke="#2563EB" />
              <TrendPolyline values={data?.progressTrend?.actual || [32, 45, 54, 62, 68, 72]} stroke="#10B981" />
            </svg>
            <div className="absolute right-0 top-6 flex flex-col gap-1 items-end pointer-events-none">
              <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-cyan-300 border border-blue-200">
                {data?.progressTrend?.currentPlanned ?? 78}%
              </span>
              <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200">
                {data?.progressTrend?.currentActual ?? 72}%
              </span>
            </div>
            <div className="flex justify-between pl-8 pr-1 mt-2 text-[10px] font-semibold text-slate-400">
              {(data?.progressTrend?.months || ["May", "Jun", "Jul", "Aug", "Sep", "Oct"]).map((m, idx) => (
                <span key={idx}>{m}</span>
              ))}
            </div>
          </div>
        </div>

        <div className={`lg:col-span-4 ${cardCls} flex flex-col justify-between`}>
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Building2 className="w-4 h-4 text-amber-500" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Project Performance</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 font-semibold">
                    <th className="pb-2.5">Project</th>
                    <th className="pb-2.5 text-center">Progress</th>
                    <th className="pb-2.5 text-center">Status</th>
                    <th className="pb-2.5 text-right">Variance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                  {projects.map((p) => {
                    const badgeCls =
                      p.status === "Delayed"
                        ? "bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800"
                        : p.status === "At Risk"
                        ? "bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800"
                        : "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800";
                    return (
                      <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-3 pr-2 font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[110px]">{p.name}</td>
                        <td className="py-3 text-center font-bold text-slate-900 dark:text-white">{p.actualProgress}%</td>
                        <td className="py-3 text-center">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${badgeCls}`}>{p.status}</span>
                        </td>
                        <td className={`py-3 text-right font-bold ${p.variance?.startsWith("+") ? "text-emerald-500" : "text-rose-500"}`}>
                          {p.variance}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 mt-2">
            <button onClick={() => onSwitchTab("progress")} className="text-xs font-bold text-blue-600 dark:text-cyan-400 hover:text-blue-700">
              View All Projects →
            </button>
          </div>
        </div>

        <div className={`lg:col-span-3 ${cardCls}`}>
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Key Insights</h3>
          </div>
          <div className="space-y-3">
            {insights.map((ins, idx) => (
              <div key={ins.id || idx} className="flex items-start gap-2.5">
                {INSIGHT_ICONS[ins.type] || <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />}
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-snug">
                  {ins.message}
                  {ins.isAi && (
                    <span className="ml-1 text-[9px] font-extrabold uppercase px-1 rounded bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300">
                      AI
                    </span>
                  )}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className={`lg:col-span-4 ${cardCls}`}>
          <div className="flex items-center gap-2 mb-4">
            <CheckCircle2 className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Expense Breakdown</h3>
          </div>
          <div className="flex items-center justify-between gap-4 pt-1">
            <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="38" fill="transparent" stroke="#3B82F6" strokeWidth="16" strokeDasharray="95.5 143.2" strokeDashoffset="0" />
                <circle cx="50" cy="50" r="38" fill="transparent" stroke="#10B981" strokeWidth="16" strokeDasharray="66.8 171.9" strokeDashoffset="-95.5" />
                <circle cx="50" cy="50" r="38" fill="transparent" stroke="#F59E0B" strokeWidth="16" strokeDasharray="35.8 202.9" strokeDashoffset="-162.3" />
                <circle cx="50" cy="50" r="38" fill="transparent" stroke="#EF4444" strokeWidth="16" strokeDasharray="23.9 214.8" strokeDashoffset="-198.1" />
                <circle cx="50" cy="50" r="38" fill="transparent" stroke="#6366F1" strokeWidth="16" strokeDasharray="16.7 222.0" strokeDashoffset="-222.0" />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-base font-black text-slate-900 dark:text-white">
                  ${Math.round((data?.expenseBreakdown?.total || 640000) / 1000)}K
                </span>
                <span className="text-[10px] font-semibold text-slate-400">Total</span>
              </div>
            </div>
            <div className="space-y-1.5 text-xs flex-1">
              {[
                { name: "Materials", percent: 40, color: "#3B82F6" },
                { name: "Labor", percent: 28, color: "#10B981" },
                { name: "Equipment", percent: 15, color: "#F59E0B" },
                { name: "Transportation", percent: 10, color: "#EF4444" },
                { name: "Other", percent: 7, color: "#6366F1" },
              ].map((cat) => (
                <div key={cat.name} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: cat.color }} />
                    <span className="text-slate-600 dark:text-slate-300 truncate">{cat.name}</span>
                  </div>
                  <span className="font-bold text-slate-900 dark:text-white">{cat.percent}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className={`lg:col-span-5 ${cardCls}`}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Material Usage</h3>
            <div className="flex items-center gap-4 text-xs font-medium text-slate-600 dark:text-slate-300">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-500" /> Delivered
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Consumed
              </span>
            </div>
          </div>
          <div className="h-44 pt-2 flex flex-col justify-between">
            <div className="flex items-end justify-around h-36 border-b border-slate-100 dark:border-slate-800 pb-1">
              {materialItems.map((item) => (
                <div key={item.name} className="flex flex-col items-center gap-1.5">
                  <div className="flex items-end gap-1.5 h-28">
                    <div className="flex flex-col items-center">
                      <span className="text-[10px] font-bold text-slate-500 mb-0.5">{item.delivered}k</span>
                      <div className="w-5 bg-blue-500 rounded-t-md" style={{ height: `${Math.min(100, (item.delivered / 6) * 100)}%` }} />
                    </div>
                    <div className="flex flex-col items-center">
                      <span className="text-[10px] font-bold text-slate-500 mb-0.5">{item.consumed}k</span>
                      <div className="w-5 bg-emerald-500 rounded-t-md" style={{ height: `${Math.min(100, (item.consumed / 6) * 100)}%` }} />
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 mt-1">{item.name}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className={`lg:col-span-3 ${cardCls}`}>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-blue-600" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Recent Reports</h3>
            </div>
            <button onClick={() => onSwitchTab("generated")} className="text-xs font-bold text-blue-600 dark:text-cyan-400">
              View All →
            </button>
          </div>
          <div className="space-y-3">
            {recentReports.map((rep) => {
              const isExcel = rep.fileFormat === "EXCEL";
              return (
                <div key={rep.id} className="flex items-center justify-between p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 font-bold text-[10px] ${
                        isExcel
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                          : "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                      }`}
                    >
                      {isExcel ? "XLS" : "PDF"}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{rep.title}</p>
                      <p className="text-[10px] text-slate-400">
                        {new Date(rep.createdAt).toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" })} •{" "}
                        {rep.fileFormat}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => onDownloadReport(rep)}
                    title={`Download ${rep.title}`}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 shrink-0"
                  >
                    <Download className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
