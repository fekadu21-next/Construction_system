import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  FolderKanban,
  Wallet,
  CheckSquare,
  ShieldAlert,
  Users,
  Package,
  Wrench,
  Truck,
  Plus,
  RefreshCw,
  ArrowUpRight,
  ArrowRight,
  Clock,
  Activity,
  PieChart,
  BarChart3,
  AlertTriangle,
  X,
} from "lucide-react";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { dashboardApi } from "../../services/general-manager/dashboardApi.js";

const formatETB = (val = 0) => {
  const num = Number(val || 0);
  if (Math.abs(num) >= 1_000_000) return `ETB ${(num / 1_000_000).toFixed(2)}M`;
  return `ETB ${num.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
};

const humanizeToken = (str = "") =>
  String(str || "")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();

function ProgressRing({ percent = 0, size = 54, stroke = 5, color = "#2563eb", isDark }) {
  const pct = Math.max(0, Math.min(100, Math.round(percent)));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (pct / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={isDark ? "#1e293b" : "#e2e8f0"}
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <span className="absolute text-[11px] font-black tabular-nums">{pct}%</span>
    </div>
  );
}

function PortfolioStatusDonut({ statusCounts, totalProjects, isDark }) {
  const [activeIdx, setActiveIdx] = useState(null);

  const segments = [
    { key: "IN_PROGRESS", label: "In Progress", value: statusCounts?.IN_PROGRESS || 0, color: "#2daebf" },
    { key: "PLANNED", label: "Planned", value: statusCounts?.PLANNED || 0, color: "#2563eb" },
    { key: "COMPLETED", label: "Completed", value: statusCounts?.COMPLETED || 0, color: "#16a34a" },
    { key: "ON_HOLD", label: "On Hold", value: statusCounts?.ON_HOLD || 0, color: "#ff5c00" },
    { key: "CANCELLED", label: "Cancelled", value: statusCounts?.CANCELLED || 0, color: "#64748b" },
  ].filter((s) => s.value > 0);

  const size = 196;
  const stroke = 26;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  const activeSeg = activeIdx !== null ? segments[activeIdx] : null;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={isDark ? "#1e293b" : "#f1f5f9"}
            strokeWidth={stroke}
          />
          {segments.map((seg, idx) => {
            const pct = totalProjects > 0 ? seg.value / totalProjects : 0;
            const dashLen = pct * circumference;
            const dashOffset = -cumulative * circumference;
            cumulative += pct;
            const isActive = activeIdx === idx;
            return (
              <circle
                key={seg.key}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={isActive ? stroke + 5 : stroke}
                strokeDasharray={`${dashLen} ${circumference}`}
                strokeDashoffset={dashOffset}
                className="transition-all duration-300 cursor-pointer"
                style={{ opacity: activeIdx === null || isActive ? 1 : 0.4 }}
                onMouseEnter={() => setActiveIdx(idx)}
                onMouseLeave={() => setActiveIdx(null)}
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
            {activeSeg ? activeSeg.label : "Total Projects"}
          </span>
          <span className="text-2xl font-black mt-0.5 tabular-nums">
            {activeSeg ? activeSeg.value : totalProjects}
          </span>
        </div>
      </div>

      <div className="flex-1 w-full divide-y divide-slate-200/60 dark:divide-slate-800/70">
        {segments.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-6">No active projects found.</p>
        ) : (
          segments.map((seg, idx) => {
            const pct = totalProjects > 0 ? Math.round((seg.value / totalProjects) * 100) : 0;
            return (
              <div
                key={seg.key}
                onMouseEnter={() => setActiveIdx(idx)}
                onMouseLeave={() => setActiveIdx(null)}
                className={`flex items-center justify-between gap-3 py-2 px-2.5 rounded-lg transition-colors cursor-pointer ${
                  activeIdx === idx ? (isDark ? "bg-slate-800/80" : "bg-slate-100") : ""
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: seg.color }} />
                  <span className="text-xs font-bold">{seg.label}</span>
                </div>
                <div className="flex items-center gap-3 tabular-nums">
                  <span className="text-[11px] font-bold text-slate-400">{pct}%</span>
                  <span className="text-xs font-black w-6 text-right">{seg.value}</span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

let _cachedGmMetrics = null;

export default function DashboardPage() {
  const { user } = useAuth();
  const { isDark } = useTheme();
  const navigate = useNavigate();

  const [metrics, setMetrics] = useState(_cachedGmMetrics);
  const [loading, setLoading] = useState(!_cachedGmMetrics);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [showActionModal, setShowActionModal] = useState(false);

  const fetchMetrics = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else if (!_cachedGmMetrics) setLoading(true);
    setError("");
    try {
      const result = await dashboardApi.getMetrics();
      if (result.success) {
        _cachedGmMetrics = result.data;
        setMetrics(result.data);
      } else if (!_cachedGmMetrics) {
        setError(result.error || "Failed to load executive overview.");
      }
    } catch {
      if (!_cachedGmMetrics) setError("Failed to load executive overview.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchMetrics(false);
  }, []);

  const cardSurface = isDark
    ? "bg-slate-900/75 border-slate-800/90 text-slate-100"
    : "bg-white border-slate-200/90 text-slate-900 shadow-sm";

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-12 rounded-2xl bg-slate-200/60 dark:bg-slate-800/60 w-72" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-36 rounded-3xl bg-slate-200/60 dark:bg-slate-800/60" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-72 rounded-3xl bg-slate-200/60 dark:bg-slate-800/60" />
          <div className="h-72 rounded-3xl bg-slate-200/60 dark:bg-slate-800/60" />
        </div>
      </div>
    );
  }

  const finance = metrics?.finance || {};
  const schedule = metrics?.schedule || {};
  const workforce = metrics?.workforce || {};
  const supply = metrics?.supply || {};
  const actionQueue = metrics?.actionQueue || {};
  const topProjects = metrics?.topProjects || [];
  const recentActivity = metrics?.recentActivity || [];

  return (
    <div className="space-y-7 pb-12">
      <style>{`
        @keyframes gmFadeUp {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .gm-fade-up { animation: gmFadeUp 0.42s cubic-bezier(0.16, 1, 0.3, 1) both; }
      `}</style>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight">
            Welcome back, {user?.fullName?.split(" ")[0] || "Executive"}
          </h1>
          <p className="text-xs font-medium text-slate-400 mt-1">
            Platform-wide construction portfolio, budget burn, workforce, and operations overview
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => navigate("/general-manager/projects/create")}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#16a34a] hover:bg-emerald-600 text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Project</span>
          </button>
          <button
            type="button"
            onClick={() => fetchMetrics(true)}
            disabled={refreshing}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#2563eb] hover:bg-blue-500 text-white text-xs font-bold shadow-md shadow-blue-600/20 transition-all cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl border border-rose-500/30 bg-rose-500/10 text-rose-500 text-xs font-bold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Section 1: 4 Executive Pulse KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 gm-fade-up">
        {/* Portfolio */}
        <button
          type="button"
          onClick={() => navigate("/general-manager/projects")}
          className={`group text-left relative overflow-hidden rounded-3xl border p-6 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl cursor-pointer ${cardSurface}`}
        >
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#2563eb] via-[#2daebf] to-transparent" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">Active Portfolio</span>
            <span className="p-2.5 rounded-2xl bg-[#2563eb]/15 text-[#2563eb] group-hover:scale-110 transition-transform">
              <FolderKanban className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-black mt-3 tabular-nums">{metrics?.totalProjects || 0} Projects</div>
          <p className="text-xs text-slate-400 mt-1 font-medium flex items-center justify-between">
            <span>
              {metrics?.projectsByStatus?.IN_PROGRESS || 0} In Progress ·{" "}
              {metrics?.projectsWithoutManager || 0} Unassigned
            </span>
            <ArrowUpRight className="w-3.5 h-3.5 text-[#2563eb] opacity-0 group-hover:opacity-100 transition-opacity" />
          </p>
        </button>

        {/* Finance */}
        <button
          type="button"
          onClick={() => navigate("/general-manager/finance")}
          className={`group text-left relative overflow-hidden rounded-3xl border p-6 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl cursor-pointer ${cardSurface}`}
        >
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#2daebf] via-[#2563eb] to-transparent" />
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">Budget Burn</span>
              <div className="text-xl font-black mt-3 tabular-nums truncate">{formatETB(finance.actualSpent)}</div>
              <p className="text-xs text-slate-400 mt-1 font-medium truncate">
                of {formatETB(finance.plannedBudget)} planned
              </p>
            </div>
            <ProgressRing
              percent={finance.utilizationPct || 0}
              size={54}
              stroke={5}
              color={(finance.utilizationPct || 0) >= 85 ? "#ff5c00" : "#2daebf"}
              isDark={isDark}
            />
          </div>
        </button>

        {/* Execution & Workforce */}
        <button
          type="button"
          onClick={() => navigate("/general-manager/tasks")}
          className={`group text-left relative overflow-hidden rounded-3xl border p-6 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl cursor-pointer ${cardSurface}`}
        >
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#16a34a] via-[#22c55e] to-transparent" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">Task Execution</span>
            <span className="p-2.5 rounded-2xl bg-[#16a34a]/15 text-[#16a34a] group-hover:scale-110 transition-transform">
              <CheckSquare className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-black mt-3 tabular-nums">{schedule.avgProgressPct || 0}% Avg</div>
          <p className="text-xs text-slate-400 mt-1 font-medium flex items-center justify-between">
            <span>
              {schedule.completedMilestones || 0}/{schedule.totalMilestones || 0} Milestones ·{" "}
              {schedule.overdueTasks || 0} Overdue
            </span>
            <ArrowUpRight className="w-3.5 h-3.5 text-[#16a34a] opacity-0 group-hover:opacity-100 transition-opacity" />
          </p>
        </button>

        {/* Executive Action Queue */}
        <button
          type="button"
          onClick={() => setShowActionModal(true)}
          className={`group text-left relative overflow-hidden rounded-3xl border p-6 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl cursor-pointer ${
            (actionQueue.totalActions || 0) > 0
              ? "border-[#ff5c00]/45 bg-gradient-to-br from-[#ff5c00]/15 via-[#ff5c00]/5 to-transparent"
              : cardSurface
          }`}
        >
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#ff5c00] via-amber-500 to-transparent" />
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-black uppercase tracking-wider text-[#ff5c00]">Action Queue</span>
              {(actionQueue.totalActions || 0) > 0 && (
                <span className="w-2 h-2 rounded-full bg-[#ff5c00] animate-ping" />
              )}
            </div>
            <span className="p-2.5 rounded-2xl bg-[#ff5c00]/15 text-[#ff5c00] group-hover:scale-110 transition-transform">
              <ShieldAlert className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline justify-between mt-3">
            <span className="text-2xl font-black tabular-nums">{actionQueue.totalActions || 0}</span>
            <span className="text-xs font-bold text-[#ff5c00] flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
              Review <ArrowUpRight className="w-3.5 h-3.5" />
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1 font-medium truncate">
            {actionQueue.pendingAdjustmentsCount || 0} Adj. Req · {actionQueue.flaggedReportsCount || 0} Flagged ·{" "}
            {actionQueue.unreadNotificationsCount || 0} Unread
          </p>
        </button>
      </div>

      {/* Section 2: Visual Command Center */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 gm-fade-up" style={{ animationDelay: "60ms" }}>
        <div className={`relative overflow-hidden rounded-3xl border p-6 ${cardSurface}`}>
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#2563eb] via-[#2daebf] to-transparent" />
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-3">
              <span className="p-2.5 rounded-2xl bg-[#2563eb]/15 text-[#2563eb]">
                <PieChart className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-base font-black">Portfolio Status Breakdown</h2>
                <p className="text-xs text-slate-400">Active &amp; planned projects across the company</p>
              </div>
            </div>
          </div>
          <PortfolioStatusDonut
            statusCounts={metrics?.projectsByStatus}
            totalProjects={metrics?.totalProjects || 0}
            isDark={isDark}
          />
        </div>

        <div className={`relative overflow-hidden rounded-3xl border p-6 ${cardSurface}`}>
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#2daebf] via-[#16a34a] to-transparent" />
          <div className="flex items-center justify-between gap-2 mb-5">
            <div className="flex items-center gap-3">
              <span className="p-2.5 rounded-2xl bg-[#2daebf]/15 text-[#2daebf]">
                <BarChart3 className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-base font-black">Top Projects: Schedule vs. Burn</h2>
                <p className="text-xs text-slate-400">Execution progress compared to budget used</p>
              </div>
            </div>
            <div className="flex items-center gap-3 text-[10px] font-bold shrink-0">
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#16a34a]" /> Schedule
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#2563eb]" /> Burn
              </span>
            </div>
          </div>

          <div className="space-y-3.5">
            {topProjects.map((p) => (
              <div
                key={p.id}
                onClick={() => navigate("/general-manager/projects")}
                className={`p-3 rounded-2xl border cursor-pointer transition-colors ${
                  isDark ? "bg-slate-950/50 border-slate-800 hover:border-[#2563eb]" : "bg-slate-50 border-slate-200 hover:border-[#2563eb]"
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs font-black mb-2">
                  <span className="truncate">{p.projectName}</span>
                  <span className="text-[10px] text-slate-400 tabular-nums shrink-0">
                    Sched {p.schedulePct}% · Burn {p.budgetBurnPct}%
                  </span>
                </div>
                <div className="space-y-1.5">
                  <div className={`h-1.5 w-full rounded-full overflow-hidden ${isDark ? "bg-slate-800" : "bg-slate-200"}`}>
                    <div className="h-full rounded-full bg-[#16a34a]" style={{ width: `${Math.min(100, p.schedulePct)}%` }} />
                  </div>
                  <div className={`h-1.5 w-full rounded-full overflow-hidden ${isDark ? "bg-slate-800" : "bg-slate-200"}`}>
                    <div
                      className={`h-full rounded-full ${p.budgetBurnPct >= 85 ? "bg-[#ff5c00]" : "bg-[#2563eb]"}`}
                      style={{ width: `${Math.min(100, p.budgetBurnPct)}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Section 3: 4 Departmental Health Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 gm-fade-up" style={{ animationDelay: "100ms" }}>
        {[
          {
            title: "Workforce",
            metric: `${workforce.totalWorkers || 0} Workers`,
            sub: `${workforce.attendanceRatePct || 0}% Attendance Rate`,
            Icon: Users,
            color: "#2563eb",
            path: "/general-manager/workforce",
          },
          {
            title: "Materials & Stock",
            metric: `${supply.totalMaterials || 0} Materials`,
            sub: `${supply.lowStockMaterials || 0} Low / Out-of-Stock`,
            Icon: Package,
            color: "#ff5c00",
            path: "/general-manager/inventory",
          },
          {
            title: "Equipment Fleet",
            metric: `${supply.totalEquipment || 0} Units`,
            sub: `${supply.operationalEquipmentPct || 100}% Operational`,
            Icon: Wrench,
            color: "#16a34a",
            path: "/general-manager/equipment",
          },
          {
            title: "Procurement",
            metric: `${supply.totalDeliveries || 0} Deliveries`,
            sub: `${supply.onTimeDeliveryPct || 0}% On-Time · ${supply.deliveryIssues || 0} Issues`,
            Icon: Truck,
            color: "#2daebf",
            path: "/general-manager/procurement",
          },
        ].map(({ title, metric, sub, Icon, color, path }) => (
          <button
            key={title}
            type="button"
            onClick={() => navigate(path)}
            className={`group text-left p-5 rounded-2xl border transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md cursor-pointer flex items-center justify-between gap-3 ${cardSurface}`}
          >
            <div className="min-w-0">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">{title}</span>
              <p className="text-base font-black mt-1 truncate">{metric}</p>
              <p className="text-xs text-slate-400 mt-0.5 truncate">{sub}</p>
            </div>
            <span
              className="p-3 rounded-2xl shrink-0 group-hover:scale-110 transition-transform"
              style={{ backgroundColor: `${color}20`, color }}
            >
              <Icon className="w-5 h-5" />
            </span>
          </button>
        ))}
      </div>

      {/* Section 4: Recent Platform Activity */}
      <div className={`rounded-3xl border overflow-hidden ${cardSurface}`}>
        <div className="px-6 py-5 border-b border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="p-2.5 rounded-2xl bg-[#2563eb]/15 text-[#2563eb]">
              <Activity className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-base font-black">Recent Platform Activity</h2>
              <p className="text-xs text-slate-400">Latest actions recorded across all system roles</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate("/general-manager/audit-logs")}
            className="flex items-center gap-1.5 text-xs font-bold text-[#2563eb] hover:underline cursor-pointer"
          >
            <span>View All Audit Logs</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-3">
          {recentActivity.length === 0 ? (
            <p className="col-span-full py-8 text-center text-xs text-slate-400">No recent activity logged.</p>
          ) : (
            recentActivity.map((act) => (
              <div
                key={act.id}
                onClick={() => navigate("/general-manager/audit-logs")}
                className={`p-4 rounded-2xl border border-l-4 border-l-[#2563eb] flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                  isDark ? "bg-slate-950/60 border-slate-800 hover:border-[#2563eb]" : "bg-slate-50 border-slate-200 hover:border-[#2563eb]"
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black truncate">{humanizeToken(act.action)}</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-500/10 text-slate-400 shrink-0">
                      {humanizeToken(act.entityType)}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1 truncate">
                    {act.actor?.fullName || "System"} ({humanizeToken(act.actor?.role?.name || "User")})
                  </p>
                </div>
                <span className="text-[10px] text-slate-400 flex items-center gap-1 shrink-0">
                  <Clock className="w-3 h-3" />
                  {new Date(act.createdAt).toLocaleDateString()}
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Executive Action Queue Modal */}
      {showActionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm">
          <div
            className={`w-full max-w-xl rounded-3xl border shadow-2xl overflow-hidden gm-fade-up ${
              isDark ? "bg-slate-900 border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <div className="px-6 py-5 border-b border-slate-200/70 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-base font-black">Executive Action Queue ({actionQueue.totalActions || 0})</h3>
                <p className="text-xs text-slate-400 mt-0.5">Items awaiting General Manager review or attention</p>
              </div>
              <button
                type="button"
                onClick={() => setShowActionModal(false)}
                className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 max-h-[70vh] overflow-y-auto space-y-4 text-xs">
              {(actionQueue.pendingAdjustmentsList || []).length > 0 && (
                <div className="space-y-2">
                  <span className="text-[11px] font-black uppercase tracking-wider text-[#ff5c00] block">
                    Pending Budget Adjustments ({actionQueue.pendingAdjustmentsCount})
                  </span>
                  {actionQueue.pendingAdjustmentsList.map((adj) => (
                    <div
                      key={adj.id}
                      onClick={() => {
                        setShowActionModal(false);
                        navigate("/general-manager/finance");
                      }}
                      className={`p-3.5 rounded-2xl border flex items-center justify-between cursor-pointer ${
                        isDark ? "border-slate-800 bg-slate-950/60 hover:border-[#2563eb]" : "border-slate-200 bg-slate-50 hover:border-[#2563eb]"
                      }`}
                    >
                      <div>
                        <p className="font-black">{adj.requestNumber} · {adj.projectName}</p>
                        <p className="text-slate-400 mt-0.5">By {adj.requestedByName}</p>
                      </div>
                      <span className="font-black text-[#ff5c00] tabular-nums">
                        +{formatETB(adj.requestedAmount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setShowActionModal(false);
                    navigate("/general-manager/tasks");
                  }}
                  className={`p-4 rounded-2xl border text-left cursor-pointer ${
                    isDark ? "border-slate-800 bg-slate-950/60 hover:border-[#2563eb]" : "border-slate-200 bg-slate-50 hover:border-[#2563eb]"
                  }`}
                >
                  <span className="text-slate-400 block">Flagged Field Reports</span>
                  <span className="text-lg font-black text-[#ff5c00] mt-1 block">
                    {actionQueue.flaggedReportsCount || 0} Flagged
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowActionModal(false);
                    navigate("/general-manager/notifications");
                  }}
                  className={`p-4 rounded-2xl border text-left cursor-pointer ${
                    isDark ? "border-slate-800 bg-slate-950/60 hover:border-[#2563eb]" : "border-slate-200 bg-slate-50 hover:border-[#2563eb]"
                  }`}
                >
                  <span className="text-slate-400 block">Unread GM Notifications</span>
                  <span className="text-lg font-black text-[#2563eb] mt-1 block">
                    {actionQueue.unreadNotificationsCount || 0} Unread
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
