import { useState, useEffect, useMemo, useRef } from "react";
import {
  Building,
  Truck,
  AlertTriangle,
  FileSpreadsheet,
  Search,
  Building2,
  RefreshCw,
  Eye,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Check,
  Award,
  RotateCcw,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { dashboardApi } from "../../services/general-manager/dashboardApi.js";

const PAGE_SIZE = 8;

const DELIVERY_BADGE = {
  DELIVERED: "bg-emerald-500/15 text-emerald-500 border-emerald-500/30",
  IN_TRANSIT: "bg-blue-500/15 text-[#2563eb] border-blue-500/30",
  PARTIAL: "bg-amber-500/15 text-amber-500 border-amber-500/30",
  PARTIALLY_DELIVERED: "bg-amber-500/15 text-amber-500 border-amber-500/30",
  SCHEDULED: "bg-cyan-500/15 text-[#2daebf] border-cyan-500/30",
  DELAYED: "bg-rose-500/15 text-rose-500 border-rose-500/30",
  PENDING: "bg-orange-500/15 text-[#ff5c00] border-orange-500/30",
  CANCELLED: "bg-rose-500/15 text-rose-500 border-rose-500/30",
};

const INVOICE_BADGE = {
  PAID: "bg-emerald-500/15 text-emerald-500 border-emerald-500/30",
  PARTIAL: "bg-blue-500/15 text-[#2563eb] border-blue-500/30",
  PENDING: "bg-orange-500/15 text-[#ff5c00] border-orange-500/30",
  OVERDUE: "bg-rose-500/15 text-rose-500 border-rose-500/30",
};

const getInitials = (name = "") =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase())
    .join("") || "S";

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
        <span className="max-w-[170px] truncate">{selectedOpt?.label || label}</span>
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

function PaginationFooter({ page, totalPages, totalItems, onPageChange, isDark }) {
  if (totalItems <= PAGE_SIZE) return null;
  return (
    <div className="px-5 py-3.5 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3">
      <span className="text-xs font-semibold text-slate-400">
        {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, totalItems)} of {totalItems}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(Math.max(1, page - 1))}
          className={`flex items-center gap-1 px-3.5 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
            isDark ? "border-slate-700 text-slate-200 hover:bg-slate-800" : "border-slate-200 text-slate-700 hover:bg-slate-100"
          }`}
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Previous</span>
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          className="flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-[#2563eb] hover:bg-blue-500 text-white text-xs font-bold shadow-sm shadow-blue-600/25 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <span>Next</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

export default function ProcurementPage() {
  const { isDark } = useTheme();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [suppliers, setSuppliers] = useState([]);
  const [deliveries, setDeliveries] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [projects, setProjects] = useState([]);

  const [projectFilter, setProjectFilter] = useState("ALL");

  // Suppliers
  const [supSearch, setSupSearch] = useState("");
  const [supStatus, setSupStatus] = useState("ALL");
  const [supPage, setSupPage] = useState(1);
  const [inspectSupplier, setInspectSupplier] = useState(null);
  const [supModalTab, setSupModalTab] = useState("info");

  // Deliveries
  const [delSearch, setDelSearch] = useState("");
  const [delSupplierFilter, setDelSupplierFilter] = useState("ALL");
  const [delStatusFilter, setDelStatusFilter] = useState("ALL");
  const [delPage, setDelPage] = useState(1);

  // Invoices
  const [invSearch, setInvSearch] = useState("");
  const [invStatusFilter, setInvStatusFilter] = useState("ALL");
  const [invPage, setInvPage] = useState(1);

  const loadData = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const res = await dashboardApi.getProcurementOverview();
      if (res.success && res.data) {
        setSuppliers(res.data.suppliers || []);
        setDeliveries(res.data.deliveries || []);
        setInvoices(res.data.invoices || []);
        setProjects(res.data.projects || []);
      } else {
        setError(res.error || "Failed to load procurement overview.");
      }
    } catch {
      setError("Failed to load procurement overview.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData(false);
  }, []);

  useEffect(() => { setSupPage(1); }, [supSearch, supStatus]);
  useEffect(() => { setDelPage(1); }, [projectFilter, delSearch, delSupplierFilter, delStatusFilter]);
  useEffect(() => { setInvPage(1); }, [projectFilter, invSearch, invStatusFilter]);

  const scopedDeliveries = useMemo(() => {
    if (projectFilter === "ALL") return deliveries;
    return deliveries.filter((d) => d.projectId === projectFilter);
  }, [deliveries, projectFilter]);

  const scopedInvoices = useMemo(() => {
    if (projectFilter === "ALL") return invoices;
    return invoices.filter((inv) => inv.projectId === projectFilter);
  }, [invoices, projectFilter]);

  const deliveryAlerts = useMemo(() => {
    return scopedDeliveries.filter((d) => d.isOverdue || d.hasDiscrepancy);
  }, [scopedDeliveries]);

  const overview = useMemo(() => {
    const activeSup = suppliers.filter((s) => s.isActive).length;
    const delivered = scopedDeliveries.filter((d) => d.deliveryStatus === "DELIVERED").length;
    const pendingDel = scopedDeliveries.filter((d) =>
      ["PENDING", "IN_TRANSIT", "PARTIAL", "PARTIALLY_DELIVERED", "SCHEDULED", "DELAYED"].includes(d.deliveryStatus)
    ).length;
    const overdueCount = deliveryAlerts.filter((d) => d.isOverdue).length;
    const discrepancyCount = deliveryAlerts.filter((d) => d.hasDiscrepancy).length;
    const totalInvoiced = scopedInvoices.reduce((acc, inv) => acc + inv.totalAmount, 0);
    const totalPaid = scopedInvoices.reduce((acc, inv) => acc + inv.paidAmount, 0);
    const totalBalance = scopedInvoices.reduce((acc, inv) => acc + inv.balanceDue, 0);

    return {
      totalSuppliers: suppliers.length,
      activeSuppliers: activeSup,
      inactiveSuppliers: suppliers.length - activeSup,
      totalDeliveries: scopedDeliveries.length,
      deliveredCount: delivered,
      pendingDeliveries: pendingDel,
      deliveryIssuesCount: deliveryAlerts.length,
      overdueCount,
      discrepancyCount,
      totalInvoiced,
      totalPaid,
      totalBalance,
    };
  }, [suppliers, scopedDeliveries, scopedInvoices, deliveryAlerts]);

  const filteredSuppliers = useMemo(() => {
    const q = supSearch.trim().toLowerCase();
    return suppliers.filter((s) => {
      if (supStatus === "ACTIVE" && !s.isActive) return false;
      if (supStatus === "INACTIVE" && s.isActive) return false;
      if (q) {
        const hay = `${s.name} ${s.code || ""} ${s.contactPerson || ""} ${s.city || ""} ${s.phone || ""} ${s.email || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [suppliers, supSearch, supStatus]);

  const supTotalPages = Math.max(1, Math.ceil(filteredSuppliers.length / PAGE_SIZE));
  const safeSupPage = Math.min(supPage, supTotalPages);
  const paginatedSuppliers = useMemo(() => {
    const start = (safeSupPage - 1) * PAGE_SIZE;
    return filteredSuppliers.slice(start, start + PAGE_SIZE);
  }, [filteredSuppliers, safeSupPage]);

  const filteredDeliveries = useMemo(() => {
    const q = delSearch.trim().toLowerCase();
    return scopedDeliveries.filter((d) => {
      if (delSupplierFilter !== "ALL" && d.supplierName !== delSupplierFilter) return false;
      if (delStatusFilter === "ISSUES" && !d.isOverdue && !d.hasDiscrepancy) return false;
      if (delStatusFilter !== "ALL" && delStatusFilter !== "ISSUES" && d.deliveryStatus !== delStatusFilter) return false;
      if (q) {
        const hay = `${d.deliveryNumber} ${d.materialName} ${d.supplierName} ${d.projectName} ${d.trackingNumber || ""} ${d.carrier || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [scopedDeliveries, delSearch, delSupplierFilter, delStatusFilter]);

  const delTotalPages = Math.max(1, Math.ceil(filteredDeliveries.length / PAGE_SIZE));
  const safeDelPage = Math.min(delPage, delTotalPages);
  const paginatedDeliveries = useMemo(() => {
    const start = (safeDelPage - 1) * PAGE_SIZE;
    return filteredDeliveries.slice(start, start + PAGE_SIZE);
  }, [filteredDeliveries, safeDelPage]);

  const filteredInvoices = useMemo(() => {
    const q = invSearch.trim().toLowerCase();
    return scopedInvoices.filter((inv) => {
      if (invStatusFilter !== "ALL" && inv.status !== invStatusFilter) return false;
      if (q) {
        const hay = `${inv.invoiceNumber} ${inv.supplierName} ${inv.projectName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [scopedInvoices, invSearch, invStatusFilter]);

  const invTotalPages = Math.max(1, Math.ceil(filteredInvoices.length / PAGE_SIZE));
  const safeInvPage = Math.min(invPage, invTotalPages);
  const paginatedInvoices = useMemo(() => {
    const start = (safeInvPage - 1) * PAGE_SIZE;
    return filteredInvoices.slice(start, start + PAGE_SIZE);
  }, [filteredInvoices, safeInvPage]);

  const projectOptions = useMemo(
    () => [
      { value: "ALL", label: "All Projects", count: projects.length },
      ...projects.map((p) => ({ value: p.id, label: p.projectName })),
    ],
    [projects]
  );

  const deliverySupplierOptions = useMemo(() => {
    const names = Array.from(new Set(scopedDeliveries.map((d) => d.supplierName).filter(Boolean))).sort();
    return [
      { value: "ALL", label: "All Suppliers", count: names.length },
      ...names.map((n) => ({ value: n, label: n })),
    ];
  }, [scopedDeliveries]);

  const cardBg = isDark
    ? "bg-[#0d1c33]/95 border-slate-800/90 shadow-lg shadow-slate-950/30"
    : "bg-white border-slate-200/90 shadow-sm";

  if (loading) {
    return (
      <div className="flex items-center justify-center h-72">
        <div className="flex flex-col items-center gap-3">
          <div className="w-9 h-9 border-[3px] border-[#2563eb] border-t-transparent rounded-full animate-spin" />
          <span className="text-xs font-bold uppercase tracking-widest text-slate-400">Loading Procurement</span>
        </div>
      </div>
    );
  }

  const activeSupPct = overview.totalSuppliers > 0 ? Math.round((overview.activeSuppliers / overview.totalSuppliers) * 100) : 0;
  const deliveredPct = overview.totalDeliveries > 0 ? Math.round((overview.deliveredCount / overview.totalDeliveries) * 100) : 0;
  const paidPct = overview.totalInvoiced > 0 ? Math.round((overview.totalPaid / overview.totalInvoiced) * 100) : 0;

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

      {/* Top Scope Bar */}
      <div className={`p-3.5 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${cardBg}`}>
        <div className="flex items-center gap-2.5">
          <FilterPopover
            icon={Building2}
            label="Projects"
            value={projectFilter}
            options={projectOptions}
            onChange={setProjectFilter}
            isDark={isDark}
            accent="blue"
          />
          {projectFilter !== "ALL" && (
            <button
              type="button"
              onClick={() => setProjectFilter("ALL")}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#ff5c00]/15 text-[#ff5c00] hover:bg-[#ff5c00]/25 text-xs font-bold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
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

      {/* SECTION 1: PROCUREMENT & SUPPLIERS OVERVIEW (4 KPI CARDS WITH PROGRESS BARS) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Registered Suppliers */}
        <div className={`group relative overflow-hidden p-5 rounded-2xl border transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${cardBg}`}>
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#2563eb] to-indigo-500" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Suppliers</span>
            <div className="p-2.5 rounded-xl bg-[#2563eb]/15 text-[#2563eb] group-hover:scale-110 transition-transform">
              <Building className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-baseline gap-2 mt-2">
            <p className="text-3xl font-black text-slate-900 dark:text-white">{overview.totalSuppliers}</p>
            <span className="text-xs font-bold text-[#2563eb]">{overview.activeSuppliers} Active</span>
          </div>
          <div className={`mt-3 h-1.5 w-full rounded-full overflow-hidden ${isDark ? "bg-slate-800" : "bg-slate-100"}`}>
            <div className="h-full bg-[#2563eb] rounded-full transition-all duration-500" style={{ width: `${activeSupPct}%` }} />
          </div>
        </div>

        {/* Site Deliveries */}
        <div className={`group relative overflow-hidden p-5 rounded-2xl border transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${cardBg}`}>
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#2daebf] to-[#22c55e]" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Deliveries</span>
            <div className="p-2.5 rounded-xl bg-[#2daebf]/15 text-[#2daebf] group-hover:scale-110 transition-transform">
              <Truck className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-baseline gap-2 mt-2">
            <p className="text-3xl font-black text-slate-900 dark:text-white">{overview.totalDeliveries}</p>
            <span className="text-xs font-bold text-[#22c55e]">{overview.deliveredCount} Delivered</span>
            <span className="text-xs font-semibold text-slate-400">· {overview.pendingDeliveries} Open</span>
          </div>
          <div className={`mt-3 h-1.5 w-full rounded-full overflow-hidden ${isDark ? "bg-slate-800" : "bg-slate-100"}`}>
            <div className="h-full bg-[#22c55e] rounded-full transition-all duration-500" style={{ width: `${deliveredPct}%` }} />
          </div>
        </div>

        {/* Delivery Issues */}
        <div className={`group relative overflow-hidden p-5 rounded-2xl border transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${cardBg}`}>
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#ff5c00] to-rose-500" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Delivery Issues</span>
            <div className="p-2.5 rounded-xl bg-[#ff5c00]/15 text-[#ff5c00] group-hover:scale-110 transition-transform relative">
              <AlertTriangle className="w-5 h-5" />
              {overview.deliveryIssuesCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#ff5c00] animate-ping" />
              )}
            </div>
          </div>
          <div className="flex items-baseline gap-2 mt-2">
            <p className="text-3xl font-black text-[#ff5c00]">{overview.deliveryIssuesCount}</p>
            <span className="text-xs font-bold text-slate-400">{overview.overdueCount} Overdue · {overview.discrepancyCount} Dmg</span>
          </div>
          <div className={`mt-3 h-1.5 w-full rounded-full overflow-hidden flex ${isDark ? "bg-slate-800" : "bg-slate-100"}`}>
            {overview.deliveryIssuesCount > 0 && (
              <>
                <div className="bg-[#ff5c00] h-full transition-all duration-500" style={{ width: `${(overview.overdueCount / (overview.overdueCount + overview.discrepancyCount)) * 100}%` }} />
                <div className="bg-rose-500 h-full transition-all duration-500" style={{ width: `${(overview.discrepancyCount / (overview.overdueCount + overview.discrepancyCount)) * 100}%` }} />
              </>
            )}
          </div>
        </div>

        {/* Vendor Payables */}
        <div className={`group relative overflow-hidden p-5 rounded-2xl border transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${cardBg}`}>
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#16a34a] to-[#22c55e]" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Payables</span>
            <div className="p-2.5 rounded-xl bg-[#16a34a]/15 text-[#22c55e] group-hover:scale-110 transition-transform">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
          </div>
          <p className="text-2xl font-black text-[#22c55e] mt-2">ETB {overview.totalInvoiced.toLocaleString()}</p>
          <div className={`mt-3 h-1.5 w-full rounded-full overflow-hidden ${isDark ? "bg-slate-800" : "bg-slate-100"}`}>
            <div className="h-full bg-[#22c55e] rounded-full transition-all duration-500" style={{ width: `${paidPct}%` }} />
          </div>
        </div>
      </div>

      {/* SECTION 2: PROCUREMENT ALERTS */}
      <div className={`rounded-2xl border overflow-hidden ${cardBg}`}>
        <div className="px-5 py-3.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#ff5c00]" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-white">
              Procurement Alerts
            </span>
          </div>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#ff5c00]/15 text-[#ff5c00] border border-[#ff5c00]/30">
            {deliveryAlerts.length} {deliveryAlerts.length === 1 ? "Alert" : "Alerts"}
          </span>
        </div>

        {deliveryAlerts.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">No overdue or discrepant deliveries</div>
        ) : (
          <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 max-h-72 overflow-y-auto">
            {deliveryAlerts.map((d) => (
              <div
                key={d.id}
                className={`p-4 rounded-xl border border-l-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
                  d.hasDiscrepancy
                    ? isDark ? "border-slate-800 border-l-rose-500 bg-rose-500/5" : "border-rose-200 border-l-rose-500 bg-rose-50/40"
                    : isDark ? "border-slate-800 border-l-[#ff5c00] bg-[#ff5c00]/5" : "border-orange-200 border-l-[#ff5c00] bg-orange-50/40"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">{d.materialName}</p>
                    <p className="text-[10px] font-mono text-slate-400">{d.deliveryNumber} · {d.supplierName}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {d.isOverdue && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border bg-orange-500/15 text-[#ff5c00] border-orange-500/30">
                        Overdue
                      </span>
                    )}
                    {d.hasDiscrepancy && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border bg-rose-500/15 text-rose-500 border-rose-500/30">
                        {d.damagedQuantity}d / {d.missingQuantity}m
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-2.5 pt-2 border-t border-slate-200/50 dark:border-slate-800/70 flex items-center justify-between text-[11px] text-slate-400">
                  <span className="truncate font-medium">{d.projectName}</span>
                  <span className="font-mono shrink-0">{new Date(d.expectedDeliveryDate).toLocaleDateString()}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* SECTION 3: SUPPLIERS DIRECTORY & PERFORMANCE */}
      <div className={`rounded-2xl border overflow-hidden ${cardBg}`}>
        <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-[#2563eb]" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-white">
              Suppliers ({filteredSuppliers.length})
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search supplier..."
                value={supSearch}
                onChange={(e) => setSupSearch(e.target.value)}
                className={`pl-9 pr-3 py-1.5 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-[#2563eb]/50 ${
                  isDark ? "bg-slate-900/70 border-slate-700 text-white placeholder-slate-400" : "bg-slate-50 border-slate-200 text-slate-900"
                }`}
              />
            </div>

            {["ALL", "ACTIVE", "INACTIVE"].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setSupStatus(st)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  supStatus === st
                    ? "bg-[#2563eb] text-white shadow-sm shadow-blue-600/25"
                    : isDark ? "bg-slate-900/70 text-slate-400 hover:text-white border border-slate-700/80" : "bg-slate-50 text-slate-600 border border-slate-200"
                }`}
              >
                {st === "ALL" ? "All" : st === "ACTIVE" ? "Active" : "Inactive"}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse min-w-[900px]">
            <thead>
              <tr className={`border-b text-[11px] font-bold uppercase tracking-wider ${isDark ? "border-slate-800 bg-slate-900/50 text-slate-400" : "border-slate-100 bg-slate-50 text-slate-500"}`}>
                <th className="py-3 px-4">Supplier</th>
                <th className="py-3 px-4">Contact</th>
                <th className="py-3 px-4">On-Time Rate</th>
                <th className="py-3 px-4">Clean Delivery</th>
                <th className="py-3 px-4">Rentals &amp; Invoiced</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Details</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isDark ? "divide-slate-800/70" : "divide-slate-100"}`}>
              {paginatedSuppliers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-xs text-slate-400">No matching suppliers</td>
                </tr>
              ) : (
                paginatedSuppliers.map((s) => (
                  <tr key={s.id} className={`group transition-colors ${isDark ? "hover:bg-slate-800/45" : "hover:bg-blue-50/40"}`}>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className={`w-9 h-9 rounded-xl border flex items-center justify-center font-black text-xs shrink-0 transition-transform group-hover:scale-105 ${
                          s.isActive ? "bg-[#2563eb]/15 text-[#2563eb] border-[#2563eb]/30" : "bg-slate-500/15 text-slate-400 border-slate-500/30"
                        }`}>
                          {getInitials(s.name)}
                        </div>
                        <div>
                          <p className="font-bold text-slate-900 dark:text-white text-xs sm:text-sm">{s.name}</p>
                          <p className="text-[11px] font-mono text-slate-400">{s.code || "SUP"} · {s.city || "—"}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      <span className="font-semibold text-slate-700 dark:text-slate-200 block">{s.contactPerson || "—"}</span>
                      <span className="text-[11px] text-slate-400">{s.phone || s.email || "—"}</span>
                    </td>
                    <td className="py-3.5 px-4 w-40">
                      {s.onTimeRate !== null ? (
                        <>
                          <div className="flex items-center justify-between text-xs mb-1">
                            <span className="text-slate-400">{s.deliveriesCount} del</span>
                            <span className={`font-black ${s.onTimeRate >= 80 ? "text-[#22c55e]" : "text-[#ff5c00]"}`}>{s.onTimeRate}%</span>
                          </div>
                          <div className={`w-full h-1.5 rounded-full overflow-hidden ${isDark ? "bg-slate-800" : "bg-slate-100"}`}>
                            <div className={`h-full rounded-full ${s.onTimeRate >= 80 ? "bg-[#22c55e]" : "bg-[#ff5c00]"}`} style={{ width: `${s.onTimeRate}%` }} />
                          </div>
                        </>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 w-36">
                      {s.cleanRate !== null ? (
                        <>
                          <div className="flex items-center justify-between text-xs mb-1">
                            <span className="text-slate-400">Clean</span>
                            <span className={`font-black ${s.cleanRate >= 90 ? "text-[#22c55e]" : "text-[#ff5c00]"}`}>{s.cleanRate}%</span>
                          </div>
                          <div className={`w-full h-1.5 rounded-full overflow-hidden ${isDark ? "bg-slate-800" : "bg-slate-100"}`}>
                            <div className={`h-full rounded-full ${s.cleanRate >= 90 ? "bg-[#2daebf]" : "bg-[#ff5c00]"}`} style={{ width: `${s.cleanRate}%` }} />
                          </div>
                        </>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      <span className="font-bold text-slate-900 dark:text-white block">ETB {s.totalInvoicedETB.toLocaleString()}</span>
                      <span className="text-[11px] text-[#2daebf] font-semibold">{s.rentedEquipmentCount} Rented</span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${
                        s.isActive ? "bg-emerald-500/15 text-emerald-500 border-emerald-500/30" : "bg-slate-500/15 text-slate-400 border-slate-500/30"
                      }`}>
                        {s.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setInspectSupplier(s);
                          setSupModalTab("info");
                        }}
                        className={`inline-flex items-center justify-center p-2 rounded-xl border transition-all duration-150 cursor-pointer hover:scale-105 ${
                          isDark
                            ? "border-slate-700 text-slate-200 hover:bg-[#2563eb] hover:border-[#2563eb] hover:text-white hover:shadow-md hover:shadow-blue-600/30"
                            : "border-slate-200 text-slate-700 hover:bg-[#2563eb] hover:border-[#2563eb] hover:text-white hover:shadow-md hover:shadow-blue-600/20"
                        }`}
                        title="View Details"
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

        <PaginationFooter page={safeSupPage} totalPages={supTotalPages} totalItems={filteredSuppliers.length} onPageChange={setSupPage} isDark={isDark} />
      </div>

      {/* SECTION 4: DELIVERIES & GOODS RECEIVING */}
      <div className={`rounded-2xl border overflow-hidden ${cardBg}`}>
        <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Truck className="w-4 h-4 text-[#2daebf]" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-white">
              Deliveries ({filteredDeliveries.length})
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search delivery, tracking..."
                value={delSearch}
                onChange={(e) => setDelSearch(e.target.value)}
                className={`pl-9 pr-3 py-1.5 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-[#2563eb]/50 ${
                  isDark ? "bg-slate-900/70 border-slate-700 text-white placeholder-slate-400" : "bg-slate-50 border-slate-200 text-slate-900"
                }`}
              />
            </div>

            <FilterPopover
              icon={Building}
              label="Supplier"
              value={delSupplierFilter}
              options={deliverySupplierOptions}
              onChange={setDelSupplierFilter}
              isDark={isDark}
              accent="teal"
            />

            {[
              { id: "ALL", label: "All", activeCls: "bg-[#2563eb] text-white" },
              { id: "DELIVERED", label: "Delivered", activeCls: "bg-[#16a34a] text-white" },
              { id: "PENDING", label: "Pending", activeCls: "bg-[#2daebf] text-white" },
              { id: "ISSUES", label: "Issues", activeCls: "bg-[#ff5c00] text-white" },
            ].map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setDelStatusFilter(st.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  delStatusFilter === st.id
                    ? st.activeCls
                    : isDark ? "bg-slate-900/70 text-slate-400 hover:text-white border border-slate-700/80" : "bg-slate-50 text-slate-600 border border-slate-200"
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse min-w-[940px]">
            <thead>
              <tr className={`border-b text-[11px] font-bold uppercase tracking-wider ${isDark ? "border-slate-800 bg-slate-900/50 text-slate-400" : "border-slate-100 bg-slate-50 text-slate-500"}`}>
                <th className="py-3 px-4">Delivery #</th>
                <th className="py-3 px-4">Material &amp; Project</th>
                <th className="py-3 px-4">Supplier &amp; Carrier</th>
                <th className="py-3 px-4">Fulfillment</th>
                <th className="py-3 px-4">Discrepancy</th>
                <th className="py-3 px-4">Dates &amp; Receiver</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isDark ? "divide-slate-800/70" : "divide-slate-100"}`}>
              {paginatedDeliveries.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-xs text-slate-400">No matching deliveries</td>
                </tr>
              ) : (
                paginatedDeliveries.map((d) => {
                  const pct = d.orderedQuantity > 0 ? Math.min(100, Math.round((d.receivedQuantity / d.orderedQuantity) * 100)) : 0;
                  return (
                    <tr key={d.id} className={`transition-colors ${isDark ? "hover:bg-slate-800/45" : "hover:bg-blue-50/40"}`}>
                      <td className="py-3.5 px-4 font-mono font-bold text-xs text-[#2563eb]">{d.deliveryNumber}</td>
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-slate-900 dark:text-white text-xs">{d.materialName}</p>
                        <p className="text-[11px] text-slate-400">{d.projectName}</p>
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        <span className="font-semibold text-slate-700 dark:text-slate-200 block">{d.supplierName}</span>
                        <span className="text-[11px] text-slate-400">{d.carrier || "—"} {d.trackingNumber ? `· ${d.trackingNumber}` : ""}</span>
                      </td>
                      <td className="py-3.5 px-4 w-44">
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-bold text-slate-900 dark:text-white">
                            {d.receivedQuantity.toLocaleString()} / {d.orderedQuantity.toLocaleString()} {d.unit}
                          </span>
                          <span className="text-[11px] font-bold text-[#2daebf]">{pct}%</span>
                        </div>
                        <div className={`w-full h-1.5 rounded-full overflow-hidden ${isDark ? "bg-slate-800" : "bg-slate-100"}`}>
                          <div className="h-full bg-[#2daebf] rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        {d.hasDiscrepancy ? (
                          <span className="px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-500 font-bold text-[11px]">
                            {d.damagedQuantity} dmg · {d.missingQuantity} miss
                          </span>
                        ) : (
                          <span className="text-emerald-500 font-semibold">Clean</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        <span className="text-slate-600 dark:text-slate-300 block">
                          {new Date(d.expectedDeliveryDate).toLocaleDateString()}
                          {d.actualDeliveryDate ? ` → ${new Date(d.actualDeliveryDate).toLocaleDateString()}` : ""}
                        </span>
                        <span className="text-[11px] text-slate-400">{d.receivedByName || "Pending receipt"}</span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${DELIVERY_BADGE[d.deliveryStatus] || DELIVERY_BADGE.PENDING}`}>
                          {d.deliveryStatus.replace(/_/g, " ")}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <PaginationFooter page={safeDelPage} totalPages={delTotalPages} totalItems={filteredDeliveries.length} onPageChange={setDelPage} isDark={isDark} />
      </div>

      {/* SECTION 5: SUPPLIER INVOICES & PAYABLES */}
      <div className={`rounded-2xl border overflow-hidden ${cardBg}`}>
        <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-[#16a34a]" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-white">
              Supplier Invoices ({filteredInvoices.length})
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search invoice..."
                value={invSearch}
                onChange={(e) => setInvSearch(e.target.value)}
                className={`pl-9 pr-3 py-1.5 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-[#2563eb]/50 ${
                  isDark ? "bg-slate-900/70 border-slate-700 text-white placeholder-slate-400" : "bg-slate-50 border-slate-200 text-slate-900"
                }`}
              />
            </div>

            {["ALL", "PAID", "PARTIAL", "PENDING", "OVERDUE"].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setInvStatusFilter(st)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  invStatusFilter === st
                    ? "bg-[#2563eb] text-white shadow-sm shadow-blue-600/25"
                    : isDark ? "bg-slate-900/70 text-slate-400 hover:text-white border border-slate-700/80" : "bg-slate-50 text-slate-600 border border-slate-200"
                }`}
              >
                {st === "ALL" ? "All" : st}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse min-w-[820px]">
            <thead>
              <tr className={`border-b text-[11px] font-bold uppercase tracking-wider ${isDark ? "border-slate-800 bg-slate-900/50 text-slate-400" : "border-slate-100 bg-slate-50 text-slate-500"}`}>
                <th className="py-3 px-4">Invoice #</th>
                <th className="py-3 px-4">Supplier &amp; Project</th>
                <th className="py-3 px-4">Dates</th>
                <th className="py-3 px-4">Total (ETB)</th>
                <th className="py-3 px-4">Payment Progress</th>
                <th className="py-3 px-4">Balance Due</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isDark ? "divide-slate-800/70" : "divide-slate-100"}`}>
              {paginatedInvoices.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center">
                    <div className="flex flex-col items-center gap-2 text-slate-400">
                      <FileSpreadsheet className="w-8 h-8 opacity-30" />
                      <span className="text-xs font-semibold">No supplier invoices recorded yet</span>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedInvoices.map((inv) => {
                  const pPct = inv.totalAmount > 0 ? Math.min(100, Math.round((inv.paidAmount / inv.totalAmount) * 100)) : 0;
                  return (
                    <tr key={inv.id} className={`transition-colors ${isDark ? "hover:bg-slate-800/45" : "hover:bg-blue-50/40"}`}>
                      <td className="py-3.5 px-4 font-mono font-bold text-xs text-[#2563eb]">{inv.invoiceNumber}</td>
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-slate-900 dark:text-white text-xs">{inv.supplierName}</p>
                        <p className="text-[11px] text-slate-400">{inv.projectName}</p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-400">
                        {new Date(inv.invoiceDate).toLocaleDateString()} → {new Date(inv.dueDate).toLocaleDateString()}
                      </td>
                      <td className="py-3.5 px-4 text-xs font-bold text-slate-900 dark:text-white">{inv.totalAmount.toLocaleString()}</td>
                      <td className="py-3.5 px-4 w-40">
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-bold text-[#22c55e]">{inv.paidAmount.toLocaleString()}</span>
                          <span className="text-[11px] text-slate-400">{pPct}%</span>
                        </div>
                        <div className={`w-full h-1.5 rounded-full overflow-hidden ${isDark ? "bg-slate-800" : "bg-slate-100"}`}>
                          <div className="h-full bg-[#22c55e] rounded-full" style={{ width: `${pPct}%` }} />
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs font-bold text-[#ff5c00]">{inv.balanceDue.toLocaleString()}</td>
                      <td className="py-3.5 px-4">
                        <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${INVOICE_BADGE[inv.status] || INVOICE_BADGE.PENDING}`}>
                          {inv.status}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <PaginationFooter page={safeInvPage} totalPages={invTotalPages} totalItems={filteredInvoices.length} onPageChange={setInvPage} isDark={isDark} />
      </div>

      {/* READ-ONLY SUPPLIER DETAIL MODAL */}
      {inspectSupplier && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm animate-in fade-in duration-200">
          <div className={`w-full max-w-2xl rounded-2xl border overflow-hidden flex flex-col max-h-[90vh] shadow-2xl animate-in zoom-in-95 duration-200 ${cardBg}`}>
            <div className="px-6 py-5 border-b border-slate-200/80 dark:border-slate-800 bg-gradient-to-r from-[#2563eb]/10 via-[#2daebf]/5 to-transparent flex items-center justify-between">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-[#2563eb]/15 text-[#2563eb] border border-[#2563eb]/30 flex items-center justify-center font-black text-sm">
                  {getInitials(inspectSupplier.name)}
                </div>
                <div>
                  <h3 className="font-extrabold text-lg text-slate-900 dark:text-white">{inspectSupplier.name}</h3>
                  <p className="text-xs font-mono text-slate-400">{inspectSupplier.code || "SUP"} · {inspectSupplier.city || "—"}</p>
                </div>
              </div>
              <button onClick={() => setInspectSupplier(null)} className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/60 transition-colors cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-6 py-2.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center gap-2">
              {[
                { id: "info", label: "Contact & Terms" },
                { id: "deliveries", label: `Deliveries (${inspectSupplier.deliveries.length})` },
                { id: "rentals", label: `Rentals & Invoices (${inspectSupplier.rentedEquipment.length + inspectSupplier.invoices.length})` },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSupModalTab(t.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    supModalTab === t.id ? "bg-[#2563eb] text-white shadow-sm shadow-blue-600/25" : isDark ? "text-slate-400 hover:text-white" : "text-slate-600"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              {supModalTab === "info" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className={`p-3.5 rounded-xl border ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-100 bg-slate-50"}`}>
                    <span className="text-slate-400 block mb-1">Contact Person</span>
                    <strong className="text-slate-900 dark:text-white">{inspectSupplier.contactPerson || "—"}</strong>
                  </div>
                  <div className={`p-3.5 rounded-xl border ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-100 bg-slate-50"}`}>
                    <span className="text-slate-400 block mb-1">Phone &amp; Email</span>
                    <strong className="text-slate-900 dark:text-white">{inspectSupplier.phone || "—"} · {inspectSupplier.email || "—"}</strong>
                  </div>
                  <div className={`p-3.5 rounded-xl border ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-100 bg-slate-50"}`}>
                    <span className="text-slate-400 block mb-1">TIN &amp; Payment Terms</span>
                    <strong className="text-slate-900 dark:text-white">{inspectSupplier.taxId || "—"} · {inspectSupplier.paymentTerms || "Standard"}</strong>
                  </div>
                  <div className={`p-3.5 rounded-xl border ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-100 bg-slate-50"}`}>
                    <span className="text-slate-400 block mb-1">Performance</span>
                    <strong className="text-[#22c55e]">
                      {inspectSupplier.onTimeRate !== null ? `${inspectSupplier.onTimeRate}% On-Time` : "—"} · {inspectSupplier.cleanRate !== null ? `${inspectSupplier.cleanRate}% Clean` : "—"}
                    </strong>
                  </div>
                </div>
              )}

              {supModalTab === "deliveries" && (
                inspectSupplier.deliveries.length === 0 ? (
                  <p className="text-center text-slate-400 py-8">No deliveries recorded</p>
                ) : (
                  <div className="space-y-2">
                    {inspectSupplier.deliveries.map((d) => (
                      <div key={d.id} className={`p-3 rounded-xl border flex items-center justify-between ${isDark ? "border-slate-800 bg-slate-900/40" : "border-slate-100 bg-slate-50"}`}>
                        <div>
                          <span className="font-mono font-bold text-[#2563eb]">{d.deliveryNumber}</span>
                          <span className="font-bold text-slate-900 dark:text-white ml-2">{d.materialName}</span>
                          <p className="text-[11px] text-slate-400">{d.projectName} · {d.receivedQuantity}/{d.orderedQuantity} {d.unit}</p>
                        </div>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${DELIVERY_BADGE[d.deliveryStatus] || DELIVERY_BADGE.PENDING}`}>
                          {d.deliveryStatus.replace(/_/g, " ")}
                        </span>
                      </div>
                    ))}
                  </div>
                )
              )}

              {supModalTab === "rentals" && (
                <div className="space-y-3">
                  {inspectSupplier.rentedEquipment.map((eq) => (
                    <div key={eq.id} className={`p-3 rounded-xl border flex items-center justify-between ${isDark ? "border-slate-800 bg-slate-900/40" : "border-slate-100 bg-slate-50"}`}>
                      <div>
                        <span className="font-bold text-slate-900 dark:text-white">{eq.name}</span>
                        <p className="text-[11px] text-slate-400">{eq.code} · {eq.project?.projectName || "Yard"} · {eq.agreementRef || "No Ref"}</p>
                      </div>
                      <span className="font-bold text-[#ff5c00]">ETB {Number(eq.rentalRateDailyETB || 0).toLocaleString()}/day</span>
                    </div>
                  ))}
                  {inspectSupplier.invoices.map((inv) => (
                    <div key={inv.id} className={`p-3 rounded-xl border flex items-center justify-between ${isDark ? "border-slate-800 bg-slate-900/40" : "border-slate-100 bg-slate-50"}`}>
                      <div>
                        <span className="font-mono font-bold text-[#2563eb]">{inv.invoiceNumber}</span>
                        <p className="text-[11px] text-slate-400">{inv.projectName}</p>
                      </div>
                      <span className="font-bold text-[#22c55e]">ETB {inv.totalAmount.toLocaleString()} ({inv.status})</span>
                    </div>
                  ))}
                  {inspectSupplier.rentedEquipment.length === 0 && inspectSupplier.invoices.length === 0 && (
                    <p className="text-center text-slate-400 py-8">No rented equipment or invoices linked</p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
