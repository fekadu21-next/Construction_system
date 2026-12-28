import { useState, useEffect } from "react";
import {
  ShoppingCart,
  Package,
  Clock,
  CheckCircle2,
  Search,
  Eye,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Download,
  X,
} from "lucide-react";
import { accountantApi } from "../../services/accountant/accountantApi.js";
import { useTheme } from "../../contexts/ThemeContext.jsx";

const PAGE_SIZE = 10;

export default function AccountantProcurementCostsPage() {
  const { isDark } = useTheme();

  const [projects, setProjects] = useState([]);
  const [records, setRecords] = useState([]);
  const [summary, setSummary] = useState({
    totalProcurementCosts: 0,
    totalMaterialPurchases: 0,
    pendingProcurementCosts: 0,
    approvedProcurementCosts: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Filters & Pagination
  const [projectId, setProjectId] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [supplierFilter, setSupplierFilter] = useState("all");
  const [paymentStatus, setPaymentStatus] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [detailItem, setDetailItem] = useState(null);

  useEffect(() => {
    setPage(1);
  }, [projectId, sourceFilter, supplierFilter, paymentStatus, startDate, endDate, search]);

  useEffect(() => {
    fetchProcurement();
  }, [projectId, paymentStatus, startDate, endDate, search]);

  const fetchProcurement = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await accountantApi.getProcurementCosts({
        projectId,
        paymentStatus,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        search: search.trim() || undefined,
      });
      if (res.success && res.data) {
        setRecords(res.data.records || []);
        setSummary(res.data.summary || {});
        if (projects.length === 0 && res.data.projects) {
          setProjects(res.data.projects);
          if (res.data.projects.length === 1 && projectId === "all") {
            setProjectId(res.data.projects[0].id);
          }
        }
      } else {
        setError(res.error || "Failed to load procurement costs");
      }
    } catch {
      setError("Failed to load procurement costs from database");
    } finally {
      setLoading(false);
    }
  };

  const filteredRecords = records.filter((r) => {
    if (sourceFilter !== "all" && r.sourceType !== sourceFilter) return false;
    if (supplierFilter !== "all" && (r.supplier || "") !== supplierFilter) return false;
    return true;
  });
  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filteredRecords.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const fmtETB = (v) => `ETB ${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
  const fmtShortDate = (d) => {
    if (!d) return "—";
    const dt = new Date(d);
    return Number.isNaN(dt.getTime()) ? "—" : `${dt.getDate()}/${dt.getMonth() + 1}/${dt.getFullYear()}`;
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-10">
      {error && (
        <div className="p-4 rounded-xl border border-rose-300 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300 text-sm flex items-center justify-between">
          <span className="flex items-center gap-2"><AlertCircle className="h-4 w-4" />{error}</span>
          <button onClick={fetchProcurement} className="underline font-bold text-xs cursor-pointer">Retry</button>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className={`p-4 rounded-xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/90 shadow-2xs"}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Total Procurement Costs</span>
            <ShoppingCart className="h-4 w-4 text-blue-500" />
          </div>
          <p className="text-2xl font-black text-blue-600 dark:text-blue-400 mt-1.5 font-mono truncate">{fmtETB(summary.totalProcurementCosts)}</p>
        </div>
        <div className={`p-4 rounded-xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/90 shadow-2xs"}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Material Purchases</span>
            <Package className="h-4 w-4 text-indigo-500" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 font-mono truncate">{fmtETB(summary.totalMaterialPurchases)}</p>
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5 truncate">
            PO Committed: {fmtETB(summary.poCommittedCosts || 0)} · Stock SIV: {fmtETB(summary.stockIssuedCosts || 0)}
          </p>
        </div>
        <div className={`p-4 rounded-xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/90 shadow-2xs"}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Pending Procurement</span>
            <Clock className="h-4 w-4 text-amber-500" />
          </div>
          <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1.5 font-mono truncate">{fmtETB(summary.pendingProcurementCosts)}</p>
        </div>
        <div className={`p-4 rounded-xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/90 shadow-2xs"}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Approved Procurement</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1.5 font-mono truncate">{fmtETB(summary.approvedProcurementCosts)}</p>
        </div>
      </div>

      {/* Procurement Table Card */}
      <div className={`p-5 rounded-2xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"} space-y-4`}>
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3.5">
          <div className="flex items-center gap-2">
            <ShoppingCart className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">Procurement Costs</h2>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">{records.length} records</span>
            <button
              type="button"
              onClick={() => {
                const list = supplierFilter === "all" ? records : records.filter((r) => (r.supplier || "") === supplierFilter);
                if (!list.length) return;
                const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
                const headers = ["Reference", "Source", "Project", "Supplier", "Item", "Quantity", "Unit Price", "Total Amount (ETB)", "Date", "Status"];
                const rows = list.map((r) => [
                  esc(r.reference),
                  esc(r.sourceType),
                  esc(r.projectName),
                  esc(r.supplier),
                  esc(r.item),
                  r.quantity,
                  Number(r.unitPrice || 0).toFixed(2),
                  Number(r.totalAmount || 0).toFixed(2),
                  esc(r.purchaseDate ? new Date(r.purchaseDate).toISOString().split("T")[0] : ""),
                  esc(r.paymentStatus),
                ].join(","));
                const blob = new Blob(["\uFEFF" + [headers.map(esc).join(","), ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `Procurement_Costs_${new Date().toISOString().slice(0, 10)}.csv`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
              }}
              className="px-3.5 py-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-xs font-bold flex items-center gap-1.5 cursor-pointer hover:bg-emerald-500/20"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[210px] flex-1 max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search supplier, project, item..."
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
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className={`px-3 py-1.5 rounded-xl border text-sm font-semibold ${
              isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"
            }`}
          >
            <option value="all">All Sources</option>
            <option value="PURCHASE_ORDER">Purchase Orders (PO)</option>
            <option value="STOCK_ISSUANCE">Warehouse Stock Issues (SIV)</option>
            <option value="MATERIAL_DELIVERY">Material Deliveries</option>
            <option value="SUPPLIER_INVOICE">Supplier Invoices</option>
            <option value="MATERIAL_EXPENSE">Direct Material Expenses</option>
            <option value="MATERIAL_REQUEST">Material Requests (Est.)</option>
          </select>

          <select
            value={supplierFilter}
            onChange={(e) => setSupplierFilter(e.target.value)}
            className={`px-3 py-1.5 rounded-xl border text-sm font-semibold ${
              isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"
            }`}
          >
            <option value="all">All Suppliers</option>
            {[...new Set(records.map((r) => r.supplier).filter(Boolean))].sort().map((sup) => (
              <option key={sup} value={sup}>{sup}</option>
            ))}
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
            <option value="APPROVED">Approved</option>
            <option value="PENDING">Pending</option>
            <option value="PARTIALLY_PAID">Partially Paid</option>
          </select>

          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className={`px-2.5 py-1.5 rounded-xl border text-sm ${
              isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"
            }`}
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className={`px-2.5 py-1.5 rounded-xl border text-sm ${
              isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"
            }`}
          />
        </div>

        {/* Table */}
        <div className={`overflow-x-auto rounded-xl border ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <table className="w-full text-left text-sm border-collapse">
            <thead className={isDark ? "bg-[#0e1d35]" : "bg-slate-50"}>
              <tr className={`border-b text-xs font-bold uppercase tracking-wider whitespace-nowrap ${isDark ? "border-slate-800 text-slate-300" : "border-slate-200 text-slate-600"}`}>
                <th className="py-2.5 px-3">Procurement Ref</th>
                <th className="py-2.5 px-3">Project</th>
                <th className="py-2.5 px-3">Supplier</th>
                <th className="py-2.5 px-3">Material / Item</th>
                <th className="py-2.5 px-3 text-right">Quantity</th>
                <th className="py-2.5 px-3 text-right">Unit Price</th>
                <th className="py-2.5 px-3 text-right">Total Amount</th>
                <th className="py-2.5 px-3 text-center">Purchase Date</th>
                <th className="py-2.5 px-3 text-center">Payment Status</th>
                <th className="py-2.5 px-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {loading ? (
                <tr><td colSpan="10" className="py-10 text-center text-sm text-slate-400 animate-pulse">Loading procurement records...</td></tr>
              ) : paginated.length === 0 ? (
                <tr><td colSpan="10" className="py-10 text-center text-sm text-slate-500">No procurement records found.</td></tr>
              ) : (
                paginated.map((r) => {
                  const st = (r.paymentStatus || "").toUpperCase();
                  const statusCls = ["PAID", "APPROVED", "DELIVERED"].includes(st)
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-400"
                    : ["REJECTED", "CANCELLED"].includes(st)
                    ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-400"
                    : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-400";

                  return (
                    <tr key={r.id} className="whitespace-nowrap hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-3 font-mono font-bold text-blue-600 dark:text-cyan-400">{r.reference}</td>
                      <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-slate-100 max-w-[180px]">
                        <span className="block truncate" title={r.projectName}>{r.projectName}</span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300 max-w-[160px]">
                        <span className="block truncate" title={r.supplier}>{r.supplier}</span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 max-w-[200px]">
                        <span className="block truncate" title={r.item}>{r.item}</span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">{r.quantity} {r.unit}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">{Number(r.unitPrice || 0).toLocaleString()}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold">{fmtETB(r.totalAmount)}</td>
                      <td className="py-2.5 px-3 text-center font-mono text-slate-600 dark:text-slate-300">{fmtShortDate(r.purchaseDate)}</td>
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

      {/* Procurement Detail Modal */}
      {detailItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs" onClick={() => setDetailItem(null)}>
          <div onClick={(e) => e.stopPropagation()} className={`w-full max-w-lg rounded-2xl border p-6 shadow-2xl space-y-4 ${isDark ? "bg-[#0d1c33] border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"}`}>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-lg font-extrabold">Procurement {detailItem.reference}</h3>
              <button onClick={() => setDetailItem(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer"><X className="h-5 w-5" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div><span className="text-xs text-slate-400 block">Source</span><span className="font-semibold">{detailItem.sourceType}</span></div>
              <div><span className="text-xs text-slate-400 block">Project</span><span className="font-semibold">{detailItem.projectName}</span></div>
              <div><span className="text-xs text-slate-400 block">Supplier</span><span className="font-semibold">{detailItem.supplier}</span></div>
              <div><span className="text-xs text-slate-400 block">Material / Item</span><span>{detailItem.item}</span></div>
              <div><span className="text-xs text-slate-400 block">Quantity</span><span className="font-mono">{detailItem.quantity} {detailItem.unit}</span></div>
              <div><span className="text-xs text-slate-400 block">Unit Price</span><span className="font-mono">{fmtETB(detailItem.unitPrice)}</span></div>
              <div><span className="text-xs text-slate-400 block">Total Amount</span><span className="font-mono font-bold">{fmtETB(detailItem.totalAmount)}</span></div>
              <div><span className="text-xs text-slate-400 block">Purchase Date</span><span className="font-mono">{fmtShortDate(detailItem.purchaseDate)}</span></div>
              <div><span className="text-xs text-slate-400 block">Payment Status</span><span className="font-bold">{detailItem.paymentStatus}</span></div>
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
