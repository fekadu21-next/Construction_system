import { useState, useEffect, useMemo, useRef } from "react";
import {
  Wrench,
  CheckCircle2,
  AlertTriangle,
  Truck,
  Search,
  Building2,
  MapPin,
  RefreshCw,
  Eye,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Check,
  ClipboardList,
  Layers,
  RotateCcw,
  Tag,
  Shield,
  Gauge,
  CalendarClock,
  Coins,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { dashboardApi } from "../../services/general-manager/dashboardApi.js";

const PAGE_SIZE = 10;

const EQ_STATUS_BADGE = {
  ON_SITE: "bg-emerald-500/15 text-emerald-500 border-emerald-500/30",
  AVAILABLE: "bg-blue-500/15 text-[#2563eb] border-blue-500/30",
  UNDER_MAINTENANCE: "bg-orange-500/15 text-[#ff5c00] border-orange-500/30",
  RETURNED: "bg-slate-500/15 text-slate-400 border-slate-500/30",
};

const EQ_STATUS_LABEL = {
  ON_SITE: "On Site",
  AVAILABLE: "Available",
  UNDER_MAINTENANCE: "Maintenance",
  RETURNED: "Returned",
};

const PRIORITY_BADGE = {
  EMERGENCY: "bg-rose-600 text-white",
  HIGH: "bg-[#ff5c00] text-white",
  NORMAL: "bg-blue-500/15 text-[#2563eb]",
  LOW: "bg-slate-500/15 text-slate-400",
};

function FilterPopover({ icon: Icon, label, value, options, onChange, isDark, accent = "blue" }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const ref = useRef(null);

  useEffect(() => {
    const onOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  const selectedOpt = options.find((o) => o.value === value) || options[0];
  const isFiltered = value !== "ALL";

  const filteredOpts = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, query]);

  const activeColor =
    accent === "teal"
      ? "bg-[#2daebf]/15 border-[#2daebf]/50 text-[#2daebf]"
      : "bg-[#2563eb]/15 border-[#2563eb]/50 text-[#2563eb]";

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
          isFiltered
            ? activeColor
            : isDark
            ? "bg-slate-900/70 border-slate-700/80 text-slate-200 hover:border-slate-600"
            : "bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300"
        }`}
      >
        <Icon className="w-3.5 h-3.5 shrink-0" />
        <span className="max-w-[160px] truncate">{selectedOpt?.label || label}</span>
        {selectedOpt?.count !== undefined && (
          <span className={`text-[10px] px-1.5 py-0.2 rounded-md font-black ${isDark ? "bg-slate-800 text-slate-300" : "bg-white text-slate-600"}`}>
            {selectedOpt.count}
          </span>
        )}
        <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div
          className={`absolute left-0 mt-2 w-64 rounded-2xl border shadow-2xl z-40 overflow-hidden animate-in fade-in zoom-in-95 duration-150 ${
            isDark ? "bg-[#0d1c33] border-slate-700/80 text-white" : "bg-white border-slate-200 text-slate-900"
          }`}
        >
          {options.length > 6 && (
            <div className="p-2 border-b border-slate-200/70 dark:border-slate-800">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder={`Filter ${label.toLowerCase()}...`}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className={`w-full pl-8 pr-2.5 py-1.5 rounded-lg text-xs focus:outline-none ${
                    isDark ? "bg-slate-900 text-white placeholder-slate-500" : "bg-slate-100 text-slate-900"
                  }`}
                />
              </div>
            </div>
          )}

          <div className="max-h-60 overflow-y-auto p-1.5 space-y-0.5">
            {filteredOpts.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-400">No matches</p>
            ) : (
              filteredOpts.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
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
                        <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${isSelected ? "bg-white/20 text-white" : "text-slate-400"}`}>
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

const getRentalDaysLeft = (endDate) => {
  if (!endDate) return null;
  const diffMs = new Date(endDate).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0);
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
};

export default function EquipmentPage() {
  const { isDark } = useTheme();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [equipment, setEquipment] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [projects, setProjects] = useState([]);

  // Primary Ownership Separation Mode: "ALL" | "COMPANY_OWNED" | "RENTED"
  const [ownershipMode, setOwnershipMode] = useState("ALL");

  // Filters
  const [search, setSearch] = useState("");
  const [projectFilter, setProjectFilter] = useState("ALL");
  const [siteFilter, setSiteFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [page, setPage] = useState(1);

  // Read-only detail modal
  const [inspectEq, setInspectEq] = useState(null);
  const [modalTab, setModalTab] = useState("specs");

  const loadData = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const res = await dashboardApi.getEquipmentOverview();
      if (res.success && res.data) {
        setEquipment(res.data.equipment || []);
        setCategories(res.data.categories || []);
        setPendingRequests(res.data.pendingRequests || []);
        setProjects(res.data.projects || []);
      } else {
        setError(res.error || "Failed to load equipment overview.");
      }
    } catch {
      setError("Failed to load equipment overview.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData(false);
  }, []);

  useEffect(() => {
    setPage(1);
  }, [ownershipMode, search, projectFilter, siteFilter, categoryFilter, statusFilter]);

  const handleProjectChange = (nextId) => {
    setProjectFilter(nextId);
    setSiteFilter("ALL");
  };

  const availableSites = useMemo(() => {
    const set = new Set();
    for (const p of projects) {
      if (projectFilter !== "ALL" && p.id !== projectFilter) continue;
      if (p.location) set.add(p.location);
    }
    for (const e of equipment) {
      if (projectFilter !== "ALL" && e.projectId !== projectFilter) continue;
      if (e.siteName) set.add(e.siteName);
    }
    return Array.from(set).sort();
  }, [projects, equipment, projectFilter]);

  // Scoped by Project & Site first
  const projectScopedEq = useMemo(() => {
    return equipment.filter((e) => {
      if (projectFilter !== "ALL" && e.projectId !== projectFilter) return false;
      if (siteFilter !== "ALL" && e.siteName !== siteFilter) return false;
      return true;
    });
  }, [equipment, projectFilter, siteFilter]);

  // Scoped further by Ownership Mode ("ALL" | "COMPANY_OWNED" | "RENTED")
  const modeScopedEq = useMemo(() => {
    if (ownershipMode === "ALL") return projectScopedEq;
    return projectScopedEq.filter((e) => e.ownership === ownershipMode);
  }, [projectScopedEq, ownershipMode]);

  // Overview KPIs
  const overview = useMemo(() => {
    const ownedList = projectScopedEq.filter((e) => e.ownership === "COMPANY_OWNED");
    const rentedList = projectScopedEq.filter((e) => e.ownership === "RENTED");
    const activeRentalBurnETB = rentedList
      .filter((e) => e.status !== "RETURNED")
      .reduce((acc, e) => acc + Number(e.dailyRateETB || 0), 0);

    return {
      total: modeScopedEq.length,
      onSite: modeScopedEq.filter((e) => e.status === "ON_SITE").length,
      available: modeScopedEq.filter((e) => e.status === "AVAILABLE").length,
      maintenance: modeScopedEq.filter((e) => e.status === "UNDER_MAINTENANCE").length,
      ownedCount: ownedList.length,
      rentedCount: rentedList.length,
      activeRentalBurnETB,
    };
  }, [projectScopedEq, modeScopedEq]);

  // Attention alerts: Under Maintenance OR Service Due (Owned) OR Rental Expiring/Overdue (Rented)
  const attentionItems = useMemo(() => {
    const list = [];
    for (const eq of modeScopedEq) {
      if (eq.status === "RETURNED") continue;
      const daysLeft = eq.ownership === "RENTED" ? getRentalDaysLeft(eq.rentalEndDate) : null;
      const serviceDue =
        eq.ownership === "COMPANY_OWNED" &&
        eq.nextServiceHours !== null &&
        eq.currentHourMeter >= eq.nextServiceHours;
      const rentalExpiring = daysLeft !== null && daysLeft <= 7;

      if (eq.status === "UNDER_MAINTENANCE" || serviceDue || rentalExpiring) {
        let alertReason = "Under Maintenance";
        if (eq.status !== "UNDER_MAINTENANCE") {
          if (rentalExpiring) {
            alertReason = daysLeft < 0 ? `Rental Overdue (${Math.abs(daysLeft)}d)` : `Rental Ends in ${daysLeft}d`;
          } else if (serviceDue) {
            alertReason = "Service Hours Due";
          }
        }
        list.push({ ...eq, alertReason, daysLeft });
      }
    }
    return list;
  }, [modeScopedEq]);

  // Filtered table rows
  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return modeScopedEq.filter((e) => {
      if (categoryFilter !== "ALL" && e.category !== categoryFilter) return false;
      if (statusFilter !== "ALL" && e.status !== statusFilter) return false;
      if (q) {
        const hay = `${e.code} ${e.name} ${e.model || ""} ${e.category} ${e.projectName} ${e.siteName} ${e.supplierName} ${e.agreementRef || ""} ${e.operatorName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [modeScopedEq, search, categoryFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredRows.slice(start, start + PAGE_SIZE);
  }, [filteredRows, safePage]);

  const scopedPendingRequests = useMemo(() => {
    return pendingRequests.filter((r) => {
      if (projectFilter !== "ALL" && r.projectId !== projectFilter) return false;
      if (siteFilter !== "ALL" && (r.location || r.project?.location) !== siteFilter) return false;
      if (ownershipMode !== "ALL" && r.ownershipPreference !== "ANY" && r.ownershipPreference !== ownershipMode) {
        return false;
      }
      return true;
    });
  }, [pendingRequests, projectFilter, siteFilter, ownershipMode]);

  const projectOptions = useMemo(
    () => [
      { value: "ALL", label: "All Projects", count: projects.length },
      ...projects.map((p) => ({ value: p.id, label: p.projectName })),
    ],
    [projects]
  );

  const siteOptions = useMemo(
    () => [
      { value: "ALL", label: "All Construction Sites", count: availableSites.length },
      ...availableSites.map((s) => ({ value: s, label: s })),
    ],
    [availableSites]
  );

  const categoryOptions = useMemo(
    () => [
      { value: "ALL", label: "All Categories", count: categories.length },
      ...categories.map((c) => ({ value: c, label: c.replace(/_/g, " ") })),
    ],
    [categories]
  );

  const hasFilters =
    projectFilter !== "ALL" ||
    siteFilter !== "ALL" ||
    categoryFilter !== "ALL" ||
    statusFilter !== "ALL" ||
    Boolean(search);

  const cardBg = isDark
    ? "bg-[#0d1c33]/95 border-slate-800/90 shadow-lg shadow-slate-950/30"
    : "bg-white border-slate-200/90 shadow-sm";

  if (loading) {
    return (
      <div className="flex items-center justify-center h-72">
        <div className="flex flex-col items-center gap-3">
          <div className="w-9 h-9 border-[3px] border-[#2563eb] border-t-transparent rounded-full animate-spin" />
          <span className="text-xs font-bold uppercase tracking-widest text-slate-400">Loading Equipment</span>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full space-y-6 animate-in fade-in duration-300">
      {error && (
        <div className="p-4 rounded-2xl border border-rose-500/30 bg-rose-500/10 text-rose-500 text-sm flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => loadData(true)} className="px-3.5 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer">
            Retry
          </button>
        </div>
      )}

      {/* Top Scope Bar + Company-Owned vs Rented Switcher */}
      <div className={`p-3.5 rounded-2xl border flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${cardBg}`}>
        <div className="flex flex-wrap items-center gap-2.5">
          <FilterPopover
            icon={Building2}
            label="Projects"
            value={projectFilter}
            options={projectOptions}
            onChange={handleProjectChange}
            isDark={isDark}
            accent="blue"
          />

          <FilterPopover
            icon={MapPin}
            label="Sites"
            value={siteFilter}
            options={siteOptions}
            onChange={setSiteFilter}
            isDark={isDark}
            accent="teal"
          />
        </div>

        {/* Dedicated Separation: All | Company-Owned | Rented */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className={`p-1 rounded-xl border flex items-center gap-1 ${isDark ? "bg-[#0a1628] border-slate-800" : "bg-slate-50 border-slate-200"}`}>
            <button
              type="button"
              onClick={() => setOwnershipMode("ALL")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                ownershipMode === "ALL"
                  ? "bg-[#2563eb] text-white shadow-sm shadow-blue-600/25"
                  : isDark ? "text-slate-400 hover:text-white" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              All ({projectScopedEq.length})
            </button>
            <button
              type="button"
              onClick={() => setOwnershipMode("COMPANY_OWNED")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                ownershipMode === "COMPANY_OWNED"
                  ? "bg-[#2daebf] text-white shadow-sm shadow-cyan-600/25"
                  : isDark ? "text-slate-400 hover:text-white" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Company-Owned ({overview.ownedCount})
            </button>
            <button
              type="button"
              onClick={() => setOwnershipMode("RENTED")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                ownershipMode === "RENTED"
                  ? "bg-[#ff5c00] text-white shadow-sm shadow-orange-500/25"
                  : isDark ? "text-slate-400 hover:text-white" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Rentals ({overview.rentedCount})
            </button>
          </div>

          <button
            type="button"
            onClick={() => loadData(true)}
            disabled={refreshing}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#2563eb] hover:bg-blue-500 text-white text-xs font-bold shadow-md shadow-blue-600/25 transition-all hover:scale-[1.02] cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* 1. EQUIPMENT OVERVIEW (4 ADAPTIVE KPI CARDS) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={`group relative overflow-hidden p-5 rounded-2xl border transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${cardBg}`}>
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#2563eb] to-[#2daebf]" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {ownershipMode === "COMPANY_OWNED" ? "Company-Owned Fleet" : ownershipMode === "RENTED" ? "Rented Machinery" : "Total Fleet"}
            </span>
            <div className="p-2.5 rounded-xl bg-[#2563eb]/15 text-[#2563eb] group-hover:scale-110 transition-transform">
              <Wrench className="w-5 h-5" />
            </div>
          </div>
          <p className="text-3xl font-black text-slate-900 dark:text-white mt-2">{overview.total}</p>
          <p className="text-xs text-slate-400 mt-1">
            {ownershipMode === "ALL" ? `${overview.ownedCount} Owned · ${overview.rentedCount} Rented` : `${overview.onSite} Active on Site`}
          </p>
        </div>

        <div className={`group relative overflow-hidden p-5 rounded-2xl border transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${cardBg}`}>
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#16a34a] to-[#22c55e]" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">On Site / Active</span>
            <div className="p-2.5 rounded-xl bg-[#16a34a]/15 text-[#22c55e] group-hover:scale-110 transition-transform">
              <Truck className="w-5 h-5" />
            </div>
          </div>
          <p className="text-3xl font-black text-[#22c55e] mt-2">{overview.onSite}</p>
          <p className="text-xs text-slate-400 mt-1">Deployed to construction sites</p>
        </div>

        {ownershipMode === "RENTED" ? (
          <div className={`group relative overflow-hidden p-5 rounded-2xl border transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${cardBg}`}>
            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#ff5c00] to-amber-400" />
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Daily Rental Burn</span>
              <div className="p-2.5 rounded-xl bg-[#ff5c00]/15 text-[#ff5c00] group-hover:scale-110 transition-transform">
                <Coins className="w-5 h-5" />
              </div>
            </div>
            <p className="text-2xl font-black text-[#ff5c00] mt-2">ETB {overview.activeRentalBurnETB.toLocaleString()}</p>
            <p className="text-xs text-slate-400 mt-1">Active daily lease commitment</p>
          </div>
        ) : (
          <div className={`group relative overflow-hidden p-5 rounded-2xl border transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${cardBg}`}>
            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#2daebf] to-cyan-400" />
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Available in Yard</span>
              <div className="p-2.5 rounded-xl bg-[#2daebf]/15 text-[#2daebf] group-hover:scale-110 transition-transform">
                <CheckCircle2 className="w-5 h-5" />
              </div>
            </div>
            <p className="text-3xl font-black text-[#2daebf] mt-2">{overview.available}</p>
            <p className="text-xs text-slate-400 mt-1">Ready for dispatch</p>
          </div>
        )}

        <div className={`group relative overflow-hidden p-5 rounded-2xl border transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${cardBg}`}>
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#ff5c00] to-rose-500" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Requiring Attention</span>
            <div className="p-2.5 rounded-xl bg-[#ff5c00]/15 text-[#ff5c00] group-hover:scale-110 transition-transform relative">
              <AlertTriangle className="w-5 h-5" />
              {attentionItems.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#ff5c00] animate-ping" />
              )}
            </div>
          </div>
          <p className="text-3xl font-black text-[#ff5c00] mt-2">{attentionItems.length}</p>
          <p className="text-xs text-slate-400 mt-1">{overview.maintenance} Maintenance · Rental / Service</p>
        </div>
      </div>

      {/* 2. EQUIPMENT REQUIRING ATTENTION */}
      <div className={`rounded-2xl border overflow-hidden ${cardBg}`}>
        <div className="px-5 py-3.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#ff5c00]" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-white">
              Equipment Requiring Attention
            </span>
          </div>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#ff5c00]/15 text-[#ff5c00] border border-[#ff5c00]/30">
            {attentionItems.length} {attentionItems.length === 1 ? "Alert" : "Alerts"}
          </span>
        </div>

        {attentionItems.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">All equipment is operating normally with no maintenance or rental expiry alerts.</div>
        ) : (
          <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-3">
            {attentionItems.map((eq) => (
              <div
                key={eq.id}
                className={`p-4 rounded-xl border transition-all hover:shadow-md ${
                  isDark ? "border-[#ff5c00]/30 bg-[#ff5c00]/5" : "border-orange-200 bg-orange-50/40"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">{eq.name}</p>
                    <p className="text-[10px] font-mono text-slate-400">
                      {eq.code} · {eq.ownership === "RENTED" ? "Rented" : "Company Owned"}
                    </p>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border bg-orange-500/15 text-[#ff5c00] border-orange-500/30 shrink-0">
                    {eq.alertReason}
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
                  <span>
                    {eq.ownership === "RENTED" ? `Supplier: ${eq.supplierName}` : `Condition: ${eq.condition}`}
                  </span>
                  <span>Hour Meter: <strong className="text-slate-700 dark:text-slate-200">{eq.currentHourMeter}h</strong></span>
                </div>

                <div className="mt-2 pt-2 border-t border-slate-200/50 dark:border-slate-800/70 flex items-center justify-between text-[11px] text-slate-400">
                  <span className="flex items-center gap-1 truncate">
                    <Building2 className="w-3 h-3 text-[#2563eb] shrink-0" />
                    <span className="truncate">{eq.projectName}</span>
                  </span>
                  <span className="flex items-center gap-1 shrink-0">
                    <MapPin className="w-3 h-3 text-[#2daebf]" />
                    <span>{eq.siteName}</span>
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 3. SPECIALIZED EQUIPMENT TABLE (ADAPTS TO COMPANY-OWNED VS RENTALS) */}
      <div className={`rounded-2xl border overflow-hidden ${cardBg}`}>
        <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#2563eb]" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-white">
              {ownershipMode === "COMPANY_OWNED"
                ? `Company-Owned Assets (${filteredRows.length})`
                : ownershipMode === "RENTED"
                ? `Rented Machinery & Agreements (${filteredRows.length})`
                : `All Equipment & Site Availability (${filteredRows.length})`}
            </span>
          </div>
          <span className="text-xs font-semibold text-slate-400">
            Page {safePage} / {totalPages}
          </span>
        </div>

        {/* Search, Category Filter & Status Pills */}
        <div className="p-4 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search code, name, supplier, agreement..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className={`w-full pl-10 pr-4 py-2 rounded-xl border text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#2563eb]/50 ${
                  isDark ? "bg-slate-900/70 border-slate-700/80 text-white placeholder-slate-400" : "bg-slate-50 border-slate-200 text-slate-900"
                }`}
              />
            </div>

            <FilterPopover
              icon={Tag}
              label="Category"
              value={categoryFilter}
              options={categoryOptions}
              onChange={setCategoryFilter}
              isDark={isDark}
              accent="blue"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: "ALL", label: "All", activeCls: "bg-[#2563eb] text-white shadow-sm shadow-blue-600/25" },
              { id: "ON_SITE", label: "On Site", activeCls: "bg-[#16a34a] text-white shadow-sm shadow-green-600/25" },
              { id: "AVAILABLE", label: "Available", activeCls: "bg-[#2daebf] text-white shadow-sm shadow-cyan-600/25" },
              { id: "UNDER_MAINTENANCE", label: "Maintenance", activeCls: "bg-[#ff5c00] text-white shadow-sm shadow-orange-500/25" },
              { id: "RETURNED", label: "Returned", activeCls: "bg-slate-600 text-white" },
            ].map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setStatusFilter(st.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  statusFilter === st.id
                    ? st.activeCls
                    : isDark
                    ? "bg-slate-900/70 text-slate-400 hover:text-white border border-slate-700/80"
                    : "bg-slate-50 text-slate-600 hover:text-slate-900 border border-slate-200"
                }`}
              >
                {st.label}
              </button>
            ))}

            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setProjectFilter("ALL");
                  setSiteFilter("ALL");
                  setCategoryFilter("ALL");
                  setStatusFilter("ALL");
                }}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#ff5c00]/15 text-[#ff5c00] hover:bg-[#ff5c00]/25 text-xs font-bold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse min-w-[920px]">
            <thead>
              <tr className={`border-b text-[11px] font-bold uppercase tracking-wider ${isDark ? "border-slate-800 bg-slate-900/50 text-slate-400" : "border-slate-100 bg-slate-50 text-slate-500"}`}>
                <th className="py-3 px-4">Equipment</th>
                {ownershipMode === "RENTED" ? (
                  <>
                    <th className="py-3 px-4">Supplier &amp; Agreement</th>
                    <th className="py-3 px-4">Project &amp; Site</th>
                    <th className="py-3 px-4">Rental Period</th>
                    <th className="py-3 px-4">Fuel &amp; Daily Rate</th>
                  </>
                ) : ownershipMode === "COMPANY_OWNED" ? (
                  <>
                    <th className="py-3 px-4">Plate / Serial &amp; Condition</th>
                    <th className="py-3 px-4">Project &amp; Site</th>
                    <th className="py-3 px-4">Operator &amp; Hour Meter</th>
                    <th className="py-3 px-4">Internal Cost / Day</th>
                  </>
                ) : (
                  <>
                    <th className="py-3 px-4">Ownership &amp; Source</th>
                    <th className="py-3 px-4">Project &amp; Site</th>
                    <th className="py-3 px-4">Operator / Hours</th>
                    <th className="py-3 px-4">Daily Rate (ETB)</th>
                  </>
                )}
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Details</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isDark ? "divide-slate-800/70" : "divide-slate-100"}`}>
              {paginatedRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-14 text-center text-xs text-slate-400">
                    No matching equipment records.
                  </td>
                </tr>
              ) : (
                paginatedRows.map((eq) => {
                  const daysLeft = eq.ownership === "RENTED" ? getRentalDaysLeft(eq.rentalEndDate) : null;
                  return (
                    <tr key={eq.id} className={`transition-colors ${isDark ? "hover:bg-slate-800/45" : "hover:bg-blue-50/40"}`}>
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-slate-900 dark:text-white text-xs sm:text-sm">{eq.name}</p>
                        <p className="text-[11px] font-mono text-slate-400">{eq.code} · {eq.category.replace(/_/g, " ")}</p>
                      </td>

                      {ownershipMode === "RENTED" ? (
                        <>
                          <td className="py-3.5 px-4 text-xs">
                            <span className="font-bold text-[#ff5c00] block">{eq.supplierName}</span>
                            <span className="text-[11px] font-mono text-slate-400">{eq.agreementRef || "No agreement ref"}</span>
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="text-xs font-bold text-slate-800 dark:text-slate-200">{eq.projectName}</p>
                            <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                              <MapPin className="w-3 h-3 text-[#2daebf]" />
                              <span>{eq.siteName}</span>
                            </p>
                          </td>
                          <td className="py-3.5 px-4 text-xs">
                            <span className="text-slate-600 dark:text-slate-300 block">
                              {eq.rentalStartDate ? new Date(eq.rentalStartDate).toLocaleDateString() : "—"} →{" "}
                              {eq.rentalEndDate ? new Date(eq.rentalEndDate).toLocaleDateString() : "Open"}
                            </span>
                            {daysLeft !== null && eq.status !== "RETURNED" && (
                              <span className={`text-[10px] font-bold ${daysLeft <= 7 ? "text-[#ff5c00]" : "text-emerald-500"}`}>
                                {daysLeft < 0 ? `${Math.abs(daysLeft)}d overdue` : `${daysLeft}d left`}
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-xs">
                            <span className="font-black text-slate-900 dark:text-white block">
                              ETB {eq.dailyRateETB.toLocaleString()}/day
                            </span>
                            <span className="text-[10px] text-slate-400">{eq.fuelRateType.replace(/_/g, " ")}</span>
                          </td>
                        </>
                      ) : ownershipMode === "COMPANY_OWNED" ? (
                        <>
                          <td className="py-3.5 px-4 text-xs">
                            <span className="font-mono font-bold text-[#2daebf] block">{eq.serialOrPlate || "—"}</span>
                            <span className="text-[11px] text-slate-400">Condition: {eq.condition}</span>
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="text-xs font-bold text-slate-800 dark:text-slate-200">{eq.projectName}</p>
                            <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                              <MapPin className="w-3 h-3 text-[#2daebf]" />
                              <span>{eq.siteName}</span>
                            </p>
                          </td>
                          <td className="py-3.5 px-4 text-xs">
                            <span className="font-semibold text-slate-700 dark:text-slate-200 block">{eq.operatorName}</span>
                            <span className="text-[11px] text-slate-400 flex items-center gap-1">
                              <Gauge className="w-3 h-3 text-[#2563eb]" />
                              {eq.currentHourMeter}h{eq.nextServiceHours ? ` / ${eq.nextServiceHours}h svc` : ""}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-xs font-black text-slate-900 dark:text-white">
                            {eq.dailyRateETB > 0 ? `ETB ${eq.dailyRateETB.toLocaleString()}/day` : "—"}
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="py-3.5 px-4 text-xs">
                            <span
                              className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                                eq.ownership === "RENTED"
                                  ? "bg-[#ff5c00]/15 text-[#ff5c00] border-[#ff5c00]/30"
                                  : "bg-[#2daebf]/15 text-[#2daebf] border-[#2daebf]/30"
                              }`}
                            >
                              {eq.ownership === "RENTED" ? "Rented" : "Company Owned"}
                            </span>
                            {eq.ownership === "RENTED" ? (
                              <>
                                <span className="block font-semibold text-slate-700 dark:text-slate-200 mt-0.5">{eq.supplierName}</span>
                                <span className="block text-[10px] font-mono text-slate-400">{eq.agreementRef || "No agreement ref"}</span>
                              </>
                            ) : (
                              <>
                                <span className="block font-mono text-slate-500 dark:text-slate-300 mt-0.5">{eq.serialOrPlate || "Company Fleet"}</span>
                                <span className="block text-[10px] text-slate-400">Condition: {eq.condition}</span>
                              </>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="text-xs font-bold text-slate-800 dark:text-slate-200">{eq.projectName}</p>
                            <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                              <MapPin className="w-3 h-3 text-[#2daebf]" />
                              <span>{eq.siteName}</span>
                            </p>
                          </td>
                          <td className="py-3.5 px-4 text-xs">
                            {eq.ownership === "RENTED" ? (
                              <>
                                <span className="text-slate-700 dark:text-slate-200 font-semibold block">
                                  {eq.rentalStartDate ? new Date(eq.rentalStartDate).toLocaleDateString() : "—"} →{" "}
                                  {eq.rentalEndDate ? new Date(eq.rentalEndDate).toLocaleDateString() : "Open"}
                                </span>
                                {daysLeft !== null && eq.status !== "RETURNED" ? (
                                  <span className={`text-[10px] font-bold ${daysLeft <= 7 ? "text-[#ff5c00]" : "text-emerald-500"}`}>
                                    {daysLeft < 0 ? `${Math.abs(daysLeft)}d overdue` : `${daysLeft}d left`} · {eq.operatorName}
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-slate-400">{eq.operatorName} · {eq.currentHourMeter}h</span>
                                )}
                              </>
                            ) : (
                              <>
                                <span className="font-semibold text-slate-700 dark:text-slate-200 block">{eq.operatorName}</span>
                                <span className="text-[11px] text-slate-400 flex items-center gap-1">
                                  <Gauge className="w-3 h-3 text-[#2563eb]" />
                                  {eq.currentHourMeter}h{eq.nextServiceHours ? ` / ${eq.nextServiceHours}h svc` : ""}
                                </span>
                              </>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-xs">
                            <span className="font-black text-slate-900 dark:text-white block">
                              {eq.dailyRateETB > 0 ? `ETB ${eq.dailyRateETB.toLocaleString()}/day` : "—"}
                            </span>
                            {eq.ownership === "RENTED" ? (
                              <span className="text-[10px] text-slate-400">
                                {eq.fuelRateType.replace(/_/g, " ")}
                                {eq.rentalCostTotal > 0 ? ` · Total ETB ${eq.rentalCostTotal.toLocaleString()}` : ""}
                              </span>
                            ) : (
                              eq.operatingCostTotal > 0 && (
                                <span className="text-[10px] text-slate-400">
                                  Total: ETB {eq.operatingCostTotal.toLocaleString()}
                                </span>
                              )
                            )}
                          </td>
                        </>
                      )}

                      <td className="py-3.5 px-4">
                        <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${EQ_STATUS_BADGE[eq.status] || EQ_STATUS_BADGE.AVAILABLE}`}>
                          {EQ_STATUS_LABEL[eq.status] || eq.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setInspectEq(eq);
                            setModalTab("specs");
                          }}
                          className={`p-2 rounded-xl border transition-all cursor-pointer ${
                            isDark ? "border-slate-700 text-slate-200 hover:bg-[#2563eb] hover:border-[#2563eb]" : "border-slate-200 text-slate-700 hover:bg-[#2563eb] hover:text-white"
                          }`}
                          title="View Equipment Details"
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
        {filteredRows.length > 0 && (
          <div className="px-5 py-3.5 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-slate-400">
              {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filteredRows.length)} of {filteredRows.length}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className={`flex items-center gap-1 px-3.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer disabled:opacity-40 ${
                  isDark ? "border-slate-700 text-slate-200 hover:bg-slate-800" : "border-slate-200 text-slate-700 hover:bg-slate-100"
                }`}
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-[#2563eb] hover:bg-blue-500 text-white text-xs font-bold cursor-pointer disabled:opacity-40"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 4. EQUIPMENT REQUESTS AWAITING APPROVAL */}
      <div className={`rounded-2xl border overflow-hidden ${cardBg}`}>
        <div className="px-5 py-3.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-[#2daebf]" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-white">
              Equipment Requests Awaiting Approval
            </span>
          </div>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#2563eb]/15 text-[#2563eb] border border-[#2563eb]/30">
            {scopedPendingRequests.length} Pending
          </span>
        </div>

        {scopedPendingRequests.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">No equipment requests awaiting approval.</div>
        ) : (
          <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
            {scopedPendingRequests.map((req) => (
              <div key={req.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-mono font-bold text-[#2563eb]">{req.requestNumber}</span>
                    <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {req.equipmentName} (x{req.quantity})
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-500/10 text-slate-400">
                      {req.ownershipPreference === "RENTED"
                        ? "Rental Preferred"
                        : req.ownershipPreference === "COMPANY_OWNED"
                        ? "Company Fleet"
                        : "Any Source"}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {req.project?.projectName} · {req.location || req.project?.location || "Site"} · By {req.requestedBy?.fullName || "Site Engineer"}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${PRIORITY_BADGE[req.priority] || PRIORITY_BADGE.NORMAL}`}>
                    {req.priority}
                  </span>
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-500 border border-amber-500/30">
                    {req.status.replace(/_/g, " ")}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Read-Only 3-Tab Equipment Detail Modal */}
      {inspectEq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm animate-in fade-in duration-200">
          <div className={`w-full max-w-2xl rounded-2xl border overflow-hidden flex flex-col max-h-[90vh] shadow-2xl animate-in zoom-in-95 duration-200 ${cardBg}`}>
            <div className="px-6 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-extrabold text-lg text-slate-900 dark:text-white">{inspectEq.name}</h3>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                      inspectEq.ownership === "RENTED"
                        ? "bg-[#ff5c00]/15 text-[#ff5c00] border-[#ff5c00]/30"
                        : "bg-[#2daebf]/15 text-[#2daebf] border-[#2daebf]/30"
                    }`}
                  >
                    {inspectEq.ownership === "RENTED" ? "Rented" : "Company Owned"}
                  </span>
                </div>
                <p className="text-xs font-mono text-slate-400 mt-0.5">{inspectEq.code} · {inspectEq.category.replace(/_/g, " ")}</p>
              </div>
              <button onClick={() => setInspectEq(null)} className="p-1.5 rounded-xl text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-6 py-2.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center gap-2">
              {[
                { id: "specs", label: inspectEq.ownership === "RENTED" ? "Rental & Assignment" : "Asset & Assignment" },
                { id: "usage", label: `Usage Logs (${inspectEq.usageLogs.length})` },
                { id: "maintenance", label: `Maintenance (${inspectEq.maintenanceReports.length})` },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setModalTab(t.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    modalTab === t.id
                      ? "bg-[#2563eb] text-white shadow-sm shadow-blue-600/25"
                      : isDark ? "text-slate-400 hover:text-white" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              {modalTab === "specs" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {inspectEq.model && (
                    <div className={`p-3.5 rounded-xl border ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-100 bg-slate-50"}`}>
                      <span className="text-slate-400 block mb-1">Model</span>
                      <strong className="text-slate-900 dark:text-white">{inspectEq.model}</strong>
                    </div>
                  )}
                  <div className={`p-3.5 rounded-xl border ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-100 bg-slate-50"}`}>
                    <span className="text-slate-400 block mb-1">
                      {inspectEq.ownership === "RENTED" ? "Rental Supplier & Agreement" : "Serial / Plate & Condition"}
                    </span>
                    <strong className="text-slate-900 dark:text-white">
                      {inspectEq.ownership === "RENTED"
                        ? `${inspectEq.supplierName} · ${inspectEq.agreementRef || "No Ref"}`
                        : `${inspectEq.serialOrPlate || "—"} · ${inspectEq.condition}`}
                    </strong>
                    {inspectEq.ownership === "RENTED" && inspectEq.supplierContact && (
                      <span className="block text-[11px] text-slate-400 mt-0.5">{inspectEq.supplierContact}</span>
                    )}
                  </div>
                  <div className={`p-3.5 rounded-xl border ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-100 bg-slate-50"}`}>
                    <span className="text-slate-400 block mb-1">Project &amp; Site</span>
                    <strong className="text-slate-900 dark:text-white">{inspectEq.projectName} · {inspectEq.siteName}</strong>
                    {inspectEq.assignedActivityName && (
                      <span className="block text-[11px] text-slate-400 mt-0.5">Activity: {inspectEq.assignedActivityName}</span>
                    )}
                  </div>
                  <div className={`p-3.5 rounded-xl border ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-100 bg-slate-50"}`}>
                    <span className="text-slate-400 block mb-1">
                      {inspectEq.ownership === "RENTED" ? "Rental Period" : "Operator & Hour Meter"}
                    </span>
                    <strong className="text-slate-900 dark:text-white">
                      {inspectEq.ownership === "RENTED"
                        ? `${inspectEq.rentalStartDate ? new Date(inspectEq.rentalStartDate).toLocaleDateString() : "—"} → ${inspectEq.rentalEndDate ? new Date(inspectEq.rentalEndDate).toLocaleDateString() : "Open"}`
                        : `${inspectEq.operatorName} · ${inspectEq.currentHourMeter}h`}
                    </strong>
                    {inspectEq.ownership === "COMPANY_OWNED" && inspectEq.nextServiceHours && (
                      <span className="block text-[11px] text-slate-400 mt-0.5">Next Service: {inspectEq.nextServiceHours}h</span>
                    )}
                  </div>
                  <div className={`p-3.5 rounded-xl border ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-100 bg-slate-50"}`}>
                    <span className="text-slate-400 block mb-1">
                      {inspectEq.ownership === "RENTED" ? "Rental Rate & Fuel Terms" : "Internal Daily Cost"}
                    </span>
                    <strong className="text-[#22c55e]">
                      ETB {inspectEq.dailyRateETB.toLocaleString()}/day
                      {inspectEq.ownership === "RENTED" ? ` · ${inspectEq.fuelRateType.replace(/_/g, " ")}` : ""}
                    </strong>
                    {(inspectEq.rentalCostTotal > 0 || inspectEq.operatingCostTotal > 0) && (
                      <span className="block text-[11px] text-slate-400 mt-0.5">
                        Accumulated Cost: ETB {(inspectEq.ownership === "RENTED" ? inspectEq.rentalCostTotal : inspectEq.operatingCostTotal).toLocaleString()}
                      </span>
                    )}
                  </div>
                  {inspectEq.notes && (
                    <div className={`p-3.5 rounded-xl border sm:col-span-2 ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-100 bg-slate-50"}`}>
                      <span className="text-slate-400 block mb-1">Notes</span>
                      <p className="text-slate-700 dark:text-slate-200">{inspectEq.notes}</p>
                    </div>
                  )}
                </div>
              )}

              {modalTab === "usage" && (
                inspectEq.usageLogs.length === 0 ? (
                  <p className="text-center text-slate-400 py-8">No usage logs recorded yet.</p>
                ) : (
                  <div className="space-y-2">
                    {inspectEq.usageLogs.map((u) => (
                      <div key={u.id} className={`p-3 rounded-xl border flex items-center justify-between ${isDark ? "border-slate-800 bg-slate-900/40" : "border-slate-100 bg-slate-50"}`}>
                        <div>
                          <span className="font-bold text-slate-900 dark:text-white">{new Date(u.activityDate).toLocaleDateString()}</span>
                          <p className="text-[11px] text-slate-400">{u.project?.projectName} · {u.operatorName || u.loggedBy?.fullName}</p>
                        </div>
                        <span className="font-black text-[#2563eb]">{Number(u.operatingHours)}h</span>
                      </div>
                    ))}
                  </div>
                )
              )}

              {modalTab === "maintenance" && (
                inspectEq.maintenanceReports.length === 0 ? (
                  <p className="text-center text-slate-400 py-8">No maintenance reports recorded.</p>
                ) : (
                  <div className="space-y-2">
                    {inspectEq.maintenanceReports.map((m) => (
                      <div key={m.id} className={`p-3 rounded-xl border space-y-1 ${isDark ? "border-slate-800 bg-slate-900/40" : "border-slate-100 bg-slate-50"}`}>
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-[#ff5c00]">{m.maintenanceNumber} · {m.issueType}</span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-500/15 text-[#ff5c00]">{m.status}</span>
                        </div>
                        <p className="text-slate-600 dark:text-slate-300">{m.description}</p>
                      </div>
                    ))}
                  </div>
                )
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
