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
  Package,
  Users,
  Wrench,
  Layers,
  TrendingUp,
  FileText,
  History,
  X,
} from "lucide-react";
import { accountantApi } from "../../services/accountant/accountantApi.js";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { useAuth } from "../../contexts/AuthContext.jsx";
import AccountantKpiCard from "../../components/accountant/AccountantKpiCard.jsx";

const PAGE_SIZE = 6;

const SORT_OPTIONS = [
  { value: "utilization_desc", label: "Highest Utilization", field: "utilization", dir: "desc" },
  { value: "allocatedBudget_desc", label: "Highest Planned Budget", field: "allocatedBudget", dir: "desc" },
  { value: "spent_desc", label: "Highest Spending", field: "spent", dir: "desc" },
  { value: "remaining_asc", label: "Lowest Remaining Budget", field: "remaining", dir: "asc" },
];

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

  // Filters, sorting & pagination
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [budgetStatusFilter, setBudgetStatusFilter] = useState("all");
  const [sortOption, setSortOption] = useState("utilization_desc");
  const [page, setPage] = useState(1);

  // Project Details Drawer
  const [detailProject, setDetailProject] = useState(null);
  const [detailExpenses, setDetailExpenses] = useState([]);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // GM Edit Budget Modal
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
  }, [search, statusFilter, budgetStatusFilter, sortOption]);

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

    const activeSort = SORT_OPTIONS.find((s) => s.value === sortOption) || SORT_OPTIONS[0];
    const dir = activeSort.dir === "asc" ? 1 : -1;
    list.sort((a, b) => (Number(a[activeSort.field] || 0) - Number(b[activeSort.field] || 0)) * dir);
    return list;
  }, [projects, search, statusFilter, budgetStatusFilter, sortOption]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const activeProjectsCount =
    projects.filter((p) => ["ACTIVE", "IN_PROGRESS"].includes((p.status || "").toUpperCase())).length ||
    projects.length;

  const fmtETB = (v) => `ETB ${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
  const fmtShortDate = (d) => {
    if (!d) return "—";
    const dt = new Date(d);
    return Number.isNaN(dt.getTime()) ? "—" : `${dt.getDate()}/${dt.getMonth() + 1}/${dt.getFullYear()}`;
  };

  const getBudgetStatusBadge = (budgetStatus) => {
    if (budgetStatus === "OVER_BUDGET") {
      return {
        label: "Over Budget",
        cls: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-400 dark:border-rose-500/30",
        barCls: "bg-rose-500",
      };
    }
    if (budgetStatus === "NEAR_LIMIT") {
      return {
        label: "Near Budget Limit",
        cls: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-400 dark:border-amber-500/30",
        barCls: "bg-amber-500",
      };
    }
    return {
      label: "Within Budget",
      cls: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/30",
      barCls: "bg-blue-600",
    };
  };

  const getProjectStatusClass = (status) => {
    const s = (status || "PLANNED").toUpperCase();
    if (s === "IN_PROGRESS" || s === "ACTIVE") {
      return "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30";
    }
    if (s === "ON_HOLD") {
      return "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30";
    }
    return "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30";
  };

  const buildCategoryRows = (proj) => [
    {
      key: "material",
      label: "Material Budget",
      icon: Package,
      allocated: Number(proj.procurementBudget || 0),
      spent: Number(proj.procurementSpent || 0),
      tone: "text-blue-600 dark:text-blue-400",
      bar: "bg-blue-600",
    },
    {
      key: "worker",
      label: "Worker Budget",
      icon: Users,
      allocated: Number(proj.laborBudget || 0),
      spent: Number(proj.laborSpent || 0),
      tone: "text-indigo-600 dark:text-indigo-400",
      bar: "bg-indigo-600",
    },
    {
      key: "equipment",
      label: "Equipment Budget",
      icon: Wrench,
      allocated: Number(proj.equipmentBudget || 0),
      spent: Number(proj.equipmentSpent || 0),
      tone: "text-amber-600 dark:text-amber-400",
      bar: "bg-amber-500",
    },
    {
      key: "other",
      label: "Other Budget",
      icon: Layers,
      allocated: Number(proj.otherBudget || 0),
      spent: Number(proj.otherSpent || 0),
      tone: "text-slate-600 dark:text-slate-400",
      bar: "bg-slate-500",
    },
  ];

  const detailProjectAdjustments = useMemo(() => {
    if (!detailProject) return [];
    return adjustments.filter(
      (a) => a.projectId === detailProject.id || a.project?.id === detailProject.id
    );
  }, [detailProject, adjustments]);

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
          <button onClick={fetchBudgets} className="underline font-bold text-xs cursor-pointer">
            Retry
          </button>
        </div>
      )}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <AccountantKpiCard label="Total Allocated Budget" value={fmtETB(summary.totalAllocatedBudget)} icon={Calculator} tone="blue" isDark={isDark} />
        <AccountantKpiCard label="Total Spent" value={fmtETB(summary.totalSpent)} icon={CreditCard} tone="rose" isDark={isDark} />
        <AccountantKpiCard label="Remaining Budget" value={fmtETB(summary.totalRemaining)} icon={ShieldCheck} tone="emerald" isDark={isDark} />
        <AccountantKpiCard label="Active Projects" value={activeProjectsCount} icon={Briefcase} tone="indigo" isDark={isDark} />
      </div>

      {/* Planned Project Budget – Filter Bar & Project Information Cards */}
      <div className="space-y-4">
        <div
          className={`p-5 rounded-[20px] border ${
            isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
          } flex flex-col xl:flex-row xl:items-center justify-between gap-3.5`}
        >
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">Planned Project Budget</h2>
            <p className="text-xs text-slate-400">
              Assigned project financial allocation, category breakdown, and utilization details
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative min-w-[210px] flex-1 sm:flex-initial">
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
              aria-label="Filter by project status"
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
              aria-label="Filter by budget status"
              className={`px-3 py-1.5 rounded-xl border text-sm font-semibold ${
                isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"
              }`}
            >
              <option value="all">All Budget Status</option>
              <option value="WITHIN_BUDGET">Within Budget</option>
              <option value="NEAR_LIMIT">Near Budget Limit</option>
              <option value="OVER_BUDGET">Over Budget</option>
            </select>

            <div className="relative flex items-center">
              <ArrowUpDown className="h-3.5 w-3.5 text-slate-400 absolute left-3 pointer-events-none" />
              <select
                value={sortOption}
                onChange={(e) => setSortOption(e.target.value)}
                aria-label="Sort project budgets"
                className={`pl-8 pr-3 py-1.5 rounded-xl border text-sm font-semibold ${
                  isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"
                }`}
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Project Information Cards */}
        {loading ? (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            {[1, 2].map((idx) => (
              <div
                key={idx}
                className={`p-5 rounded-[20px] border animate-pulse space-y-4 ${
                  isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                }`}
              >
                <div className="space-y-1.5 border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div className={`h-4 w-48 rounded ${isDark ? "bg-slate-800" : "bg-slate-200"}`} />
                  <div className={`h-3 w-64 rounded ${isDark ? "bg-slate-800" : "bg-slate-200"}`} />
                </div>
                <div className="space-y-3">
                  {[1, 2, 3, 4, 5, 6].map((r) => (
                    <div key={r} className="flex justify-between py-1">
                      <div className={`h-3 w-32 rounded ${isDark ? "bg-slate-800" : "bg-slate-200"}`} />
                      <div className={`h-3 w-40 rounded ${isDark ? "bg-slate-800" : "bg-slate-200"}`} />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : paginated.length === 0 ? (
          <div
            className={`p-12 rounded-[20px] border text-center space-y-2 ${
              isDark ? "bg-[#0d1c33] border-slate-800 text-slate-400" : "bg-white border-slate-200/80 text-slate-500 shadow-xs"
            }`}
          >
            <Briefcase className="h-8 w-8 mx-auto opacity-40" />
            <p className="text-sm font-bold text-slate-700 dark:text-slate-200">No project budgets found</p>
            <p className="text-xs text-slate-400">Try clearing your search term or changing the status filters.</p>
          </div>
        ) : (
          <div className="space-y-5">
            {paginated.map((p) => {
              const budgetBadge = getBudgetStatusBadge(p.budgetStatus);
              const categories = buildCategoryRows(p);
              const utilClamped = Math.min(100, Math.max(0, Number(p.utilization || 0)));

              return (
                <div key={p.id} className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
                  {/* Card 1: Project Budget Information */}
                  <div
                    className={`p-5 rounded-[20px] border ${
                      isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                    } space-y-4`}
                  >
                    <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                      <div>
                        <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                          Project Budget Information
                        </h3>
                        <p className="text-xs text-slate-400">
                          Financial allocation and budget performance details.
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border shrink-0 ${budgetBadge.cls}`}
                      >
                        {p.budgetStatus === "OVER_BUDGET" && <AlertTriangle className="h-3 w-3" />}
                        {budgetBadge.label}
                      </span>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-slate-100 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            <th className="py-2.5 pr-4 w-44 sm:w-52">Information</th>
                            <th className="py-2.5">Details</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                          <tr>
                            <td className="py-3 pr-4 font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                              Project Name
                            </td>
                            <td className="py-3 font-bold text-slate-900 dark:text-white">
                              {p.projectName}
                            </td>
                          </tr>
                          <tr>
                            <td className="py-3 pr-4 font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                              Project Code
                            </td>
                            <td className="py-3 font-mono font-semibold text-slate-800 dark:text-slate-200">
                              {p.projectCode}
                            </td>
                          </tr>
                          <tr>
                            <td className="py-3 pr-4 font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                              Project Manager
                            </td>
                            <td className="py-3 font-medium text-slate-800 dark:text-slate-200">
                              {p.projectManager || "Unassigned"}
                            </td>
                          </tr>
                          <tr>
                            <td className="py-3 pr-4 font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                              Planned Project Budget
                            </td>
                            <td className="py-3 font-mono font-bold text-slate-900 dark:text-white">
                              {fmtETB(p.allocatedBudget)}
                            </td>
                          </tr>
                          <tr>
                            <td className="py-3 pr-4 font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                              Total Spent
                            </td>
                            <td className="py-3 font-mono font-semibold text-rose-600 dark:text-rose-400">
                              {fmtETB(p.spent)}
                            </td>
                          </tr>
                          <tr>
                            <td className="py-3 pr-4 font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                              Remaining Budget
                            </td>
                            <td className="py-3 font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                              {fmtETB(p.remaining)}
                            </td>
                          </tr>
                          <tr>
                            <td className="py-3 pr-4 font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                              Budget Utilization
                            </td>
                            <td className="py-3 font-mono font-bold text-slate-900 dark:text-white">
                              {p.utilization}%
                            </td>
                          </tr>
                          <tr>
                            <td className="py-3 pr-4 font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                              Budget Status
                            </td>
                            <td className="py-3">
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${budgetBadge.cls}`}
                              >
                                {p.budgetStatus === "OVER_BUDGET" && <AlertTriangle className="h-3 w-3" />}
                                {budgetBadge.label}
                              </span>
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Card 2: Budget Allocation Details */}
                  <div
                    className={`p-5 rounded-[20px] border ${
                      isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
                    } flex flex-col justify-between space-y-5`}
                  >
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                        <div>
                          <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                            Budget Allocation Details
                          </h3>
                          <p className="text-xs text-slate-400">
                            {p.projectName} ({p.projectCode}) • Category breakdown
                          </p>
                        </div>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="border-b border-slate-100 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                              <th className="py-2.5 pr-4 w-44 sm:w-52">Information</th>
                              <th className="py-2.5">Details</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                            {categories.map((cat) => {
                              const rem = cat.allocated - cat.spent;
                              return (
                                <tr key={cat.key}>
                                  <td className="py-3 pr-4 font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap align-top">
                                    {cat.label}
                                  </td>
                                  <td className="py-3">
                                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                                      <span className="text-slate-500 dark:text-slate-400">
                                        Allocated:{" "}
                                        <strong className="font-mono text-slate-900 dark:text-white">
                                          {fmtETB(cat.allocated)}
                                        </strong>
                                      </span>
                                      <span className="text-slate-500 dark:text-slate-400">
                                        Spent:{" "}
                                        <strong className="font-mono text-rose-600 dark:text-rose-400">
                                          {fmtETB(cat.spent)}
                                        </strong>
                                      </span>
                                      <span className="text-slate-500 dark:text-slate-400">
                                        Remaining:{" "}
                                        <strong
                                          className={`font-mono ${
                                            rem < 0
                                              ? "text-rose-600 dark:text-rose-400"
                                              : "text-emerald-600 dark:text-emerald-400"
                                          }`}
                                        >
                                          {fmtETB(rem)}
                                        </strong>
                                      </span>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Card Bottom: Utilization Bar, Statuses & View Full Budget Details */}
                    <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3.5">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-500 dark:text-slate-400">
                            Budget Utilization Progress
                          </span>
                          <span className="font-mono font-bold text-slate-900 dark:text-white">
                            {p.utilization}%
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${budgetBadge.barCls}`}
                            style={{ width: `${utilClamped}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${getProjectStatusClass(
                              p.status
                            )}`}
                          >
                            {(p.status || "PLANNED").replace(/_/g, " ")}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${budgetBadge.cls}`}
                          >
                            {budgetBadge.label}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          {isGM && (
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(p)}
                              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-emerald-600 hover:border-emerald-300 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
                              title="Update Budget (GM Only)"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              Edit Budget
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleOpenDetail(p)}
                            className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View Full Budget Details
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {filtered.length > 0 && (
          <div
            className={`px-5 py-3.5 rounded-[20px] border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm text-slate-500 dark:text-slate-400 ${
              isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
            }`}
          >
            <span>
              Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filtered.length)} of{" "}
              {filtered.length} projects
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
        )}
      </div>

      {/* PM Budget Adjustment Requests (Preserved below project cards) */}
      <div
        className={`p-5 rounded-[20px] border space-y-4 ${
          isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
        }`}
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">Recent Project Plan Changed</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Requests submitted by Project Managers for your assigned project scope
            </p>
          </div>
          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400">
            {adjustments.filter((a) => a.status === "PENDING").length} Pending
          </span>
        </div>

        <div className={`overflow-x-auto custom-scrollbar rounded-xl border ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <table className="w-full text-left border-collapse text-sm">
            <thead className={isDark ? "bg-[#0e1d35]" : "bg-slate-50"}>
              <tr
                className={`border-b text-xs font-bold uppercase tracking-wider whitespace-nowrap ${
                  isDark ? "border-slate-800 text-slate-300" : "border-slate-200 text-slate-600"
                }`}
              >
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
                  <td colSpan={8} className="py-8 text-center text-slate-500 text-sm">
                    No budget adjustment requests found.
                  </td>
                </tr>
              ) : (
                adjustments.map((adj) => (
                  <tr key={adj.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 font-mono text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {adj.requestNumber}
                    </td>
                    <td
                      className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white max-w-[180px] truncate"
                      title={adj.project?.projectName || ""}
                    >
                      {adj.project?.projectName || "—"}
                    </td>
                    <td
                      className="py-2.5 px-3 text-slate-600 dark:text-slate-300 max-w-[150px] truncate"
                      title={adj.projectManager?.fullName || ""}
                    >
                      {adj.projectManager?.fullName || "—"}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                      {fmtETB(adj.currentBudget)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums font-bold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                      {fmtETB(adj.proposedBudget)}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-500 max-w-[220px] truncate" title={adj.reason || ""}>
                      {adj.reason}
                    </td>
                    <td className="py-2.5 px-3 text-center whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          adj.status === "APPROVED"
                            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400"
                            : adj.status === "REJECTED"
                            ? "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400"
                            : adj.status === "PLAN_UPDATED"
                            ? "bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-400"
                            : "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400"
                        }`}
                      >
                        {adj.status === "PLAN_UPDATED" ? "PLAN UPDATED" : adj.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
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

      {/* Project Budget Details Slide-Over Drawer */}
      {detailProject && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs"
          onClick={() => setDetailProject(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-2xl h-full border-l shadow-2xl flex flex-col ${
              isDark ? "bg-[#0d1c33] border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            {/* Drawer Header */}
            <div className="flex items-start justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-lg font-extrabold truncate">{detailProject.projectName}</h3>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                      getBudgetStatusBadge(detailProject.budgetStatus).cls
                    }`}
                  >
                    {getBudgetStatusBadge(detailProject.budgetStatus).label}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {detailProject.projectCode} • Manager: {detailProject.projectManager || "Unassigned"} • Status:{" "}
                  {(detailProject.status || "PLANNED").replace(/_/g, " ")}
                </p>
              </div>
              <button
                onClick={() => setDetailProject(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6 text-sm custom-scrollbar">
              {/* Top Summary */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className={`p-3 rounded-xl border ${isDark ? "bg-[#0a1628] border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                  <span className="text-xs text-slate-400 block">Planned Budget</span>
                  <span className="font-mono font-extrabold text-sm">{fmtETB(detailProject.allocatedBudget)}</span>
                </div>
                <div className={`p-3 rounded-xl border ${isDark ? "bg-[#0a1628] border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                  <span className="text-xs text-slate-400 block">Total Spent</span>
                  <span className="font-mono font-extrabold text-sm text-rose-500">{fmtETB(detailProject.spent)}</span>
                </div>
                <div className={`p-3 rounded-xl border ${isDark ? "bg-[#0a1628] border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                  <span className="text-xs text-slate-400 block">Remaining</span>
                  <span className="font-mono font-extrabold text-sm text-emerald-500">{fmtETB(detailProject.remaining)}</span>
                </div>
                <div className={`p-3 rounded-xl border ${isDark ? "bg-[#0a1628] border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                  <span className="text-xs text-slate-400 block">Utilization</span>
                  <span className="font-mono font-extrabold text-sm">{detailProject.utilization}%</span>
                </div>
              </div>

              {/* Budget Utilization Analysis */}
              <div className={`p-4 rounded-xl border space-y-3 ${isDark ? "bg-[#0a1628] border-slate-800" : "bg-slate-50/70 border-slate-200"}`}>
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                  <TrendingUp className="h-4 w-4 text-blue-500" />
                  Budget Utilization Analysis
                </div>
                <div className="w-full h-3 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${getBudgetStatusBadge(detailProject.budgetStatus).barCls}`}
                    style={{ width: `${Math.min(100, Math.max(0, Number(detailProject.utilization || 0)))}%` }}
                  />
                </div>
                {(() => {
                  const cats = buildCategoryRows(detailProject);
                  const topCat = [...cats].sort((a, b) => b.spent - a.spent)[0];
                  const totalCatAllocated = cats.reduce((s, c) => s + c.allocated, 0);
                  return (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-600 dark:text-slate-300">
                      <div>
                        <span className="text-slate-400">Category Allocation Sum: </span>
                        <strong className="font-mono">{fmtETB(totalCatAllocated)}</strong>
                      </div>
                      <div>
                        <span className="text-slate-400">Highest Spending Category: </span>
                        <strong>{topCat && topCat.spent > 0 ? `${topCat.label} (${fmtETB(topCat.spent)})` : "No spending recorded"}</strong>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Complete Project Budget Breakdown & Category-wise Spending */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                  <Layers className="h-4 w-4 text-indigo-500" />
                  Complete Category Breakdown &amp; Spending
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {buildCategoryRows(detailProject).map((cat) => {
                    const Icon = cat.icon;
                    const rem = cat.allocated - cat.spent;
                    const catUtil =
                      cat.allocated > 0
                        ? Math.round((cat.spent / cat.allocated) * 1000) / 10
                        : cat.spent > 0
                        ? 100
                        : 0;
                    const shareOfSpend =
                      detailProject.spent > 0 ? Math.round((cat.spent / detailProject.spent) * 1000) / 10 : 0;
                    return (
                      <div
                        key={cat.key}
                        className={`p-3.5 rounded-xl border space-y-2 ${isDark ? "bg-[#0a1628] border-slate-800" : "bg-white border-slate-200"}`}
                      >
                        <div className="flex items-center justify-between">
                          <span className={`inline-flex items-center gap-1.5 text-xs font-bold ${cat.tone}`}>
                            <Icon className="h-4 w-4" />
                            {cat.label}
                          </span>
                          <span className="font-mono text-xs font-bold">{catUtil}% used</span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${catUtil > 100 ? "bg-rose-500" : cat.bar}`}
                            style={{ width: `${Math.min(100, Math.max(0, catUtil))}%` }}
                          />
                        </div>
                        <div className="space-y-1 text-xs">
                          <div className="flex justify-between">
                            <span className="text-slate-400">Allocated</span>
                            <span className="font-mono font-semibold">{fmtETB(cat.allocated)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Actual Spent ({shareOfSpend}% of total)</span>
                            <span className="font-mono font-semibold text-rose-500">{fmtETB(cat.spent)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Remaining</span>
                            <span className={`font-mono font-semibold ${rem < 0 ? "text-rose-500" : "text-emerald-500"}`}>
                              {fmtETB(rem)}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Financial Expenses */}
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                  <FileText className="h-4 w-4 text-emerald-500" />
                  Financial Expenses ({detailExpenses.length})
                </div>
                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className={isDark ? "bg-[#0e1d35]" : "bg-slate-50"}>
                      <tr className="border-b border-slate-200 dark:border-slate-800 font-bold uppercase">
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
                        <tr>
                          <td colSpan="6" className="py-6 text-center text-slate-400">
                            Loading expenses...
                          </td>
                        </tr>
                      ) : detailExpenses.length === 0 ? (
                        <tr>
                          <td colSpan="6" className="py-6 text-center text-slate-400">
                            No expenses recorded for this project.
                          </td>
                        </tr>
                      ) : (
                        detailExpenses.map((ex) => (
                          <tr key={ex.id} className="whitespace-nowrap">
                            <td className="py-2 px-3 font-mono text-blue-600 dark:text-cyan-400">
                              {ex.referenceNumber || "—"}
                            </td>
                            <td className="py-2 px-3">{ex.category}</td>
                            <td className="py-2 px-3 max-w-[180px] truncate" title={ex.description || ""}>
                              {ex.description || "—"}
                            </td>
                            <td className="py-2 px-3 text-right font-mono font-semibold">
                              {fmtETB(ex.amount)}
                            </td>
                            <td className="py-2 px-3 text-center font-mono">{fmtShortDate(ex.expenseDate)}</td>
                            <td className="py-2 px-3 text-center">{ex.approvalStatus}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Budget Adjustment History */}
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                  <History className="h-4 w-4 text-amber-500" />
                  Budget Adjustment History ({detailProjectAdjustments.length})
                </div>
                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className={isDark ? "bg-[#0e1d35]" : "bg-slate-50"}>
                      <tr className="border-b border-slate-200 dark:border-slate-800 font-bold uppercase">
                        <th className="py-2 px-3">Request #</th>
                        <th className="py-2 px-3 text-right">Current</th>
                        <th className="py-2 px-3 text-right">Proposed</th>
                        <th className="py-2 px-3">Reason</th>
                        <th className="py-2 px-3 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {detailProjectAdjustments.length === 0 ? (
                        <tr>
                          <td colSpan="5" className="py-6 text-center text-slate-400">
                            No budget adjustment requests for this project.
                          </td>
                        </tr>
                      ) : (
                        detailProjectAdjustments.map((adj) => (
                          <tr key={adj.id}>
                            <td className="py-2 px-3 font-mono font-bold whitespace-nowrap">{adj.requestNumber}</td>
                            <td className="py-2 px-3 text-right font-mono whitespace-nowrap">{fmtETB(adj.currentBudget)}</td>
                            <td className="py-2 px-3 text-right font-mono font-bold text-blue-600 dark:text-cyan-400 whitespace-nowrap">
                              {fmtETB(adj.proposedBudget)}
                            </td>
                            <td className="py-2 px-3 max-w-[200px] truncate" title={adj.reason || ""}>
                              {adj.reason || "—"}
                            </td>
                            <td className="py-2 px-3 text-center whitespace-nowrap font-bold">{adj.status}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Drawer Footer */}
            <div className="flex justify-end px-6 py-3.5 border-t border-slate-100 dark:border-slate-800 shrink-0">
              <button
                onClick={() => setDetailProject(null)}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Update Budget Modal (GM Only) */}
      {editModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
          onClick={() => setEditModal(null)}
        >
          <form
            onSubmit={handleSaveBudget}
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl space-y-4 ${
              isDark ? "bg-[#0d1c33] border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-lg font-extrabold">Update Project Budget</h3>
              <button type="button" onClick={() => setEditModal(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-3 text-sm">
              <div>
                <span className="text-xs font-bold text-slate-400 block mb-1">Project</span>
                <div className="font-bold">
                  {editModal.projectName} ({editModal.projectCode})
                </div>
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
              <button
                type="button"
                onClick={() => setEditModal(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-bold disabled:opacity-50 cursor-pointer"
              >
                {saving ? "Saving..." : "Save Budget"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
