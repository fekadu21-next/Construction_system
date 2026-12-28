import { useState, useEffect, useMemo } from "react";
import {
  Package,
  ShoppingCart,
  Layers,
  Clock,
  Search,
  Eye,
  AlertCircle,
  AlertTriangle,
  XCircle,
  ChevronLeft,
  ChevronRight,
  History,
  FileText,
  CheckCircle2,
  X,
  RefreshCw,
} from "lucide-react";
import { accountantApi } from "../../services/accountant/accountantApi.js";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import AccountantKpiCard from "../../components/accountant/AccountantKpiCard.jsx";

const PAGE_SIZE = 10;

export default function AccountantProcurementCostsPage() {
  const { isDark } = useTheme();

  const [projects, setProjects] = useState([]);
  const [sites, setSites] = useState([]);
  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);

  const [summary, setSummary] = useState({
    totalMaterialCost: 0,
    materialPurchases: 0,
    materialConsumption: 0,
    pendingMaterialCost: 0,
    missingPriceCount: 0,
  });
  const [budgetComparison, setBudgetComparison] = useState({
    allocatedMaterialBudget: 0,
    materialConsumptionCost: 0,
    remainingMaterialBudget: 0,
    budgetUtilization: 0,
  });

  const [allMaterials, setAllMaterials] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [consumptions, setConsumptions] = useState([]);
  const [pendingRecords, setPendingRecords] = useState([]);
  const [gmInventory, setGmInventory] = useState({
    overview: {
      totalRegistered: 0,
      inStock: 0,
      lowStock: 0,
      outOfStock: 0,
      totalSiteAllocations: 0,
      attentionCount: 0,
      pendingRequestsCount: 0,
    },
    siteInventory: [],
    catalogueMaterials: [],
    siteAlerts: [],
    catalogueAlerts: [],
    pendingRequests: [],
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [toast, setToast] = useState("");

  // Tabs & Filters
  const [activeTab, setActiveTab] = useState("site"); // "site" | "catalogue" | "purchases" | "consumption" | "pending"
  const [stockStatusFilter, setStockStatusFilter] = useState("ALL");
  const [projectId, setProjectId] = useState("all");
  const [siteFilter, setSiteFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [supplierFilter, setSupplierFilter] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  // Material Cost History states (Labor Cost style)
  const [historyTimePreset, setHistoryTimePreset] = useState("all");
  const [historyTypeFilter, setHistoryTypeFilter] = useState("all");
  const [historyStatusFilter, setHistoryStatusFilter] = useState("all");
  const [historyPage, setHistoryPage] = useState(1);

  // Read-only Details Drawer & Movement History
  const [detailItem, setDetailItem] = useState(null);
  const [movementHistory, setMovementHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  useEffect(() => {
    setPage(1);
  }, [activeTab, stockStatusFilter, projectId, siteFilter, categoryFilter, supplierFilter, startDate, endDate, search]);

  useEffect(() => {
    setHistoryPage(1);
  }, [projectId, categoryFilter, search, historyTimePreset, historyTypeFilter, historyStatusFilter]);

  useEffect(() => {
    fetchMaterialCostData();
  }, [projectId, siteFilter, categoryFilter, supplierFilter, startDate, endDate, search]);

  const fetchMaterialCostData = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await accountantApi.getProcurementCosts({
        projectId: projectId !== "all" ? projectId : undefined,
        siteFilter,
        categoryFilter,
        supplierFilter,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        search: search.trim() || undefined,
      });
      if (res.success && res.data) {
        const d = res.data;
        setProjects(d.projects || []);
        setSites(d.sites || []);
        setCategories(d.categories || []);
        setSuppliers(d.suppliers || []);
        setSummary(
          d.summary || {
            totalMaterialCost: 0,
            materialPurchases: 0,
            materialConsumption: 0,
            pendingMaterialCost: 0,
            missingPriceCount: 0,
          }
        );
        setBudgetComparison(
          d.budgetComparison || {
            allocatedMaterialBudget: 0,
            materialConsumptionCost: 0,
            remainingMaterialBudget: 0,
            budgetUtilization: 0,
          }
        );
        setAllMaterials(d.allMaterials || []);
        setPurchases(d.purchases || []);
        setConsumptions(d.consumptions || []);
        setPendingRecords(d.pendingRecords || []);
        if (d.gmInventory) {
          setGmInventory(d.gmInventory);
        }
      } else {
        setError(res.error || "Failed to load material costs");
      }
    } catch {
      setError("Failed to load material costs from database");
    } finally {
      setLoading(false);
    }
  };

  const openDetailsDrawer = async (item) => {
    const normalized = {
      ...item,
      materialId: item.materialId || item.id,
      materialName: item.materialName || item.name,
      materialCode: item.materialCode || item.code,
      stockBalance: item.stockBalance ?? item.availableQty ?? item.currentStock,
    };
    setDetailItem(normalized);
    setMovementHistory([]);
    if (!normalized.materialId) return;
    setLoadingHistory(true);
    try {
      const res = await accountantApi.getMaterialMovementHistory(normalized.materialId, {
        projectId: normalized.projectId || (projectId !== "all" ? projectId : undefined),
      });
      if (res.success && Array.isArray(res.data)) {
        setMovementHistory(res.data);
      }
    } finally {
      setLoadingHistory(false);
    }
  };

  const filteredGmSite = useMemo(() => {
    const rows = gmInventory.siteInventory || [];
    if (stockStatusFilter === "ALL") return rows;
    return rows.filter((r) => r.status === stockStatusFilter);
  }, [gmInventory.siteInventory, stockStatusFilter]);

  const filteredGmCatalogue = useMemo(() => {
    const rows = gmInventory.catalogueMaterials || [];
    if (stockStatusFilter === "ALL") return rows;
    return rows.filter((r) => r.status === stockStatusFilter);
  }, [gmInventory.catalogueMaterials, stockStatusFilter]);

  const activeRows = useMemo(() => {
    if (activeTab === "site") return filteredGmSite;
    if (activeTab === "catalogue") return filteredGmCatalogue;
    if (activeTab === "purchases") return purchases;
    if (activeTab === "consumption") return consumptions;
    if (activeTab === "pending") return pendingRecords;
    return allMaterials;
  }, [activeTab, filteredGmSite, filteredGmCatalogue, allMaterials, purchases, consumptions, pendingRecords]);

  const totalPages = Math.max(1, Math.ceil(activeRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = activeRows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  // Combined Material Cost History (Purchases + Consumption + Pending)
  const materialHistoryRows = useMemo(() => {
    const combined = [
      ...(purchases || []).map((p) => ({
        ...p,
        historyId: `pur_${p.id}`,
        historyType: "PURCHASE",
        historyDate: p.purchaseDate || p.date || p.createdAt,
        historyQty: p.receivedQty ?? p.purchasedQty ?? null,
        historyAmount: p.purchaseValue ?? p.amount ?? 0,
        historyStatus: p.status || "DELIVERED",
      })),
      ...(consumptions || []).map((c) => ({
        ...c,
        historyId: `con_${c.id}`,
        historyType: "CONSUMPTION",
        historyDate: c.consumptionDate || c.date || c.createdAt,
        historyQty: c.consumedQty ?? null,
        historyAmount: c.consumptionCost ?? 0,
        historyStatus: "CONFIRMED",
      })),
      ...(pendingRecords || []).map((r) => ({
        ...r,
        historyId: `pen_${r.id}`,
        historyType: "PENDING",
        historyDate: r.date || r.createdAt,
        historyQty: r.quantity ?? null,
        historyAmount: r.amount ?? 0,
        historyStatus: r.status || "PENDING",
      })),
    ];

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfYesterday = new Date(startOfToday);
    startOfYesterday.setDate(startOfYesterday.getDate() - 1);
    const startOfLastWeek = new Date(startOfToday);
    startOfLastWeek.setDate(startOfLastWeek.getDate() - 7);
    const startOfLastMonth = new Date(startOfToday);
    startOfLastMonth.setMonth(startOfLastMonth.getMonth() - 1);

    return combined
      .filter((row) => {
        if (historyTypeFilter !== "all" && row.historyType !== historyTypeFilter) return false;
        if (historyStatusFilter !== "all") {
          const st = String(row.historyStatus || "").toUpperCase();
          if (historyStatusFilter === "PAID_DELIVERED" && !["PAID", "DELIVERED", "APPROVED"].includes(st)) return false;
          if (historyStatusFilter === "CONFIRMED" && st !== "CONFIRMED") return false;
          if (historyStatusFilter === "PENDING" && !["PENDING", "PARTIAL", "DRAFT"].includes(st)) return false;
        }
        if (historyTimePreset !== "all") {
          if (!row.historyDate) return false;
          const dt = new Date(row.historyDate);
          if (Number.isNaN(dt.getTime())) return false;
          if (historyTimePreset === "today" && dt < startOfToday) return false;
          if (historyTimePreset === "yesterday" && (dt < startOfYesterday || dt >= startOfToday)) return false;
          if (historyTimePreset === "last_week" && dt < startOfLastWeek) return false;
          if (historyTimePreset === "last_month" && dt < startOfLastMonth) return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.historyDate || 0) - new Date(a.historyDate || 0));
  }, [purchases, consumptions, pendingRecords, historyTimePreset, historyTypeFilter, historyStatusFilter]);

  const historyTotalPages = Math.max(1, Math.ceil(materialHistoryRows.length / PAGE_SIZE));
  const safeHistoryPage = Math.min(historyPage, historyTotalPages);
  const paginatedHistory = materialHistoryRows.slice(
    (safeHistoryPage - 1) * PAGE_SIZE,
    safeHistoryPage * PAGE_SIZE
  );

  const fmtETB = (v) => `ETB ${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
  const fmtShortDate = (d) => {
    if (!d) return "—";
    const dt = new Date(d);
    return Number.isNaN(dt.getTime()) ? "—" : `${dt.getDate()}/${dt.getMonth() + 1}/${dt.getFullYear()}`;
  };

  const renderPrice = (val, missing) => {
    if (missing) return <span className="text-amber-600 dark:text-amber-400 font-bold">Price Missing</span>;
    if (val === null || val === undefined) return "—";
    return fmtETB(val);
  };

  const budgetUtilClamped = Math.min(100, Math.max(0, Number(budgetComparison.budgetUtilization || 0)));

  return (
    <div className="space-y-5 max-w-[1600px] mx-auto pb-10">
      {toast && (
        <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 text-sm font-bold flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
      {error && (
        <div className="p-4 rounded-xl border border-rose-300 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300 text-sm flex items-center justify-between">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </span>
          <button onClick={fetchMaterialCostData} className="underline font-bold text-xs cursor-pointer">
            Retry
          </button>
        </div>
      )}

      {summary.missingPriceCount > 0 && (
        <div className="p-3.5 rounded-xl border border-amber-300 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:border-amber-700 dark:text-amber-300 text-xs sm:text-sm flex items-center gap-2.5">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            <strong>{summary.missingPriceCount}</strong> material consumption record(s) are missing an applicable
            historical unit price and are flagged as <strong>Price Missing</strong> rather than counted as zero.
          </span>
        </div>
      )}

      {/* 4 Financial Summary Cards */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className={`h-24 rounded-2xl border animate-pulse ${
                isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"
              }`}
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <AccountantKpiCard label="Total Material Cost" value={fmtETB(summary.totalMaterialCost)} icon={Package} tone="blue" isDark={isDark} />
          <AccountantKpiCard label="Material Purchases" value={fmtETB(summary.materialPurchases)} icon={ShoppingCart} tone="indigo" isDark={isDark} />
          <AccountantKpiCard label="Material Consumption" value={fmtETB(summary.materialConsumption)} icon={Layers} tone="emerald" isDark={isDark} />
          <AccountantKpiCard label="Pending Material Cost" value={fmtETB(summary.pendingMaterialCost)} icon={Clock} tone="amber" isDark={isDark} />
        </div>
      )}

      {/* Registered Materials Summary */}
      {!loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <AccountantKpiCard
            label="Registered Materials"
            value={Number(gmInventory.overview?.totalRegistered || 0).toLocaleString()}
            icon={Package}
            tone="blue"
            isDark={isDark}
          />
        </div>
      )}

      {/* Budget Integration Bar */}
      <div
        className={`p-4 sm:p-5 rounded-2xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
          } space-y-3`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Material Budget Comparison</h3>
            <p className="text-xs text-slate-400">
              Allocated Material Budget vs. Verified Material Consumption Cost (excluding purchase commitments)
            </p>
          </div>
          <span className="font-mono text-xs font-extrabold text-slate-700 dark:text-slate-200">
            Utilization: {budgetComparison.budgetUtilization}%
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className={`p-3 rounded-xl border ${isDark ? "bg-[#0a1628] border-slate-800" : "bg-slate-50 border-slate-200/70"}`}>
            <span className="text-slate-400 block">Allocated Material Budget</span>
            <span className="font-mono font-extrabold text-sm text-slate-900 dark:text-white">
              {fmtETB(budgetComparison.allocatedMaterialBudget)}
            </span>
          </div>
          <div className={`p-3 rounded-xl border ${isDark ? "bg-[#0a1628] border-slate-800" : "bg-slate-50 border-slate-200/70"}`}>
            <span className="text-slate-400 block">Material Consumption Cost</span>
            <span className="font-mono font-extrabold text-sm text-rose-600 dark:text-rose-400">
              {fmtETB(budgetComparison.materialConsumptionCost)}
            </span>
          </div>
          <div className={`p-3 rounded-xl border ${isDark ? "bg-[#0a1628] border-slate-800" : "bg-slate-50 border-slate-200/70"}`}>
            <span className="text-slate-400 block">Remaining Material Budget</span>
            <span
              className={`font-mono font-extrabold text-sm ${budgetComparison.remainingMaterialBudget < 0
                ? "text-rose-600 dark:text-rose-400"
                : "text-emerald-600 dark:text-emerald-400"
                }`}
            >
              {fmtETB(budgetComparison.remainingMaterialBudget)}
            </span>
          </div>
        </div>

        <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${budgetComparison.budgetUtilization > 100
              ? "bg-rose-500"
              : budgetComparison.budgetUtilization >= 85
                ? "bg-amber-500"
                : "bg-blue-600"
              }`}
            style={{ width: `${budgetUtilClamped}%` }}
          />
        </div>
      </div>

      {/* Material Cost Management Card */}
      <div
        className={`p-5 rounded-2xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
          } space-y-4`}
      >
        <div className="flex flex-col gap-3 border-b border-slate-100 dark:border-slate-800 pb-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Package className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              <div>
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">Material Cost Management</h2>
                <p className="text-xs text-slate-400">
                  Integrated stock balances, purchases, consumption costs, and pending material records
                </p>
              </div>
            </div>
          </div>

          {/* Section Tabs with Counts */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0a1628] w-fit">
              {[
                { id: "site", label: "By Project & Site", count: filteredGmSite.length },
                { id: "catalogue", label: "Warehouse Catalogue", count: filteredGmCatalogue.length },
                { id: "purchases", label: "Purchases", count: purchases.length },
                { id: "consumption", label: "Consumption", count: consumptions.length },
                { id: "pending", label: "Pending Financial Records", count: pendingRecords.length },
              ].map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                      active
                        ? "bg-[#2563eb] text-white shadow-sm"
                        : isDark
                        ? "text-slate-400 hover:text-white"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                        active ? "bg-blue-700/80 text-white" : isDark ? "bg-slate-800 text-slate-300" : "bg-white text-slate-600"
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[200px] flex-1 max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search material, code, supplier..."
              className={`w-full pl-9 pr-3 py-1.5 rounded-xl border text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 ${isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-slate-50 border-slate-200 text-slate-800"
                }`}
            />
          </div>

          <select
            value={projects.length === 1 ? projects[0].id : projectId}
            onChange={(e) => setProjectId(e.target.value)}
            aria-label="Filter by project"
            className={`px-3 py-1.5 rounded-xl border text-sm font-semibold ${isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"
              }`}
          >
            {projects.length > 1 && <option value="all">All Assigned Projects</option>}
            {projects.length === 0 && <option value="all">No Assigned Project</option>}
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.projectName}
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by material category"
            className={`px-3 py-1.5 rounded-xl border text-sm font-semibold ${
              isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"
            }`}
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        {/* Table */}
        <div className={`overflow-x-auto custom-scrollbar rounded-xl border ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <table className="w-full text-left text-xs sm:text-sm border-collapse">
            <thead className={isDark ? "bg-[#0e1d35]" : "bg-slate-50"}>
              {activeTab === "site" && (
                <tr className={`border-b text-[11px] font-bold uppercase tracking-wider whitespace-nowrap ${isDark ? "border-slate-800 text-slate-300" : "border-slate-200 text-slate-600"}`}>
                  <th className="py-2.5 px-3">Material</th>
                  <th className="py-2.5 px-3">Code</th>
                  <th className="py-2.5 px-3">Project / Site</th>
                  <th className="py-2.5 px-3">Site Engineer</th>
                  <th className="py-2.5 px-3 text-right">Delivered / Used</th>
                  <th className="py-2.5 px-3 text-right">Available / Reorder</th>
                  <th className="py-2.5 px-3 text-right">Unit Price</th>
                  <th className="py-2.5 px-3 text-right">Purchase Value</th>
                  <th className="py-2.5 px-3 text-right">Consumption Cost</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                  <th className="py-2.5 px-3 text-center">History</th>
                </tr>
              )}
              {activeTab === "catalogue" && (
                <tr className={`border-b text-[11px] font-bold uppercase tracking-wider whitespace-nowrap ${isDark ? "border-slate-800 text-slate-300" : "border-slate-200 text-slate-600"}`}>
                  <th className="py-2.5 px-3">Code</th>
                  <th className="py-2.5 px-3">Material</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3 text-right">Current Stock</th>
                  <th className="py-2.5 px-3 text-right">Reorder Level</th>
                  <th className="py-2.5 px-3 text-center">Unit</th>
                  <th className="py-2.5 px-3 text-right">Unit Price</th>
                  <th className="py-2.5 px-3 text-right">Stock Value</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                  <th className="py-2.5 px-3 text-center">History</th>
                </tr>
              )}
              {activeTab === "purchases" && (
                <tr className={`border-b text-[11px] font-bold uppercase tracking-wider whitespace-nowrap ${isDark ? "border-slate-800 text-slate-300" : "border-slate-200 text-slate-600"}`}>
                  <th className="py-2.5 px-3">Reference</th>
                  <th className="py-2.5 px-3">Material / Item</th>
                  <th className="py-2.5 px-3">Project / Site</th>
                  <th className="py-2.5 px-3">Supplier</th>
                  <th className="py-2.5 px-3 text-right">Qty</th>
                  <th className="py-2.5 px-3 text-center">Unit</th>
                  <th className="py-2.5 px-3 text-right">Unit Price</th>
                  <th className="py-2.5 px-3 text-right">Purchase Value</th>
                  <th className="py-2.5 px-3 text-center">Date</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                  <th className="py-2.5 px-3 text-center">Details</th>
                </tr>
              )}
              {activeTab === "consumption" && (
                <tr className={`border-b text-[11px] font-bold uppercase tracking-wider whitespace-nowrap ${isDark ? "border-slate-800 text-slate-300" : "border-slate-200 text-slate-600"}`}>
                  <th className="py-2.5 px-3">Material</th>
                  <th className="py-2.5 px-3">Material Code</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3">Project / Site</th>
                  <th className="py-2.5 px-3 text-right">Consumed Qty</th>
                  <th className="py-2.5 px-3 text-center">Unit</th>
                  <th className="py-2.5 px-3 text-right">Unit Price</th>
                  <th className="py-2.5 px-3 text-right">Consumption Cost</th>
                  <th className="py-2.5 px-3 text-center">Date</th>
                  <th className="py-2.5 px-3 text-center">Details</th>
                </tr>
              )}
              {activeTab === "pending" && (
                <tr className={`border-b text-[11px] font-bold uppercase tracking-wider whitespace-nowrap ${isDark ? "border-slate-800 text-slate-300" : "border-slate-200 text-slate-600"}`}>
                  <th className="py-2.5 px-3">Reference</th>
                  <th className="py-2.5 px-3">Description / Material</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3">Project / Site</th>
                  <th className="py-2.5 px-3">Supplier</th>
                  <th className="py-2.5 px-3 text-right">Amount</th>
                  <th className="py-2.5 px-3 text-center">Date</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                  <th className="py-2.5 px-3 text-center">Details</th>
                </tr>
              )}
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {loading ? (
                <tr>
                  <td colSpan="12" className="py-10 text-center text-sm text-slate-400 animate-pulse">
                    Loading material cost records...
                  </td>
                </tr>
              ) : paginated.length === 0 ? (
                <tr>
                  <td colSpan="12" className="py-10 text-center text-sm text-slate-500">
                    No material cost records match the selected filters.
                  </td>
                </tr>
              ) : (
                paginated.map((r) => (
                  <tr key={r.id} className="whitespace-nowrap hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    {activeTab === "site" && (
                      <>
                        <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white max-w-[180px]">
                          <span className="block truncate" title={`${r.name} · ${r.categoryName}`}>{r.name}</span>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-xs text-blue-600 dark:text-cyan-400">{r.code}</td>
                        <td className="py-2.5 px-3 text-slate-700 dark:text-slate-200 max-w-[180px]">
                          <span className="block truncate" title={`${r.projectName} · ${r.siteName}`}>{r.projectName}</span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 max-w-[140px]">
                          <span className="block truncate" title={r.siteEngineerName}>{r.siteEngineerName || "Unassigned"}</span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs">
                          <span className="text-emerald-600 dark:text-emerald-400">+{Number(r.deliveredQty || 0).toLocaleString()}</span>
                          {" / "}
                          <span className="text-rose-600 dark:text-rose-400">-{Number(r.consumedQty || 0).toLocaleString()}</span>
                          {` ${r.unit || ""}`}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs">
                          <span className="font-bold text-slate-900 dark:text-white">{Number(r.availableQty || 0).toLocaleString()}</span>
                          <span className="text-slate-400"> / Min {Number(r.reorderLevel || 0).toLocaleString()}</span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs">{renderPrice(r.unitPrice, false)}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold">{r.purchaseValue !== null ? fmtETB(r.purchaseValue) : "—"}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-rose-600 dark:text-rose-400">
                          {r.consumptionCost !== null ? fmtETB(r.consumptionCost) : "—"}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                              r.status === "IN_STOCK"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/30"
                                : r.status === "LOW_STOCK"
                                ? "bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-500/15 dark:text-orange-400 dark:border-orange-500/30"
                                : "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-400 dark:border-rose-500/30"
                            }`}
                          >
                            {r.status === "IN_STOCK" ? "In Stock" : r.status === "LOW_STOCK" ? "Low Stock" : "Out of Stock"}
                          </span>
                        </td>
                      </>
                    )}

                    {activeTab === "catalogue" && (
                      <>
                        <td className="py-2.5 px-3 font-mono text-xs text-blue-600 dark:text-cyan-400">{r.code}</td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white max-w-[200px]">
                          <span className="block truncate" title={r.name}>{r.name}</span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">{r.categoryName}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold">{Number(r.currentStock || 0).toLocaleString()}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-500">{Number(r.reorderLevel || 0).toLocaleString()}</td>
                        <td className="py-2.5 px-3 text-center text-xs text-slate-500">{r.unit}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs">{renderPrice(r.unitPrice, false)}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold">{r.stockValue !== null ? fmtETB(r.stockValue) : "—"}</td>
                        <td className="py-2.5 px-3 text-center">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                              r.status === "IN_STOCK"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/30"
                                : r.status === "LOW_STOCK"
                                ? "bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-500/15 dark:text-orange-400 dark:border-orange-500/30"
                                : "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-400 dark:border-rose-500/30"
                            }`}
                          >
                            {r.status === "IN_STOCK" ? "In Stock" : r.status === "LOW_STOCK" ? "Low Stock" : "Out of Stock"}
                          </span>
                        </td>
                      </>
                    )}

                    {activeTab === "purchases" && (
                      <>
                        <td className="py-2.5 px-3 font-mono font-bold text-blue-600 dark:text-cyan-400">{r.reference}</td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white max-w-[180px]">
                          <span className="block truncate" title={r.materialName}>{r.materialName}</span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-700 dark:text-slate-200 max-w-[160px]">
                          <span className="block truncate" title={`${r.projectName} — ${r.siteName}`}>{r.projectName}</span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 max-w-[140px]">
                          <span className="block truncate" title={r.supplier}>{r.supplier}</span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">{Number(r.receivedQty || r.purchasedQty || 0).toLocaleString()}</td>
                        <td className="py-2.5 px-3 text-center text-xs text-slate-500">{r.unit}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs">{renderPrice(r.unitPrice, r.priceMissing)}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold">{r.purchaseValue !== null ? fmtETB(r.purchaseValue) : "—"}</td>
                        <td className="py-2.5 px-3 text-center font-mono text-xs">{fmtShortDate(r.purchaseDate)}</td>
                        <td className="py-2.5 px-3 text-center">
                          <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold border bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-400">
                            {r.status}
                          </span>
                        </td>
                      </>
                    )}

                    {activeTab === "consumption" && (
                      <>
                        <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white max-w-[180px]">
                          <span className="block truncate" title={r.materialName}>{r.materialName}</span>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-xs text-blue-600 dark:text-cyan-400">{r.materialCode}</td>
                        <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">{r.categoryName}</td>
                        <td className="py-2.5 px-3 text-slate-700 dark:text-slate-200 max-w-[170px]">
                          <span className="block truncate" title={`${r.projectName} — ${r.siteName}`}>{r.projectName}</span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">{Number(r.consumedQty || 0).toLocaleString()}</td>
                        <td className="py-2.5 px-3 text-center text-xs text-slate-500">{r.unit}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs">{renderPrice(r.unitPrice, r.priceMissing)}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-rose-600 dark:text-rose-400">
                          {r.consumptionCost !== null ? fmtETB(r.consumptionCost) : "—"}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono text-xs">{fmtShortDate(r.consumptionDate)}</td>
                      </>
                    )}

                    {activeTab === "pending" && (
                      <>
                        <td className="py-2.5 px-3 font-mono font-bold text-blue-600 dark:text-cyan-400">{r.reference}</td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white max-w-[200px]">
                          <span className="block truncate" title={r.materialName}>{r.materialName}</span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">{r.categoryName}</td>
                        <td className="py-2.5 px-3 text-slate-700 dark:text-slate-200 max-w-[160px]">
                          <span className="block truncate" title={r.projectName}>{r.projectName}</span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">{r.supplier}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-amber-600 dark:text-amber-400">{fmtETB(r.amount)}</td>
                        <td className="py-2.5 px-3 text-center font-mono text-xs">{fmtShortDate(r.date)}</td>
                        <td className="py-2.5 px-3 text-center">
                          <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold border bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-400">
                            {r.status}
                          </span>
                        </td>
                      </>
                    )}

                    <td className="py-2.5 px-3 text-center">
                      <button
                        type="button"
                        onClick={() => openDetailsDrawer(r)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 cursor-pointer"
                        title="View Material Details & Movement History"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm text-slate-500 dark:text-slate-400">
          <span>
            {activeRows.length === 0
              ? "Showing 0 of 0 records"
              : `Showing ${(safePage - 1) * PAGE_SIZE + 1}–${Math.min(safePage * PAGE_SIZE, activeRows.length)} of ${activeRows.length} records`}
          </span>
          <div className="flex items-center gap-2">
            <span className="font-medium mr-1">
              Page {safePage} of {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" /> Previous
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
            >
              Next <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Material Cost History (Labor Cost Style) */}
      <div
        className={`w-full p-5 rounded-2xl border ${
          isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
        } space-y-4`}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3.5">
          <div className="flex items-center gap-2.5">
            <History className="h-5 w-5 text-purple-600 dark:text-purple-400 shrink-0" />
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
              Material Cost History
            </h2>
            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
              {materialHistoryRows.length}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={fetchMaterialCostData}
              disabled={loading}
              className={`px-3 py-1.5 rounded-xl border text-sm font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                isDark
                  ? "border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin text-purple-500" : "text-slate-400"}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* History Filter Toolbar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div
            className={`p-0.5 rounded-lg border flex items-center gap-0.5 flex-wrap w-fit ${
              isDark ? "bg-[#0a1628] border-slate-800" : "bg-slate-50 border-slate-200"
            }`}
          >
            {[
              { id: "all", label: "All" },
              { id: "today", label: "Today" },
              { id: "yesterday", label: "Yesterday" },
              { id: "last_week", label: "Last Week" },
              { id: "last_month", label: "Last Month" },
            ].map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setHistoryTimePreset(btn.id)}
                className={`px-3 py-1 rounded-md text-sm font-bold transition-all cursor-pointer ${
                  historyTimePreset === btn.id
                    ? "bg-purple-600 text-white shadow-xs"
                    : isDark
                    ? "text-slate-400 hover:text-white hover:bg-slate-800/60"
                    : "text-slate-600 hover:text-slate-900 hover:bg-white"
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={historyTypeFilter}
              onChange={(e) => setHistoryTypeFilter(e.target.value)}
              className={`px-3 py-1.5 rounded-lg border text-sm font-bold focus:outline-none focus:ring-1 focus:ring-purple-500 ${
                isDark ? "bg-slate-800 border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"
              }`}
            >
              <option value="all">All Record Types</option>
              <option value="PURCHASE">Purchases</option>
              <option value="CONSUMPTION">Consumption</option>
              <option value="PENDING">Pending</option>
            </select>

            <select
              value={historyStatusFilter}
              onChange={(e) => setHistoryStatusFilter(e.target.value)}
              className={`px-3 py-1.5 rounded-lg border text-sm font-bold focus:outline-none focus:ring-1 focus:ring-purple-500 ${
                isDark ? "bg-slate-800 border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"
              }`}
            >
              <option value="all">All Status</option>
              <option value="PAID_DELIVERED">Paid / Delivered</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="PENDING">Pending</option>
            </select>
          </div>
        </div>

        {/* History Table */}
        <div className={`overflow-x-auto rounded-xl border ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <table className="w-full text-left text-sm border-collapse">
            <thead className={isDark ? "bg-[#0e1d35]" : "bg-slate-50"}>
              <tr
                className={`border-b text-xs font-bold uppercase tracking-wider whitespace-nowrap ${
                  isDark ? "border-slate-800 text-slate-300" : "border-slate-200 text-slate-600"
                }`}
              >
                <th className="py-2.5 px-3">Reference</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3">Material</th>
                <th className="py-2.5 px-3">Project / Site</th>
                <th className="py-2.5 px-3 text-right">Qty</th>
                <th className="py-2.5 px-3 text-center">Unit</th>
                <th className="py-2.5 px-3 text-right">Unit Price</th>
                <th className="py-2.5 px-3 text-right">Amount</th>
                <th className="py-2.5 px-3 text-center">Date</th>
                <th className="py-2.5 px-3 text-center">Status</th>
                <th className="py-2.5 px-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {loading ? (
                <tr>
                  <td colSpan="11" className="py-10 text-center text-sm text-slate-400 animate-pulse">
                    Loading material cost history...
                  </td>
                </tr>
              ) : paginatedHistory.length === 0 ? (
                <tr>
                  <td colSpan="11" className="py-10 text-center text-sm text-slate-500 dark:text-slate-400 font-semibold">
                    No material cost history records found.
                  </td>
                </tr>
              ) : (
                paginatedHistory.map((h) => {
                  const st = String(h.historyStatus || "").toUpperCase();
                  const isSuccess = ["PAID", "DELIVERED", "APPROVED", "CONFIRMED"].includes(st);
                  const statusClasses = isSuccess
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/30"
                    : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-400 dark:border-amber-500/30";

                  return (
                    <tr
                      key={h.historyId}
                      className="whitespace-nowrap hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-2.5 px-3 font-mono font-bold text-blue-600 dark:text-cyan-400">
                        {h.reference || h.materialCode || "—"}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-bold ${
                            h.historyType === "PURCHASE"
                              ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                              : h.historyType === "CONSUMPTION"
                              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                              : "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                          }`}
                        >
                          {h.historyType}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white max-w-[180px]">
                        <span className="block truncate" title={h.materialName}>{h.materialName || "—"}</span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 dark:text-slate-200 max-w-[160px]">
                        <span className="block truncate" title={h.projectName}>{h.projectName || "—"}</span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {h.historyQty !== null && h.historyQty !== undefined
                          ? Number(h.historyQty).toLocaleString()
                          : "—"}
                      </td>
                      <td className="py-2.5 px-3 text-center text-xs text-slate-500">{h.unit || "—"}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs">
                        {renderPrice(h.unitPrice, h.priceMissing)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold">
                        {h.historyAmount !== null && h.historyAmount !== undefined ? fmtETB(h.historyAmount) : "—"}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono text-xs">{fmtShortDate(h.historyDate)}</td>
                      <td className="py-2.5 px-3 text-center">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${statusClasses}`}>
                          {h.historyStatus}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => openDetailsDrawer(h)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 cursor-pointer"
                          title="View Details"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* History Pagination */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm text-slate-500 dark:text-slate-400">
          <span>
            {materialHistoryRows.length === 0
              ? "Showing 0 of 0 records"
              : `Showing ${(safeHistoryPage - 1) * PAGE_SIZE + 1}–${Math.min(
                  safeHistoryPage * PAGE_SIZE,
                  materialHistoryRows.length
                )} of ${materialHistoryRows.length} records`}
          </span>
          <div className="flex items-center gap-2">
            <span className="font-medium mr-1">
              Page {safeHistoryPage} of {historyTotalPages}
            </span>
            <button
              type="button"
              disabled={safeHistoryPage <= 1}
              onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" /> Previous
            </button>
            <button
              type="button"
              disabled={safeHistoryPage >= historyTotalPages}
              onClick={() => setHistoryPage((p) => Math.min(historyTotalPages, p + 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
            >
              Next <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Read-Only Material Cost & Movement History Drawer */}
      {detailItem && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs"
          onClick={() => setDetailItem(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-2xl h-full border-l shadow-2xl flex flex-col ${isDark ? "bg-[#0d1c33] border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"
              }`}
          >
            <div className="flex items-start justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 shrink-0">
              <div>
                <h3 className="text-lg font-extrabold">{detailItem.materialName}</h3>
                <p className="text-xs text-slate-400">
                  {detailItem.materialCode || detailItem.reference} • {detailItem.projectName} ({detailItem.siteName})
                </p>
              </div>
              <button
                onClick={() => setDetailItem(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6 text-sm custom-scrollbar">
              {/* Financial Summary */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div className={`p-3 rounded-xl border ${isDark ? "bg-[#0a1628] border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                  <span className="text-slate-400 block">Category</span>
                  <span className="font-bold">{detailItem.categoryName}</span>
                </div>
                <div className={`p-3 rounded-xl border ${isDark ? "bg-[#0a1628] border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                  <span className="text-slate-400 block">Applicable Unit Price</span>
                  <span className="font-mono font-bold">{renderPrice(detailItem.unitPrice, detailItem.priceMissing)}</span>
                </div>
                {detailItem.stockBalance !== undefined && (
                  <div className={`p-3 rounded-xl border ${isDark ? "bg-[#0a1628] border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                    <span className="text-slate-400 block">Current Stock Balance</span>
                    <span className="font-mono font-bold text-emerald-500">
                      {detailItem.stockBalance} {detailItem.unit}
                    </span>
                  </div>
                )}
                {detailItem.purchaseValue !== undefined && (
                  <div className={`p-3 rounded-xl border ${isDark ? "bg-[#0a1628] border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                    <span className="text-slate-400 block">Purchase Value</span>
                    <span className="font-mono font-bold">{fmtETB(detailItem.purchaseValue)}</span>
                  </div>
                )}
                {detailItem.consumptionCost !== undefined && (
                  <div className={`p-3 rounded-xl border ${isDark ? "bg-[#0a1628] border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                    <span className="text-slate-400 block">Consumption Cost</span>
                    <span className="font-mono font-bold text-rose-500">{fmtETB(detailItem.consumptionCost)}</span>
                  </div>
                )}
                {detailItem.amount !== undefined && (
                  <div className={`p-3 rounded-xl border ${isDark ? "bg-[#0a1628] border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                    <span className="text-slate-400 block">Pending Amount</span>
                    <span className="font-mono font-bold text-amber-500">{fmtETB(detailItem.amount)}</span>
                  </div>
                )}
              </div>

              {/* Read-Only Material Movement History (Reusing procurementService.getStockHistory) */}
              {detailItem.materialId && (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                    <History className="h-4 w-4 text-blue-500" />
                    Material Movement History ({movementHistory.length})
                  </div>
                  <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className={isDark ? "bg-[#0e1d35]" : "bg-slate-50"}>
                        <tr className="border-b border-slate-200 dark:border-slate-800 font-bold uppercase">
                          <th className="py-2 px-3">Date</th>
                          <th className="py-2 px-3">Type</th>
                          <th className="py-2 px-3">Reference</th>
                          <th className="py-2 px-3">Project / Site</th>
                          <th className="py-2 px-3 text-right">Qty</th>
                          <th className="py-2 px-3 text-right">Unit Price</th>
                          <th className="py-2 px-3 text-right">Value</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {loadingHistory ? (
                          <tr>
                            <td colSpan="7" className="py-6 text-center text-slate-400">
                              Loading movement history...
                            </td>
                          </tr>
                        ) : movementHistory.length === 0 ? (
                          <tr>
                            <td colSpan="7" className="py-6 text-center text-slate-400">
                              No movement history found for this material.
                            </td>
                          </tr>
                        ) : (
                          movementHistory.map((m) => (
                            <tr key={m.id} className="whitespace-nowrap">
                              <td className="py-2 px-3 font-mono">{fmtShortDate(m.transactionDate)}</td>
                              <td className="py-2 px-3 font-bold">{m.type.replace(/_/g, " ")}</td>
                              <td className="py-2 px-3 font-mono text-blue-600 dark:text-cyan-400">{m.reference}</td>
                              <td className="py-2 px-3 max-w-[150px] truncate" title={`${m.projectName} — ${m.siteName}`}>
                                {m.projectName}
                              </td>
                              <td className="py-2 px-3 text-right font-mono">
                                {Number(m.quantity || 0).toLocaleString()} {m.unit}
                              </td>
                              <td className="py-2 px-3 text-right font-mono">
                                {m.unitPrice !== null && m.unitPrice !== undefined ? fmtETB(m.unitPrice) : "—"}
                              </td>
                              <td className="py-2 px-3 text-right font-mono font-semibold">
                                {m.financialValue !== null && m.financialValue !== undefined ? fmtETB(m.financialValue) : "—"}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
            {Array.isArray(detailItem.poLines) && detailItem.poLines.length > 0 && (
              <div className={`rounded-xl border p-3 space-y-2 ${isDark ? "border-slate-800 bg-[#0a1628]" : "border-slate-200 bg-slate-50"}`}>
                <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <span>PO Line Items</span>
                  {detailItem.linkedRequest && <span>Req: {detailItem.linkedRequest}</span>}
                </div>
                <div className="space-y-1.5 max-h-44 overflow-y-auto text-xs">
                  {detailItem.poLines.map((ln) => (
                    <div key={ln.id} className="flex items-center justify-between gap-2 py-1 border-b last:border-b-0 border-slate-200/70 dark:border-slate-800">
                      <span className="font-semibold truncate">{ln.itemName}</span>
                      <span className="font-mono whitespace-nowrap text-slate-600 dark:text-slate-300">
                        {ln.quantity} {ln.unit} × {fmtETB(ln.unitRateETB)} = <strong>{fmtETB(ln.lineTotalETB)}</strong>
                      </span>
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-200 dark:border-slate-800">
                  <span className="text-slate-500 font-semibold">Total PO Amount</span>
                  <span className="font-mono font-bold text-blue-600 dark:text-cyan-400">{fmtETB(detailItem.totalAmount)}</span>
                </div>
              </div>
            )}
            <div className="flex justify-end pt-3 border-t border-slate-100 dark:border-slate-800">
              <button onClick={() => setDetailItem(null)} className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-bold cursor-pointer">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
