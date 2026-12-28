import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import {
  CreditCard,
  Package,
  Wrench,
  Users,
  Layers,
  Calculator,
  Search,
  Eye,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  ChevronLeft,
  ChevronRight,
  FileText,
  ExternalLink,
  X,
} from "lucide-react";
import { accountantApi } from "../../services/accountant/accountantApi.js";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import AccountantKpiCard from "../../components/accountant/AccountantKpiCard.jsx";

const CATEGORY_BADGES = {
  MATERIAL: {
    label: "Material",
    cls: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/15 dark:text-blue-400 dark:border-blue-500/30",
  },
  EQUIPMENT: {
    label: "Equipment",
    cls: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-400 dark:border-amber-500/30",
  },
  LABOR: {
    label: "Labor",
    cls: "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-400 dark:border-indigo-500/30",
  },
  OTHER: {
    label: "Other",
    cls: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-700/40 dark:text-slate-300 dark:border-slate-700",
  },
};

export default function AccountantExpensesPage() {
  const { isDark } = useTheme();
  const [searchParams] = useSearchParams();

  const [projects, setProjects] = useState([]);
  const [records, setRecords] = useState([]);
  const [summary, setSummary] = useState({
    materialCost: 0,
    equipmentCost: 0,
    laborCost: 0,
    otherCosts: 0,
    totalProjectExpenses: 0,
    pendingTotal: 0,
    missingPriceCount: 0,
  });
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  // Filters & sorting
  const [projectId, setProjectId] = useState(searchParams.get("projectId") || "all");
  const [category, setCategory] = useState("all");
  const [verificationStatus, setVerificationStatus] = useState(
    searchParams.get("approvalStatus") === "PENDING" ? "PENDING" : "all"
  );
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  // Details & Review/Payment Modals
  const [detailItem, setDetailItem] = useState(null);
  const [reviewingId, setReviewingId] = useState(null);
  const [payModal, setPayModal] = useState(null);
  const [payForm, setPayForm] = useState({
    paymentDate: new Date().toISOString().split("T")[0],
    paymentMethod: "BANK_TRANSFER",
    referenceNumber: "",
    notes: "",
  });
  const [savingPay, setSavingPay] = useState(false);

  useEffect(() => {
    setPage(1);
  }, [projectId, category, verificationStatus, startDate, endDate, search]);

  useEffect(() => {
    fetchProjectExpenses();
  }, [projectId, category, verificationStatus, startDate, endDate, search, page]);

  const fetchProjectExpenses = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await accountantApi.getCentralizedProjectExpenses({
        projectId: projectId !== "all" ? projectId : undefined,
        category,
        verificationStatus,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        search: search.trim() || undefined,
        sortBy: "date",
        sortDir: "desc",
        page,
        limit: 15,
      });

      if (res.success && res.data) {
        const projList = res.data.projects || [];
        setProjects(projList);
        setSummary(
          res.data.summary || {
            materialCost: 0,
            equipmentCost: 0,
            laborCost: 0,
            otherCosts: 0,
            totalProjectExpenses: 0,
            pendingTotal: 0,
            missingPriceCount: 0,
          }
        );
        setRecords(res.data.records || []);
        setPagination(res.data.pagination || { page: 1, total: 0, totalPages: 1 });
      } else {
        setError(res.error || "Failed to load project expenses");
      }
    } catch {
      setError("Error loading project expenses");
    } finally {
      setLoading(false);
    }
  };

  const handleReviewExpense = async (rec, approvalStatus) => {
    if (!rec.id?.startsWith("pe-")) return;
    const reason =
      approvalStatus === "REJECTED"
        ? window.prompt("Please enter a reason for rejecting this expense:")
        : window.prompt("Optional approval note:", "Verified by Accountant");
    if (reason === null) return;
    if (approvalStatus === "REJECTED" && !reason.trim()) {
      alert("Rejection reason is required.");
      return;
    }
    setReviewingId(rec.rawId);
    try {
      const res = await accountantApi.reviewExpense(rec.rawId, {
        approvalStatus,
        rejectionReason: approvalStatus === "REJECTED" ? reason.trim() : undefined,
        notes: approvalStatus === "APPROVED" ? reason.trim() || undefined : undefined,
      });
      if (res.success) {
        setToast(`Expense ${rec.referenceNumber} ${approvalStatus.toLowerCase()}.`);
        setTimeout(() => setToast(""), 4000);
        fetchProjectExpenses();
      } else {
        alert(res.error || "Failed to review expense");
      }
    } finally {
      setReviewingId(null);
    }
  };

  const handleConfirmOfflinePayment = async (e) => {
    e.preventDefault();
    if (!payModal?.rawId) return;
    if (!payForm.referenceNumber.trim()) {
      alert("Payment reference number is required.");
      return;
    }
    setSavingPay(true);
    try {
      const res = await accountantApi.recordExpensePayment(payModal.rawId, {
        paymentDate: payForm.paymentDate,
        paymentMethod: payForm.paymentMethod,
        referenceNumber: payForm.referenceNumber.trim(),
        notes: payForm.notes.trim() || undefined,
      });
      if (res.success) {
        setPayModal(null);
        setToast(`Offline payment confirmed for ${payModal.referenceNumber}.`);
        setTimeout(() => setToast(""), 4000);
        fetchProjectExpenses();
      } else {
        alert(res.error || "Failed to confirm payment");
      }
    } finally {
      setSavingPay(false);
    }
  };

  const fmtETB = (v) => `ETB ${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
  const fmtShortDate = (d) => {
    if (!d) return "—";
    const dt = new Date(d);
    return Number.isNaN(dt.getTime()) ? "—" : `${dt.getDate()}/${dt.getMonth() + 1}/${dt.getFullYear()}`;
  };

  const selectedProjectObj = projects.find((p) => p.id === projectId);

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
          <button onClick={fetchProjectExpenses} className="underline font-bold text-xs cursor-pointer">
            Retry
          </button>
        </div>
      )}

      {summary.missingPriceCount > 0 && (
        <div className="p-3.5 rounded-xl border border-amber-300 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:border-amber-700 dark:text-amber-300 text-xs sm:text-sm flex items-center gap-2.5">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            <strong>{summary.missingPriceCount}</strong> consumed material or equipment usage record(s) do not have an
            applicable unit price/rate set and are flagged as <strong>Price Missing</strong> rather than counted as zero.
          </span>
        </div>
      )}

      {/* Project Scope Header */}
      <div
        className={`p-4 sm:p-5 rounded-2xl border ${
          isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
        } flex flex-col sm:flex-row sm:items-center justify-between gap-3`}
      >
        <div>
          <h1 className="text-lg font-extrabold text-slate-900 dark:text-white">Project Expenses</h1>
          <p className="text-xs text-slate-400">
            {selectedProjectObj
              ? `${selectedProjectObj.projectName} (${selectedProjectObj.projectCode}) — Centralized financial expenditure`
              : "Centralized expenditure across Material, Equipment, Labor, and Other operational costs"}
          </p>
        </div>

        <div className="flex items-center gap-2">
            <select
            value={projects.length === 1 ? projects[0].id : projectId}
            onChange={(e) => setProjectId(e.target.value)}
            aria-label="Select assigned project"
            className={`px-3 py-2 rounded-xl border text-sm font-semibold min-w-[230px] ${
              isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-slate-50 border-slate-200 text-slate-800"
            }`}
          >
            {projects.length > 1 && <option value="all">All Assigned Projects ({projects.length})</option>}
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.projectName} ({p.projectCode})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 5 Financial Summary Cards */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className={`h-24 rounded-2xl border animate-pulse ${
                isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"
              }`}
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          <AccountantKpiCard label="Material Cost" value={fmtETB(summary.materialCost)} icon={Package} tone="blue" isDark={isDark} />
          <AccountantKpiCard label="Equipment Cost" value={fmtETB(summary.equipmentCost)} icon={Wrench} tone="amber" isDark={isDark} />
          <AccountantKpiCard label="Labor Cost" value={fmtETB(summary.laborCost)} icon={Users} tone="indigo" isDark={isDark} />
          <AccountantKpiCard label="Other Costs" value={fmtETB(summary.otherCosts)} icon={Layers} tone="slate" isDark={isDark} />
          <AccountantKpiCard label="Total Project Expenses" value={fmtETB(summary.totalProjectExpenses)} icon={Calculator} tone="emerald" isDark={isDark} />
        </div>
      )}

      {/* Centralized Expense Records Table Card */}
      <div
        className={`p-5 rounded-2xl border ${
          isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
        } space-y-4`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3.5">
          <div className="flex items-center gap-2">
            <CreditCard className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">Expenses History</h2>
              <p className="text-xs text-slate-400">
                Unified ledger reconciled from Material, Equipment, Labor, and Other cost sources
              </p>
            </div>
          </div>
          {summary.pendingTotal > 0 && (
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 w-fit">
              Pending Verification: {fmtETB(summary.pendingTotal)}
            </span>
          )}
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[210px] flex-1 max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search description or reference..."
              className={`w-full pl-9 pr-3 py-1.5 rounded-xl border text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-slate-50 border-slate-200 text-slate-800"
              }`}
            />
          </div>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter by expense category"
            className={`px-3 py-1.5 rounded-xl border text-sm font-semibold ${
              isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"
            }`}
          >
            <option value="all">All Categories</option>
            <option value="MATERIAL">Material</option>
            <option value="EQUIPMENT">Equipment</option>
            <option value="LABOR">Labor</option>
            <option value="OTHER">Other</option>
          </select>

          <select
            value={verificationStatus}
            onChange={(e) => setVerificationStatus(e.target.value)}
            aria-label="Filter by verification status"
            className={`px-3 py-1.5 rounded-xl border text-sm font-semibold ${
              isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"
            }`}
          >
            <option value="all">All Status</option>
            <option value="VERIFIED">Verified</option>
            <option value="PENDING">Pending</option>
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

        {/* Unified Table */}
        <div className={`overflow-x-auto custom-scrollbar rounded-xl border ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <table className="w-full text-left text-xs sm:text-sm border-collapse">
            <thead className={isDark ? "bg-[#0e1d35]" : "bg-slate-50"}>
              <tr
                className={`border-b text-[11px] font-bold uppercase tracking-wider whitespace-nowrap ${
                  isDark ? "border-slate-800 text-slate-300" : "border-slate-200 text-slate-600"
                }`}
              >
                <th className="py-2.5 px-3">Expense Date</th>
                <th className="py-2.5 px-3">Expense Description</th>
                <th className="py-2.5 px-3">Project</th>
                <th className="py-2.5 px-3 text-center">Category</th>
                <th className="py-2.5 px-3 text-right">Qty</th>
                <th className="py-2.5 px-3 text-center">Unit</th>
                <th className="py-2.5 px-3 text-right">Unit Price</th>
                <th className="py-2.5 px-3 text-right">Total Amount</th>
                <th className="py-2.5 px-3">Source</th>
                <th className="py-2.5 px-3 text-center">Verification</th>
                <th className="py-2.5 px-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {loading ? (
                <tr>
                  <td colSpan="11" className="py-10 text-center text-sm text-slate-400 animate-pulse">
                    Loading centralized project expenses...
                  </td>
                </tr>
              ) : records.length === 0 ? (
                <tr>
                  <td colSpan="11" className="py-10 text-center text-sm text-slate-500">
                    No project expenses match the selected filters.
                  </td>
                </tr>
              ) : (
                records.map((rec) => {
                  const catBadge = CATEGORY_BADGES[rec.categoryGroup] || CATEGORY_BADGES.OTHER;
                  const isVerified = rec.verificationStatus === "VERIFIED";
                  const isDirectPE = rec.id?.startsWith("pe-");
                  return (
                    <tr key={rec.id} className="whitespace-nowrap hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-3 font-mono text-xs text-slate-600 dark:text-slate-300">
                        {fmtShortDate(rec.expenseDate)}
                      </td>
                      <td className="py-2.5 px-3 max-w-[240px]">
                        <span className="block font-semibold text-slate-900 dark:text-slate-100 truncate" title={rec.description}>
                          {rec.description}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 max-w-[170px]">
                        <span className="block font-semibold text-slate-800 dark:text-slate-200 truncate" title={`${rec.projectName} (${rec.projectCode})`}>
                          {rec.projectName}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${catBadge.cls}`}>
                          {catBadge.label}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                        {rec.quantity !== null && rec.quantity !== undefined ? Number(rec.quantity).toLocaleString() : "—"}
                      </td>
                      <td className="py-2.5 px-3 text-center text-xs text-slate-500 dark:text-slate-400">
                        {rec.unit || "—"}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs">
                        {rec.priceMissing ? (
                          <span className="text-amber-600 dark:text-amber-400 font-bold">Price Missing</span>
                        ) : rec.unitPrice !== null && rec.unitPrice !== undefined ? (
                          fmtETB(rec.unitPrice)
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                        {rec.totalAmount !== null && rec.totalAmount !== undefined ? fmtETB(rec.totalAmount) : "—"}
                      </td>
                      <td className="py-2.5 px-3 text-xs text-slate-600 dark:text-slate-300 max-w-[160px] truncate" title={rec.sourceLabel}>
                        {rec.sourceLabel}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                            isVerified
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/30"
                              : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-400 dark:border-amber-500/30"
                          }`}
                        >
                          {isVerified ? "Verified" : "Pending"}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <div className="inline-flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => setDetailItem(rec)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 cursor-pointer"
                            title="View Full Details"
                          >
                            <Eye className="h-4 w-4" />
                          </button>

                          {isDirectPE && rec.approvalStatus === "PENDING" && (
                            <>
                              <button
                                type="button"
                                disabled={reviewingId === rec.rawId}
                                onClick={() => handleReviewExpense(rec, "APPROVED")}
                                className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                                title="Approve Expense"
                              >
                                <CheckCircle2 className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                disabled={reviewingId === rec.rawId}
                                onClick={() => handleReviewExpense(rec, "REJECTED")}
                                className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                                title="Reject Expense"
                              >
                                <XCircle className="h-4 w-4" />
                              </button>
                            </>
                          )}

                          {isDirectPE && isVerified && rec.paymentStatus !== "PAID" && (
                            <button
                              type="button"
                              onClick={() => {
                                setPayModal(rec);
                                setPayForm({
                                  paymentDate: new Date().toISOString().split("T")[0],
                                  paymentMethod: "BANK_TRANSFER",
                                  referenceNumber: rec.referenceNumber || "",
                                  notes: "",
                                });
                              }}
                              className="px-2 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold cursor-pointer"
                            >
                              Confirm Pay
                            </button>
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
              ? "Showing 0 of 0 records"
              : `Showing ${(pagination.page - 1) * (pagination.limit || 15) + 1}–${Math.min(
                  pagination.page * (pagination.limit || 15),
                  pagination.total
                )} of ${pagination.total} records`}
          </span>
          <div className="flex items-center gap-2">
            <span className="font-medium mr-1">
              Page {pagination.page} of {pagination.totalPages || 1}
            </span>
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
              disabled={pagination.page >= (pagination.totalPages || 1)}
              onClick={() => setPage((p) => Math.min(pagination.totalPages || 1, p + 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
            >
              Next <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Expense Details Modal */}
      {detailItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
          onClick={() => setDetailItem(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-xl rounded-2xl border p-6 shadow-2xl space-y-4 ${
              isDark ? "bg-[#0d1c33] border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <div className="flex items-start justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-lg font-extrabold">Expense Details</h3>
                <p className="text-xs text-slate-400">
                  {detailItem.referenceNumber} • {detailItem.sourceLabel}
                </p>
              </div>
              <button onClick={() => setDetailItem(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-slate-400 block">Project</span>
                <span className="font-bold">
                  {detailItem.projectName} ({detailItem.projectCode})
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Expense Date</span>
                <span className="font-mono font-semibold">{fmtShortDate(detailItem.expenseDate)}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Category</span>
                <span className="font-bold">{detailItem.categoryGroup} ({detailItem.subCategory})</span>
              </div>
              <div>
                <span className="text-slate-400 block">Verification Status</span>
                <span className="font-bold">{detailItem.verificationStatus}</span>
              </div>
              {detailItem.quantity !== null && detailItem.quantity !== undefined && (
                <div>
                  <span className="text-slate-400 block">Quantity &amp; Unit</span>
                  <span className="font-mono font-semibold">
                    {detailItem.quantity} {detailItem.unit || ""}
                  </span>
                </div>
              )}
              {detailItem.unitPrice !== null && detailItem.unitPrice !== undefined && (
                <div>
                  <span className="text-slate-400 block">Applicable Unit Price</span>
                  <span className="font-mono font-semibold">{fmtETB(detailItem.unitPrice)}</span>
                </div>
              )}
              <div>
                <span className="text-slate-400 block">Total Amount</span>
                <span className="font-mono font-extrabold text-sm text-blue-600 dark:text-cyan-400">
                  {detailItem.totalAmount !== null ? fmtETB(detailItem.totalAmount) : "Price Missing"}
                </span>
              </div>
              {detailItem.recordedByName && (
                <div>
                  <span className="text-slate-400 block">Recorded By</span>
                  <span className="font-semibold">{detailItem.recordedByName}</span>
                </div>
              )}
            </div>

            {detailItem.categoryGroup === "LABOR" && detailItem.grossLaborCost !== null && (
              <div className={`p-3 rounded-xl border text-xs grid grid-cols-2 gap-2 ${isDark ? "bg-[#0a1628] border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                <div>
                  <span className="text-slate-400 block">Gross Labor Cost</span>
                  <span className="font-mono font-bold">{fmtETB(detailItem.grossLaborCost)}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Employee Deductions</span>
                  <span className="font-mono font-bold">{fmtETB(detailItem.employeeDeductions)}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Net Cash Paid</span>
                  <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">{fmtETB(detailItem.netCashPaid)}</span>
                </div>
                {detailItem.employerContributions !== null && (
                  <div>
                    <span className="text-slate-400 block">Employer Contributions</span>
                    <span className="font-mono font-bold">{fmtETB(detailItem.employerContributions)}</span>
                  </div>
                )}
              </div>
            )}

            <div className="text-xs">
              <span className="text-slate-400 block mb-1">Description</span>
              <p className="font-medium text-slate-800 dark:text-slate-200">{detailItem.description}</p>
            </div>

            {detailItem.notes && (
              <div className="text-xs">
                <span className="text-slate-400 block mb-1">Notes</span>
                <p className="text-slate-600 dark:text-slate-300">{detailItem.notes}</p>
              </div>
            )}

            {detailItem.attachments && detailItem.attachments.length > 0 && (
              <div className="text-xs space-y-1.5">
                <span className="text-slate-400 block">Supporting Documents</span>
                <div className="flex flex-wrap gap-2">
                  {detailItem.attachments.map((url, idx) => (
                    <a
                      key={idx}
                      href={typeof url === "string" ? url : url?.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-200 dark:border-blue-800 text-blue-600 dark:text-cyan-400 font-semibold hover:underline"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      Document {idx + 1}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                onClick={() => setDetailItem(null)}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Offline Payment Confirmation Modal */}
      {payModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
          onClick={() => setPayModal(null)}
        >
          <form
            onSubmit={handleConfirmOfflinePayment}
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl space-y-4 ${
              isDark ? "bg-[#0d1c33] border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-lg font-extrabold">Confirm Offline Payment</h3>
              <button type="button" onClick={() => setPayModal(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <span className="text-slate-400 block">Expense</span>
                <span className="font-bold text-sm">{payModal.description}</span>
                <span className="block font-mono text-blue-600 dark:text-cyan-400 mt-0.5">{fmtETB(payModal.totalAmount)}</span>
              </div>
              <div>
                <label className="text-slate-400 font-bold block mb-1">Payment Date *</label>
                <input
                  type="date"
                  required
                  value={payForm.paymentDate}
                  onChange={(e) => setPayForm((f) => ({ ...f, paymentDate: e.target.value }))}
                  className={`w-full px-3 py-2 rounded-xl border text-sm ${
                    isDark ? "bg-[#0a1628] border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
                  }`}
                />
              </div>
              <div>
                <label className="text-slate-400 font-bold block mb-1">Payment Method *</label>
                <select
                  value={payForm.paymentMethod}
                  onChange={(e) => setPayForm((f) => ({ ...f, paymentMethod: e.target.value }))}
                  className={`w-full px-3 py-2 rounded-xl border text-sm ${
                    isDark ? "bg-[#0a1628] border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
                  }`}
                >
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="CHEQUE">Cheque</option>
                  <option value="CASH">Cash</option>
                </select>
              </div>
              <div>
                <label className="text-slate-400 font-bold block mb-1">Reference / Voucher # *</label>
                <input
                  type="text"
                  required
                  value={payForm.referenceNumber}
                  onChange={(e) => setPayForm((f) => ({ ...f, referenceNumber: e.target.value }))}
                  className={`w-full px-3 py-2 rounded-xl border text-sm ${
                    isDark ? "bg-[#0a1628] border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
                  }`}
                />
              </div>
              <div>
                <label className="text-slate-400 font-bold block mb-1">Notes</label>
                <input
                  type="text"
                  value={payForm.notes}
                  onChange={(e) => setPayForm((f) => ({ ...f, notes: e.target.value }))}
                  placeholder="Optional payment remarks"
                  className={`w-full px-3 py-2 rounded-xl border text-sm ${
                    isDark ? "bg-[#0a1628] border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
                  }`}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setPayModal(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingPay}
                className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-bold disabled:opacity-50 cursor-pointer"
              >
                {savingPay ? "Confirming..." : "Confirm Payment"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
