import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import {
  CreditCard,
  Calendar,
  Clock,
  CheckCircle2,
  Search,
  Plus,
  Download,
  Eye,
  Edit3,
  Trash2,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react";
import { accountantApi } from "../../services/accountant/accountantApi.js";
import { useTheme } from "../../contexts/ThemeContext.jsx";

const EXPENSE_CATEGORIES = [
  "LABOR",
  "MATERIALS",
  "EQUIPMENT",
  "TRANSPORTATION",
  "FUEL",
  "MAINTENANCE",
  "UTILITIES",
  "OTHER",
];

export default function AccountantExpensesPage() {
  const { isDark } = useTheme();
  const [searchParams] = useSearchParams();

  const [projects, setProjects] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [summary, setSummary] = useState({ totalExpenses: 0, thisMonthExpenses: 0, pendingExpenses: 0, approvedExpenses: 0 });
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  // Filters
  const [projectId, setProjectId] = useState("all");
  const [category, setCategory] = useState("all");
  const [approvalStatus, setApprovalStatus] = useState(searchParams.get("approvalStatus") || "all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  // Modals
  const [detailItem, setDetailItem] = useState(null);
  const [formModal, setFormModal] = useState(null); // null | { mode: "create" | "edit", item?: ... }
  const [formData, setFormData] = useState({
    projectId: "",
    category: "MATERIALS",
    amount: "",
    description: "",
    expenseDate: new Date().toISOString().split("T")[0],
    payee: "",
    paymentMethod: "BANK_TRANSFER",
    notes: "",
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadProjects();
  }, []);

  useEffect(() => {
    setPage(1);
  }, [projectId, category, approvalStatus, startDate, endDate, search]);

  useEffect(() => {
    fetchExpenses();
  }, [projectId, category, approvalStatus, startDate, endDate, search, page]);

  const loadProjects = async () => {
    const res = await accountantApi.getBudgets();
    if (res.success && res.data?.projects) {
      const list = res.data.projects;
      setProjects(list);
      if (list.length === 1) setProjectId(list[0].id);
    }
  };

  const fetchExpenses = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await accountantApi.getExpenses({
        projectId,
        category,
        approvalStatus,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        search: search.trim() || undefined,
        page,
        limit: 10,
      });
      if (res.success && res.data) {
        setExpenses(res.data.expenses || []);
        setSummary(res.data.summary || { totalExpenses: 0, thisMonthExpenses: 0, pendingExpenses: 0, approvedExpenses: 0 });
        setPagination(res.data.pagination || { page: 1, total: 0, totalPages: 1 });
      } else {
        setError(res.error || "Failed to load expenses");
      }
    } catch {
      setError("Failed to load expenses from database");
    } finally {
      setLoading(false);
    }
  };

  const openCreateModal = () => {
    setFormData({
      projectId: projectId !== "all" ? projectId : projects[0]?.id || "",
      category: "MATERIALS",
      amount: "",
      description: "",
      expenseDate: new Date().toISOString().split("T")[0],
      payee: "",
      paymentMethod: "BANK_TRANSFER",
      notes: "",
    });
    setFormModal({ mode: "create" });
  };

  const openEditModal = (item) => {
    setFormData({
      projectId: item.projectId,
      category: item.category,
      amount: String(item.amount || ""),
      description: item.description || "",
      expenseDate: item.expenseDate ? new Date(item.expenseDate).toISOString().split("T")[0] : new Date().toISOString().split("T")[0],
      payee: item.payee || "",
      paymentMethod: item.paymentMethod || "BANK_TRANSFER",
      notes: item.notes || "",
    });
    setFormModal({ mode: "edit", item });
  };

  const handleSaveExpense = async (e) => {
    e.preventDefault();
    const amt = Number(formData.amount);
    if (!formData.projectId || !formData.category || isNaN(amt) || amt <= 0) {
      alert("Please select a project, category, and enter a valid amount greater than 0.");
      return;
    }
    setSaving(true);
    try {
      const res =
        formModal.mode === "edit"
          ? await accountantApi.updateExpense(formModal.item.id, formData)
          : await accountantApi.createExpense(formData);
      if (res.success) {
        setFormModal(null);
        setToast(formModal.mode === "edit" ? "Expense updated successfully." : "Expense recorded successfully.");
        setTimeout(() => setToast(""), 4000);
        fetchExpenses();
      } else {
        alert(res.error || "Failed to save expense");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteExpense = async (item) => {
    if (!window.confirm(`Delete expense ${item.referenceNumber || ""}? This action cannot be undone.`)) return;
    const res = await accountantApi.deleteExpense(item.id);
    if (res.success) {
      setToast("Expense deleted.");
      setTimeout(() => setToast(""), 4000);
      fetchExpenses();
    } else {
      alert(res.error || "Cannot delete this expense");
    }
  };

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
          <button onClick={fetchExpenses} className="underline font-bold text-xs cursor-pointer">Retry</button>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className={`p-4 rounded-xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/90 shadow-2xs"}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Total Expenses</span>
            <CreditCard className="h-4 w-4 text-blue-500" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 font-mono truncate">{fmtETB(summary.totalExpenses)}</p>
        </div>
        <div className={`p-4 rounded-xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/90 shadow-2xs"}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Expenses This Month</span>
            <Calendar className="h-4 w-4 text-indigo-500" />
          </div>
          <p className="text-2xl font-black text-blue-600 dark:text-blue-400 mt-1.5 font-mono truncate">{fmtETB(summary.thisMonthExpenses)}</p>
        </div>
        <div className={`p-4 rounded-xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/90 shadow-2xs"}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Pending Expenses</span>
            <Clock className="h-4 w-4 text-amber-500" />
          </div>
          <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1.5 font-mono truncate">{fmtETB(summary.pendingExpenses)}</p>
        </div>
        <div className={`p-4 rounded-xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/90 shadow-2xs"}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Approved Expenses</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1.5 font-mono truncate">{fmtETB(summary.approvedExpenses)}</p>
        </div>
      </div>

      {/* Main Table Card */}
      <div className={`p-5 rounded-2xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"} space-y-4`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3.5">
          <div className="flex items-center gap-2">
            <CreditCard className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">Project Expenses</h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (!expenses.length) return;
                const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
                const headers = ["Reference", "Project", "Category", "Description", "Payee", "Amount (ETB)", "Date", "Approval Status", "Payment Status"];
                const rows = expenses.map((e) => [
                  esc(e.referenceNumber || e.id?.slice(0, 8)),
                  esc(e.project?.projectName || ""),
                  esc(e.category),
                  esc(e.description || ""),
                  esc(e.payee || ""),
                  Number(e.amount || 0).toFixed(2),
                  esc(e.expenseDate ? new Date(e.expenseDate).toISOString().split("T")[0] : ""),
                  esc(e.approvalStatus),
                  esc(e.paymentStatus),
                ].join(","));
                const blob = new Blob(["\uFEFF" + [headers.map(esc).join(","), ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `Project_Expenses_${new Date().toISOString().slice(0, 10)}.csv`;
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
              onClick={openCreateModal}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold flex items-center gap-1.5 cursor-pointer w-fit"
            >
              <Plus className="h-4 w-4" />
              <span>Record Expense</span>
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
              placeholder="Search ref, description, payee..."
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
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.projectName}</option>
            ))}
          </select>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className={`px-3 py-1.5 rounded-xl border text-sm font-semibold ${
              isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"
            }`}
          >
            <option value="all">All Categories</option>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            value={approvalStatus}
            onChange={(e) => setApprovalStatus(e.target.value)}
            className={`px-3 py-1.5 rounded-xl border text-sm font-semibold ${
              isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"
            }`}
          >
            <option value="all">All Status</option>
            <option value="SUBMITTED">Submitted / Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="POSTED">Posted</option>
            <option value="REJECTED">Rejected</option>
          </select>

          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className={`px-2.5 py-1.5 rounded-xl border text-sm ${
              isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"
            }`}
            title="Start Date"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className={`px-2.5 py-1.5 rounded-xl border text-sm ${
              isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"
            }`}
            title="End Date"
          />
        </div>

        {/* Table */}
        <div className={`overflow-x-auto rounded-xl border ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <table className="w-full text-left text-sm border-collapse">
            <thead className={isDark ? "bg-[#0e1d35]" : "bg-slate-50"}>
              <tr className={`border-b text-xs font-bold uppercase tracking-wider whitespace-nowrap ${isDark ? "border-slate-800 text-slate-300" : "border-slate-200 text-slate-600"}`}>
                <th className="py-2.5 px-3">Expense Ref</th>
                <th className="py-2.5 px-3">Project Name</th>
                <th className="py-2.5 px-3">Category</th>
                <th className="py-2.5 px-3">Description</th>
                <th className="py-2.5 px-3 text-right">Amount</th>
                <th className="py-2.5 px-3 text-center">Expense Date</th>
                <th className="py-2.5 px-3">Recorded By</th>
                <th className="py-2.5 px-3 text-center">Approval Status</th>
                <th className="py-2.5 px-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {loading ? (
                <tr><td colSpan="9" className="py-10 text-center text-sm text-slate-400 animate-pulse">Loading expenses...</td></tr>
              ) : expenses.length === 0 ? (
                <tr><td colSpan="9" className="py-10 text-center text-sm text-slate-500">No expense records found.</td></tr>
              ) : (
                expenses.map((ex) => {
                  const isApproved = ["APPROVED", "POSTED"].includes(ex.approvalStatus);
                  const isRejected = ex.approvalStatus === "REJECTED";
                  const canModify = ["DRAFT", "SUBMITTED", "PENDING"].includes(ex.approvalStatus) && ex.paymentStatus !== "PAID";
                  const statusCls = isApproved
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-400"
                    : isRejected
                    ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-400"
                    : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-400";

                  return (
                    <tr key={ex.id} className="whitespace-nowrap hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-3 font-mono font-bold text-blue-600 dark:text-cyan-400">{ex.referenceNumber || ex.id.slice(0, 8)}</td>
                      <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-slate-100 max-w-[180px]">
                        <span className="block truncate" title={ex.project?.projectName}>{ex.project?.projectName || "—"}</span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {ex.category}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 max-w-[220px]">
                        <span className="block truncate" title={ex.description}>{ex.description || "—"}</span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold">{fmtETB(ex.amount)}</td>
                      <td className="py-2.5 px-3 text-center font-mono text-slate-600 dark:text-slate-300">{fmtShortDate(ex.expenseDate)}</td>
                      <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">{ex.recordedBy?.fullName || "System"}</td>
                      <td className="py-2.5 px-3 text-center">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold border ${statusCls}`}>
                          {ex.approvalStatus}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <div className="inline-flex items-center gap-1">
                          <button type="button" onClick={() => setDetailItem(ex)} className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 cursor-pointer" title="View Details">
                            <Eye className="h-4 w-4" />
                          </button>
                          {canModify && (
                            <>
                              <button type="button" onClick={() => openEditModal(ex)} className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-slate-800 cursor-pointer" title="Edit">
                                <Edit3 className="h-4 w-4" />
                              </button>
                              <button type="button" onClick={() => handleDeleteExpense(ex)} className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800 cursor-pointer" title="Delete">
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </>
                          )}
                        </div>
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
            {pagination.total === 0
              ? "Showing 0 of 0 expenses"
              : `Showing ${(pagination.page - 1) * 10 + 1}–${Math.min(pagination.page * 10, pagination.total)} of ${pagination.total} expenses`}
          </span>
          <div className="flex items-center gap-2">
            <span className="font-medium mr-1">Page {pagination.page} of {pagination.totalPages}</span>
            <button
              type="button"
              disabled={pagination.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" /> Previous
            </button>
            <button
              type="button"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
            >
              Next <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Expense Details Modal */}
      {detailItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs" onClick={() => setDetailItem(null)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-lg rounded-2xl border p-6 shadow-2xl space-y-4 ${
              isDark ? "bg-[#0d1c33] border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-lg font-extrabold">Expense {detailItem.referenceNumber || ""}</h3>
              <button onClick={() => setDetailItem(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer"><X className="h-5 w-5" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div><span className="text-xs text-slate-400 block">Project</span><span className="font-semibold">{detailItem.project?.projectName || "—"}</span></div>
              <div><span className="text-xs text-slate-400 block">Category</span><span className="font-semibold">{detailItem.category}</span></div>
              <div><span className="text-xs text-slate-400 block">Amount</span><span className="font-mono font-bold">{fmtETB(detailItem.amount)}</span></div>
              <div><span className="text-xs text-slate-400 block">Expense Date</span><span className="font-mono">{fmtShortDate(detailItem.expenseDate)}</span></div>
              <div><span className="text-xs text-slate-400 block">Approval Status</span><span className="font-semibold">{detailItem.approvalStatus}</span></div>
              <div><span className="text-xs text-slate-400 block">Payment Status</span><span className="font-semibold">{detailItem.paymentStatus}</span></div>
              <div><span className="text-xs text-slate-400 block">Payee</span><span>{detailItem.payee || detailItem.vendor || "—"}</span></div>
              <div><span className="text-xs text-slate-400 block">Recorded By</span><span>{detailItem.recordedBy?.fullName || "System"}</span></div>
              <div className="col-span-2"><span className="text-xs text-slate-400 block">Description</span><span>{detailItem.description || "—"}</span></div>
              <div className="col-span-2"><span className="text-xs text-slate-400 block">Notes</span><span>{detailItem.notes || "—"}</span></div>
            </div>
            <div className="flex justify-end pt-3 border-t border-slate-100 dark:border-slate-800">
              <button onClick={() => setDetailItem(null)} className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-bold cursor-pointer">Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Expense Modal */}
      {formModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs" onClick={() => setFormModal(null)}>
          <form
            onSubmit={handleSaveExpense}
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-lg rounded-2xl border p-6 shadow-2xl space-y-4 ${
              isDark ? "bg-[#0d1c33] border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-lg font-extrabold">{formModal.mode === "edit" ? "Edit Expense" : "Record Project Expense"}</h3>
              <button type="button" onClick={() => setFormModal(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer"><X className="h-5 w-5" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <label className="text-xs font-bold text-slate-400 block mb-1">Project *</label>
                <select
                  required
                  value={formData.projectId}
                  onChange={(e) => setFormData({ ...formData, projectId: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? "bg-[#0a1628] border-slate-700 text-white" : "bg-white border-slate-200"}`}
                >
                  <option value="">Select Project</option>
                  {projects.map((p) => (<option key={p.id} value={p.id}>{p.projectName}</option>))}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-400 block mb-1">Category *</label>
                <select
                  required
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? "bg-[#0a1628] border-slate-700 text-white" : "bg-white border-slate-200"}`}
                >
                  {EXPENSE_CATEGORIES.map((c) => (<option key={c} value={c}>{c}</option>))}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-400 block mb-1">Amount (ETB) *</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={formData.amount}
                  onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? "bg-[#0a1628] border-slate-700 text-white" : "bg-white border-slate-200"}`}
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-400 block mb-1">Expense Date *</label>
                <input
                  type="date"
                  required
                  value={formData.expenseDate}
                  onChange={(e) => setFormData({ ...formData, expenseDate: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? "bg-[#0a1628] border-slate-700 text-white" : "bg-white border-slate-200"}`}
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-400 block mb-1">Payee / Vendor</label>
                <input
                  type="text"
                  value={formData.payee}
                  onChange={(e) => setFormData({ ...formData, payee: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? "bg-[#0a1628] border-slate-700 text-white" : "bg-white border-slate-200"}`}
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-400 block mb-1">Payment Method</label>
                <select
                  value={formData.paymentMethod}
                  onChange={(e) => setFormData({ ...formData, paymentMethod: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? "bg-[#0a1628] border-slate-700 text-white" : "bg-white border-slate-200"}`}
                >
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="CASH">Cash</option>
                  <option value="CHECK">Cheque</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-bold text-slate-400 block mb-1">Description *</label>
                <input
                  type="text"
                  required
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? "bg-[#0a1628] border-slate-700 text-white" : "bg-white border-slate-200"}`}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-bold text-slate-400 block mb-1">Notes</label>
                <textarea
                  rows="2"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? "bg-[#0a1628] border-slate-700 text-white" : "bg-white border-slate-200"}`}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button type="button" onClick={() => setFormModal(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-bold disabled:opacity-50 cursor-pointer">
                {saving ? "Saving..." : formModal.mode === "edit" ? "Update Expense" : "Record Expense"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
