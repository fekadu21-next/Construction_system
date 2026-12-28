import { useState, useEffect, useMemo } from "react";
import {
  Wrench,
  Truck,
  Fuel,
  CreditCard,
  Clock,
  Layers,
  Calculator,
  Search,
  Eye,
  AlertCircle,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  CheckCircle2,
  X,
} from "lucide-react";
import { accountantApi } from "../../services/accountant/accountantApi.js";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import AccountantKpiCard from "../../components/accountant/AccountantKpiCard.jsx";

const PAGE_SIZE = 10;

const OTHER_CATEGORY_OPTIONS = [
  { value: "FUEL", label: "Fuel" },
  { value: "TRANSPORTATION", label: "Transportation" },
  { value: "EQUIPMENT_TRANSPORTATION", label: "Equipment Transportation" },
  { value: "MAINTENANCE", label: "Maintenance" },
  { value: "REPAIRS", label: "Repairs" },
  { value: "COMMUNICATION", label: "Communication" },
  { value: "ACCOMMODATION", label: "Accommodation" },
  { value: "UTILITIES", label: "Utilities" },
  { value: "INSURANCE", label: "Insurance" },
  { value: "SITE_SECURITY", label: "Site Security" },
  { value: "OVERHEAD", label: "Overhead" },
  { value: "SUBCONTRACTOR", label: "Subcontractor" },
  { value: "OTHER", label: "Other Operational" },
];

export default function AccountantEquipmentOtherCostsPage() {
  const { isDark } = useTheme();

  const [projects, setProjects] = useState([]);
  const [equipmentList, setEquipmentList] = useState([]);
  const [equipmentOrders, setEquipmentOrders] = useState([]);
  const [records, setRecords] = useState([]);
  const [summary, setSummary] = useState({
    totalEquipmentCosts: 0,
    rentalCosts: 0,
    maintenanceCosts: 0,
    otherExpenses: 0,
    poEquipmentCommitments: 0,
    activeDailyBurn: 0,
  });
  const [equipmentRecords, setEquipmentRecords] = useState([]);
  const [pendingEquipmentExpenses, setPendingEquipmentExpenses] = useState([]);

  const [otherSummary, setOtherSummary] = useState({
    totalOtherCosts: 0,
    fuelExpenses: 0,
    transportationExpenses: 0,
    maintenanceExpenses: 0,
    otherOperationalExpenses: 0,
    pendingOtherCosts: 0,
  });
  const [otherRecords, setOtherRecords] = useState([]);
  const [totalCombined, setTotalCombined] = useState(0);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [toast, setToast] = useState("");

  // Shared Scope & Date Filters
  const [projectId, setProjectId] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Part A: Equipment Filters & Tabs
  const [eqTab, setEqTab] = useState("all"); // "all" | "RENTED" | "COMPANY_OWNED" | "PENDING"
  const [siteFilter, setSiteFilter] = useState("all");
  const [eqCatFilter, setEqCatFilter] = useState("all");
  const [eqFinStatus, setEqFinStatus] = useState("all");
  const [eqSearch, setEqSearch] = useState("");
  const [eqPage, setEqPage] = useState(1);

  // Part B: Other Costs Filters
  const [otherCatFilter, setOtherCatFilter] = useState("all");
  const [otherVerifFilter, setOtherVerifFilter] = useState("all");
  const [otherPayFilter, setOtherPayFilter] = useState("all");
  const [otherSearch, setOtherSearch] = useState("");
  const [otherPage, setOtherPage] = useState(1);

  // Drawers
  const [equipDrawer, setEquipDrawer] = useState(null);
  const [equipDrawerTab, setEquipDrawerTab] = useState("specs"); // "specs" | "usage" | "maintenance"
  const [otherDrawer, setOtherDrawer] = useState(null);

  useEffect(() => {
    setEqPage(1);
  }, [eqTab, projectId, siteFilter, eqCatFilter, eqFinStatus, eqSearch, startDate, endDate]);

  useEffect(() => {
    setOtherPage(1);
  }, [projectId, otherCatFilter, otherVerifFilter, otherPayFilter, otherSearch, startDate, endDate]);

  useEffect(() => {
    fetchEquipmentAndOther();
  }, [projectId, startDate, endDate]);

  const fetchEquipmentAndOther = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await accountantApi.getEquipmentOtherCosts({
        projectId: projectId !== "all" ? projectId : undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      if (res.success && res.data) {
        setRecords(res.data.records || []);
        setSummary(res.data.summary || {});
        setEquipmentList(res.data.equipmentList || []);
        setEquipmentOrders(res.data.equipmentOrders || []);
      } else {
        setError(res.error || "Failed to load equipment and other costs");
      }
    } catch {
      setError("Failed to load equipment and other costs");
    } finally {
      setLoading(false);
    }
  };

  // Filtered Equipment Lists (client-side for instant tab/filter switching)
  const rentedList = useMemo(() => equipmentRecords.filter((e) => e.ownership === "RENTED"), [equipmentRecords]);
  const ownedList = useMemo(() => equipmentRecords.filter((e) => e.ownership === "COMPANY_OWNED"), [equipmentRecords]);
  const pendingEqList = useMemo(
    () => equipmentRecords.filter((e) => e.financialStatus === "PENDING" || e.pendingAmount > 0),
    [equipmentRecords]
  );

  const filteredEquipment = useMemo(() => {
    let list =
      eqTab === "RENTED"
        ? rentedList
        : eqTab === "COMPANY_OWNED"
        ? ownedList
        : eqTab === "PENDING"
        ? pendingEqList
        : equipmentRecords;

    if (siteFilter !== "all") list = list.filter((e) => e.siteName === siteFilter);
    if (eqCatFilter !== "all") list = list.filter((e) => e.category === eqCatFilter);
    if (eqFinStatus !== "all") list = list.filter((e) => e.financialStatus === eqFinStatus);
    if (eqSearch.trim()) {
      const q = eqSearch.trim().toLowerCase();
      list = list.filter(
        (e) =>
          (e.code || "").toLowerCase().includes(q) ||
          (e.name || "").toLowerCase().includes(q) ||
          (e.model || "").toLowerCase().includes(q) ||
          (e.projectName || "").toLowerCase().includes(q) ||
          (e.supplierName || "").toLowerCase().includes(q) ||
          (e.operatorName || "").toLowerCase().includes(q)
      );
    }
    return list;
  }, [eqTab, equipmentRecords, rentedList, ownedList, pendingEqList, siteFilter, eqCatFilter, eqFinStatus, eqSearch]);

  const eqTotalPages = Math.max(1, Math.ceil(filteredEquipment.length / PAGE_SIZE));
  const safeEqPage = Math.min(eqPage, eqTotalPages);
  const paginatedEq = filteredEquipment.slice((safeEqPage - 1) * PAGE_SIZE, safeEqPage * PAGE_SIZE);

  // Filtered Other Operational Cost Records
  const filteredOther = useMemo(() => {
    let list = [...otherRecords];
    if (otherCatFilter !== "all") list = list.filter((r) => r.category === otherCatFilter);
    if (otherVerifFilter !== "all") list = list.filter((r) => r.verificationStatus === otherVerifFilter);
    if (otherPayFilter !== "all") list = list.filter((r) => r.paymentStatus === otherPayFilter);
    if (otherSearch.trim()) {
      const q = otherSearch.trim().toLowerCase();
      list = list.filter(
        (r) =>
          (r.referenceNumber || "").toLowerCase().includes(q) ||
          (r.description || "").toLowerCase().includes(q) ||
          (r.category || "").toLowerCase().includes(q) ||
          (r.projectName || "").toLowerCase().includes(q) ||
          (r.vendor || "").toLowerCase().includes(q)
      );
    }
    return list;
  }, [otherRecords, otherCatFilter, otherVerifFilter, otherPayFilter, otherSearch]);

  const otherTotalPages = Math.max(1, Math.ceil(filteredOther.length / PAGE_SIZE));
  const safeOtherPage = Math.min(otherPage, otherTotalPages);
  const paginatedOther = filteredOther.slice((safeOtherPage - 1) * PAGE_SIZE, safeOtherPage * PAGE_SIZE);

  const fmtETB = (v) => `ETB ${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
  const fmtShortDate = (d) => {
    if (!d) return "—";
    const dt = new Date(d);
    return Number.isNaN(dt.getTime()) ? "—" : `${dt.getDate()}/${dt.getMonth() + 1}/${dt.getFullYear()}`;
  };

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto pb-10">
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
          <button onClick={fetchEquipmentAndOther} className="underline font-bold text-xs cursor-pointer">
            Retry
          </button>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className={`p-4 rounded-xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/90 shadow-2xs"}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Total Equipment Costs</span>
            <Wrench className="h-4 w-4 text-blue-500" />
          </div>
          <p className="text-2xl font-black text-blue-600 dark:text-blue-400 mt-1.5 font-mono truncate">{fmtETB(summary.totalEquipmentCosts)}</p>
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5 truncate">
            PO Committed: {fmtETB(summary.poEquipmentCommitments || 0)}
          </p>
        </div>
        <div className={`p-4 rounded-xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/90 shadow-2xs"}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Equipment Rental</span>
            <Truck className="h-4 w-4 text-indigo-500" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 font-mono truncate">{fmtETB(summary.rentalCosts)}</p>
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5 truncate">
            Active Fleet Burn: {fmtETB(summary.activeDailyBurn || 0)} / day
          </p>
        </div>
        <div className={`p-4 rounded-xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/90 shadow-2xs"}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Maintenance Costs</span>
            <Fuel className="h-4 w-4 text-amber-500" />
          </div>
          <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1.5 font-mono truncate">{fmtETB(summary.maintenanceCosts)}</p>
        </div>
        <div className={`p-4 rounded-xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/90 shadow-2xs"}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Other Expenses</span>
            <CreditCard className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1.5 font-mono truncate">{fmtETB(summary.otherExpenses)}</p>
        </div>
      </div>

      {/* Top Combined Banner & Global Project / Date Filters */}
      <div
        className={`p-4 sm:p-5 rounded-2xl border ${
          isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
        } flex flex-col lg:flex-row lg:items-center justify-between gap-4`}
      >
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400">
            <Calculator className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Total Equipment &amp; Other Costs
            </div>
            <div className="text-xl font-black font-mono text-slate-900 dark:text-white">
              {fmtETB(totalCombined)}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={projects.length === 1 ? projects[0].id : projectId}
            onChange={(e) => setProjectId(e.target.value)}
            aria-label="Select assigned project"
            className={`px-3 py-1.5 rounded-xl border text-sm font-semibold ${
              isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-slate-50 border-slate-200 text-slate-800"
            }`}
          >
            {projects.length > 1 && <option value="all">All Assigned Projects ({projects.length})</option>}
            {projects.length === 0 && <option value="all">No Assigned Project</option>}
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.projectName} ({p.projectCode})
              </option>
            ))}
          </select>

          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            aria-label="Start date"
            className={`px-3 py-1.5 rounded-xl border text-sm ${
              isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"
            }`}
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            aria-label="End date"
            className={`px-3 py-1.5 rounded-xl border text-sm ${
              isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"
            }`}
          />
        </div>
      </div>

      {/* =======================================================================
          PART A: EQUIPMENT COST MANAGEMENT
      ======================================================================= */}
      <section className="space-y-4">
        {/* Equipment Summary Cards */}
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
            <AccountantKpiCard label="Total Equipment Cost" value={fmtETB(equipmentSummary.totalEquipmentCost)} icon={Wrench} tone="blue" isDark={isDark} />
            <AccountantKpiCard label="Rental Equipment Cost" value={fmtETB(equipmentSummary.rentalEquipmentCost)} icon={Truck} tone="indigo" isDark={isDark} />
            <AccountantKpiCard label="Company-Owned Operating Cost" value={fmtETB(equipmentSummary.companyOwnedOperatingCost)} icon={Layers} tone="emerald" isDark={isDark} />
            <AccountantKpiCard label="Pending Equipment Cost" value={fmtETB(equipmentSummary.pendingEquipmentCost)} icon={Clock} tone="amber" isDark={isDark} />
          </div>
        )}

        {/* Equipment Cost Management Card */}
        <div
          className={`p-5 rounded-2xl border ${
            isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
          } space-y-4`}
        >
          <div className="flex flex-col gap-3 border-b border-slate-100 dark:border-slate-800 pb-3.5">
            <div className="flex items-center gap-2">
              <Wrench className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              <div>
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">Equipment Cost Management</h2>
                <p className="text-xs text-slate-400">
                  Financial tracking of rented machinery and company-owned operating usage
                </p>
              </div>
            </div>

            {/* Tabs */}
            <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0a1628] w-fit">
              {[
                { id: "all", label: "All Equipment Costs", count: equipmentRecords.length },
                { id: "RENTED", label: "Rented Equipment", count: rentedList.length },
                { id: "COMPANY_OWNED", label: "Company-Owned", count: ownedList.length },
                { id: "PENDING", label: "Pending Costs", count: pendingEqList.length + pendingEquipmentExpenses.length },
              ].map((t) => {
                const active = eqTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setEqTab(t.id)}
                    className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                      active
                        ? "bg-[#2563eb] text-white shadow-sm"
                        : isDark
                        ? "text-slate-400 hover:text-white"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <span>{t.label}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                        active ? "bg-blue-700/80 text-white" : isDark ? "bg-slate-800 text-slate-300" : "bg-white text-slate-600"
                      }`}
                    >
                      {t.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Equipment Filters */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[200px] flex-1 max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={eqSearch}
                onChange={(e) => setEqSearch(e.target.value)}
                placeholder="Search code, equipment, supplier..."
                className={`w-full pl-9 pr-3 py-1.5 rounded-xl border text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                  isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-slate-50 border-slate-200 text-slate-800"
                }`}
              />
            </div>

            <select
              value={siteFilter}
              onChange={(e) => setSiteFilter(e.target.value)}
              aria-label="Filter by construction site"
              className={`px-3 py-1.5 rounded-xl border text-sm font-semibold ${
                isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"
              }`}
            >
              <option value="all">All Sites</option>
              {sites.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              value={eqCatFilter}
              onChange={(e) => setEqCatFilter(e.target.value)}
              aria-label="Filter by equipment category"
              className={`px-3 py-1.5 rounded-xl border text-sm font-semibold ${
                isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"
              }`}
            >
              <option value="all">All Equipment Categories</option>
              {equipmentCategories.map((c) => (
                <option key={c} value={c}>
                  {c.replace(/_/g, " ")}
                </option>
              ))}
            </select>

            <select
              value={eqFinStatus}
              onChange={(e) => setEqFinStatus(e.target.value)}
              aria-label="Filter by financial status"
              className={`px-3 py-1.5 rounded-xl border text-sm font-semibold ${
                isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"
              }`}
            >
              <option value="all">All Financial Status</option>
              <option value="RECOGNIZED">Recognized</option>
              <option value="PENDING">Pending</option>
              <option value="RATE_MISSING">Rate Missing</option>
              <option value="NO_USAGE">No Usage</option>
            </select>
          </div>

          {/* Equipment Table */}
          <div className={`overflow-x-auto custom-scrollbar rounded-xl border ${isDark ? "border-slate-800" : "border-slate-200"}`}>
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead className={isDark ? "bg-[#0e1d35]" : "bg-slate-50"}>
                <tr className={`border-b text-[11px] font-bold uppercase tracking-wider whitespace-nowrap ${isDark ? "border-slate-800 text-slate-300" : "border-slate-200 text-slate-600"}`}>
                  <th className="py-2.5 px-3">Equipment Code</th>
                  <th className="py-2.5 px-3">Equipment Name / Model</th>
                  <th className="py-2.5 px-3 text-center">Ownership</th>
                  <th className="py-2.5 px-3">Project / Site</th>
                  <th className="py-2.5 px-3">Supplier</th>
                  <th className="py-2.5 px-3">Operator</th>
                  <th className="py-2.5 px-3 text-right">Usage Duration</th>
                  <th className="py-2.5 px-3 text-right">Applicable Rate</th>
                  <th className="py-2.5 px-3 text-right">Total Cost</th>
                  <th className="py-2.5 px-3">Cost Period</th>
                  <th className="py-2.5 px-3 text-center">Financial Status</th>
                  <th className="py-2.5 px-3 text-center">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {loading ? (
                  <tr>
                    <td colSpan="12" className="py-10 text-center text-sm text-slate-400 animate-pulse">
                      Loading equipment cost records...
                    </td>
                  </tr>
                ) : paginatedEq.length === 0 ? (
                  <tr>
                    <td colSpan="12" className="py-10 text-center text-sm text-slate-500">
                      No equipment cost records match the selected filters.
                    </td>
                  </tr>
                ) : (
                  paginatedEq.map((eq) => {
                    const statusCls =
                      eq.financialStatus === "RECOGNIZED"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-400"
                        : eq.financialStatus === "RATE_MISSING" || eq.financialStatus === "PENDING"
                        ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-400"
                        : "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400";

                    return (
                      <tr key={eq.id} className="whitespace-nowrap hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-3 font-mono font-bold text-blue-600 dark:text-cyan-400">{eq.code}</td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white max-w-[180px]">
                          <span className="block truncate" title={`${eq.name}${eq.model ? ` (${eq.model})` : ""}`}>
                            {eq.name}{eq.model ? ` · ${eq.model}` : ""}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              eq.ownership === "RENTED"
                                ? "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-400"
                                : "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/15 dark:text-blue-400"
                            }`}
                          >
                            {eq.ownership === "RENTED" ? "Rented" : "Owned"}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-700 dark:text-slate-200 max-w-[160px]">
                          <span className="block truncate" title={`${eq.projectName} — ${eq.siteName}`}>{eq.projectName}</span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 max-w-[140px]">
                          <span className="block truncate" title={eq.supplierName}>{eq.supplierName}</span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 max-w-[130px]">
                          <span className="block truncate" title={eq.operatorName}>{eq.operatorName}</span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          {eq.usageHours > 0 ? `${eq.usageHours} hrs` : "0 hrs"}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs">
                          {eq.priceMissing ? (
                            <span className="text-amber-600 dark:text-amber-400 font-bold">Rate Missing</span>
                          ) : eq.applicableRate !== null ? (
                            `${fmtETB(eq.applicableRate)}/${eq.rateUnit}`
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                          {fmtETB(eq.totalCost)}
                        </td>
                        <td className="py-2.5 px-3 text-xs text-slate-500 dark:text-slate-400">{eq.costPeriod}</td>
                        <td className="py-2.5 px-3 text-center">
                          <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${statusCls}`}>
                            {eq.financialStatus.replace(/_/g, " ")}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => {
                              setEquipDrawer(eq);
                              setEquipDrawerTab("specs");
                            }}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 cursor-pointer"
                            title="View Equipment Financial Details"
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

          {/* Equipment Pagination */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm text-slate-500 dark:text-slate-400">
            <span>
              {filteredEquipment.length === 0
                ? "Showing 0 of 0 equipment records"
                : `Showing ${(safeEqPage - 1) * PAGE_SIZE + 1}–${Math.min(
                    safeEqPage * PAGE_SIZE,
                    filteredEquipment.length
                  )} of ${filteredEquipment.length} equipment records`}
            </span>
            <div className="flex items-center gap-2">
              <span className="font-medium mr-1">
                Page {safeEqPage} of {eqTotalPages}
              </span>
              <button
                type="button"
                disabled={safeEqPage <= 1}
                onClick={() => setEqPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" /> Previous
              </button>
              <button
                type="button"
                disabled={safeEqPage >= eqTotalPages}
                onClick={() => setEqPage((p) => Math.min(eqTotalPages, p + 1))}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
              >
                Next <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* =======================================================================
          PART B: OTHER OPERATIONAL COST MANAGEMENT
      ======================================================================= */}
      <section className="space-y-4">
        {/* 5 Other Cost Summary Cards */}
        {!loading && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
            <AccountantKpiCard label="Total Other Costs" value={fmtETB(otherSummary.totalOtherCosts)} icon={CreditCard} tone="blue" isDark={isDark} />
            <AccountantKpiCard label="Fuel Expenses" value={fmtETB(otherSummary.fuelExpenses)} icon={Fuel} tone="amber" isDark={isDark} />
            <AccountantKpiCard label="Transportation Expenses" value={fmtETB(otherSummary.transportationExpenses)} icon={Truck} tone="indigo" isDark={isDark} />
            <AccountantKpiCard label="Maintenance Expenses" value={fmtETB(otherSummary.maintenanceExpenses)} icon={Wrench} tone="rose" isDark={isDark} />
            <AccountantKpiCard label="Other Operational" value={fmtETB(otherSummary.otherOperationalExpenses)} icon={Layers} tone="slate" isDark={isDark} />
          </div>
        )}

        {/* Other Operational Cost Management Table Card */}
        <div
          className={`p-5 rounded-2xl border ${
            isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
          } space-y-4`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3.5">
            <div className="flex items-center gap-2">
              <Fuel className="h-5 w-5 text-amber-500" />
              <div>
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  Other Operational Cost Management
                </h2>
                <p className="text-xs text-slate-400">
                  Fuel, transportation, maintenance, communication, accommodation, and site operational expenses
                </p>
              </div>
            </div>
            {otherSummary.pendingOtherCosts > 0 && (
              <span className="text-xs font-bold px-3 py-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 w-fit">
                Pending Verification: {fmtETB(otherSummary.pendingOtherCosts)}
              </span>
            )}
          </div>

          {/* Other Cost Filters */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[200px] flex-1 max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={otherSearch}
                onChange={(e) => setOtherSearch(e.target.value)}
                placeholder="Search reference, description, vendor..."
                className={`w-full pl-9 pr-3 py-1.5 rounded-xl border text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                  isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-slate-50 border-slate-200 text-slate-800"
                }`}
              />
            </div>

            <select
              value={otherCatFilter}
              onChange={(e) => setOtherCatFilter(e.target.value)}
              aria-label="Filter by expense category"
              className={`px-3 py-1.5 rounded-xl border text-sm font-semibold ${
                isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"
              }`}
            >
              <option value="all">All Categories</option>
              {OTHER_CATEGORY_OPTIONS.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>

            <select
              value={otherVerifFilter}
              onChange={(e) => setOtherVerifFilter(e.target.value)}
              aria-label="Filter by verification status"
              className={`px-3 py-1.5 rounded-xl border text-sm font-semibold ${
                isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"
              }`}
            >
              <option value="all">All Verification</option>
              <option value="VERIFIED">Verified</option>
              <option value="PENDING">Pending</option>
            </select>

            <select
              value={otherPayFilter}
              onChange={(e) => setOtherPayFilter(e.target.value)}
              aria-label="Filter by payment status"
              className={`px-3 py-1.5 rounded-xl border text-sm font-semibold ${
                isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"
              }`}
            >
              <option value="all">All Payment Status</option>
              <option value="PAID">Paid</option>
              <option value="UNPAID">Unpaid</option>
            </select>
          </div>

          {/* Other Costs Table */}
          <div className={`overflow-x-auto custom-scrollbar rounded-xl border ${isDark ? "border-slate-800" : "border-slate-200"}`}>
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead className={isDark ? "bg-[#0e1d35]" : "bg-slate-50"}>
                <tr className={`border-b text-[11px] font-bold uppercase tracking-wider whitespace-nowrap ${isDark ? "border-slate-800 text-slate-300" : "border-slate-200 text-slate-600"}`}>
                  <th className="py-2.5 px-3">Expense Reference</th>
                  <th className="py-2.5 px-3">Description</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3">Project / Site</th>
                  <th className="py-2.5 px-3 text-right">Qty</th>
                  <th className="py-2.5 px-3 text-center">Unit</th>
                  <th className="py-2.5 px-3 text-right">Unit Price</th>
                  <th className="py-2.5 px-3 text-right">Total Amount</th>
                  <th className="py-2.5 px-3 text-center">Transaction Date</th>
                  <th className="py-2.5 px-3 text-center">Verification</th>
                  <th className="py-2.5 px-3 text-center">Payment Status</th>
                  <th className="py-2.5 px-3 text-center">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {loading ? (
                  <tr>
                    <td colSpan="12" className="py-10 text-center text-sm text-slate-400 animate-pulse">
                      Loading operational expenses...
                    </td>
                  </tr>
                ) : paginatedOther.length === 0 ? (
                  <tr>
                    <td colSpan="12" className="py-10 text-center text-sm text-slate-500">
                      No operational expense records match the selected filters.
                    </td>
                  </tr>
                ) : (
                  paginatedOther.map((r) => (
                    <tr key={r.id} className="whitespace-nowrap hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-3 font-mono font-bold text-blue-600 dark:text-cyan-400">{r.referenceNumber}</td>
                      <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white max-w-[200px]">
                        <span className="block truncate" title={r.description}>{r.description}</span>
                      </td>
                      <td className="py-2.5 px-3 text-xs text-slate-600 dark:text-slate-300">{r.category.replace(/_/g, " ")}</td>
                      <td className="py-2.5 px-3 text-slate-700 dark:text-slate-200 max-w-[160px]">
                        <span className="block truncate" title={`${r.projectName} — ${r.siteName}`}>{r.projectName}</span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-400">{r.quantity ?? "—"}</td>
                      <td className="py-2.5 px-3 text-center text-slate-400">{r.unit ?? "—"}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-400">{r.unitPrice !== null ? fmtETB(r.unitPrice) : "—"}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-white">{fmtETB(r.totalAmount)}</td>
                      <td className="py-2.5 px-3 text-center font-mono text-xs">{fmtShortDate(r.expenseDate)}</td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                            r.verificationStatus === "VERIFIED"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-400"
                              : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-400"
                          }`}
                        >
                          {r.verificationStatus === "VERIFIED" ? "Verified" : "Pending"}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                            r.paymentStatus === "PAID"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-400"
                              : "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400"
                          }`}
                        >
                          {r.paymentStatus}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => setOtherDrawer(r)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 cursor-pointer"
                          title="View Expense Details"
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

          {/* Other Costs Pagination */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm text-slate-500 dark:text-slate-400">
            <span>
              {filteredOther.length === 0
                ? "Showing 0 of 0 operational expenses"
                : `Showing ${(safeOtherPage - 1) * PAGE_SIZE + 1}–${Math.min(
                    safeOtherPage * PAGE_SIZE,
                    filteredOther.length
                  )} of ${filteredOther.length} operational expenses`}
            </span>
            <div className="flex items-center gap-2">
              <span className="font-medium mr-1">
                Page {safeOtherPage} of {otherTotalPages}
              </span>
              <button
                type="button"
                disabled={safeOtherPage <= 1}
                onClick={() => setOtherPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" /> Previous
              </button>
              <button
                type="button"
                disabled={safeOtherPage >= otherTotalPages}
                onClick={() => setOtherPage((p) => Math.min(otherTotalPages, p + 1))}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
              >
                Next <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Equipment POs & Assigned Fleet Rates by Project */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className={`p-5 rounded-2xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"} space-y-3`}>
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
            <div className="flex items-center gap-2">
              <Truck className="h-4 w-4 text-indigo-500" />
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Equipment Purchase Orders (Procurement)</h3>
            </div>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{equipmentOrders.length} orders</span>
          </div>
          <div className={`overflow-x-auto rounded-xl border ${isDark ? "border-slate-800" : "border-slate-200"}`}>
            <table className="w-full text-left text-xs border-collapse">
              <thead className={isDark ? "bg-[#0e1d35]" : "bg-slate-50"}>
                <tr className={`border-b font-bold uppercase tracking-wider whitespace-nowrap ${isDark ? "border-slate-800 text-slate-300" : "border-slate-200 text-slate-600"}`}>
                  <th className="py-2 px-2.5">Order #</th>
                  <th className="py-2 px-2.5">Project</th>
                  <th className="py-2 px-2.5">Equipment / Supplier</th>
                  <th className="py-2 px-2.5 text-right">Total (ETB)</th>
                  <th className="py-2 px-2.5 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {equipmentOrders.length === 0 ? (
                  <tr><td colSpan="5" className="py-6 text-center text-slate-500">No equipment purchase orders found.</td></tr>
                ) : (
                  equipmentOrders.map((po) => (
                    <tr key={po.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-2 px-2.5 font-mono font-bold text-blue-600 dark:text-cyan-400 whitespace-nowrap">{po.orderNumber}</td>
                      <td className="py-2 px-2.5 font-semibold max-w-[130px] truncate" title={po.projectName}>{po.projectName}</td>
                      <td className="py-2 px-2.5 max-w-[170px] truncate" title={`${po.lines?.[0]?.itemName || ""} (${po.supplierName})`}>
                        {po.lines?.[0]?.itemName || po.equipment?.name || "Equipment"} · <span className="text-slate-400">{po.supplierName}</span>
                      </td>
                      <td className="py-2 px-2.5 text-right font-mono font-bold whitespace-nowrap">{fmtETB(po.totalETB)}</td>
                      <td className="py-2 px-2.5 text-center whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">{po.status}</span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className={`p-5 rounded-2xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"} space-y-3`}>
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
            <div className="flex items-center gap-2">
              <Wrench className="h-4 w-4 text-blue-500" />
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Assigned Fleet & Saved Daily Rates</h3>
            </div>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{equipmentList.length} units</span>
          </div>
          <div className={`overflow-x-auto rounded-xl border ${isDark ? "border-slate-800" : "border-slate-200"}`}>
            <table className="w-full text-left text-xs border-collapse">
              <thead className={isDark ? "bg-[#0e1d35]" : "bg-slate-50"}>
                <tr className={`border-b font-bold uppercase tracking-wider whitespace-nowrap ${isDark ? "border-slate-800 text-slate-300" : "border-slate-200 text-slate-600"}`}>
                  <th className="py-2 px-2.5">Unit</th>
                  <th className="py-2 px-2.5">Project</th>
                  <th className="py-2 px-2.5">Ownership</th>
                  <th className="py-2 px-2.5 text-right">Daily Rate</th>
                  <th className="py-2 px-2.5 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {equipmentList.length === 0 ? (
                  <tr><td colSpan="5" className="py-6 text-center text-slate-500">No equipment units assigned to selected projects.</td></tr>
                ) : (
                  equipmentList.map((eq) => {
                    const daily = eq.ownership === "RENTED" ? eq.rentalRateDailyETB : eq.internalCostPerDayETB;
                    return (
                      <tr key={eq.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="py-2 px-2.5 font-semibold max-w-[160px] truncate" title={`${eq.code} - ${eq.name}`}>
                          <span className="font-mono text-blue-600 dark:text-cyan-400">{eq.code}</span> {eq.name}
                        </td>
                        <td className="py-2 px-2.5 max-w-[120px] truncate" title={eq.project?.projectName || "Unassigned"}>{eq.project?.projectName || "Yard / Unassigned"}</td>
                        <td className="py-2 px-2.5 whitespace-nowrap">{eq.ownership === "RENTED" ? "Rented" : "Company Owned"}</td>
                        <td className="py-2 px-2.5 text-right font-mono font-bold whitespace-nowrap">{daily ? `${fmtETB(daily)}/d` : "—"}</td>
                        <td className="py-2 px-2.5 text-center whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">{eq.status}</span>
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

      {/* Detail Modal */}
      {detailItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs" onClick={() => setDetailItem(null)}>
          <div onClick={(e) => e.stopPropagation()} className={`w-full max-w-lg rounded-2xl border p-6 shadow-2xl space-y-4 ${isDark ? "bg-[#0d1c33] border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"}`}>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-lg font-extrabold">Cost {detailItem.referenceNumber || ""}</h3>
              <button onClick={() => setDetailItem(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer"><X className="h-5 w-5" /></button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs custom-scrollbar">
              {equipDrawerTab === "specs" && (
                <div className="space-y-5">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div className={`p-3 rounded-xl border ${isDark ? "bg-[#0a1628] border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                      <span className="text-slate-400 block">Supplier</span>
                      <span className="font-bold">{equipDrawer.supplierName}</span>
                    </div>
                    <div className={`p-3 rounded-xl border ${isDark ? "bg-[#0a1628] border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                      <span className="text-slate-400 block">Agreement Ref</span>
                      <span className="font-mono font-bold">{equipDrawer.agreementRef || "—"}</span>
                    </div>
                    <div className={`p-3 rounded-xl border ${isDark ? "bg-[#0a1628] border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                      <span className="text-slate-400 block">Applicable Rate</span>
                      <span className="font-mono font-bold">
                        {equipDrawer.applicableRate !== null
                          ? `${fmtETB(equipDrawer.applicableRate)}/${equipDrawer.rateUnit}`
                          : "Rate Missing"}
                      </span>
                    </div>
                    <div className={`p-3 rounded-xl border ${isDark ? "bg-[#0a1628] border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                      <span className="text-slate-400 block">Usage Duration</span>
                      <span className="font-mono font-bold">
                        {equipDrawer.usageHours} hrs ({equipDrawer.usageDays} days)
                      </span>
                    </div>
                    <div className={`p-3 rounded-xl border ${isDark ? "bg-[#0a1628] border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                      <span className="text-slate-400 block">Rental Period</span>
                      <span className="font-mono font-semibold">
                        {equipDrawer.rentalStartDate
                          ? `${fmtShortDate(equipDrawer.rentalStartDate)} – ${fmtShortDate(equipDrawer.rentalEndDate)}`
                          : "—"}
                      </span>
                    </div>
                    <div className={`p-3 rounded-xl border ${isDark ? "bg-[#0a1628] border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                      <span className="text-slate-400 block">Recognized Cost</span>
                      <span className="font-mono font-extrabold text-blue-600 dark:text-cyan-400">
                        {fmtETB(equipDrawer.totalCost)}
                      </span>
                    </div>
                  </div>

                  {equipDrawer.directExpenses && equipDrawer.directExpenses.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                        Linked Financial Transactions ({equipDrawer.directExpenses.length})
                      </h4>
                      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead className={isDark ? "bg-[#0e1d35]" : "bg-slate-50"}>
                            <tr className="border-b border-slate-200 dark:border-slate-800 font-bold uppercase">
                              <th className="py-2 px-3">Date</th>
                              <th className="py-2 px-3">Description</th>
                              <th className="py-2 px-3 text-right">Amount</th>
                              <th className="py-2 px-3 text-center">Payment</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {equipDrawer.directExpenses.map((ex) => (
                              <tr key={ex.id}>
                                <td className="py-2 px-3 font-mono">{fmtShortDate(ex.expenseDate)}</td>
                                <td className="py-2 px-3">{ex.description}</td>
                                <td className="py-2 px-3 text-right font-mono font-bold">{fmtETB(ex.amount)}</td>
                                <td className="py-2 px-3 text-center">{ex.paymentStatus}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {equipDrawerTab === "usage" && (
                <div>
                  {(equipDrawer.usageLogs || []).length === 0 ? (
                    <p className="py-8 text-center text-slate-400">No usage logs recorded for this period.</p>
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className={isDark ? "bg-[#0e1d35]" : "bg-slate-50"}>
                          <tr className="border-b border-slate-200 dark:border-slate-800 font-bold uppercase">
                            <th className="py-2 px-3">Date</th>
                            <th className="py-2 px-3">Activity</th>
                            <th className="py-2 px-3">Operator</th>
                            <th className="py-2 px-3 text-right">Hours</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {equipDrawer.usageLogs.map((l) => (
                            <tr key={l.id}>
                              <td className="py-2 px-3 font-mono">{fmtShortDate(l.activityDate)}</td>
                              <td className="py-2 px-3">{l.activityName || l.remarks || "Site Operation"}</td>
                              <td className="py-2 px-3">{l.operatorName || equipDrawer.operatorName || "—"}</td>
                              <td className="py-2 px-3 text-right font-mono font-bold">{Number(l.operatingHours || 0)} hrs</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {equipDrawerTab === "maintenance" && (
                <div>
                  {(equipDrawer.maintenanceReports || []).length === 0 ? (
                    <p className="py-8 text-center text-slate-400">No maintenance reports recorded.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {equipDrawer.maintenanceReports.map((m) => (
                        <div
                          key={m.id}
                          className={`p-3 rounded-xl border space-y-1 ${isDark ? "bg-[#0a1628] border-slate-800" : "bg-slate-50 border-slate-200"}`}
                        >
                          <div className="flex justify-between font-bold">
                            <span className="font-mono text-amber-600 dark:text-amber-400">
                              {m.maintenanceNumber} · {m.issueType}
                            </span>
                            <span>{m.status}</span>
                          </div>
                          <p className="text-slate-600 dark:text-slate-300">{m.description}</p>
                          <div className="flex justify-between text-slate-400 pt-1">
                            <span>Reported: {fmtShortDate(m.reportDate)}</span>
                            <span>Actual Cost: {m.actualCost ? fmtETB(m.actualCost) : "—"}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex justify-end px-6 py-3.5 border-t border-slate-100 dark:border-slate-800 shrink-0">
              <button
                onClick={() => setEquipDrawer(null)}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Other Operational Expense Details Drawer */}
      {otherDrawer && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs"
          onClick={() => setOtherDrawer(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-lg h-full border-l shadow-2xl flex flex-col ${
              isDark ? "bg-[#0d1c33] border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <div className="flex items-start justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 shrink-0">
              <div>
                <h3 className="text-lg font-extrabold">Operational Expense Details</h3>
                <p className="text-xs text-slate-400">{otherDrawer.referenceNumber}</p>
              </div>
              <button
                onClick={() => setOtherDrawer(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="text-slate-400 block">Category</span>
                  <span className="font-bold">{otherDrawer.category.replace(/_/g, " ")}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Transaction Date</span>
                  <span className="font-mono font-semibold">{fmtShortDate(otherDrawer.expenseDate)}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Project</span>
                  <span className="font-bold">
                    {otherDrawer.projectName} ({otherDrawer.projectCode})
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Construction Site</span>
                  <span className="font-semibold">{otherDrawer.siteName}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Amount</span>
                  <span className="font-mono font-extrabold text-sm text-blue-600 dark:text-cyan-400">
                    {fmtETB(otherDrawer.totalAmount)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Supplier / Service Provider</span>
                  <span className="font-semibold">{otherDrawer.vendor || "—"}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Verification Status</span>
                  <span className="font-bold">{otherDrawer.verificationStatus}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Payment Status</span>
                  <span className="font-bold">
                    {otherDrawer.paymentStatus} ({otherDrawer.paymentMethod})
                  </span>
                </div>
              </div>

              <div>
                <span className="text-slate-400 block mb-1">Description</span>
                <p className="font-medium text-slate-800 dark:text-slate-200">{otherDrawer.description}</p>
              </div>

              {otherDrawer.notes && (
                <div>
                  <span className="text-slate-400 block mb-1">Notes</span>
                  <p className="text-slate-600 dark:text-slate-300">{otherDrawer.notes}</p>
                </div>
              )}

              {otherDrawer.receiptUrl && (
                <div>
                  <span className="text-slate-400 block mb-1">Supporting Document</span>
                  <a
                    href={otherDrawer.receiptUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-200 dark:border-blue-800 text-blue-600 dark:text-cyan-400 font-semibold hover:underline"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    View Receipt / Voucher
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              )}
            </div>

            <div className="flex justify-end px-6 py-3.5 border-t border-slate-100 dark:border-slate-800 shrink-0">
              <button
                onClick={() => setOtherDrawer(null)}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
