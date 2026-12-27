import { useState, useEffect, useRef } from "react";
import {
  ShieldCheck,
  Activity,
  Users,
  ShieldAlert,
  RefreshCw,
  Search,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Check,
  X,
  Eye,
  Download,
  Layers,
  Zap,
  UserCheck,
  Clock,
  RotateCcw,
  AlertTriangle,
  ArrowUpRight,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { dashboardApi } from "../../services/general-manager/dashboardApi.js";

const PAGE_SIZE = 12;

const humanizeToken = (str = "") =>
  String(str || "")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();

const getActionTone = (action = "") => {
  const up = action.toUpperCase();
  if (
    up.includes("REJECT") ||
    up.includes("DELETE") ||
    up.includes("SUSPEND") ||
    up.includes("DEACTIVATE") ||
    up.includes("FLAG")
  ) {
    return {
      border: "border-l-[#ff5c00]",
      badge: "bg-[#ff5c00]/15 text-[#ff5c00] border-[#ff5c00]/30",
      label: "Critical / Override",
    };
  }
  if (
    up.includes("APPROVE") ||
    up.includes("CREATE") ||
    up.includes("DELIVER") ||
    up.includes("VERIF") ||
    up.includes("COMPLETE")
  ) {
    return {
      border: "border-l-[#16a34a]",
      badge: "bg-[#16a34a]/15 text-[#16a34a] border-[#16a34a]/30",
      label: "Approved / Created",
    };
  }
  return {
    border: "border-l-[#2563eb]",
    badge: "bg-[#2563eb]/15 text-[#2563eb] border-[#2563eb]/30",
    label: "Operational Update",
  };
};

const summarizeDetails = (details) => {
  if (!details) return "Recorded system event";
  if (typeof details === "string") return details;
  if (typeof details === "object") {
    const parts = [];
    if (details.projectName) parts.push(`Project: ${details.projectName}`);
    if (details.requestNumber) parts.push(`Ref: ${details.requestNumber}`);
    if (details.deliveryNumber) parts.push(`Delivery: ${details.deliveryNumber}`);
    if (details.purchaseOrderRef) parts.push(`PO: ${details.purchaseOrderRef}`);
    if (details.supplierName) parts.push(`Supplier: ${details.supplierName}`);
    if (details.fullName) parts.push(`User: ${details.fullName}`);
    if (details.materialName) parts.push(`Material: ${details.materialName}`);
    if (details.reason) parts.push(String(details.reason));
    if (Array.isArray(details.deliveries)) parts.push(`${details.deliveries.length} delivery item(s)`);
    if (parts.length > 0) return parts.slice(0, 3).join(" · ");

    const keys = Object.keys(details);
    if (keys.length > 0) {
      const k = keys[0];
      const v = details[k];
      return `${humanizeToken(k)}: ${Array.isArray(v) ? `${v.length} item(s)` : typeof v === "object" ? "Details attached" : String(v)}`;
    }
  }
  return "Structured event payload";
};

function FilterPopover({ label, value, options, onChange, icon: Icon, isDark }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const ref = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const selected = options.find((o) => o.value === value);
  const filteredOpts = options.filter((o) =>
    o.label.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
          value !== ""
            ? "bg-[#2563eb]/10 border-[#2563eb]/40 text-[#2563eb]"
            : isDark
            ? "bg-slate-900/90 border-slate-800 text-slate-200 hover:border-slate-700"
            : "bg-white border-slate-200 text-slate-700 hover:border-slate-300 shadow-sm"
        }`}
      >
        {Icon && <Icon className="w-3.5 h-3.5 shrink-0 opacity-80" />}
        <span className="max-w-[165px] truncate">{selected ? selected.label : label}</span>
        <ChevronDown className={`w-3.5 h-3.5 opacity-60 transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div
          className={`absolute left-0 sm:right-0 sm:left-auto mt-2 w-76 rounded-2xl border backdrop-blur-xl shadow-2xl z-40 overflow-hidden gm-fade-up ${
            isDark ? "bg-slate-950/95 border-slate-800" : "bg-white/95 border-slate-200"
          }`}
        >
          {options.length > 6 && (
            <div className="p-2.5 border-b border-slate-200/70 dark:border-slate-800">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  autoFocus
                  placeholder={`Filter ${label.toLowerCase()}...`}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className={`w-full pl-8 pr-3 py-1.5 rounded-xl text-xs focus:outline-none ${
                    isDark ? "bg-slate-900 text-white placeholder-slate-500" : "bg-slate-100 text-slate-900"
                  }`}
                />
              </div>
            </div>
          )}
          <div className="max-h-64 overflow-y-auto p-1.5 space-y-0.5">
            {filteredOpts.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-400">No matches</p>
            ) : (
              filteredOpts.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value || "__ALL__"}
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                      setQuery("");
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-left transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-[#2563eb] text-white"
                        : isDark
                        ? "hover:bg-slate-800 text-slate-200"
                        : "hover:bg-slate-100 text-slate-700"
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    <span className="flex items-center gap-1.5 shrink-0">
                      {opt.count !== undefined && (
                        <span className={`text-[10px] font-bold px-1.5 rounded ${isSelected ? "bg-white/20" : "text-slate-400"}`}>
                          {opt.count}
                        </span>
                      )}
                      {isSelected && <Check className="w-3.5 h-3.5" />}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ActivityTimelineChart({ days, isDark }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const maxVal = Math.max(1, ...days.map((d) => d.count));

  if (days.length === 0) {
    return <p className="text-xs text-slate-400 text-center py-10">No recent audit timeline data.</p>;
  }

  const active = hoveredIdx !== null ? days[hoveredIdx] : days[days.length - 1];

  return (
    <div className="space-y-4">
      <div
        className={`px-3.5 py-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 ${
          isDark ? "bg-slate-950/60 border-slate-800" : "bg-slate-50 border-slate-200"
        }`}
      >
        <span className="font-black">{active.label}</span>
        <span className="font-bold text-[#2563eb] tabular-nums">{active.count} recorded events</span>
      </div>

      <div className="h-44 flex items-end gap-1.5 sm:gap-2.5 pt-2 pb-6 px-1">
        {days.map((d, idx) => {
          const hPct = Math.max(10, Math.round((d.count / maxVal) * 100));
          const isActive = hoveredIdx === idx;
          return (
            <div
              key={d.date}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="relative flex-1 h-full flex flex-col justify-end items-center cursor-pointer group"
            >
              <div
                className={`w-full max-w-[28px] rounded-t-lg transition-all duration-300 ${
                  isActive ? "bg-[#2daebf] brightness-110" : "bg-[#2563eb]/85 group-hover:bg-[#2daebf]"
                }`}
                style={{ height: `${hPct}%` }}
              />
              <span className="absolute -bottom-5 text-[9px] font-bold text-slate-400 truncate max-w-full">
                {d.label.split(" ")[1] || d.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function PayloadValueRenderer({ value, isDark }) {
  if (value === null || value === undefined) return <span className="text-slate-400">—</span>;
  if (Array.isArray(value)) {
    if (value.length === 0) return <span className="text-slate-400">Empty list</span>;
    return (
      <div className="space-y-2 mt-1.5">
        {value.map((item, i) => (
          <div
            key={i}
            className={`p-2.5 rounded-xl border text-[11px] ${
              isDark ? "border-slate-800 bg-slate-900/70" : "border-slate-200 bg-white"
            }`}
          >
            {typeof item === "object" && item !== null ? (
              <div className="grid grid-cols-2 gap-1.5">
                {Object.entries(item).map(([subK, subV]) => (
                  <div key={subK} className="truncate">
                    <span className="text-slate-400">{humanizeToken(subK)}: </span>
                    <span className="font-bold">{String(subV)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <span className="font-bold">{String(item)}</span>
            )}
          </div>
        ))}
      </div>
    );
  }
  if (typeof value === "object") {
    return (
      <div className="space-y-1 mt-1">
        {Object.entries(value).map(([k, v]) => (
          <div key={k} className="text-[11px]">
            <span className="text-slate-400">{humanizeToken(k)}: </span>
            <span className="font-bold">{String(v)}</span>
          </div>
        ))}
      </div>
    );
  }
  return <span className="font-bold break-words">{String(value)}</span>;
}

export default function AuditLogsPage() {
  const { isDark } = useTheme();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState({
    totalEvents: 0,
    last24hEvents: 0,
    last7dEvents: 0,
    uniqueActorsCount: 0,
    criticalActionsCount: 0,
    actionsList: [],
    entitiesList: [],
    actorsList: [],
    dailyTrend: [],
  });

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [entityType, setEntityType] = useState("");
  const [action, setAction] = useState("");
  const [actorUserId, setActorUserId] = useState("");
  const [criticalOnly, setCriticalOnly] = useState(false);

  const [inspectLog, setInspectLog] = useState(null);
  const [showRawJson, setShowRawJson] = useState(false);
  const [kpiModal, setKpiModal] = useState(null); // "modules" | "recent" | "actors" | "critical" | null

  const fetchLogs = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const res = await dashboardApi.getAuditLogs({
        page,
        limit: PAGE_SIZE,
        action,
        entityType,
        actorUserId,
        search,
        criticalOnly,
      });
      if (res.success && res.data) {
        setLogs(res.data.logs || []);
        setTotal(res.data.total || 0);
        if (res.data.summary) setSummary(res.data.summary);
      } else {
        setError(res.error || "Failed to load audit logs.");
      }
    } catch {
      setError("Failed to load audit logs.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchLogs(false);
  }, [page, entityType, action, actorUserId, criticalOnly]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (page !== 1) setPage(1);
    else fetchLogs(true);
  };

  const resetFilters = () => {
    setSearch("");
    setEntityType("");
    setAction("");
    setActorUserId("");
    setCriticalOnly(false);
    setPage(1);
  };

  const handleExportCSV = () => {
    const headers = ["Timestamp", "Action", "Module", "Entity ID", "Actor", "Role", "Summary"];
    const rows = logs.map((l) => [
      new Date(l.createdAt).toISOString(),
      humanizeToken(l.action),
      humanizeToken(l.entityType),
      l.entityId || "",
      `"${(l.actorName || "").replace(/"/g, '""')}"`,
      humanizeToken(l.actorRole || ""),
      `"${summarizeDetails(l.details).replace(/"/g, '""')}"`,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `audit-logs-page-${page}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const topEntities = summary.entitiesList.slice(0, 6);
  const maxEntityCount = Math.max(1, ...topEntities.map((e) => e.count));

  const cardSurface = isDark
    ? "bg-slate-900/75 border-slate-800/90 text-slate-100"
    : "bg-white border-slate-200/90 text-slate-900 shadow-sm";

  if (loading && logs.length === 0) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-12 rounded-2xl bg-slate-200/60 dark:bg-slate-800/60 w-72" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 rounded-3xl bg-slate-200/60 dark:bg-slate-800/60" />
          ))}
        </div>
        <div className="h-80 rounded-3xl bg-slate-200/60 dark:bg-slate-800/60" />
      </div>
    );
  }

  return (
    <div className="space-y-7 pb-12">
      <style>{`
        @keyframes gmFadeUp {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .gm-fade-up { animation: gmFadeUp 0.45s cubic-bezier(0.16, 1, 0.3, 1) both; }
      `}</style>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight">Audit Logs</h1>
          <p className="text-xs font-medium text-slate-400 mt-1">
            Platform-wide immutable security &amp; operational activity trail across all roles
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCSV}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#16a34a] hover:bg-emerald-600 text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => fetchLogs(true)}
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

      {/* Section 1: 4 Clickable Executive KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 gm-fade-up">
        <button
          type="button"
          onClick={() => setKpiModal("modules")}
          className={`group text-left relative overflow-hidden rounded-3xl border p-6 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl cursor-pointer ${cardSurface}`}
        >
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#2563eb] via-[#2daebf] to-transparent" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">Total Audit Events</span>
            <span className="p-2.5 rounded-2xl bg-[#2563eb]/15 text-[#2563eb] group-hover:scale-110 transition-transform">
              <ShieldCheck className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-black mt-3 tabular-nums">{summary.totalEvents.toLocaleString()}</div>
          <p className="text-xs text-slate-400 mt-1 font-medium flex items-center justify-between">
            <span>{summary.entitiesList.length} tracked modules</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-[#2563eb] opacity-0 group-hover:opacity-100 transition-opacity" />
          </p>
        </button>

        <button
          type="button"
          onClick={() => setKpiModal("recent")}
          className={`group text-left relative overflow-hidden rounded-3xl border p-6 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl cursor-pointer ${cardSurface}`}
        >
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#2daebf] via-[#2563eb] to-transparent" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">Recent Activity (7d)</span>
            <span className="p-2.5 rounded-2xl bg-[#2daebf]/15 text-[#2daebf] group-hover:scale-110 transition-transform">
              <Activity className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-black mt-3 tabular-nums">{summary.last7dEvents.toLocaleString()}</div>
          <p className="text-xs text-slate-400 mt-1 font-medium flex items-center justify-between">
            <span>{summary.last24hEvents} in last 24h</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-[#2daebf] opacity-0 group-hover:opacity-100 transition-opacity" />
          </p>
        </button>

        <button
          type="button"
          onClick={() => setKpiModal("actors")}
          className={`group text-left relative overflow-hidden rounded-3xl border p-6 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl cursor-pointer ${cardSurface}`}
        >
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#16a34a] via-[#22c55e] to-transparent" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">Active Actors</span>
            <span className="p-2.5 rounded-2xl bg-[#16a34a]/15 text-[#16a34a] group-hover:scale-110 transition-transform">
              <Users className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-black mt-3 tabular-nums">{summary.uniqueActorsCount}</div>
          <p className="text-xs text-slate-400 mt-1 font-medium flex items-center justify-between">
            <span>View user activity</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-[#16a34a] opacity-0 group-hover:opacity-100 transition-opacity" />
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setCriticalOnly((p) => !p);
            setPage(1);
          }}
          className={`group text-left relative overflow-hidden rounded-3xl border p-6 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl cursor-pointer ${
            criticalOnly
              ? "border-[#ff5c00] bg-gradient-to-br from-[#ff5c00]/15 via-[#ff5c00]/5 to-transparent ring-2 ring-[#ff5c00]/30"
              : cardSurface
          }`}
        >
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#ff5c00] via-amber-500 to-transparent" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-[#ff5c00]">
              Critical &amp; Overrides
            </span>
            <span className="p-2.5 rounded-2xl bg-[#ff5c00]/15 text-[#ff5c00] group-hover:scale-110 transition-transform">
              <ShieldAlert className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-black mt-3 tabular-nums">{summary.criticalActionsCount}</div>
          <p className="text-xs text-slate-400 mt-1 font-medium flex items-center justify-between">
            <span>{criticalOnly ? "Showing critical only (click to clear)" : "Filter rejections & overrides"}</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-[#ff5c00]" />
          </p>
        </button>
      </div>

      {/* Section 2: Audit Activity Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 gm-fade-up" style={{ animationDelay: "60ms" }}>
        <div className={`relative overflow-hidden rounded-3xl border p-6 ${cardSurface}`}>
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#2563eb] via-[#2daebf] to-transparent" />
          <div className="flex items-center gap-3 mb-5">
            <span className="p-2.5 rounded-2xl bg-[#2563eb]/15 text-[#2563eb]">
              <Activity className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-base font-black">System Activity Timeline</h2>
              <p className="text-xs text-slate-400">Daily audit event volume across recent active days</p>
            </div>
          </div>
          <ActivityTimelineChart days={summary.dailyTrend} isDark={isDark} />
        </div>

        <div className={`relative overflow-hidden rounded-3xl border p-6 ${cardSurface}`}>
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#2daebf] via-[#16a34a] to-transparent" />
          <div className="flex items-center gap-3 mb-5">
            <span className="p-2.5 rounded-2xl bg-[#2daebf]/15 text-[#2daebf]">
              <Layers className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-base font-black">Top Audited Modules</h2>
              <p className="text-xs text-slate-400">Click any module bar to filter the event stream</p>
            </div>
          </div>

          <div className="space-y-3">
            {topEntities.map((ent) => {
              const widthPct = Math.max(6, Math.round((ent.count / maxEntityCount) * 100));
              const isSelected = entityType === ent.value;
              return (
                <button
                  key={ent.value}
                  type="button"
                  onClick={() => {
                    setEntityType(isSelected ? "" : ent.value);
                    setPage(1);
                  }}
                  className={`w-full text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                    isSelected
                      ? "border-[#2563eb] bg-[#2563eb]/10"
                      : isDark
                      ? "border-transparent hover:bg-slate-800/50"
                      : "border-transparent hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                    <span>{humanizeToken(ent.value)}</span>
                    <span className="tabular-nums text-slate-400">{ent.count} events</span>
                  </div>
                  <div className={`h-2 w-full rounded-full overflow-hidden ${isDark ? "bg-slate-800" : "bg-slate-100"}`}>
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        isSelected ? "bg-[#2563eb]" : "bg-[#2daebf]"
                      }`}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Section 3: Platform-Wide Audit Event Stream */}
      <div className={`rounded-3xl border overflow-hidden ${cardSurface}`}>
        <div className="p-6 border-b border-slate-200/70 dark:border-slate-800 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-black">Audit Event Stream ({total.toLocaleString()})</h2>
              <p className="text-xs text-slate-400">Click any event to inspect full payload details</p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <FilterPopover
                label="All Modules"
                value={entityType}
                icon={Layers}
                isDark={isDark}
                onChange={(v) => {
                  setEntityType(v);
                  setPage(1);
                }}
                options={[
                  { value: "", label: "All Modules" },
                  ...summary.entitiesList.map((e) => ({
                    value: e.value,
                    label: humanizeToken(e.value),
                    count: e.count,
                  })),
                ]}
              />

              <FilterPopover
                label="All Actions"
                value={action}
                icon={Zap}
                isDark={isDark}
                onChange={(v) => {
                  setAction(v);
                  setPage(1);
                }}
                options={[
                  { value: "", label: "All Actions" },
                  ...summary.actionsList.map((a) => ({
                    value: a.value,
                    label: humanizeToken(a.value),
                    count: a.count,
                  })),
                ]}
              />

              <FilterPopover
                label="All Actors"
                value={actorUserId}
                icon={UserCheck}
                isDark={isDark}
                onChange={(v) => {
                  setActorUserId(v);
                  setPage(1);
                }}
                options={[
                  { value: "", label: "All Actors" },
                  ...summary.actorsList.map((u) => ({
                    value: u.id,
                    label: `${u.fullName} (${humanizeToken(u.roleName)})`,
                    count: u.count,
                  })),
                ]}
              />

              {(entityType || action || actorUserId || search || criticalOnly) && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-[#ff5c00] bg-[#ff5c00]/10 hover:bg-[#ff5c00]/20 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search by action, module, record ID, or user name..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-xs font-medium focus:outline-none focus:border-[#2563eb] ${
                  isDark
                    ? "bg-slate-950 border-slate-800 text-white placeholder-slate-500"
                    : "bg-slate-50 border-slate-200 text-slate-900"
                }`}
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-[#2563eb] hover:bg-blue-500 text-white text-xs font-bold cursor-pointer shrink-0"
            >
              Search
            </button>
          </form>
        </div>

        <div className="p-5 space-y-3">
          {logs.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              No audit events match the selected filters.
            </div>
          ) : (
            logs.map((log) => {
              const tone = getActionTone(log.action);
              return (
                <div
                  key={log.id}
                  onClick={() => {
                    setInspectLog(log);
                    setShowRawJson(false);
                  }}
                  className={`group rounded-2xl border border-l-4 ${tone.border} p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md cursor-pointer ${
                    isDark
                      ? "bg-slate-950/60 border-slate-800 hover:border-[#2563eb]/50"
                      : "bg-slate-50/70 border-slate-200 hover:border-[#2563eb]/50"
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-[10px] font-black px-2.5 py-0.5 rounded-full border ${tone.badge}`}>
                        {humanizeToken(log.action)}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-500/10 text-slate-400">
                        {humanizeToken(log.entityType)}
                      </span>
                      {log.entityId && (
                        <span className="text-[10px] font-mono text-slate-400">
                          Ref #{log.entityId.slice(0, 8)}
                        </span>
                      )}
                    </div>

                    <p className="text-xs font-bold truncate">{summarizeDetails(log.details)}</p>

                    <div className="flex items-center gap-3 text-[11px] text-slate-400 flex-wrap">
                      <span className="font-semibold text-slate-600 dark:text-slate-300">
                        {log.actorName} ({humanizeToken(log.actorRole)})
                      </span>
                      <span>·</span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(log.createdAt).toLocaleString()}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setInspectLog(log);
                      setShowRawJson(false);
                    }}
                    className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 group-hover:bg-[#2563eb] group-hover:text-white group-hover:border-[#2563eb] transition-colors cursor-pointer shrink-0 self-end sm:self-center"
                    title="Inspect Full Details"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {total > PAGE_SIZE && (
          <div className="px-6 py-4 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">
              {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} of {total.toLocaleString()}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className={`flex items-center gap-1 px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer disabled:opacity-40 ${
                  isDark ? "border-slate-700 text-slate-200 hover:bg-slate-800" : "border-slate-200 text-slate-700 hover:bg-slate-100"
                }`}
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="flex items-center gap-1 px-4 py-2 rounded-xl bg-[#2563eb] hover:bg-blue-500 text-white text-xs font-bold cursor-pointer disabled:opacity-40"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* KPI Drill-Down Modal */}
      {kpiModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm">
          <div
            className={`w-full max-w-xl rounded-3xl border shadow-2xl overflow-hidden gm-fade-up ${
              isDark ? "bg-slate-900 border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <div className="px-6 py-5 border-b border-slate-200/70 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-base font-black">
                  {kpiModal === "modules" && `All Audited Modules (${summary.entitiesList.length})`}
                  {kpiModal === "recent" && `Recent Activity Breakdown`}
                  {kpiModal === "actors" && `System User Activity (${summary.uniqueActorsCount} Actors)`}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">Click any item to filter the audit stream</p>
              </div>
              <button
                type="button"
                onClick={() => setKpiModal(null)}
                className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 max-h-[70vh] overflow-y-auto space-y-2.5">
              {kpiModal === "modules" &&
                summary.entitiesList.map((e) => (
                  <button
                    key={e.value}
                    type="button"
                    onClick={() => {
                      setEntityType(e.value);
                      setPage(1);
                      setKpiModal(null);
                    }}
                    className={`w-full p-3.5 rounded-2xl border flex items-center justify-between text-xs cursor-pointer transition-colors ${
                      isDark
                        ? "border-slate-800 bg-slate-950/60 hover:border-[#2563eb]"
                        : "border-slate-200 bg-slate-50 hover:border-[#2563eb]"
                    }`}
                  >
                    <span className="font-black">{humanizeToken(e.value)}</span>
                    <span className="font-bold text-[#2563eb] tabular-nums">{e.count} events</span>
                  </button>
                ))}

              {kpiModal === "recent" &&
                summary.dailyTrend.slice().reverse().map((d) => (
                  <div
                    key={d.date}
                    className={`p-3.5 rounded-2xl border flex items-center justify-between text-xs ${
                      isDark ? "border-slate-800 bg-slate-950/60" : "border-slate-200 bg-slate-50"
                    }`}
                  >
                    <span className="font-black">{d.label}</span>
                    <span className="font-bold text-[#2daebf] tabular-nums">{d.count} events</span>
                  </div>
                ))}

              {kpiModal === "actors" &&
                summary.actorsList.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => {
                      setActorUserId(u.id);
                      setPage(1);
                      setKpiModal(null);
                    }}
                    className={`w-full p-3.5 rounded-2xl border flex items-center justify-between text-xs cursor-pointer transition-colors ${
                      isDark
                        ? "border-slate-800 bg-slate-950/60 hover:border-[#16a34a]"
                        : "border-slate-200 bg-slate-50 hover:border-[#16a34a]"
                    }`}
                  >
                    <div className="text-left">
                      <p className="font-black">{u.fullName}</p>
                      <p className="text-[11px] text-slate-400">{humanizeToken(u.roleName)}</p>
                    </div>
                    <span className="font-bold text-[#16a34a] tabular-nums">{u.count} actions</span>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Audit Event Inspector Modal */}
      {inspectLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm">
          <div
            className={`w-full max-w-2xl rounded-3xl border shadow-2xl overflow-hidden gm-fade-up ${
              isDark ? "bg-slate-900 border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <div className="px-6 py-5 border-b border-slate-200/70 dark:border-slate-800 flex items-start justify-between gap-3">
              <div>
                <span className="text-[11px] font-black text-[#2563eb]">
                  {humanizeToken(inspectLog.entityType)}
                </span>
                <h3 className="text-base font-black mt-0.5">{humanizeToken(inspectLog.action)}</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  By {inspectLog.actorName} ({humanizeToken(inspectLog.actorRole)}) ·{" "}
                  {new Date(inspectLog.createdAt).toLocaleString()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectLog(null)}
                className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 max-h-[72vh] overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className={`p-3 rounded-2xl border ${isDark ? "border-slate-800 bg-slate-950/60" : "border-slate-200 bg-slate-50"}`}>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Actor Email</span>
                  <span className="font-bold mt-0.5 block truncate">{inspectLog.actorEmail || "System"}</span>
                </div>
                <div className={`p-3 rounded-2xl border ${isDark ? "border-slate-800 bg-slate-950/60" : "border-slate-200 bg-slate-50"}`}>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Record Reference ID</span>
                  <span className="font-mono font-bold mt-0.5 block truncate">{inspectLog.entityId || "N/A"}</span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                  Recorded Event Details
                </span>
                <button
                  type="button"
                  onClick={() => setShowRawJson((p) => !p)}
                  className="text-xs font-bold text-[#2563eb] hover:underline cursor-pointer"
                >
                  {showRawJson ? "Formatted View" : "Raw JSON"}
                </button>
              </div>

              {showRawJson ? (
                <pre
                  className={`p-4 rounded-2xl border overflow-x-auto text-[11px] font-mono ${
                    isDark ? "border-slate-800 bg-slate-950 text-slate-200" : "border-slate-200 bg-slate-50 text-slate-800"
                  }`}
                >
                  {JSON.stringify(inspectLog.details, null, 2)}
                </pre>
              ) : inspectLog.details && typeof inspectLog.details === "object" ? (
                <div className="space-y-3">
                  {Object.entries(inspectLog.details).map(([k, v]) => (
                    <div
                      key={k}
                      className={`p-3.5 rounded-2xl border ${
                        isDark ? "border-slate-800 bg-slate-950/60" : "border-slate-200 bg-slate-50"
                      }`}
                    >
                      <span className="text-[10px] font-bold uppercase text-slate-400 block mb-0.5">
                        {humanizeToken(k)}
                      </span>
                      <PayloadValueRenderer value={v} isDark={isDark} />
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-slate-400">{String(inspectLog.details || "No details recorded.")}</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
