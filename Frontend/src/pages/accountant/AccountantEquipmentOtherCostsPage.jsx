import { useState, useEffect } from "react";
import {
  Wrench,
  Truck,
  Fuel,
  CreditCard,
  Search,
  Plus,
  Eye,
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  X,
} from "lucide-react";
import { accountantApi } from "../../services/accountant/accountantApi.js";
import { useTheme } from "../../contexts/ThemeContext.jsx";

const PAGE_SIZE = 10;

const EQUIP_CATEGORIES = [
  { value: "EQUIPMENT_RENTAL", label: "Equipment Rental" },
  { value: "EQUIPMENT_PURCHASE", label: "Equipment Purchase" },
  { value: "EQUIPMENT_MAINTENANCE", label: "Equipment Maintenance" },
  { value: "EQUIPMENT_REPAIRS", label: "Repairs" },
  { value: "EQUIPMENT_TRANSPORTATION", label: "Equipment Transportation" },
  { value: "FUEL", label: "Fuel & Operating Costs" },
  { value: "INSURANCE", label: "Insurance" },
  { value: "SITE_SECURITY", label: "Site Security" },
  { value: "UTILITIES", label: "Utilities" },
  { value: "OTHER", label: "Other Operational Costs" },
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  // Filters & Pagination
  const [projectId, setProjectId] = useState("all");
  const [category, setCategory] = useState("all");
  const [paymentStatus, setPaymentStatus] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  // Modals
  const [detailItem, setDetailItem] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    projectId: "",
    category: "EQUIPMENT_RENTAL",
    payee: "",
    description: "",
    amount: "",
    expenseDate: new Date().toISOString().split("T")[0],
    paymentMethod: "BANK_TRANSFER",
    notes: "",
  });

  useEffect(() => {
    loadProjects();
  }, []);

  useEffect(() => {
    setPage(1);
  }, [projectId, category, paymentStatus, startDate, endDate, search]);

  useEffect(() => {
    fetchData();
  }, [projectId, category, paymentStatus, startDate, endDate, search]);

  const loadProjects = async () => {
    const res = await accountantApi.getBudgets();
    if (res.success && res.data?.projects) {
      const list = res.data.projects;
      setProjects(list);
      if (list.length === 1) setProjectId(list[0].id);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await accountantApi.getEquipmentOtherCosts({
        projectId,
        category,
        paymentStatus,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        search: search.trim() || undefined,
      });
      if (res.success && res.data) {
        setRecords(res.data.records || []);
        setSummary(res.data.summary || {});
        setEquipmentList(res.data.equipmentList || []);
        setEquipmentOrders(res.data.equipmentOrders || []);
      } else {
        setError(res.error || "Failed to load equipment & other costs");
      }
    } catch {
      setError("Failed to load equipment and other costs");
    } finally {
      setLoading(false);
    }
  };

  const openModal = () => {
    setFormData({
      projectId: projectId !== "all" ? projectId : projects[0]?.id || "",
      category: "EQUIPMENT_RENTAL",
      payee: "",
      description: "",
      amount: "",
      expenseDate: new Date().toISOString().split("T")[0],
      paymentMethod: "BANK_TRANSFER",
      notes: "",
    });
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const amt = Number(formData.amount);
    if (!formData.projectId || !formData.category || isNaN(amt) || amt <= 0) {
      alert("Please fill in project, category, and a valid positive amount.");
      return;
    }
    setSaving(true);
    try {
      const res = await accountantApi.createExpense(formData);
      if (res.success) {
        setShowModal(false);
        setToast("Equipment / other expense recorded.");
        setTimeout(() => setToast(""), 4000);
        fetchData();
      } else {
        alert(res.error || "Failed to record expense");
      }
    } finally {
      setSaving(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(records.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = records.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const fmtETB = (v) => `ETB ${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
  const fmtShortDate = (d) => {
    if (!d) return "—";
    const dt = new Date(d);
    return Number.isNaN(dt.getTime()) ? "—" : `${dt.getDate()}/${dt.getMonth() + 1}/${dt.getFullYear()}`;
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-10">
      {toast && (
        <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 text-sm font-bold flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl border border-rose-300 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300 text-sm flex items-center justify-between">
          <span className="flex items-center gap-2"><AlertCircle className="h-4 w-4" />{error}</span>
          <button onClick={fetchData} className="underline font-bold text-xs cursor-pointer">Retry</button>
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

      {/* Main Card */}
      <div className={`p-5 rounded-2xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"} space-y-4`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3.5">
          <div className="flex items-center gap-2">
            <Wrench className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">Equipment & Other Costs</h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (!records.length) return;
                const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
                const headers = ["Reference", "Project", "Category", "Description", "Payee", "Amount (ETB)", "Date", "Payment Status"];
                const rows = records.map((r) => [
                  esc(r.referenceNumber || r.id?.slice(0, 8)),
                  esc(r.project?.projectName || ""),
                  esc(r.category),
                  esc(r.description || ""),
                  esc(r.payee || ""),
                  Number(r.amount || 0).toFixed(2),
                  esc(r.expenseDate ? new Date(r.expenseDate).toISOString().split("T")[0] : ""),
                  esc(r.paymentStatus),
                ].join(","));
                const blob = new Blob(["\uFEFF" + [headers.map(esc).join(","), ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `Equipment_Other_Costs_${new Date().toISOString().slice(0, 10)}.csv`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
              }}
              className="px-3.5 py-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-sm font-bold flex items-center gap-1.5 cursor-pointer hover:bg-emerald-500/20"
            >
              <Download className="h-4 w-4" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={openModal}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold flex items-center gap-1.5 cursor-pointer w-fit"
            >
              <Plus className="h-4 w-4" />
              <span>Record Cost</span>
            </button>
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
              placeholder="Search ref, equipment, description..."
              className={`w-full pl-9 pr-3 py-1.5 rounded-xl border text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-slate-50 border-slate-200 text-slate-800"
              }`}
            />
          </div>

          <select
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className={`px-3 py-1.5 rounded-xl border text-sm font-semibold ${
              isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"
            }`}
          >
            {projects.length > 1 && <option value="all">All Projects</option>}
            {projects.length === 0 && <option value="all">No Project Assigned</option>}
            {projects.map((p) => (<option key={p.id} value={p.id}>{p.projectName}</option>))}
          </select>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className={`px-3 py-1.5 rounded-xl border text-sm font-semibold ${
              isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"
            }`}
          >
            <option value="all">All Categories</option>
            {EQUIP_CATEGORIES.map((c) => (<option key={c.value} value={c.value}>{c.label}</option>))}
            <option value="EQUIPMENT">Equipment (General)</option>
            <option value="MAINTENANCE">Maintenance (General)</option>
            <option value="TRANSPORTATION">Transportation (General)</option>
          </select>

          <select
            value={paymentStatus}
            onChange={(e) => setPaymentStatus(e.target.value)}
            className={`px-3 py-1.5 rounded-xl border text-sm font-semibold ${
              isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"
            }`}
          >
            <option value="all">All Payment Status</option>
            <option value="PAID">Paid</option>
            <option value="UNPAID">Unpaid / Pending</option>
          </select>

          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={`px-2.5 py-1.5 rounded-xl border text-sm ${isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"}`} />
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className={`px-2.5 py-1.5 rounded-xl border text-sm ${isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"}`} />
        </div>

        {/* Table */}
        <div className={`overflow-x-auto rounded-xl border ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <table className="w-full text-left text-sm border-collapse">
            <thead className={isDark ? "bg-[#0e1d35]" : "bg-slate-50"}>
              <tr className={`border-b text-xs font-bold uppercase tracking-wider whitespace-nowrap ${isDark ? "border-slate-800 text-slate-300" : "border-slate-200 text-slate-600"}`}>
                <th className="py-2.5 px-3">Expense Ref</th>
                <th className="py-2.5 px-3">Project</th>
                <th className="py-2.5 px-3">Equipment / Name</th>
                <th className="py-2.5 px-3">Category</th>
                <th className="py-2.5 px-3">Description</th>
                <th className="py-2.5 px-3 text-right">Amount</th>
                <th className="py-2.5 px-3 text-center">Expense Date</th>
                <th className="py-2.5 px-3 text-center">Payment Status</th>
                <th className="py-2.5 px-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {loading ? (
                <tr><td colSpan="9" className="py-10 text-center text-sm text-slate-400 animate-pulse">Loading equipment & other costs...</td></tr>
              ) : paginated.length === 0 ? (
                <tr><td colSpan="9" className="py-10 text-center text-sm text-slate-500">No equipment or other cost records found.</td></tr>
              ) : (
                paginated.map((r) => {
                  const isPaid = r.paymentStatus === "PAID";
                  const statusCls = isPaid
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-400"
                    : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-400";

                  return (
                    <tr key={r.id} className="whitespace-nowrap hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-3 font-mono font-bold text-blue-600 dark:text-cyan-400">{r.referenceNumber || r.id.slice(0, 8)}</td>
                      <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-slate-100 max-w-[180px]">
                        <span className="block truncate" title={r.project?.projectName}>{r.project?.projectName || "—"}</span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300 max-w-[160px]">
                        <span className="block truncate" title={r.payee || r.vendor}>{r.payee || r.vendor || "—"}</span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {r.category}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 max-w-[200px]">
                        <span className="block truncate" title={r.description}>{r.description || "—"}</span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold">{fmtETB(r.amount)}</td>
                      <td className="py-2.5 px-3 text-center font-mono text-slate-600 dark:text-slate-300">{fmtShortDate(r.expenseDate)}</td>
                      <td className="py-2.5 px-3 text-center">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold border ${statusCls}`}>{r.paymentStatus}</span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <button type="button" onClick={() => setDetailItem(r)} className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 cursor-pointer" title="View Details">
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

        {/* Pagination */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm text-slate-500 dark:text-slate-400">
          <span>
            {records.length === 0
              ? "Showing 0 of 0 records"
              : `Showing ${(safePage - 1) * PAGE_SIZE + 1}–${Math.min(safePage * PAGE_SIZE, records.length)} of ${records.length} records`}
          </span>
          <div className="flex items-center gap-2">
            <span className="font-medium mr-1">Page {safePage} of {totalPages}</span>
            <button type="button" disabled={safePage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold flex items-center gap-1 disabled:opacity-40 cursor-pointer">
              <ChevronLeft className="h-4 w-4" /> Previous
            </button>
            <button type="button" disabled={safePage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold flex items-center gap-1 disabled:opacity-40 cursor-pointer">
              Next <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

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
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div><span className="text-xs text-slate-400 block">Project</span><span className="font-semibold">{detailItem.project?.projectName || "—"}</span></div>
              <div><span className="text-xs text-slate-400 block">Category</span><span className="font-semibold">{detailItem.category}</span></div>
              <div><span className="text-xs text-slate-400 block">Equipment / Payee</span><span>{detailItem.payee || detailItem.vendor || "—"}</span></div>
              <div><span className="text-xs text-slate-400 block">Amount</span><span className="font-mono font-bold">{fmtETB(detailItem.amount)}</span></div>
              <div><span className="text-xs text-slate-400 block">Date</span><span className="font-mono">{fmtShortDate(detailItem.expenseDate)}</span></div>
              <div><span className="text-xs text-slate-400 block">Payment Status</span><span className="font-bold">{detailItem.paymentStatus}</span></div>
              <div className="col-span-2"><span className="text-xs text-slate-400 block">Description</span><span>{detailItem.description || "—"}</span></div>
              <div className="col-span-2"><span className="text-xs text-slate-400 block">Notes</span><span>{detailItem.notes || "—"}</span></div>
            </div>
            <div className="flex justify-end pt-3 border-t border-slate-100 dark:border-slate-800">
              <button onClick={() => setDetailItem(null)} className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-bold cursor-pointer">Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Record Equipment / Other Cost Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs" onClick={() => setShowModal(false)}>
          <form onSubmit={handleSave} onClick={(e) => e.stopPropagation()} className={`w-full max-w-lg rounded-2xl border p-6 shadow-2xl space-y-4 ${isDark ? "bg-[#0d1c33] border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"}`}>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-lg font-extrabold">Record Equipment / Other Cost</h3>
              <button type="button" onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer"><X className="h-5 w-5" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <label className="text-xs font-bold text-slate-400 block mb-1">Project *</label>
                <select required value={formData.projectId} onChange={(e) => setFormData({ ...formData, projectId: e.target.value })} className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? "bg-[#0a1628] border-slate-700 text-white" : "bg-white border-slate-200"}`}>
                  <option value="">Select Project</option>
                  {projects.map((p) => (<option key={p.id} value={p.id}>{p.projectName}</option>))}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-400 block mb-1">Category *</label>
                <select required value={formData.category} onChange={(e) => setFormData({ ...formData, category: e.target.value })} className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? "bg-[#0a1628] border-slate-700 text-white" : "bg-white border-slate-200"}`}>
                  {EQUIP_CATEGORIES.map((c) => (<option key={c.value} value={c.value}>{c.label}</option>))}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-400 block mb-1">Equipment / Expense Name</label>
                <input
                  type="text"
                  list="equip-suggestions"
                  value={formData.payee}
                  onChange={(e) => setFormData({ ...formData, payee: e.target.value })}
                  placeholder="e.g. Excavator CAT 320"
                  className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? "bg-[#0a1628] border-slate-700 text-white" : "bg-white border-slate-200"}`}
                />
                <datalist id="equip-suggestions">
                  {equipmentList.map((eq) => (<option key={eq.id} value={`${eq.name} (${eq.code})`} />))}
                </datalist>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-400 block mb-1">Amount (ETB) *</label>
                <input type="number" step="0.01" required value={formData.amount} onChange={(e) => setFormData({ ...formData, amount: e.target.value })} className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? "bg-[#0a1628] border-slate-700 text-white" : "bg-white border-slate-200"}`} />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-400 block mb-1">Expense Date *</label>
                <input type="date" required value={formData.expenseDate} onChange={(e) => setFormData({ ...formData, expenseDate: e.target.value })} className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? "bg-[#0a1628] border-slate-700 text-white" : "bg-white border-slate-200"}`} />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-400 block mb-1">Payment Method</label>
                <select value={formData.paymentMethod} onChange={(e) => setFormData({ ...formData, paymentMethod: e.target.value })} className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? "bg-[#0a1628] border-slate-700 text-white" : "bg-white border-slate-200"}`}>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="CASH">Cash</option>
                  <option value="CHECK">Cheque</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-bold text-slate-400 block mb-1">Description *</label>
                <input type="text" required value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? "bg-[#0a1628] border-slate-700 text-white" : "bg-white border-slate-200"}`} />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold cursor-pointer">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-bold disabled:opacity-50 cursor-pointer">{saving ? "Saving..." : "Save Expense"}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
