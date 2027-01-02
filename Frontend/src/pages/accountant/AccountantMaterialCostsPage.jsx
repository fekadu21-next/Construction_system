import { useState, useEffect, useMemo } from "react";
import {
  Package,
  Search,
  Plus,
  DollarSign,
  ShoppingCart,
  Clock,
  TrendingUp,
  CheckCircle2,
  AlertCircle,
  X,
} from "lucide-react";
import { accountantApi } from "../../services/accountant/accountantApi.js";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { useAuth } from "../../contexts/AuthContext.jsx";
import AccountantKpiCard from "../../components/accountant/AccountantKpiCard.jsx";

export default function AccountantMaterialCostsPage() {
  const { isDark } = useTheme();
  const { user } = useAuth();
  const isGM = ["GENERAL_MANAGER", "ADMIN"].includes((user?.role || "").toUpperCase());

  const [projects, setProjects] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState("all");
  const [search, setSearch] = useState("");
  const [summary, setSummary] = useState({
    totalMaterialBudget: 0,
    totalMaterialSpend: 0,
    pendingCommitments: 0,
    variance: 0,
  });
  const [requests, setRequests] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  const [recordOpen, setRecordOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    projectId: "",
    supplierId: "",
    payee: "",
    amount: "",
    receiptNumber: "",
    paymentMethod: "BANK_TRANSFER",
    description: "",
  });

  useEffect(() => {
    loadInitial();
  }, []);

  useEffect(() => {
    fetchData();
  }, [selectedProjectId]);

  const loadInitial = async () => {
    const [bRes, sRes] = await Promise.all([
      accountantApi.getBudgets(),
      accountantApi.getSuppliers(),
    ]);
    if (bRes.success && bRes.data?.projects) {
      const list = bRes.data.projects;
      setProjects(list);
      if (!isGM && list.length === 1) {
        setSelectedProjectId(list[0].id);
        setForm((p) => ({ ...p, projectId: list[0].id }));
      } else if (list.length > 0) {
        setForm((p) => ({ ...p, projectId: p.projectId || list[0].id }));
      }
    }
    if (sRes.success && Array.isArray(sRes.data)) {
      setSuppliers(sRes.data);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await accountantApi.getMaterialCosts(selectedProjectId);
      if (res.success && res.data) {
        setSummary(res.data.summary || {});
        setRequests(res.data.requests || []);
        setExpenses(res.data.expenses || []);
      } else {
        setError(res.error || "Failed to load material costs");
      }
    } catch {
      setError("Failed to load material costs");
    } finally {
      setLoading(false);
    }
  };

  const rows = useMemo(() => {
    const list = [];

    requests.forEach((req) => {
      if (Array.isArray(req.items) && req.items.length > 0) {
        req.items.forEach((it) => {
          const qty = Number(it.approvedQuantity ?? it.quantity ?? 0);
          const unitPrice = Number(it.estimatedUnitCost || 0);
          list.push({
            id: `req-${req.id}-${it.id}`,
            source: "REQUISITION",
            reference: req.requestNumber,
            projectName: req.project?.projectName || "—",
            projectCode: req.project?.projectCode || "",
            supplier: req.supplierName || req.requestedBy?.fullName || "Procurement",
            itemName: it.itemName,
            quantity: qty,
            unit: it.unit || "PCS",
            unitPrice,
            totalCost: Math.round(qty * unitPrice * 100) / 100,
            status: req.status,
            date: req.createdAt,
          });
        });
      } else {
        list.push({
          id: `req-${req.id}`,
          source: "REQUISITION",
          reference: req.requestNumber,
          projectName: req.project?.projectName || "—",
          projectCode: req.project?.projectCode || "",
          supplier: req.supplierName || req.requestedBy?.fullName || "Procurement",
          itemName: req.requestedMaterials || "Material Request",
          quantity: 1,
          unit: "Lot",
          unitPrice: Number(req.totalEstimatedCost || 0),
          totalCost: Number(req.totalEstimatedCost || 0),
          status: req.status,
          date: req.createdAt,
        });
      }
    });

    expenses.forEach((ex) => {
      list.push({
        id: `exp-${ex.id}`,
        source: "EXPENSE",
        reference: ex.id.slice(0, 8).toUpperCase(),
        projectName: ex.project?.projectName || "—",
        projectCode: ex.project?.projectCode || "",
        supplier: "Material Vendor",
        itemName: ex.category || "MATERIALS",
        quantity: 1,
        unit: "Lot",
        unitPrice: Number(ex.amount || 0),
        totalCost: Number(ex.amount || 0),
        status: ex.approvalStatus,
        date: ex.expenseDate,
      });
    });

    return list.filter((r) => {
      if (!search.trim()) return true;
      const q = search.trim().toLowerCase();
      return (
        (r.reference || "").toLowerCase().includes(q) ||
        (r.itemName || "").toLowerCase().includes(q) ||
        (r.projectName || "").toLowerCase().includes(q) ||
        (r.supplier || "").toLowerCase().includes(q)
      );
    });
  }, [requests, expenses, search]);

  const handleRecord = async (e) => {
    e.preventDefault();
    const amt = Number(form.amount);
    if (!form.projectId || isNaN(amt) || amt <= 0) {
      alert("Project and positive amount are required.");
      return;
    }
    setSubmitting(true);
    try {
      const selectedSupplier = suppliers.find((s) => s.id === form.supplierId);
      const res = await accountantApi.recordMaterialCost({
        ...form,
        amount: amt,
        payee: form.payee.trim() || selectedSupplier?.name || "Material Vendor",
      });
      if (res.success) {
        setRecordOpen(false);
        setForm((p) => ({ ...p, amount: "", receiptNumber: "", description: "", payee: "" }));
        setToast("Material cost recorded successfully.");
        setTimeout(() => setToast(""), 4000);
        fetchData();
      } else {
        alert(res.error || "Failed to record material cost");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const fmtETB = (v) => `ETB ${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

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
          <span className="flex items-center gap-2"><AlertCircle className="h-4 w-4" />{error}</span>
          <button onClick={fetchData} className="underline font-bold text-xs cursor-pointer">Retry</button>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <AccountantKpiCard label="Material Budget" value={fmtETB(summary.totalMaterialBudget)} icon={DollarSign} tone="blue" isDark={isDark} />
        <AccountantKpiCard label="Material Spend" value={fmtETB(summary.totalMaterialSpend)} icon={ShoppingCart} tone="rose" isDark={isDark} />
        <AccountantKpiCard label="Pending Commitments" value={fmtETB(summary.pendingCommitments)} icon={Clock} tone="amber" isDark={isDark} />
        <AccountantKpiCard label="Budget Variance" value={fmtETB(summary.variance)} icon={TrendingUp} tone="emerald" isDark={isDark} />
      </div>

      <div className={`p-5 rounded-2xl border space-y-4 ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3.5">
          <div className="flex items-center gap-2">
            <Package className="h-5 w-5 text-teal-600 dark:text-teal-400" />
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">Material Costs & Requisitions</h2>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search item, ref, project..."
                className={`w-full pl-9 pr-3 py-1.5 rounded-xl border text-sm ${
                  isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-slate-50 border-slate-200 text-slate-800"
                }`}
              />
            </div>

            <select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              disabled={!isGM && projects.length <= 1}
              className={`px-3 py-1.5 rounded-xl border text-sm font-semibold ${
                isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"
              }`}
            >
              {(isGM || projects.length > 1) && <option value="all">All Assigned Projects</option>}
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.projectName} ({p.projectCode})</option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setRecordOpen(true)}
              className="px-3.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="h-4 w-4" /> Record Material Cost
            </button>
          </div>
        </div>

        <div className={`overflow-x-auto custom-scrollbar rounded-xl border ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <table className="w-full text-left text-sm border-collapse">
            <thead className={isDark ? "bg-[#0e1d35]" : "bg-slate-50"}>
              <tr className={`border-b text-xs font-bold uppercase tracking-wider whitespace-nowrap ${isDark ? "border-slate-800 text-slate-300" : "border-slate-200 text-slate-600"}`}>
                <th className="py-2.5 px-3">Ref</th>
                <th className="py-2.5 px-3">Source</th>
                <th className="py-2.5 px-3">Project</th>
                <th className="py-2.5 px-3">Supplier / Requester</th>
                <th className="py-2.5 px-3">Material / Item</th>
                <th className="py-2.5 px-3 text-right">Qty</th>
                <th className="py-2.5 px-3 text-right">Unit Price</th>
                <th className="py-2.5 px-3 text-right">Total Cost</th>
                <th className="py-2.5 px-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {loading ? (
                <tr><td colSpan={9} className="py-10 text-center text-sm text-slate-400 animate-pulse">Loading material costs...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={9} className="py-10 text-center text-sm text-slate-500">No material cost records found.</td></tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="whitespace-nowrap hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 font-mono text-xs font-bold text-teal-600 dark:text-cyan-400">{r.reference}</td>
                    <td className="py-2.5 px-3 text-xs font-semibold text-slate-500">{r.source}</td>
                    <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-slate-100">{r.projectName}</td>
                    <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">{r.supplier}</td>
                    <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-slate-100">{r.itemName}</td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs">{r.quantity} {r.unit}</td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs">{Number(r.unitPrice || 0).toLocaleString()}</td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold">{Number(r.totalCost || 0).toLocaleString()}</td>
                    <td className="py-2.5 px-3 text-center">
                      <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {r.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {recordOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs" onClick={() => setRecordOpen(false)}>
          <form
            onSubmit={handleRecord}
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl space-y-4 ${isDark ? "bg-[#0d1c33] border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"}`}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-lg font-extrabold">Record Material Purchase Cost</h3>
              <button type="button" onClick={() => setRecordOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer"><X className="h-5 w-5" /></button>
            </div>
            <div className="space-y-3 text-sm">
              <div>
                <label className="text-xs font-bold text-slate-400 block mb-1">Project *</label>
                <select
                  required
                  value={form.projectId}
                  onChange={(e) => setForm({ ...form, projectId: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl border ${isDark ? "bg-[#0a1628] border-slate-700" : "bg-white border-slate-200"}`}
                >
                  <option value="">Select Project</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>{p.projectName}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-400 block mb-1">Supplier</label>
                <select
                  value={form.supplierId}
                  onChange={(e) => setForm({ ...form, supplierId: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl border ${isDark ? "bg-[#0a1628] border-slate-700" : "bg-white border-slate-200"}`}
                >
                  <option value="">Select Supplier (optional)</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-400 block mb-1">Amount (ETB) *</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl border ${isDark ? "bg-[#0a1628] border-slate-700" : "bg-white border-slate-200"}`}
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-400 block mb-1">Receipt / Reference #</label>
                <input
                  type="text"
                  value={form.receiptNumber}
                  onChange={(e) => setForm({ ...form, receiptNumber: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl border ${isDark ? "bg-[#0a1628] border-slate-700" : "bg-white border-slate-200"}`}
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-400 block mb-1">Description</label>
                <input
                  type="text"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Cement, rebar, aggregates..."
                  className={`w-full px-3 py-2 rounded-xl border ${isDark ? "bg-[#0a1628] border-slate-700" : "bg-white border-slate-200"}`}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button type="button" onClick={() => setRecordOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold cursor-pointer">Cancel</button>
              <button type="submit" disabled={submitting} className="px-4 py-2 rounded-xl bg-teal-600 text-white text-sm font-bold disabled:opacity-50 cursor-pointer">
                {submitting ? "Saving..." : "Save Material Cost"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
