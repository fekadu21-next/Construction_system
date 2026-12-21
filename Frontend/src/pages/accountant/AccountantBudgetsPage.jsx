import { useState, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Briefcase,
  Calculator,
  CreditCard,
  ShieldCheck,
  Search,
  Eye,
  Edit3,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  X,
} from "lucide-react";
import { accountantApi } from "../../services/accountant/accountantApi.js";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { useAuth } from "../../contexts/AuthContext.jsx";

const PAGE_SIZE = 8;

export default function AccountantBudgetsPage() {
  const { isDark } = useTheme();
  const { user } = useAuth();
  const isGM = ["GENERAL_MANAGER", "ADMIN"].includes((user?.role || "").toUpperCase());
  const [searchParams] = useSearchParams();
  const initialProjectId = searchParams.get("projectId") || "";

  const [projects, setProjects] = useState([]);
  const [summary, setSummary] = useState({ totalAllocatedBudget: 0, totalSpent: 0, totalRemaining: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  // Filters & sorting & pagination
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [budgetStatusFilter, setBudgetStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("utilization");
  const [sortDir, setSortDir] = useState("desc");
  const [page, setPage] = useState(1);

  // Modals
  const [detailProject, setDetailProject] = useState(null);
  const [detailExpenses, setDetailExpenses] = useState([]);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [editModal, setEditModal] = useState(null);
  const [editBudgetVal, setEditBudgetVal] = useState("");
  const [editReason, setEditReason] = useState("");
  const [saving, setSaving] = useState(false);

  // PM Budget Adjustment Requests
  const [adjustments, setAdjustments] = useState([]);
  const [reviewingId, setReviewingId] = useState(null);

  useEffect(() => {
    fetchBudgets();
  }, []);

  useEffect(() => {
    if (initialProjectId && projects.length > 0) {
      const match = projects.find((p) => p.id === initialProjectId);
      if (match) handleOpenDetail(match);
    }
  }, [initialProjectId, projects.length]);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, budgetStatusFilter, sortBy, sortDir]);

  const fetchBudgets = async () => {
    setLoading(true);
    setError("");
    try {
      const [res, adjRes] = await Promise.all([
        accountantApi.getBudgets(),
        accountantApi.getBudgetAdjustments(),
      ]);
      if (res.success && res.data) {
        setProjects(res.data.projects || []);
        setSummary(res.data.summary || { totalAllocatedBudget: 0, totalSpent: 0, totalRemaining: 0 });
      } else {
        setError(res.error || "Failed to load project budgets");
      }
      if (adjRes.success && Array.isArray(adjRes.data)) {
        setAdjustments(adjRes.data);
      }
    } catch {
      setError("Error loading project budgets");
    } finally {
      setLoading(false);
    }
  };

  const handleReviewAdjustment = async (adj, status) => {
    const actionLabel = status === "APPROVED" ? "approve" : "reject";
    const comment = window.prompt(
      `Optional note to ${actionLabel} budget request ${adj.requestNumber}:`,
      status === "APPROVED" ? "Approved by Accountant" : ""
    );
    if (comment === null) return;
    setReviewingId(adj.id);
    try {
      const res = await accountantApi.reviewBudgetAdjustment(adj.id, {
        status,
        reviewComment: comment.trim() || undefined,
      });
      if (res.success) {
        setToast(`Budget adjustment ${adj.requestNumber} ${status.toLowerCase()}.`);
        setTimeout(() => setToast(""), 4000);
        fetchBudgets();
      } else {
        alert(res.error || "Failed to review budget adjustment");
      }
    } finally {
      setReviewingId(null);
    }
  };

  const handleOpenDetail = async (proj) => {
    setDetailProject(proj);
    setDetailExpenses([]);
    setLoadingDetail(true);
    try {
      const res = await accountantApi.getExpenses({ projectId: proj.id, limit: 50 });
      if (res.success && res.data) {
        setDetailExpenses(res.data.expenses || []);
      }
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleOpenEdit = (proj) => {
    setEditModal(proj);
    setEditBudgetVal(String(proj.allocatedBudget || 0));
    setEditReason("");
  };

  const handleSaveBudget = async (e) => {
    e.preventDefault();
    if (!editModal) return;
    const amt = Number(editBudgetVal);
    if (isNaN(amt) || amt < 0) {
      alert("Please enter a valid positive budget amount.");
      return;
    }
    setSaving(true);
    try {
      const res = await accountantApi.updateProjectBudget(editModal.id, {
        budget: amt,
        reason: editReason.trim() || "Budget updated by Accountant",
      });
      if (res.success) {
        setEditModal(null);
        setToast(`Budget updated for ${editModal.projectName}`);
        setTimeout(() => setToast(""), 4000);
        fetchBudgets();
      } else {
        alert(res.error || "Failed to update budget");
      }
    } finally {
      setSaving(false);
    }
  };

  const toggleSort = (col) => {
    if (sortBy === col) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortBy(col);
      setSortDir("desc");
    }
  };

  const filtered = useMemo(() => {
    let list = [...projects];
    if (statusFilter !== "all") {
      list = list.filter((p) => (p.status || "").toUpperCase() === statusFilter);
    }
    if (budgetStatusFilter !== "all") {
      list = list.filter((p) => p.budgetStatus === budgetStatusFilter);
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (p) =>
          (p.projectName || "").toLowerCase().includes(q) ||
          (p.projectCode || "").toLowerCase().includes(q) ||
          (p.projectManager || "").toLowerCase().includes(q)
      );
    }
    list.sort((a, b) => {
      const dir = sortDir === "asc" ? 1 : -1;
      if (sortBy === "projectName") return (a.projectName || "").localeCompare(b.projectName || "") * dir;
      return (Number(a[sortBy] || 0) - Number(b[sortBy] || 0)) * dir;
    });
    return list;
  }, [projects, search, statusFilter, budgetStatusFilter, sortBy, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const activeProjectsCount = projects.filter((p) => (p.status || "").toUpperCase() === "ACTIVE" || (p.status || "").toUpperCase() === "IN_PROGRESS").length || projects.length;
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
          <button onClick={fetchBudgets} className="underline font-bold text-xs cursor-pointer">Retry</button>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className={`p-4 rounded-xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/90 shadow-2xs"}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Total Allocated Budget</span>
            <Calculator className="h-4 w-4 text-blue-500" />
          </div>
          <p className="text-2xl font-black text-blue-600 dark:text-blue-400 mt-1.5 font-mono truncate">{fmtETB(summary.totalAllocatedBudget)}</p>
        </div>
        <div className={`p-4 rounded-xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/90 shadow-2xs"}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Total Spent</span>
            <CreditCard className="h-4 w-4 text-rose-500" />
          </div>
          <p className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-1.5 font-mono truncate">{fmtETB(summary.totalSpent)}</p>
        </div>
        <div className={`p-4 rounded-xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/90 shadow-2xs"}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Remaining Budget</span>
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1.5 font-mono truncate">{fmtETB(summary.totalRemaining)}</p>
        </div>
        <div className={`p-4 rounded-xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/90 shadow-2xs"}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Active Projects</span>
            <Briefcase className="h-4 w-4 text-indigo-500" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 font-mono">{activeProjectsCount}</p>
        </div>
      </div>

      {/* Project Budgets Table Card */}
      <div className={`p-5 rounded-2xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"} space-y-4`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3.5">
          <div className="flex items-center gap-2">
            <Briefcase className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">Project Budgets</h2>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search project, code, manager..."
                className={`w-full pl-9 pr-3 py-1.5 rounded-xl border text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                  isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-slate-50 border-slate-200 text-slate-800"
                }`}
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={`px-3 py-1.5 rounded-xl border text-sm font-semibold ${
                isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"
              }`}
            >
              <option value="all">All Project Status</option>
              <option value="PLANNED">Planned</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="ACTIVE">Active</option>
              <option value="COMPLETED">Completed</option>
            </select>

            <select
              value={budgetStatusFilter}
              onChange={(e) => setBudgetStatusFilter(e.target.value)}
              className={`px-3 py-1.5 rounded-xl border text-sm font-semibold ${
                isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"
              }`}
            >
              <option value="all">All Budget Status</option>
              <option value="WITHIN_BUDGET">Within Budget</option>
              <option value="NEAR_LIMIT">Near Limit</option>
              <option value="OVER_BUDGET">Over Budget</option>
            </select>
          </div>
        </div>

        <div className={`overflow-x-auto rounded-xl border ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <table className="w-full text-left text-sm border-collapse">
            <thead className={isDark ? "bg-[#0e1d35]" : "bg-slate-50"}>
              <tr className={`border-b text-xs font-bold uppercase tracking-wider whitespace-nowrap ${isDark ? "border-slate-800 text-slate-300" : "border-slate-200 text-slate-600"}`}>
                <th className="py-2.5 px-3 cursor-pointer" onClick={() => toggleSort("projectName")}>
                  <span className="inline-flex items-center gap-1">Project Name <ArrowUpDown className="h-3 w-3" /></span>
                </th>
                <th className="py-2.5 px-3">Code</th>
                <th className="py-2.5 px-3">Project Manager</th>
                <th className="py-2.5 px-3 text-right cursor-pointer" onClick={() => toggleSort("allocatedBudget")}>
                  <span className="inline-flex items-center gap-1">Total Budget <ArrowUpDown className="h-3 w-3" /></span>
                </th>
                <th className="py-2.5 px-3 text-right">Labor</th>
                <th className="py-2.5 px-3 text-right">Procurement</th>
                <th className="py-2.5 px-3 text-right">Equipment</th>
                <th className="py-2.5 px-3 text-right">Other</th>
                <th className="py-2.5 px-3 text-right cursor-pointer" onClick={() => toggleSort("spent")}>
                  <span className="inline-flex items-center gap-1">Total Spent <ArrowUpDown className="h-3 w-3" /></span>
                </th>
                <th className="py-2.5 px-3 text-right cursor-pointer" onClick={() => toggleSort("remaining")}>
                  <span className="inline-flex items-center gap-1">Remaining <ArrowUpDown className="h-3 w-3" /></span>
                </th>
                <th className="py-2.5 px-3 text-center cursor-pointer" onClick={() => toggleSort("utilization")}>
                  <span className="inline-flex items-center gap-1">Utilization <ArrowUpDown className="h-3 w-3" /></span>
                </th>
                <th className="py-2.5 px-3 text-center">Budget Status</th>
                <th className="py-2.5 px-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {loading ? (
                <tr>
                  <td colSpan="13" className="py-10 text-center text-sm text-slate-400 animate-pulse">Loading project budgets...</td>
                </tr>
              ) : paginated.length === 0 ? (
                <tr>
                  <td colSpan="13" className="py-10 text-center text-sm text-slate-500">No projects match the selected filters.</td>
                </tr>
              ) : (
                paginated.map((p) => {
                  const statusBadge =
                    p.budgetStatus === "OVER_BUDGET"
                      ? { label: "Over Budget", cls: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-400" }
                      : p.budgetStatus === "NEAR_LIMIT"
                      ? { label: "Near Limit", cls: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-400" }
                      : { label: "Within Budget", cls: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-400" };
                  return (
                    <tr key={p.id} className="whitespace-nowrap hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-slate-100 max-w-[190px]">
                        <span className="block truncate" title={p.projectName}>{p.projectName}</span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-500 dark:text-slate-400">{p.projectCode}</td>
                      <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">{p.projectManager || "—"}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold">{Number(p.allocatedBudget || 0).toLocaleString()}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">{Number(p.laborBudget || 0).toLocaleString()}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">{Number(p.procurementBudget || 0).toLocaleString()}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">{Number(p.equipmentBudget || 0).toLocaleString()}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">{Number(p.otherBudget || 0).toLocaleString()}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-rose-600 dark:text-rose-400">{Number(p.spent || 0).toLocaleString()}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">{Number(p.remaining || 0).toLocaleString()}</td>
                      <td className="py-2.5 px-3 min-w-[120px]">
                        <div className="flex items-center gap-2">
                          <div className="w-16 h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${p.utilization > 100 ? "bg-rose-500" : p.utilization >= 85 ? "bg-amber-500" : "bg-blue-600"}`}
                              style={{ width: `${Math.min(100, p.utilization)}%` }}
                            />
                          </div>
                          <span className="font-mono text-xs font-bold">{p.utilization}%</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${statusBadge.cls}`}>
                          {p.budgetStatus === "OVER_BUDGET" && <AlertTriangle className="h-3 w-3" />}
                          {statusBadge.label}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleOpenDetail(p)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 cursor-pointer"
                            title="View Details"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          {isGM && (
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(p)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-slate-800 cursor-pointer"
                              title="Update Budget (GM Only)"
                            >
                              <Edit3 className="h-4 w-4" />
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
            {filtered.length === 0
              ? "Showing 0 of 0 projects"
              : `Showing ${(safePage - 1) * PAGE_SIZE + 1}–${Math.min(safePage * PAGE_SIZE, filtered.length)} of ${filtered.length} projects`}
          </span>
          <div className="flex items-center gap-2">
            <span className="font-medium mr-1">Page {safePage} of {totalPages}</span>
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

      {/* PM Budget Adjustment Requests */}
      <div className={`p-5 rounded-2xl border space-y-4 ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}>
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">Budget Adjustment Requests</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Requests submitted by Project Managers for your assigned project scope
            </p>
          </div>
          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400">
            {adjustments.filter((a) => a.status === "PENDING").length} Pending
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className={`border-b text-xs font-bold uppercase ${isDark ? "border-slate-800 text-slate-400" : "border-slate-200 text-slate-500"}`}>
                <th className="py-2.5 px-3">Request #</th>
                <th className="py-2.5 px-3">Project</th>
                <th className="py-2.5 px-3">Project Manager</th>
                <th className="py-2.5 px-3 text-right">Current</th>
                <th className="py-2.5 px-3 text-right">Proposed</th>
                <th className="py-2.5 px-3">Reason</th>
                <th className="py-2.5 px-3 text-center">Status</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isDark ? "divide-slate-800/80" : "divide-slate-100"}`}>
              {adjustments.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-6 text-center text-slate-500 text-sm">
                    No budget adjustment requests found.
                  </td>
                </tr>
              ) : (
                adjustments.map((adj) => (
                  <tr key={adj.id}>
                    <td className="py-2.5 px-3 font-mono text-xs font-bold text-slate-700 dark:text-slate-300">
                      {adj.requestNumber}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                      {adj.project?.projectName || "—"}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                      {adj.projectManager?.fullName || "—"}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs">{fmtETB(adj.currentBudget)}</td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs font-bold text-blue-600 dark:text-blue-400">
                      {fmtETB(adj.proposedBudget)}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-500 max-w-xs truncate">{adj.reason}</td>
                    <td className="py-2.5 px-3 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                          adj.status === "APPROVED"
                            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400"
                            : adj.status === "REJECTED"
                            ? "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400"
                            : "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400"
                        }`}
                      >
                        {adj.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {adj.status === "PENDING" ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={reviewingId === adj.id}
                            onClick={() => handleReviewAdjustment(adj, "APPROVED")}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={reviewingId === adj.id}
                            onClick={() => handleReviewAdjustment(adj, "REJECTED")}
                            className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                          >
                            Reject
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">{adj.reviewedByName || "Reviewed"}</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Project Budget Details Modal */}
      {detailProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs" onClick={() => setDetailProject(null)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-3xl max-h-[90vh] rounded-2xl border shadow-2xl flex flex-col ${
              isDark ? "bg-[#0d1c33] border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-lg font-extrabold">{detailProject.projectName}</h3>
                <p className="text-sm text-slate-500">{detailProject.projectCode} • Manager: {detailProject.projectManager || "—"}</p>
              </div>
              <button onClick={() => setDetailProject(null)} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5 text-sm">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                  <span className="text-xs text-slate-400 block">Total Budget</span>
                  <span className="font-mono font-bold">{fmtETB(detailProject.allocatedBudget)}</span>
                </div>
                <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                  <span className="text-xs text-slate-400 block">Total Spent</span>
                  <span className="font-mono font-bold text-rose-500">{fmtETB(detailProject.spent)}</span>
                </div>
                <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                  <span className="text-xs text-slate-400 block">Remaining</span>
                  <span className="font-mono font-bold text-emerald-500">{fmtETB(detailProject.remaining)}</span>
                </div>
                <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                  <span className="text-xs text-slate-400 block">Utilization</span>
                  <span className="font-mono font-bold">{detailProject.utilization}%</span>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Related Project Expenses ({detailExpenses.length})</h4>
                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left text-sm border-collapse">
                    <thead className={isDark ? "bg-[#0e1d35]" : "bg-slate-50"}>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-bold uppercase">
                        <th className="py-2 px-3">Ref</th>
                        <th className="py-2 px-3">Category</th>
                        <th className="py-2 px-3">Description</th>
                        <th className="py-2 px-3 text-right">Amount</th>
                        <th className="py-2 px-3 text-center">Date</th>
                        <th className="py-2 px-3 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {loadingDetail ? (
                        <tr><td colSpan="6" className="py-6 text-center text-slate-400">Loading expenses...</td></tr>
                      ) : detailExpenses.length === 0 ? (
                        <tr><td colSpan="6" className="py-6 text-center text-slate-400">No expenses recorded for this project.</td></tr>
                      ) : (
                        detailExpenses.map((ex) => (
                          <tr key={ex.id} className="whitespace-nowrap">
                            <td className="py-2 px-3 font-mono text-blue-600 dark:text-cyan-400">{ex.referenceNumber || "—"}</td>
                            <td className="py-2 px-3">{ex.category}</td>
                            <td className="py-2 px-3 max-w-[200px] truncate">{ex.description || "—"}</td>
                            <td className="py-2 px-3 text-right font-mono font-semibold">{Number(ex.amount || 0).toLocaleString()} ETB</td>
                            <td className="py-2 px-3 text-center font-mono">{fmtShortDate(ex.expenseDate)}</td>
                            <td className="py-2 px-3 text-center">{ex.approvalStatus}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="flex justify-end px-6 py-3.5 border-t border-slate-100 dark:border-slate-800">
              <button onClick={() => setDetailProject(null)} className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-bold cursor-pointer">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Update Budget Modal */}
      {editModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs" onClick={() => setEditModal(null)}>
          <form
            onSubmit={handleSaveBudget}
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl space-y-4 ${
              isDark ? "bg-[#0d1c33] border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-lg font-extrabold">Update Project Budget</h3>
              <button type="button" onClick={() => setEditModal(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer"><X className="h-5 w-5" /></button>
            </div>
            <div className="space-y-3 text-sm">
              <div>
                <span className="text-xs font-bold text-slate-400 block mb-1">Project</span>
                <div className="font-bold">{editModal.projectName} ({editModal.projectCode})</div>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-400 block mb-1">Allocated Budget (ETB) *</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={editBudgetVal}
                  onChange={(e) => setEditBudgetVal(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl border text-sm font-semibold ${
                    isDark ? "bg-[#0a1628] border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
                  }`}
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-400 block mb-1">Revision Reason</label>
                <input
                  type="text"
                  value={editReason}
                  onChange={(e) => setEditReason(e.target.value)}
                  placeholder="Reason for budget update"
                  className={`w-full px-3 py-2 rounded-xl border text-sm ${
                    isDark ? "bg-[#0a1628] border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
                  }`}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button type="button" onClick={() => setEditModal(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-bold disabled:opacity-50 cursor-pointer">
                {saving ? "Saving..." : "Save Budget"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
