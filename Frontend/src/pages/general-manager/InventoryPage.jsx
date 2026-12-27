import { useState, useEffect, useMemo, useRef } from "react";
import {
  Package,
  CheckCircle2,
  AlertTriangle,
  XCircle,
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
  HardHat,
  RotateCcw,
  Tag,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { dashboardApi } from "../../services/general-manager/dashboardApi.js";
import { procurementService } from "../../services/procurement/procurementService.js";

const PAGE_SIZE = 10;

const STOCK_BADGE = {
  IN_STOCK: "bg-emerald-500/15 text-emerald-500 border-emerald-500/30",
  LOW_STOCK: "bg-orange-500/15 text-[#ff5c00] border-orange-500/30",
  OUT_OF_STOCK: "bg-rose-500/15 text-rose-500 border-rose-500/30",
};

const STOCK_LABEL = {
  IN_STOCK: "In Stock",
  LOW_STOCK: "Low Stock",
  OUT_OF_STOCK: "Out of Stock",
};

const URGENCY_BADGE = {
  EMERGENCY: "bg-rose-600 text-white",
  HIGH: "bg-[#ff5c00] text-white",
  NORMAL: "bg-blue-500/15 text-[#2563eb]",
  LOW: "bg-slate-500/15 text-slate-400",
};

/* Custom Modern Pill Popover Filter (replaces plain <select>) */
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

export default function InventoryPage() {
  const { isDark } = useTheme();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [baseOverview, setBaseOverview] = useState({});
  const [catalogueAlerts, setCatalogueAlerts] = useState([]);
  const [siteAlerts, setSiteAlerts] = useState([]);
  const [siteInventory, setSiteInventory] = useState([]);
  const [catalogueMaterials, setCatalogueMaterials] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [projects, setProjects] = useState([]);

  // View & Filters
  const [inventoryView, setInventoryView] = useState("site"); // "site" | "catalogue"
  const [search, setSearch] = useState("");
  const [projectFilter, setProjectFilter] = useState("ALL");
  const [siteFilter, setSiteFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [page, setPage] = useState(1);

  // Read-only History Modal
  const [historyModal, setHistoryModal] = useState({ open: false, item: null, logs: [], loading: false });

  const loadData = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const res = await dashboardApi.getInventoryOverview();
      if (res.success && res.data) {
        setBaseOverview(res.data.overview || {});
        setCatalogueAlerts(res.data.catalogueAlerts || []);
        setSiteAlerts(res.data.siteAlerts || []);
        setSiteInventory(res.data.siteInventory || []);
        setCatalogueMaterials(res.data.catalogueMaterials || []);
        setCategories(res.data.categories || []);
        setPendingRequests(res.data.pendingRequests || []);
        setProjects(res.data.projects || []);
      } else {
        setError(res.error || "Failed to load inventory overview.");
      }
    } catch {
      setError("Failed to load inventory overview.");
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
  }, [inventoryView, search, projectFilter, siteFilter, categoryFilter, statusFilter]);

  const handleProjectChange = (nextId) => {
    setProjectFilter(nextId);
    setSiteFilter("ALL");
  };

  const isScopedToProjectOrSite = projectFilter !== "ALL" || siteFilter !== "ALL";

  // Distinct construction sites scoped to projectFilter
  const availableSites = useMemo(() => {
    const set = new Set();
    for (const p of projects) {
      if (projectFilter !== "ALL" && p.id !== projectFilter) continue;
      if (p.location) set.add(p.location);
    }
    for (const r of siteInventory) {
      if (projectFilter !== "ALL" && r.projectId !== projectFilter) continue;
      if (r.siteName) set.add(r.siteName);
    }
    return Array.from(set).sort();
  }, [projects, siteInventory, projectFilter]);

  // Overview KPIs — 100% consistent with Stock Requiring Attention!
  const overview = useMemo(() => {
    if (!isScopedToProjectOrSite) {
      return {
        totalRegistered: baseOverview.totalRegistered || 0,
        inStock: baseOverview.inStock || 0,
        lowStock: baseOverview.lowStock || 0,
        outOfStock: baseOverview.outOfStock || 0,
      };
    }
    const scoped = siteInventory.filter((r) => {
      if (projectFilter !== "ALL" && r.projectId !== projectFilter) return false;
      if (siteFilter !== "ALL" && r.siteName !== siteFilter) return false;
      return true;
    });
    return {
      totalRegistered: scoped.length,
      inStock: scoped.filter((r) => r.status === "IN_STOCK").length,
      lowStock: scoped.filter((r) => r.status === "LOW_STOCK").length,
      outOfStock: scoped.filter((r) => r.status === "OUT_OF_STOCK").length,
    };
  }, [isScopedToProjectOrSite, baseOverview, siteInventory, projectFilter, siteFilter]);

  // Stock Requiring Attention — exact 1:1 match with Overview.lowStock + Overview.outOfStock!
  const scopedAlerts = useMemo(() => {
    if (!isScopedToProjectOrSite) {
      return catalogueAlerts;
    }
    return siteAlerts.filter((a) => {
      if (projectFilter !== "ALL" && a.projectId !== projectFilter) return false;
      if (siteFilter !== "ALL" && a.siteName !== siteFilter) return false;
      return true;
    });
  }, [isScopedToProjectOrSite, catalogueAlerts, siteAlerts, projectFilter, siteFilter]);

  // Filtered Site Inventory rows
  const filteredSiteRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return siteInventory.filter((r) => {
      if (projectFilter !== "ALL" && r.projectId !== projectFilter) return false;
      if (siteFilter !== "ALL" && r.siteName !== siteFilter) return false;
      if (categoryFilter !== "ALL" && r.categoryId !== categoryFilter) return false;
      if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
      if (q) {
        const hay = `${r.code} ${r.name} ${r.categoryName} ${r.projectName} ${r.siteName} ${r.siteEngineerName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [siteInventory, search, projectFilter, siteFilter, categoryFilter, statusFilter]);

  // Filtered Central Catalogue rows
  const filteredCatalogueRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalogueMaterials.filter((m) => {
      if (categoryFilter !== "ALL" && m.categoryId !== categoryFilter) return false;
      if (statusFilter !== "ALL" && m.status !== statusFilter) return false;
      if (q) {
        const hay = `${m.code} ${m.name} ${m.categoryName} ${m.description || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [catalogueMaterials, search, categoryFilter, statusFilter]);

  const activeRows = inventoryView === "site" ? filteredSiteRows : filteredCatalogueRows;
  const totalPages = Math.max(1, Math.ceil(activeRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return activeRows.slice(start, start + PAGE_SIZE);
  }, [activeRows, safePage]);

  // Scoped Pending Material Requests (100% from DB)
  const scopedPendingRequests = useMemo(() => {
    return pendingRequests.filter((r) => {
      if (projectFilter !== "ALL" && r.projectId !== projectFilter) return false;
      if (siteFilter !== "ALL" && (r.deliveryLocation || r.project?.location) !== siteFilter) return false;
      return true;
    });
  }, [pendingRequests, projectFilter, siteFilter]);

  const openHistoryModal = async (item) => {
    const matId = item.materialId || item.id;
    setHistoryModal({ open: true, item, logs: [], loading: true });
    const res = await procurementService.getStockHistory(matId);
    setHistoryModal({
      open: true,
      item,
      logs: res.success ? res.data || [] : [],
      loading: false,
    });
  };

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
      ...categories.map((c) => ({ value: c.id, label: c.name, count: c._count?.materials })),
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
          <span className="text-xs font-bold uppercase tracking-widest text-slate-400">Loading Inventory</span>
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

      {/* Top Scope Bar (Custom Popover Selectors) */}
      <div className={`p-3.5 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${cardBg}`}>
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

      {/* 1. MATERIALS OVERVIEW (4 KPI CARDS) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={`group relative overflow-hidden p-5 rounded-2xl border transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${cardBg}`}>
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#2563eb] to-[#2daebf]" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {isScopedToProjectOrSite ? "Site Materials" : "Registered Materials"}
            </span>
            <div className="p-2.5 rounded-xl bg-[#2563eb]/15 text-[#2563eb] group-hover:scale-110 transition-transform">
              <Package className="w-5 h-5" />
            </div>
          </div>
          <p className="text-3xl font-black text-slate-900 dark:text-white mt-2">{overview.totalRegistered}</p>
          <p className="text-xs text-slate-400 mt-1">{categories.length} Categories</p>
        </div>

        <div className={`group relative overflow-hidden p-5 rounded-2xl border transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${cardBg}`}>
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#16a34a] to-[#22c55e]" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">In Stock</span>
            <div className="p-2.5 rounded-xl bg-[#16a34a]/15 text-[#22c55e] group-hover:scale-110 transition-transform">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
          <p className="text-3xl font-black text-[#22c55e] mt-2">{overview.inStock}</p>
          <p className="text-xs text-slate-400 mt-1">Above reorder threshold</p>
        </div>

        <div className={`group relative overflow-hidden p-5 rounded-2xl border transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${cardBg}`}>
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#ff5c00] to-amber-400" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Low Stock</span>
            <div className="p-2.5 rounded-xl bg-[#ff5c00]/15 text-[#ff5c00] group-hover:scale-110 transition-transform relative">
              <AlertTriangle className="w-5 h-5" />
              {overview.lowStock > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#ff5c00] animate-ping" />
              )}
            </div>
          </div>
          <p className="text-3xl font-black text-[#ff5c00] mt-2">{overview.lowStock}</p>
          <p className="text-xs text-slate-400 mt-1">Require attention</p>
        </div>

        <div className={`group relative overflow-hidden p-5 rounded-2xl border transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${cardBg}`}>
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-rose-600 to-rose-400" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Out of Stock</span>
            <div className="p-2.5 rounded-xl bg-rose-500/15 text-rose-500 group-hover:scale-110 transition-transform">
              <XCircle className="w-5 h-5" />
            </div>
          </div>
          <p className="text-3xl font-black text-rose-500 mt-2">{overview.outOfStock}</p>
          <p className="text-xs text-slate-400 mt-1">Zero available balance</p>
        </div>
      </div>

      {/* 2. STOCK REQUIRING ATTENTION (1:1 WITH OVERVIEW) */}
      <div className={`rounded-2xl border overflow-hidden ${cardBg}`}>
        <div className="px-5 py-3.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#ff5c00]" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-white">
              Stock Requiring Attention
            </span>
          </div>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#ff5c00]/15 text-[#ff5c00] border border-[#ff5c00]/30">
            {scopedAlerts.length} {scopedAlerts.length === 1 ? "Alert" : "Alerts"}
          </span>
        </div>

        {scopedAlerts.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">All materials are currently above reorder levels.</div>
        ) : (
          <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-3">
            {scopedAlerts.map((a) => (
              <div
                key={a.id}
                className={`p-4 rounded-xl border transition-all hover:shadow-md ${
                  a.status === "OUT_OF_STOCK"
                    ? isDark ? "border-rose-500/30 bg-rose-500/5" : "border-rose-200 bg-rose-50/40"
                    : isDark ? "border-[#ff5c00]/30 bg-[#ff5c00]/5" : "border-orange-200 bg-orange-50/40"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">{a.name}</p>
                    <p className="text-[10px] font-mono text-slate-400">{a.code} · {a.categoryName}</p>
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${STOCK_BADGE[a.status]}`}>
                    {STOCK_LABEL[a.status]}
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-between text-xs">
                  <span className="text-slate-400">
                    Available: <strong className={a.status === "OUT_OF_STOCK" ? "text-rose-500" : "text-[#ff5c00]"}>{a.availableQty.toLocaleString()} {a.unit}</strong>
                  </span>
                  <span className="text-slate-400">
                    Reorder: <strong className="text-slate-700 dark:text-slate-200">{a.reorderLevel.toLocaleString()} {a.unit}</strong>
                  </span>
                </div>

                <div className="mt-2 pt-2 border-t border-slate-200/50 dark:border-slate-800/70 flex items-center justify-between text-[11px] text-slate-400">
                  <span className="flex items-center gap-1 truncate">
                    <Building2 className="w-3 h-3 text-[#2563eb] shrink-0" />
                    <span className="truncate">{a.projectName}</span>
                  </span>
                  <span className="flex items-center gap-1 shrink-0">
                    <MapPin className="w-3 h-3 text-[#2daebf]" />
                    <span>{a.siteName}</span>
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 3. ALL MATERIALS & SITE AVAILABILITY */}
      <div className={`rounded-2xl border overflow-hidden ${cardBg}`}>
        {/* Section Header + Mode Switcher */}
        <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#2563eb]" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-white">
              All Materials &amp; Site Availability
            </span>
          </div>

          <div className={`p-1 rounded-xl border flex items-center gap-1 self-start sm:self-auto ${isDark ? "bg-[#0a1628] border-slate-800" : "bg-slate-50 border-slate-200"}`}>
            <button
              type="button"
              onClick={() => setInventoryView("site")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                inventoryView === "site"
                  ? "bg-[#2563eb] text-white shadow-sm shadow-blue-600/25"
                  : isDark ? "text-slate-400 hover:text-white" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              By Project &amp; Site ({filteredSiteRows.length})
            </button>
            <button
              type="button"
              onClick={() => setInventoryView("catalogue")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                inventoryView === "catalogue"
                  ? "bg-[#2daebf] text-white shadow-sm shadow-cyan-600/25"
                  : isDark ? "text-slate-400 hover:text-white" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Warehouse Catalogue ({filteredCatalogueRows.length})
            </button>
          </div>
        </div>

        {/* Modern Search, Popover Category Filter & Segmented Status Pills */}
        <div className="p-4 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search material, code, project..."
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
              { id: "IN_STOCK", label: "In Stock", activeCls: "bg-[#16a34a] text-white shadow-sm shadow-green-600/25" },
              { id: "LOW_STOCK", label: "Low Stock", activeCls: "bg-[#ff5c00] text-white shadow-sm shadow-orange-500/25" },
              { id: "OUT_OF_STOCK", label: "Out of Stock", activeCls: "bg-rose-600 text-white shadow-sm shadow-rose-600/25" },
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
          <table className="w-full text-left text-sm border-collapse min-w-[880px]">
            <thead>
              <tr className={`border-b text-[11px] font-bold uppercase tracking-wider ${isDark ? "border-slate-800 bg-slate-900/50 text-slate-400" : "border-slate-100 bg-slate-50 text-slate-500"}`}>
                <th className="py-3 px-4">Material</th>
                {inventoryView === "site" ? (
                  <>
                    <th className="py-3 px-4">Project &amp; Site</th>
                    <th className="py-3 px-4">Site Engineer</th>
                    <th className="py-3 px-4">Delivered / Used</th>
                    <th className="py-3 px-4">Available / Reorder</th>
                  </>
                ) : (
                  <>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Warehouse Balance</th>
                    <th className="py-3 px-4">Reorder Level</th>
                    <th className="py-3 px-4">Registered By</th>
                  </>
                )}
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">History</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isDark ? "divide-slate-800/70" : "divide-slate-100"}`}>
              {paginatedRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-14 text-center text-xs text-slate-400">
                    No matching inventory records.
                  </td>
                </tr>
              ) : inventoryView === "site" ? (
                paginatedRows.map((r) => {
                  const pct = r.reorderLevel > 0 ? Math.min(100, Math.round((r.availableQty / (r.reorderLevel * 2)) * 100)) : r.availableQty > 0 ? 100 : 0;
                  return (
                    <tr key={r.id} className={`transition-colors ${isDark ? "hover:bg-slate-800/45" : "hover:bg-blue-50/40"}`}>
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-slate-900 dark:text-white text-xs sm:text-sm">{r.name}</p>
                        <p className="text-[11px] font-mono text-slate-400">{r.code} · {r.categoryName}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="text-xs font-bold text-slate-800 dark:text-slate-200">{r.projectName}</p>
                        <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3 text-[#2daebf]" />
                          <span>{r.siteName}</span>
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300">
                        <span className="flex items-center gap-1.5">
                          <HardHat className="w-3.5 h-3.5 text-[#2563eb] shrink-0" />
                          <span>{r.siteEngineerName}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        <span className="font-bold text-emerald-500">+{r.deliveredQty.toLocaleString()}</span>
                        <span className="text-slate-400 mx-1">/</span>
                        <span className="font-bold text-[#ff5c00]">-{r.consumedQty.toLocaleString()} {r.unit}</span>
                      </td>
                      <td className="py-3.5 px-4 w-44">
                        <div className="flex items-center justify-between text-xs mb-1">
                          <strong className="text-slate-900 dark:text-white">{r.availableQty.toLocaleString()} {r.unit}</strong>
                          <span className="text-slate-400 text-[11px]">Min {r.reorderLevel.toLocaleString()}</span>
                        </div>
                        <div className={`w-full h-1.5 rounded-full overflow-hidden ${isDark ? "bg-slate-800" : "bg-slate-100"}`}>
                          <div
                            className={`h-full rounded-full ${r.status === "OUT_OF_STOCK" ? "bg-rose-500" : r.status === "LOW_STOCK" ? "bg-[#ff5c00]" : "bg-[#22c55e]"}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${STOCK_BADGE[r.status]}`}>
                          {STOCK_LABEL[r.status]}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => openHistoryModal(r)}
                          className={`p-2 rounded-xl border transition-all cursor-pointer ${
                            isDark ? "border-slate-700 text-slate-200 hover:bg-[#2563eb] hover:border-[#2563eb]" : "border-slate-200 text-slate-700 hover:bg-[#2563eb] hover:text-white"
                          }`}
                          title="View Stock Movements"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                paginatedRows.map((m) => (
                  <tr key={m.id} className={`transition-colors ${isDark ? "hover:bg-slate-800/45" : "hover:bg-blue-50/40"}`}>
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-slate-900 dark:text-white text-xs sm:text-sm">{m.name}</p>
                      <p className="text-[11px] font-mono text-slate-400">{m.code}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-semibold text-slate-500 dark:text-slate-300">{m.categoryName}</td>
                    <td className="py-3.5 px-4 text-xs font-black text-slate-900 dark:text-white">
                      {m.currentStock.toLocaleString()} {m.unit}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-400">
                      {m.reorderLevel.toLocaleString()} {m.unit}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-500 dark:text-slate-300">{m.createdByName}</td>
                    <td className="py-3.5 px-4">
                      <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${STOCK_BADGE[m.status]}`}>
                        {STOCK_LABEL[m.status]}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => openHistoryModal(m)}
                        className={`p-2 rounded-xl border transition-all cursor-pointer ${
                          isDark ? "border-slate-700 text-slate-200 hover:bg-[#2563eb] hover:border-[#2563eb]" : "border-slate-200 text-slate-700 hover:bg-[#2563eb] hover:text-white"
                        }`}
                        title="View Stock Movements"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {activeRows.length > 0 && (
          <div className="px-5 py-3.5 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-slate-400">
              {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, activeRows.length)} of {activeRows.length}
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

      {/* 4. MATERIAL REQUESTS AWAITING APPROVAL (DB-BACKED, READ-ONLY) */}
      <div className={`rounded-2xl border overflow-hidden ${cardBg}`}>
        <div className="px-5 py-3.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-[#2daebf]" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-white">
              Material Requests Awaiting Approval
            </span>
          </div>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#2563eb]/15 text-[#2563eb] border border-[#2563eb]/30">
            {scopedPendingRequests.length} Pending
          </span>
        </div>

        {scopedPendingRequests.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">No material requests awaiting approval.</div>
        ) : (
          <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
            {scopedPendingRequests.map((req) => (
              <div key={req.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-mono font-bold text-[#2563eb]">{req.requestNumber}</span>
                    <span className="text-xs font-bold text-slate-900 dark:text-white truncate">{req.requestedMaterials}</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {req.project?.projectName} · {req.deliveryLocation || req.project?.location || "Site"} · By {req.requestedBy?.fullName || "Site Engineer"}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${URGENCY_BADGE[req.urgency] || URGENCY_BADGE.NORMAL}`}>
                    {req.urgency}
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

      {/* Read-Only Stock History Modal */}
      {historyModal.open && historyModal.item && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm animate-in fade-in duration-200">
          <div className={`w-full max-w-lg rounded-2xl border p-6 space-y-4 shadow-2xl animate-in zoom-in-95 duration-200 ${cardBg}`}>
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-bold text-base text-slate-900 dark:text-white">{historyModal.item.name}</h3>
                <p className="text-xs font-mono text-slate-400">{historyModal.item.code} · Movement History</p>
              </div>
              <button onClick={() => setHistoryModal({ open: false, item: null, logs: [], loading: false })} className="p-1 text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            {historyModal.loading ? (
              <p className="text-xs text-slate-400 py-8 text-center">Loading movement history...</p>
            ) : historyModal.logs.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">No warehouse movements recorded yet.</p>
            ) : (
              <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                {historyModal.logs.map((log) => (
                  <div key={log.id} className={`p-3 rounded-xl border text-xs flex items-center justify-between ${isDark ? "border-slate-800 bg-slate-900/40" : "border-slate-100 bg-slate-50"}`}>
                    <div>
                      <span className="font-bold text-slate-900 dark:text-white">{log.movementType}</span>
                      <p className="text-[11px] text-slate-400">{log.notes || log.reference || "—"}</p>
                    </div>
                    <div className="text-right">
                      <span className="font-black text-[#2563eb]">{Number(log.quantity).toLocaleString()} {historyModal.item.unit}</span>
                      <p className="text-[10px] text-slate-400">{new Date(log.createdAt).toLocaleDateString()}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
