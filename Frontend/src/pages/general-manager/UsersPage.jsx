import { useState, useEffect, useMemo } from "react";
import {
  Users,
  Briefcase,
  Wallet,
  ShieldCheck,
  Search,
  Building2,
  Mail,
  Phone,
  MapPin,
  Calendar,
  Eye,
  X,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  BadgeDollarSign,
  Copy,
  Check,
} from "lucide-react";
import { usersApi } from "../../services/general-manager/usersApi.js";
import { projectsApi } from "../../services/general-manager/projectsApi.js";
import { ROLE_LABELS } from "../../constants/roles.js";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { useTheme } from "../../contexts/ThemeContext.jsx";

const ROLE_CONFIGS = {
  GENERAL_MANAGER: {
    label: "General Manager",
    badge: "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/30",
    avatarGrad: "from-violet-600 to-indigo-600",
    dot: "bg-violet-500",
  },
  PROJECT_MANAGER: {
    label: "Project Manager",
    badge: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30",
    avatarGrad: "from-blue-600 to-cyan-500",
    dot: "bg-blue-500",
  },
  SITE_ENGINEER: {
    label: "Site Engineer",
    badge: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
    avatarGrad: "from-amber-500 to-orange-500",
    dot: "bg-amber-500",
  },
  HR_MANAGER: {
    label: "HR Manager",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
    avatarGrad: "from-emerald-500 to-teal-500",
    dot: "bg-emerald-500",
  },
  PROCUREMENT_OFFICER: {
    label: "Procurement Officer",
    badge: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
    avatarGrad: "from-rose-500 to-pink-600",
    dot: "bg-rose-500",
  },
  ACCOUNTANT: {
    label: "Accountant",
    badge: "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30",
    avatarGrad: "from-indigo-600 to-blue-600",
    dot: "bg-indigo-500",
  },
  SUPERVISOR: {
    label: "Supervisor",
    badge: "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-500/30",
    avatarGrad: "from-teal-500 to-cyan-600",
    dot: "bg-teal-500",
  },
};

const ROLE_TABS = [
  { key: "ALL", label: "All Staff" },
  { key: "PROJECT_MANAGER", label: "Project Managers" },
  { key: "SITE_ENGINEER", label: "Site Engineers" },
  { key: "SUPERVISOR", label: "Supervisors" },
  { key: "PROCUREMENT_OFFICER", label: "Procurement" },
  { key: "ACCOUNTANT", label: "Accountants" },
  { key: "HR_MANAGER", label: "HR Managers" },
];

const fmtETB = (val) =>
  val !== null && val !== undefined && Number(val) > 0
    ? `ETB ${Number(val).toLocaleString(undefined, { maximumFractionDigits: 0 })}`
    : null;

const fmtDate = (d) => {
  if (!d) return "—";
  const dt = new Date(d);
  return Number.isNaN(dt.getTime())
    ? "—"
    : dt.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
};

const getInitials = (name = "") =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("") || "U";

let cachedSummary = null;
let cachedProjects = null;

export default function UsersPage() {
  const { user: currentAuthUser } = useAuth();
  const { isDark } = useTheme();

  const [users, setUsers] = useState([]);
  const [projects, setProjects] = useState(cachedProjects || []);
  const [summary, setSummary] = useState(
    cachedSummary || {
      totalUsers: 0,
      activeUsers: 0,
      inactiveUsers: 0,
      assignedUsersCount: 0,
      totalMonthlyPayroll: 0,
      rolesCount: 7,
      breakdown: [],
    }
  );
  const [loading, setLoading] = useState(true);
  const [summaryLoading, setSummaryLoading] = useState(!cachedSummary);
  const [error, setError] = useState("");

  // Filters
  const [search, setSearch] = useState("");
  const [roleTab, setRoleTab] = useState("ALL");
  const [projectId, setProjectId] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sortBy, setSortBy] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState("desc");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const limit = 12;

  // Detail Modal
  const [viewUserData, setViewUserData] = useState(null);
  const [copiedKey, setCopiedKey] = useState("");

  useEffect(() => {
    fetchSummary();
    if (!cachedProjects) fetchProjects();
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [page, search, roleTab, projectId, statusFilter, sortBy, sortOrder]);

  const fetchSummary = async () => {
    if (!cachedSummary) setSummaryLoading(true);
    const res = await usersApi.getUserSummary();
    if (res.success && res.data) {
      cachedSummary = res.data;
      setSummary(res.data);
    }
    setSummaryLoading(false);
  };

  const fetchProjects = async () => {
    try {
      const res = await projectsApi.getProjects({ limit: 100 });
      if (res.success && res.data) {
        const list = res.data.projects || res.data || [];
        cachedProjects = list;
        setProjects(list);
      }
    } catch {
      // optional filter
    }
  };

  const fetchUsers = async () => {
    setLoading(true);
    setError("");
    const res = await usersApi.getUsers({
      page,
      limit,
      search: search.trim() || undefined,
      role: roleTab !== "ALL" ? roleTab : undefined,
      projectId: projectId || undefined,
      isActive: statusFilter !== "" ? statusFilter : undefined,
      sortBy,
      sortOrder,
    });
    if (res.success && res.data) {
      setUsers(res.data.users || []);
      setTotal(res.data.total || 0);
    } else {
      setError(res.error || "Failed to load system staff");
    }
    setLoading(false);
  };

  const openInspector = async (userRow) => {
    setViewUserData(userRow);
    const res = await usersApi.getUserById(userRow.id);
    if (res.success && res.data) {
      setViewUserData(res.data);
    }
  };

  const copyText = (val, key) => {
    if (!val) return;
    navigator.clipboard?.writeText(val);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(""), 1600);
  };

  const resetFilters = () => {
    setSearch("");
    setRoleTab("ALL");
    setProjectId("");
    setStatusFilter("");
    setSortBy("createdAt");
    setSortOrder("desc");
    setPage(1);
  };

  const isFiltered = Boolean(search || roleTab !== "ALL" || projectId || statusFilter);
  const totalPages = Math.max(1, Math.ceil(total / limit));

  const roleCountMap = useMemo(() => {
    const map = new Map();
    (summary.breakdown || []).forEach((b) => map.set(b.roleName, b.count));
    return map;
  }, [summary.breakdown]);

  const cardSurface = isDark
    ? "bg-[#0d1c33]/90 border-slate-800/90 text-slate-100"
    : "bg-white border-slate-200/90 text-slate-900 shadow-xs";

  return (
    <div className="max-w-7xl mx-auto space-y-5 pb-14">
      <style>{`
        @keyframes gmFadeUp {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .gm-fade { animation: gmFadeUp 0.35s cubic-bezier(0.22, 1, 0.36, 1) both; }
      `}</style>

      {/* Clean Header (No Black Background) */}
      <div className="gm-fade flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-blue-500/20 shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
              System Staff
            </h1>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              System users, project assignments &amp; salaries
            </p>
          </div>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[
          {
            label: "Total Staff",
            value: summaryLoading ? "—" : summary.totalUsers,
            sub: `${summary.activeUsers} active · ${summary.inactiveUsers} inactive`,
            icon: Users,
            accent: "from-blue-500 to-cyan-500",
            iconCls: "bg-blue-500/10 text-blue-600 dark:text-cyan-400",
          },
          {
            label: "On Projects",
            value: summaryLoading ? "—" : summary.assignedUsersCount,
            sub: "Assigned to sites",
            icon: Briefcase,
            accent: "from-cyan-500 to-teal-500",
            iconCls: "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400",
          },
          {
            label: "Monthly Payroll",
            value: summaryLoading ? "—" : fmtETB(summary.totalMonthlyPayroll) || "ETB 0",
            sub: "System staff total",
            icon: Wallet,
            accent: "from-emerald-500 to-teal-500",
            iconCls: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
            valCls: "text-emerald-600 dark:text-emerald-400",
          },
          {
            label: "Roles",
            value: summaryLoading ? "—" : summary.rolesCount,
            sub: "Access groups",
            icon: ShieldCheck,
            accent: "from-violet-500 to-indigo-500",
            iconCls: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
          },
        ].map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              style={{ animationDelay: `${idx * 45}ms` }}
              className={`gm-fade group relative overflow-hidden rounded-2xl border p-4 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg ${cardSurface}`}
            >
              <div className={`absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r ${kpi.accent}`} />
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {kpi.label}
                </span>
                <div className={`h-8 w-8 rounded-xl flex items-center justify-center transition-transform duration-300 group-hover:scale-110 ${kpi.iconCls}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <p className={`text-xl sm:text-2xl font-black mt-1.5 font-mono truncate ${kpi.valCls || ""}`}>
                {kpi.value}
              </p>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-1 truncate">
                {kpi.sub}
              </p>
            </div>
          );
        })}
      </div>

      {/* Filters & Role Pills */}
      <div className={`gm-fade rounded-2xl border p-4 space-y-3.5 ${cardSurface}`}>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {ROLE_TABS.map((tab) => {
            const active = roleTab === tab.key;
            const count = tab.key === "ALL" ? summary.totalUsers : roleCountMap.get(tab.key) ?? 0;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setRoleTab(tab.key);
                  setPage(1);
                }}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? "bg-blue-600 text-white shadow-sm shadow-blue-500/25"
                    : isDark
                    ? "bg-slate-800/70 text-slate-300 hover:bg-slate-800"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200/70"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono ${
                    active ? "bg-white/20 text-white" : "bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
          <div className="lg:col-span-5 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, ID, email, position..."
              className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs sm:text-sm outline-none focus:ring-2 focus:ring-blue-500 transition-all ${
                isDark
                  ? "bg-[#091526] border-slate-700 text-white placeholder-slate-500"
                  : "bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400 focus:bg-white"
              }`}
            />
          </div>

          <div className="lg:col-span-3 relative">
            <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            <select
              value={projectId}
              onChange={(e) => {
                setProjectId(e.target.value);
                setPage(1);
              }}
              className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs sm:text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-500 ${
                isDark ? "bg-[#091526] border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-800"
              }`}
            >
              <option value="">All Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.projectCode ? `${p.projectCode} — ` : ""}
                  {p.projectName}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className={`w-full px-3 py-2 rounded-xl border text-xs sm:text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-500 ${
                isDark ? "bg-[#091526] border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-800"
              }`}
            >
              <option value="">All Status</option>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
          </div>

          <div className="lg:col-span-2 flex items-center gap-2">
            <select
              value={`${sortBy}-${sortOrder}`}
              onChange={(e) => {
                const [sb, so] = e.target.value.split("-");
                setSortBy(sb);
                setSortOrder(so);
                setPage(1);
              }}
              className={`w-full px-3 py-2 rounded-xl border text-xs sm:text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-500 ${
                isDark ? "bg-[#091526] border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-800"
              }`}
            >
              <option value="createdAt-desc">Newest</option>
              <option value="createdAt-asc">Oldest</option>
              <option value="fullName-asc">Name A–Z</option>
              <option value="fullName-desc">Name Z–A</option>
            </select>
            {isFiltered && (
              <button
                type="button"
                onClick={resetFilters}
                title="Reset filters"
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-blue-600 cursor-pointer shrink-0"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl border border-rose-300 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300 text-xs font-semibold">
          {error}
        </div>
      )}

      {/* Modern Executive Table */}
      <div className={`gm-fade rounded-2xl border overflow-hidden ${cardSurface}`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead className={isDark ? "bg-[#091526]" : "bg-slate-50/90"}>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 whitespace-nowrap">
                <th className="py-3.5 px-4">Employee</th>
                <th className="py-3.5 px-4">Role &amp; Position</th>
                <th className="py-3.5 px-4">Project(s)</th>
                <th className="py-3.5 px-4 text-right">Salary / Mo</th>
                <th className="py-3.5 px-4 text-center">Status</th>
                <th className="py-3.5 px-4 text-center">View</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-xl bg-slate-200 dark:bg-slate-800" />
                        <div className="space-y-1.5">
                          <div className="h-3.5 w-32 rounded bg-slate-200 dark:bg-slate-800" />
                          <div className="h-2.5 w-24 rounded bg-slate-200 dark:bg-slate-800" />
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4"><div className="h-5 w-28 rounded-full bg-slate-200 dark:bg-slate-800" /></td>
                    <td className="py-3.5 px-4"><div className="h-4 w-36 rounded bg-slate-200 dark:bg-slate-800" /></td>
                    <td className="py-3.5 px-4"><div className="h-4 w-20 ml-auto rounded bg-slate-200 dark:bg-slate-800" /></td>
                    <td className="py-3.5 px-4"><div className="h-5 w-14 mx-auto rounded-full bg-slate-200 dark:bg-slate-800" /></td>
                    <td className="py-3.5 px-4"><div className="h-7 w-7 mx-auto rounded-lg bg-slate-200 dark:bg-slate-800" /></td>
                  </tr>
                ))
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan="6" className="py-12 text-center">
                    <Users className="w-8 h-8 mx-auto text-slate-400 mb-2" />
                    <p className="text-sm font-bold text-slate-700 dark:text-slate-300">No matching system staff</p>
                  </td>
                </tr>
              ) : (
                users.map((item, idx) => {
                  const roleName = item.role?.name || "USER";
                  const rc = ROLE_CONFIGS[roleName] || {
                    label: ROLE_LABELS[roleName] || roleName,
                    badge: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300",
                    avatarGrad: "from-slate-600 to-slate-700",
                    dot: "bg-slate-500",
                  };
                  const isSelf = currentAuthUser?.id === item.id;
                  const projectsList = item.assignedProjects || [];
                  const monthlyStr = fmtETB(item.salary?.monthlySalary);
                  const dailyStr = fmtETB(item.salary?.dailyRate);

                  return (
                    <tr
                      key={item.id}
                      onClick={() => openInspector(item)}
                      style={{ animationDelay: `${Math.min(idx, 11) * 25}ms` }}
                      className="gm-fade group hover:bg-blue-50/40 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="relative shrink-0">
                            {item.profilePhotoUrl ? (
                              <img
                                src={item.profilePhotoUrl}
                                alt={item.fullName}
                                className="h-9 w-9 rounded-xl object-cover ring-1 ring-slate-200 dark:ring-slate-700"
                              />
                            ) : (
                              <div className={`h-9 w-9 rounded-xl bg-gradient-to-br ${rc.avatarGrad} text-white font-black text-xs flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform`}>
                                {getInitials(item.fullName)}
                              </div>
                            )}
                            <span
                              className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white dark:border-[#0d1c33] ${
                                item.isActive ? "bg-emerald-500" : "bg-slate-400"
                              }`}
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-cyan-400 transition-colors truncate">
                                {item.fullName}
                              </span>
                              {isSelf && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-500/10 text-blue-600 dark:text-cyan-400">
                                  You
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate">
                              {item.employeeId || item.salary?.employeeCode || "STAFF"} · {item.email}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${rc.badge}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${rc.dot}`} />
                          {rc.label}
                        </span>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate max-w-[180px]">
                          {item.jobPosition || "—"}
                        </div>
                      </td>

                      <td className="py-3 px-4 max-w-[240px]">
                        {projectsList.length === 0 ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                            Head Office
                          </span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {projectsList.slice(0, 2).map((p) => (
                              <span
                                key={p.id}
                                title={`${p.projectCode} — ${p.projectName}`}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-blue-500/10 text-blue-700 dark:text-cyan-300 max-w-[200px] truncate"
                              >
                                <span className="font-mono">{p.projectCode}</span>
                                <span className="truncate">{p.projectName}</span>
                              </span>
                            ))}
                            {projectsList.length > 2 && (
                              <span className="px-1.5 py-0.5 rounded-lg text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                +{projectsList.length - 2}
                              </span>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 text-right font-mono font-bold whitespace-nowrap">
                        {monthlyStr ? (
                          <span className="text-emerald-600 dark:text-emerald-400">{monthlyStr}</span>
                        ) : dailyStr ? (
                          <span className="text-amber-600 dark:text-amber-400">{dailyStr}/d</span>
                        ) : (
                          <span className="text-xs font-normal text-slate-400">—</span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-center">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                            item.isActive
                              ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                              : "bg-slate-500/10 text-slate-500"
                          }`}
                        >
                          {item.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-center">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openInspector(item);
                          }}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                          title="View Details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {total > 0 && (
          <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>
              <strong>{(page - 1) * limit + 1}</strong>–<strong>{Math.min(page * limit, total)}</strong> of{" "}
              <strong>{total}</strong>
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 font-bold disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Prev
              </button>
              <span className="font-bold text-blue-600 dark:text-cyan-400 px-2">
                {page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 font-bold disabled:opacity-40 cursor-pointer"
              >
                Next <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Employee Profile & Compensation Modal */}
      {viewUserData && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={() => setViewUserData(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl border shadow-2xl animate-in zoom-in-95 duration-200 ${
              isDark ? "bg-[#0d1c33] border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            {(() => {
              const roleName = viewUserData.role?.name || "USER";
              const rc = ROLE_CONFIGS[roleName] || {
                label: ROLE_LABELS[roleName] || roleName,
                badge: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300",
                avatarGrad: "from-blue-600 to-indigo-600",
                dot: "bg-blue-500",
              };
              const sal = viewUserData.salary || {};
              const projectsList = viewUserData.assignedProjects || [];

              return (
                <div className="p-6 space-y-5">
                  {/* Modal Header */}
                  <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className={`h-13 w-13 rounded-2xl bg-gradient-to-br ${rc.avatarGrad} text-white font-black text-lg flex items-center justify-center shadow-md shrink-0`}>
                        {getInitials(viewUserData.fullName)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h2 className="text-lg font-black truncate">{viewUserData.fullName}</h2>
                          <button
                            type="button"
                            onClick={() => copyText(viewUserData.employeeId || sal.employeeCode, "empId")}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                          >
                            {viewUserData.employeeId || sal.employeeCode || "STAFF"}
                            {copiedKey === "empId" ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                          </button>
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${rc.badge}`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${rc.dot}`} />
                            {rc.label}
                          </span>
                          <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {viewUserData.jobPosition || ""}
                          </span>
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setViewUserData(null)}
                      className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Salary Strip */}
                  <div className={`rounded-2xl border p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs ${isDark ? "bg-emerald-500/5 border-emerald-500/25" : "bg-emerald-50/70 border-emerald-200"}`}>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1"><BadgeDollarSign className="w-3.5 h-3.5 text-emerald-600" /> Monthly Salary</span>
                      <span className="text-sm font-black font-mono text-emerald-700 dark:text-emerald-400 mt-0.5 block">
                        {fmtETB(sal.monthlySalary) || "Not set"}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">Type</span>
                      <span className="font-bold mt-0.5 block">{(sal.employmentType || "PERMANENT").replace(/_/g, " ")}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">Hire Date</span>
                      <span className="font-mono font-semibold mt-0.5 block">{fmtDate(sal.hireDate || viewUserData.createdAt)}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">Paid to Date</span>
                      <span className="font-mono font-bold mt-0.5 block">{fmtETB(sal.totalPaidToDate) || "ETB 0"}</span>
                    </div>
                  </div>

                  {/* Contact */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <div className={`rounded-xl border p-3 flex items-center justify-between gap-2 ${isDark ? "bg-[#091526] border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                      <div className="flex items-center gap-2 min-w-0">
                        <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="font-semibold truncate">{viewUserData.email}</span>
                      </div>
                      <button type="button" onClick={() => copyText(viewUserData.email, "email")} className="text-slate-400 hover:text-blue-500 cursor-pointer shrink-0">
                        {copiedKey === "email" ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                    <div className={`rounded-xl border p-3 flex items-center gap-2 ${isDark ? "bg-[#091526] border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                      <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="font-semibold">{viewUserData.phone || "—"}</span>
                    </div>
                    <div className={`rounded-xl border p-3 flex items-center gap-2 ${isDark ? "bg-[#091526] border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="font-semibold truncate">{viewUserData.address || "—"}</span>
                    </div>
                    <div className={`rounded-xl border p-3 flex items-center gap-2 ${isDark ? "bg-[#091526] border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                      <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>Joined <strong>{fmtDate(viewUserData.createdAt)}</strong></span>
                    </div>
                  </div>

                  {/* Assigned Projects */}
                  <div className="space-y-2">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-blue-500" />
                      Assigned Projects ({projectsList.length})
                    </span>
                    {projectsList.length === 0 ? (
                      <div className={`rounded-xl border p-3 text-xs text-slate-500 ${isDark ? "border-slate-800 bg-[#091526]" : "border-slate-200 bg-slate-50"}`}>
                        Head Office / Organization-Wide
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {projectsList.map((proj) => (
                          <div
                            key={proj.id}
                            className={`rounded-xl border p-3 flex items-center justify-between gap-2 text-xs ${
                              isDark ? "border-slate-800 bg-[#091526]" : "border-slate-200 bg-slate-50"
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="font-bold truncate">
                                <span className="font-mono text-blue-600 dark:text-cyan-400 mr-1.5">{proj.projectCode}</span>
                                {proj.projectName}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                {proj.assignmentRole}{proj.location ? ` · ${proj.location}` : ""}
                              </div>
                            </div>
                            <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/10 text-blue-600 dark:text-cyan-400">
                              {proj.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                    <span className="inline-flex items-center gap-1 text-slate-500">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                      {viewUserData.isActive ? "Active" : "Inactive"}
                    </span>
                    <button
                      type="button"
                      onClick={() => setViewUserData(null)}
                      className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
