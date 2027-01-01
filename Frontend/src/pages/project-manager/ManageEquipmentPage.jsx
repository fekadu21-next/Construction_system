import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Clock,
  DollarSign,
  Eye,
  FileText,
  History,
  Inbox,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  Truck,
  UserCheck,
  Wallet,
  X,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { projectManagerService } from "../../services/projectManagerService.js";
import { KpiCard, KpiGrid } from "../../components/WorkspaceKpiCard.jsx";
import Pagination, { usePagination } from "../../components/common/Pagination.jsx";

const TABS = [
  { key: "plan", label: "Equipment Plan", icon: ClipboardList },
  { key: "assign", label: "Assign Equipment", icon: UserCheck },
  { key: "requests", label: "Equipment Requests", icon: Inbox },
  { key: "costs", label: "Utilization & Costs", icon: DollarSign },
];

const OWNERSHIP_OPTIONS = [
  { value: "COMPANY_OWNED", label: "Company-owned" },
  { value: "RENTED", label: "Rented" },
];

const DURATION_UNITS = [
  { value: "HOURS", label: "Hours" },
  { value: "DAYS", label: "Days" },
  { value: "WEEKS", label: "Weeks" },
  { value: "MONTHS", label: "Months" },
];

const RATE_UNITS = [
  { value: "HOUR", label: "Per hour" },
  { value: "DAY", label: "Per day" },
  { value: "WEEK", label: "Per week" },
  { value: "MONTH", label: "Per month" },
  { value: "FIXED", label: "Fixed" },
];

const CONDITION_OPTIONS = [
  { value: "EXCELLENT", label: "Excellent" },
  { value: "GOOD", label: "Good" },
  { value: "FAIR", label: "Fair" },
  { value: "POOR", label: "Poor" },
  { value: "NEEDS_REPAIR", label: "Needs repair" },
  { value: "DAMAGED", label: "Damaged" },
];

const todayInput = () => new Date().toISOString().slice(0, 10);
const plusDaysInput = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

const fmtNum = (value) => Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });
const fmtCurrency = (value) =>
  new Intl.NumberFormat(undefined, { style: "currency", currency: "ETB", maximumFractionDigits: 2 }).format(Number(value || 0));
const fmtDate = (value) => {
  if (!value) return "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â" : date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
};
const fmtDateTime = (value) => {
  if (!value) return "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â" : date.toLocaleString();
};

const labelize = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

const ownershipLabel = (value) =>
  ({ COMPANY_OWNED: "Company-owned", RENTED: "Rented", ANY: "Any ownership" }[String(value || "").toUpperCase()] || value || "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â");

const computeEstimatedCost = ({ plannedQuantity, duration, durationUnit, estimatedRate, rateUnit }) => {
  const qty = Number(plannedQuantity) || 0;
  const dur = Math.max(0, Number(duration) || 0);
  const rate = Math.max(0, Number(estimatedRate) || 0);
  const hoursPerDuration = { HOURS: 1, DAYS: 24, WEEKS: 168, MONTHS: 720 }[durationUnit] || 24;
  const totalHours = dur * hoursPerDuration;
  if (rateUnit === "FIXED") return Math.round(qty * rate * 100) / 100;
  const units = { HOUR: totalHours, DAY: totalHours / 24, WEEK: totalHours / 168, MONTH: totalHours / 720 }[rateUnit] ?? totalHours / 24;
  return Math.round(qty * rate * units * 100) / 100;
};

const workflowTone = (status) => {
  switch (String(status || "")) {
    case "Requested":
      return "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300";
    case "Approved":
    case "Confirmed":
      return "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300";
    case "Partially Approved":
    case "Delivered":
      return "bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300";
    case "Procurement Processing":
      return "bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300";
    case "In Use":
      return "bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300";
    case "Returned":
      return "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300";
    case "Rejected":
    case "Cancelled":
      return "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300";
    default:
      return "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300";
  }
};

const utilizationTone = (status) => {
  switch (String(status || "").toUpperCase()) {
    case "AVAILABLE":
      return "bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300";
    case "IN_USE":
      return "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300";
    case "MAINTENANCE":
      return "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300";
    case "RETURNED":
      return "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300";
    default:
      return "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300";
  }
};

const inputClass = (isDark) =>
  `w-full rounded-lg border px-3 py-2 text-sm font-semibold outline-none focus:ring-2 focus:ring-teal-500/30 ${
    isDark
      ? "bg-[#0b172d] border-slate-700 text-slate-100 placeholder:text-slate-500"
      : "bg-white border-slate-300 text-slate-900 placeholder:text-slate-400"
  }`;

const panelClass = (isDark) =>
  `rounded-2xl border overflow-hidden ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`;

function ModalShell({ isDark, title, subtitle, icon: Icon = Truck, onClose, disabled, children, maxWidth = "max-w-2xl" }) {
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm" onClick={disabled ? undefined : onClose} />
      <div
        className={`relative w-full ${maxWidth} max-h-[92vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${
          isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-900"
        }`}
      >
        <header className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="h-9 w-9 shrink-0 rounded-xl bg-teal-600/10 text-teal-600 flex items-center justify-center">
              <Icon className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-black tracking-tight truncate">{title}</h2>
              {subtitle ? <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">{subtitle}</p> : null}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={disabled}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </header>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

function Field({ label, children, hint }) {
  return (
    <label className="block">
      <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">{label}</span>
      {children}
      {hint ? <span className="block text-[10px] font-semibold text-slate-400 mt-1">{hint}</span> : null}
    </label>
  );
}

function ReadOnly({ label, value }) {
  return (
    <div className="rounded-lg border px-3 py-2 border-slate-200 dark:border-slate-700">
      <p className="text-[10px] font-black uppercase tracking-wide text-slate-400">{label}</p>
      <p className="text-sm font-bold mt-0.5 break-words whitespace-pre-wrap">{value === null || value === undefined || value === "" ? "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â" : value}</p>
    </div>
  );
}

const thClass = "px-4 py-3 font-black";
const tdClass = "px-4 py-3";

export default function ManageEquipmentPage() {
  const { isDark } = useTheme();
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get("tab");
  const [workspace, setWorkspace] = useState(null);
  const [costs, setCosts] = useState(null);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [selectedProjectId, setSelectedProjectId] = useState(searchParams.get("projectId") || "");
  const [selectedActivityId, setSelectedActivityId] = useState(searchParams.get("activityId") || "ALL");
  const [tab, setTab] = useState(TABS.some((item) => item.key === initialTab) ? initialTab : "plan");
  const [notice, setNotice] = useState(null);
  const [modal, setModal] = useState(null);
  const [modalError, setModalError] = useState("");
  const [saving, setSaving] = useState(false);
  const [costFilters, setCostFilters] = useState({
    ownership: "ALL",
    activityId: "ALL",
    status: "ALL",
    dateFrom: "",
    dateTo: "",
  });

  const notify = (type, message) => {
    setNotice({ type, message });
    window.setTimeout(() => setNotice(null), 4200);
  };

  const loadData = useCallback(async (projectIdParam, { silent = false } = {}) => {
    if (!silent) setLoading(true);
    setError("");
    try {
      const wsResponse = await projectManagerService.getEquipmentWorkspace(projectIdParam ? { projectId: projectIdParam } : {});
      if (!wsResponse.success) throw new Error(wsResponse.error || "Failed to load equipment workspace.");
      const ws = wsResponse.data || {};
      setWorkspace(ws);
      const pid = ws.project?.id || projectIdParam || "";
      if (pid) setSelectedProjectId(pid);

      const [reqResponse, costResponse] = await Promise.all([
        projectManagerService.getEquipmentRequestsForReview(pid ? { projectId: pid } : {}),
        pid ? projectManagerService.getEquipmentCosts({ projectId: pid }) : Promise.resolve({ success: true, data: null }),
      ]);
      setRequests(reqResponse.success ? reqResponse.data || [] : []);
      setCosts(costResponse.success ? costResponse.data : null);
    } catch (err) {
      setError(err.message || "Unable to load equipment data.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData(selectedProjectId || "", { silent: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refresh = () => {
    setRefreshing(true);
    loadData(selectedProjectId, { silent: true });
  };

  const handleProjectChange = (nextProjectId) => {
    setSelectedProjectId(nextProjectId);
    setSelectedActivityId("ALL");
    setRefreshing(true);
    setTab("plan");
    setModal(null);
    loadData(nextProjectId, { silent: true });
  };

  const project = workspace?.project || null;
  const activities = workspace?.activities || [];
  const rawPlanItems = workspace?.planItems || [];
  const equipment = workspace?.equipment || [];
  const allocations = workspace?.allocations || [];
  const isAllActivities = selectedActivityId === "ALL";
  const planItems = useMemo(
    () => (isAllActivities ? rawPlanItems : rawPlanItems.filter((p) => p.activityId === selectedActivityId)),
    [rawPlanItems, isAllActivities, selectedActivityId]
  );

  const activeAllocations = useMemo(
    () =>
      allocations.filter(
        (a) => a.status === "ACTIVE" && (isAllActivities || a.activityId === selectedActivityId)
      ),
    [allocations, isAllActivities, selectedActivityId]
  );
  const availableEquipment = useMemo(() => equipment.filter((e) => Number(e.availableQuantity || 0) > 0), [equipment]);
  const filteredRequests = useMemo(
    () =>
      isAllActivities
        ? requests
        : requests.filter((r) => (r.relatedActivityId || r.activityId) === selectedActivityId),
    [requests, isAllActivities, selectedActivityId]
  );
  const {
    page: requestsPage,
    setPage: setRequestsPage,
    pageSize: requestsPageSize,
    setPageSize: setRequestsPageSize,
    totalPages: requestsTotalPages,
    paginatedItems: pagedRequests,
  } = usePagination(filteredRequests, {
    initialPageSize: 5,
    resetKey: `${selectedProjectId}|${selectedActivityId}|${filteredRequests.length}|${filteredRequests[0]?.id || ""}`,
  });

  const pendingRequests = useMemo(() => filteredRequests.filter((r) => (r.workflowStatus || "Requested") === "Requested"), [filteredRequests]);

  const planMatchesAllocation = (plan, allocation) => {
    if (!plan || !allocation) return false;
    if (allocation.equipmentName && plan.name && allocation.equipmentName.toLowerCase() === plan.name.toLowerCase()) return true;
    if (plan.activityId && allocation.activityId === plan.activityId) {
      if (!plan.category || plan.category === "OTHER") return true;
      if (allocation.category && allocation.category === plan.category) return true;
    }
    return false;
  };

  const closeModal = () => {
    if (saving) return;
    setModal(null);
    setModalError("");
  };

  /* ---------------------------- Equipment Plan ---------------------------- */

  const openPlanForm = (plan = null) => {
    setModalError("");
    setModal({
      type: "planForm",
      plan,
      form: {
        name: plan?.name || "",
        ownership: plan?.ownership || "COMPANY_OWNED",
        plannedQuantity: String(plan?.plannedQuantity ?? 1),
        duration: String(plan?.duration ?? 1),
        durationUnit: plan?.durationUnit || "DAYS",
        estimatedRate: plan?.estimatedRate !== undefined && plan?.estimatedRate !== null ? String(plan.estimatedRate) : "",
        rateUnit: plan?.rateUnit || "DAY",
        notes: plan?.notes || "",
        activityId: plan?.activityId || "",
        status: plan?.status || "ACTIVE",
      },
    });
  };

  const submitPlan = async (event) => {
    event.preventDefault();
    const form = modal.form;
    setModalError("");
    if (!form.name.trim()) return setModalError("Enter the equipment name.");
    const qty = Number(form.plannedQuantity);
    if (!Number.isInteger(qty) || qty < 1) return setModalError("Planned quantity must be a whole number of at least 1.");
    const duration = Number(form.duration);
    if (!Number.isFinite(duration) || duration < 0) return setModalError("Required duration must be a valid number.");
    const estimatedRate = form.estimatedRate === "" ? 0 : Number(form.estimatedRate);
    if (!Number.isFinite(estimatedRate) || estimatedRate < 0) return setModalError("Estimated rate must be a non-negative number.");
    if (form.ownership === "RENTED" && estimatedRate <= 0) return setModalError("Enter the estimated rental rate for rented equipment.");

    const payload = {
      projectId: project.id,
      name: form.name.trim(),
      ownership: form.ownership,
      plannedQuantity: qty,
      duration,
      durationUnit: form.durationUnit,
      estimatedRate,
      rateUnit: form.rateUnit,
      notes: form.notes.trim(),
      activityId: form.activityId || null,
      ...(modal.plan ? { status: form.status } : {}),
    };
    setSaving(true);
    const response = modal.plan
      ? await projectManagerService.updateEquipmentPlanItem(modal.plan.id, payload)
      : await projectManagerService.createEquipmentPlanItem(payload);
    setSaving(false);
    if (!response.success) return setModalError(response.error || "Unable to save equipment plan.");
    setModal(null);
    notify("success", modal.plan ? "Equipment plan updated." : "Equipment planned.");
    loadData(selectedProjectId, { silent: true });
  };

  const planEstimate = modal?.type === "planForm"
    ? computeEstimatedCost({
        plannedQuantity: modal.form.plannedQuantity,
        duration: modal.form.duration,
        durationUnit: modal.form.durationUnit,
        estimatedRate: modal.form.estimatedRate,
        rateUnit: modal.form.rateUnit,
      })
    : 0;

  const togglePlanStatus = async (plan) => {
    const nextStatus = (plan.status || "ACTIVE") === "ACTIVE" ? "ARCHIVED" : "ACTIVE";
    setSaving(true);
    const response = await projectManagerService.updateEquipmentPlanItem(plan.id, {
      name: plan.name,
      ownership: plan.ownership,
      plannedQuantity: plan.plannedQuantity,
      duration: plan.duration,
      durationUnit: plan.durationUnit,
      estimatedRate: plan.estimatedRate,
      rateUnit: plan.rateUnit,
      notes: plan.notes,
      activityId: plan.activityId || null,
      status: nextStatus,
    });
    setSaving(false);
    if (!response.success) return notify("error", response.error || "Unable to update plan status.");
    notify("success", nextStatus === "ARCHIVED" ? "Plan line archived." : "Plan line restored.");
    loadData(selectedProjectId, { silent: true });
  };

  const deletePlan = async (plan) => {
    setSaving(true);
    const response = await projectManagerService.deleteEquipmentPlanItem(plan.id);
    setSaving(false);
    if (!response.success) return notify("error", response.error || "Unable to delete plan line.");
    notify("success", "Plan line removed.");
    loadData(selectedProjectId, { silent: true });
  };

  /* ---------------------------- Assign Equipment ---------------------------- */

  const openAssignForm = (allocation = null) => {
    setModalError("");
    if (allocation) {
      setModal({
        type: "assignForm",
        allocation,
        form: {
          equipmentId: allocation.equipmentId,
          activityId: allocation.activityId || "",
          quantity: String(allocation.remainingQuantity || allocation.quantity || 1),
          startDate: String(allocation.startDate || todayInput()).slice(0, 10),
          endDate: String(allocation.endDate || plusDaysInput(7)).slice(0, 10),
          notes: "",
        },
      });
    } else {
      const first = availableEquipment[0];
      setModal({
        type: "assignForm",
        allocation: null,
        form: {
          equipmentId: first?.id || "",
          activityId: "",
          quantity: "1",
          startDate: todayInput(),
          endDate: plusDaysInput(7),
          notes: "",
        },
      });
    }
  };

  const submitAssignment = async (event) => {
    event.preventDefault();
    const form = modal.form;
    setModalError("");
    if (!modal.allocation && !form.equipmentId) return setModalError("Select equipment to assign.");
    if (!form.activityId) return setModalError("Select the activity to assign this equipment to.");
    const qty = Number(form.quantity);
    if (!Number.isInteger(qty) || qty < 1) return setModalError("Assignment quantity must be a whole number of at least 1.");
    if (qty > 1) return setModalError("Each registered equipment unit is assigned individually (quantity 1).");
    if (!form.startDate || !form.endDate) return setModalError("Start and end dates are required.");
    if (new Date(form.endDate) < new Date(form.startDate)) return setModalError("End date cannot be before start date.");

    setSaving(true);
    let response;
    if (modal.allocation) {
      response = await projectManagerService.reassignEquipmentAllocation(modal.allocation.id, {
        activityId: form.activityId,
        quantity: qty,
        startDate: form.startDate,
        endDate: form.endDate,
        notes: form.notes.trim() || undefined,
      });
    } else {
      response = await projectManagerService.createEquipmentAllocation({
        projectId: project.id,
        equipmentId: form.equipmentId,
        activityId: form.activityId,
        quantity: qty,
        startDate: form.startDate,
        endDate: form.endDate,
        notes: form.notes.trim() || undefined,
      });
    }
    setSaving(false);
    if (!response.success) return setModalError(response.error || "Unable to save assignment.");
    setModal(null);
    notify("success", modal.allocation ? "Assignment updated." : "Equipment assigned to activity.");
    loadData(selectedProjectId, { silent: true });
  };

  const openReleaseModal = (allocation) => {
    setModalError("");
    setModal({
      type: "release",
      allocation,
      form: {
        returnedQuantity: String(allocation.remainingQuantity || allocation.quantity || 1),
        returnDate: todayInput(),
        condition: allocation.equipmentCondition || "GOOD",
        returnReport: "",
      },
    });
  };

  const submitRelease = async (event) => {
    event.preventDefault();
    const form = modal.form;
    const allocation = modal.allocation;
    setModalError("");
    const qty = Number(form.returnedQuantity);
    const remaining = Number(allocation.remainingQuantity || allocation.quantity || 1);
    if (!Number.isInteger(qty) || qty < 1 || qty > remaining) {
      return setModalError(`Return quantity must be a whole number between 1 and ${remaining}.`);
    }
    if (!form.returnReport.trim()) return setModalError("Enter a short return report.");

    setSaving(true);
    const response = await projectManagerService.releaseEquipmentAllocation(allocation.id, {
      returnedQuantity: qty,
      returnDate: form.returnDate,
      condition: form.condition,
      returnReport: form.returnReport.trim(),
    });
    setSaving(false);
    if (!response.success) return setModalError(response.error || "Unable to release assignment.");
    setModal(null);
    notify("success", "Assignment released and equipment availability updated.");
    loadData(selectedProjectId, { silent: true });
  };

  /* ---------------------------- Requests ---------------------------- */

  const openReviewModal = (request) => {
    setModalError("");
    const requestedQty = Number(request.quantity || 1);
    setModal({
      type: "review",
      request,
      form: { approvedQuantity: String(requestedQty), reason: "" },
    });
  };

  const submitReview = async (verdict) => {
    const request = modal.request;
    const form = modal.form;
    const requestedQty = Number(request.quantity || 1);
    setModalError("");
    const reason = form.reason.trim();
    let approvedQuantity;
    if (verdict === "APPROVED") {
      approvedQuantity = requestedQty;
    } else if (verdict === "PARTIALLY_APPROVED") {
      approvedQuantity = Number(form.approvedQuantity);
      if (!Number.isInteger(approvedQuantity) || approvedQuantity < 1 || approvedQuantity >= requestedQty) {
        return setModalError(`Partially approved quantity must be between 1 and ${Math.max(1, requestedQty - 1)}.`);
      }
      if (reason.length < 3) return setModalError("Enter the reason for partial approval.");
    } else {
      if (reason.length < 3) return setModalError("Enter the reason for rejection.");
    }

    setSaving(true);
    const response = await projectManagerService.reviewEquipmentRequest(request.id, {
      decision: verdict,
      approvedQuantity,
      reason,
    });
    setSaving(false);
    if (!response.success) return setModalError(response.error || "Unable to review equipment request.");
    setModal(null);
    notify(
      "success",
      verdict === "REJECTED"
        ? "Equipment request rejected."
        : verdict === "PARTIALLY_APPROVED"
          ? "Equipment request partially approved and sent to Procurement."
          : "Equipment request approved and sent to Procurement."
    );
    loadData(selectedProjectId, { silent: true });
  };

  const openHistoryModal = (request) => {
    setModalError("");
    setModal({ type: "requestHistory", request });
  };

  /* ---------------------------- Costs filtering ---------------------------- */

  const filteredCostRows = useMemo(() => {
    const rows = costs?.rows || [];
    const usageLogs = costs?.usageLogs || [];
    const from = costFilters.dateFrom ? new Date(costFilters.dateFrom) : null;
    const to = costFilters.dateTo ? new Date(new Date(costFilters.dateTo).getTime() + 86400000 - 1) : null;
    const dateActive = Boolean(from || to);
    const usageEquipmentIds = new Set(
      usageLogs
        .filter((log) => {
          if (!dateActive) return true;
          const d = new Date(log.activityDate);
          if (Number.isNaN(d.getTime())) return false;
          if (from && d < from) return false;
          if (to && d > to) return false;
          return true;
        })
        .map((log) => log.equipmentId)
    );
    return rows.filter((row) => {
      if (costFilters.ownership !== "ALL" && row.ownership !== costFilters.ownership) return false;
      if (costFilters.activityId !== "ALL" && row.activityId !== costFilters.activityId) return false;
      if (costFilters.status !== "ALL" && row.status !== costFilters.status) return false;
      if (dateActive) {
        if (usageEquipmentIds.has(row.id)) return true;
        const rentalStart = row.rentalStartDate ? new Date(row.rentalStartDate) : null;
        const rentalEnd = row.rentalEndDate ? new Date(row.rentalEndDate) : null;
        if (rentalStart && (!to || rentalStart <= to) && (!from || !rentalEnd || rentalEnd >= from)) return true;
        return false;
      }
      return true;
    });
  }, [costs, costFilters]);

  const usageLogsForEquipment = (equipmentId) => {
    const logs = costs?.usageLogs || [];
    return logs.filter((log) => {
      if (log.equipmentId !== equipmentId) return false;
      const d = new Date(log.activityDate);
      if (Number.isNaN(d.getTime())) return true;
      if (costFilters.dateFrom && d < new Date(costFilters.dateFrom)) return false;
      if (costFilters.dateTo && d > new Date(new Date(costFilters.dateTo).getTime() + 86400000 - 1)) return false;
      return true;
    });
  };

  const receiptsForEquipment = (row) => {
    const receipts = costs?.receipts || [];
    return receipts.filter(
      (r) => r.allocatedEquipmentId === row.id || (r.equipmentName || "").toLowerCase() === (row.name || "").toLowerCase()
    );
  };

  const activityName = (id, fallback = "") => activities.find((a) => a.id === id)?.title || fallback || "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â";

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-black tracking-tight">Manage Equipment</h1>
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
            Plan equipment, assign units to activities, review site requests and monitor utilization and costs.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={refresh}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border ${
              isDark ? "border-slate-700 text-slate-300 hover:bg-slate-800" : "border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} /> Refresh
          </button>
        </div>
      </div>

      <KpiGrid>
        <KpiCard
          label="Available Equipment"
          value={fmtNum(costs?.kpis?.availableEquipment || 0)}
          hint="Ready for assignment"
          icon={Truck}
          tone="blue"
        />
        <KpiCard
          label="Equipment in Use"
          value={fmtNum(costs?.kpis?.equipmentInUse || 0)}
          hint="Currently assigned"
          icon={UserCheck}
          tone="emerald"
        />
        <KpiCard
          label="Actual Expenditure"
          value={fmtCurrency(costs?.kpis?.actualExpenditure || 0)}
          hint={`Planned ${fmtCurrency(costs?.summary?.planned || 0)}`}
          icon={DollarSign}
          tone="amber"
        />
        <KpiCard
          label="Remaining Budget"
          value={fmtCurrency(costs?.kpis?.remainingBudget || 0)}
          hint={`Budget ${fmtCurrency(costs?.kpis?.equipmentBudget || 0)}`}
          icon={Wallet}
          tone={(costs?.kpis?.remainingBudget || 0) < 0 ? "rose" : "emerald"}
        />
      </KpiGrid>

      {(workspace?.projects?.length || 0) > 0 && (
        <div
          className={`rounded-2xl border p-3.5 flex flex-wrap items-center gap-3 ${
            isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
          }`}
        >
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Project</span>
            <select
              value={selectedProjectId || project?.id || ""}
              onChange={(event) => handleProjectChange(event.target.value)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-bold outline-none focus:ring-2 focus:ring-teal-500/30 ${
                isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-slate-50 border-slate-200 text-slate-800"
              }`}
              aria-label="Project filter"
            >
              {workspace.projects.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.projectName}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Activity</span>
            <select
              value={selectedActivityId}
              onChange={(event) => setSelectedActivityId(event.target.value)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-bold outline-none focus:ring-2 focus:ring-teal-500/30 ${
                isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-slate-50 border-slate-200 text-slate-800"
              }`}
              aria-label="Activity filter"
            >
              <option value="ALL">All activities</option>
              {activities.map((activity) => (
                <option key={activity.id} value={activity.id}>
                  {activity.title || activity.name || activity.id}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {notice && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-bold flex items-center justify-between gap-3 ${
            notice.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:border-rose-900 dark:text-rose-300"
              : "border-emerald-200 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:border-emerald-900 dark:text-emerald-300"
          }`}
        >
          <span>{notice.message}</span>
          <button type="button" onClick={() => setNotice(null)} className="opacity-70 hover:opacity-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {TABS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-black border transition ${
                active
                  ? "bg-teal-600 text-white border-teal-600 shadow-sm"
                  : isDark
                    ? "bg-[#0d1c33] border-slate-800 text-slate-300 hover:bg-slate-800"
                    : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {item.label}
              {item.key === "requests" && pendingRequests.length > 0 ? (
                <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${active ? "bg-white/20" : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"}`}>
                  {pendingRequests.length}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {loading && !workspace ? (
        <div className={`${panelClass(isDark)} p-12 flex flex-col items-center justify-center text-slate-500`}>
          <Loader2 className="w-6 h-6 animate-spin text-teal-600 mb-2" />
          <span className="text-xs font-semibold">Loading equipment...</span>
        </div>
      ) : error ? (
        <div className={`${panelClass(isDark)} p-8 text-center`}>
          <AlertTriangle className="w-6 h-6 mx-auto text-rose-500" />
          <p className="text-sm font-bold mt-2">Unable to load equipment</p>
          <p className="text-xs font-semibold text-slate-500 mt-1">{error}</p>
          <button onClick={refresh} className="mt-3 text-xs font-bold text-teal-600">
            Try again
          </button>
        </div>
      ) : !project ? (
        <div className={`${panelClass(isDark)} p-8 text-center`}>
          <Truck className="w-6 h-6 mx-auto text-slate-400" />
          <p className="text-sm font-bold mt-2">No managed project</p>
          <p className="text-xs font-semibold text-slate-500 mt-1">You need an active managed project to manage equipment.</p>
        </div>
      ) : (
        <>

          {/* ------------------------------ Equipment Plan tab ------------------------------ */}
          {tab === "plan" && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[11px] font-semibold text-slate-500">
                  Plan company-owned and rented equipment with required duration and estimated cost.
                </p>
                <button
                  type="button"
                  onClick={() => openPlanForm(null)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-black bg-teal-600 text-white hover:bg-teal-700"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Equipment
                </button>
              </div>
              <div className={`${panelClass(isDark)} overflow-x-auto`}>
                <table className="w-full text-left text-xs">
                  <thead className={`text-[10px] uppercase tracking-wide ${isDark ? "bg-slate-900/50 text-slate-400" : "bg-slate-50 text-slate-500"}`}>
                    <tr>
                      <th className={thClass}>Equipment</th>
                      <th className={thClass}>Type</th>
                      <th className={`${thClass} text-right`}>Planned Qty</th>
                      <th className={`${thClass} text-right`}>Assigned Qty</th>
                      <th className={`${thClass} text-right`}>Remaining Qty</th>
                      <th className={`${thClass} text-right`}>Estimated Cost</th>
                      <th className={`${thClass} text-right`}>Actions</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${isDark ? "divide-slate-800" : "divide-slate-100"}`}>
                    {planItems.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-10 text-center text-slate-500 font-semibold">
                          No planned equipment yet. Use ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã¢â‚¬Å“Add EquipmentÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â to create the project equipment plan.
                        </td>
                      </tr>
                    ) : (
                      planItems.map((plan) => {
                        const archived = (plan.status || "ACTIVE") === "ARCHIVED";
                        const matched = activeAllocations.filter((a) => planMatchesAllocation(plan, a));
                        const assigned = Math.max(Number(plan.assignedQuantity || 0), matched.reduce((sum, a) => sum + Number(a.remainingQuantity || 0), 0));
                        const remaining = Math.max(0, Number(plan.plannedQuantity || 0) - assigned);
                        return (
                          <tr key={plan.id} className={`${archived ? "opacity-60" : ""} ${isDark ? "hover:bg-slate-900/40" : "hover:bg-slate-50/70"}`}>
                            <td className={tdClass}>
                              <p className="font-black">{plan.name}</p>
                              <p className="text-[10px] font-semibold text-slate-500">
                                {labelize(plan.category)}
                                {plan.activityId ? ` ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· ${activityName(plan.activityId, plan.activityName)}` : ""}
                                {archived ? " ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· Archived" : ""}
                              </p>
                            </td>
                            <td className={tdClass}>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                                  plan.ownership === "RENTED"
                                    ? "bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300"
                                    : "bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300"
                                }`}
                              >
                                {ownershipLabel(plan.ownership)}
                              </span>
                            </td>
                            <td className={`${tdClass} text-right font-black tabular-nums`}>{fmtNum(plan.plannedQuantity)}</td>
                            <td className={`${tdClass} text-right font-black tabular-nums`}>{fmtNum(assigned)}</td>
                            <td className={`${tdClass} text-right font-black tabular-nums ${remaining > 0 ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400"}`}>
                              {fmtNum(remaining)}
                            </td>
                            <td className={`${tdClass} text-right font-black tabular-nums`}>{fmtCurrency(plan.estimatedCost)}</td>
                            <td className={tdClass}>
                              <div className="flex flex-wrap justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setModal({ type: "planView", plan })}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                                >
                                  <Eye className="w-3 h-3" /> View
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openPlanForm(plan)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-teal-200 dark:border-teal-900 text-[11px] font-bold text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40"
                                >
                                  <Pencil className="w-3 h-3" /> Edit plan
                                </button>
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={() => togglePlanStatus(plan)}
                                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-bold hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
                                >
                                  {archived ? "Restore" : "Archive"}
                                </button>
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={() => deletePlan(plan)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900 text-[11px] font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-50"
                                >
                                  <Trash2 className="w-3 h-3" /> Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ------------------------------ Assign Equipment tab ------------------------------ */}
          {tab === "assign" && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold text-slate-500">
                    Assign available equipment to an activity for a date range. Overlapping assignments are prevented.
                  </p>
                  <p className="text-[10px] font-semibold text-slate-400 mt-0.5">
                    {availableEquipment.length} available unit(s) of {equipment.length} in project fleet. Assignments do not create stock or expenditure.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openAssignForm(null)}
                  disabled={availableEquipment.length === 0}
                  title={availableEquipment.length === 0 ? "No available equipment to assign" : undefined}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-black bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" /> Assign Equipment
                </button>
              </div>
              <div className={`${panelClass(isDark)} overflow-x-auto`}>
                <table className="w-full text-left text-xs">
                  <thead className={`text-[10px] uppercase tracking-wide ${isDark ? "bg-slate-900/50 text-slate-400" : "bg-slate-50 text-slate-500"}`}>
                    <tr>
                      <th className={thClass}>Equipment</th>
                      <th className={thClass}>Activity</th>
                      <th className={`${thClass} text-right`}>Assigned Qty</th>
                      <th className={thClass}>Dates</th>
                      <th className={thClass}>Status</th>
                      <th className={`${thClass} text-right`}>Actions</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${isDark ? "divide-slate-800" : "divide-slate-100"}`}>
                    {allocations.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-10 text-center text-slate-500 font-semibold">
                          No equipment assignments yet.
                        </td>
                      </tr>
                    ) : (
                      allocations.map((allocation) => {
                        const isActive = allocation.status === "ACTIVE";
                        return (
                          <tr key={allocation.id} className={isDark ? "hover:bg-slate-900/40" : "hover:bg-slate-50/70"}>
                            <td className={tdClass}>
                              <p className="font-black">{allocation.equipmentName || "Equipment"}</p>
                              <p className="text-[10px] font-semibold text-slate-500">
                                {allocation.equipmentCode || ""} ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· {ownershipLabel(allocation.ownership)}
                                {allocation.category ? ` ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· ${labelize(allocation.category)}` : ""}
                              </p>
                            </td>
                            <td className={tdClass}>
                              <p className="font-semibold">{allocation.activityTitle || "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â"}</p>
                              {allocation.recipientName ? (
                                <p className="text-[10px] font-semibold text-slate-500">Recipient: {allocation.recipientName}</p>
                              ) : null}
                            </td>
                            <td className={`${tdClass} text-right font-black tabular-nums`}>
                              {fmtNum(allocation.remainingQuantity ?? allocation.quantity ?? 1)}
                              {Number(allocation.returnedQuantity || 0) > 0 ? (
                                <p className="text-[10px] font-semibold text-slate-500">Returned {fmtNum(allocation.returnedQuantity)}</p>
                              ) : null}
                            </td>
                            <td className={`${tdClass} font-semibold`}>
                              {fmtDate(allocation.startDate)} ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œ {fmtDate(allocation.endDate)}
                            </td>
                            <td className={tdClass}>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                                  isActive
                                    ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                                    : "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                                }`}
                              >
                                {labelize(allocation.status)}
                              </span>
                            </td>
                            <td className={tdClass}>
                              <div className="flex flex-wrap justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setModal({ type: "allocationView", allocation })}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                                >
                                  <Eye className="w-3 h-3" /> View
                                </button>
                                {isActive && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => openAssignForm(allocation)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-teal-200 dark:border-teal-900 text-[11px] font-bold text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40"
                                    >
                                      <Pencil className="w-3 h-3" /> Edit
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => openReleaseModal(allocation)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-200 dark:border-amber-900 text-[11px] font-bold text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                                    >
                                      <RotateCcw className="w-3 h-3" /> Release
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
            </div>
          )}

          {/* ------------------------------ Equipment Requests tab ------------------------------ */}
          {tab === "requests" && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[11px] font-semibold text-slate-500">
                  Review Site Engineer requests. Approved quantities go to Procurement; track delivery and receipt reports here.
                </p>
                <span className="text-[11px] font-bold text-slate-500">{requests.length} request(s)</span>
              </div>
              <div className={`${panelClass(isDark)} overflow-x-auto`}>
                <table className="w-full text-left text-xs">
                  <thead className={`text-[10px] uppercase tracking-wide ${isDark ? "bg-slate-900/50 text-slate-400" : "bg-slate-50 text-slate-500"}`}>
                    <tr>
                      <th className={thClass}>Equipment</th>
                      <th className={thClass}>Activity</th>
                      <th className={`${thClass} text-right`}>Requested Qty</th>
                      <th className={`${thClass} text-right`}>Approved Qty</th>
                      <th className={thClass}>Priority</th>
                      <th className={thClass}>Required Dates</th>
                      <th className={thClass}>Status</th>
                      <th className={`${thClass} text-right`}>Actions</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${isDark ? "divide-slate-800" : "divide-slate-100"}`}>
                    {requests.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="px-4 py-10 text-center text-slate-500 font-semibold">
                          No equipment requests for this project.
                        </td>
                      </tr>
                    ) : (
                      pagedRequests.map((req) => {
                        const status = req.workflowStatus || "Requested";
                        const isPending = status === "Requested";
                        const allocated = req.allocatedEquipment || null;
                        return (
                          <tr key={req.id} className={isDark ? "hover:bg-slate-900/40" : "hover:bg-slate-50/70"}>
                            <td className={tdClass}>
                              <p className="font-black">{allocated?.name || req.equipmentName}</p>
                              <p className="text-[10px] font-semibold text-slate-500">
                                {req.requestNumber} ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· {ownershipLabel(req.ownershipPreference)}
                                {allocated?.ownership && allocated.ownership !== req.ownershipPreference ? ` ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ ${ownershipLabel(allocated.ownership)}` : ""}
                              </p>
                            </td>
                            <td className={tdClass}>
                              <p className="font-semibold">{req.relatedActivityName || "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â"}</p>
                              {req.requestedBy?.fullName ? (
                                <p className="text-[10px] font-semibold text-slate-500">By {req.requestedBy.fullName}</p>
                              ) : null}
                            </td>
                            <td className={`${tdClass} text-right font-black tabular-nums`}>{fmtNum(req.quantity)}</td>
                            <td className={`${tdClass} text-right font-black tabular-nums`}>{req.approvedQuantity ? fmtNum(req.approvedQuantity) : "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â"}</td>
                            <td className={tdClass}>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                                  ["EMERGENCY", "CRITICAL"].includes(String(req.priority || "").toUpperCase())
                                    ? "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                                    : String(req.priority || "").toUpperCase() === "HIGH"
                                      ? "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
                                      : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                                }`}
                              >
                                {labelize(req.priority || "NORMAL")}
                              </span>
                            </td>
                            <td className={`${tdClass} font-semibold`}>
                              {fmtDate(req.startDate)} ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œ {fmtDate(req.endDate)}
                            </td>
                            <td className={tdClass}>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${workflowTone(status)}`}>{status}</span>
                              {req.deliveryDate ? (
                                <p className="text-[10px] font-semibold text-slate-500 mt-1">Delivered {fmtDate(req.deliveryDate)}</p>
                              ) : null}
                            </td>
                            <td className={tdClass}>
                              <div className="flex flex-wrap justify-end gap-1.5">
                                {isPending ? (
                                  <button
                                    type="button"
                                    onClick={() => openReviewModal(req)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-600 text-white text-[11px] font-black hover:bg-teal-700"
                                  >
                                    <CheckCircle2 className="w-3 h-3" /> Review
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setModal({ type: "requestView", request: req })}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                                  >
                                    <Eye className="w-3 h-3" /> View
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => openHistoryModal(req)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                                >
                                  <History className="w-3 h-3" /> View history
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              {requests.length > 0 && (
                <div className={`mt-3 ${panelClass(isDark)} px-3`}>
                  <Pagination
                    page={requestsPage}
                    totalPages={requestsTotalPages}
                    totalItems={requests.length}
                    pageSize={requestsPageSize}
                    onPageChange={setRequestsPage}
                    onPageSizeChange={setRequestsPageSize}
                    itemLabel="equipment requests"
                    isDark={isDark}
                  />
                </div>
              )}
            </div>
          )}

          {/* ------------------------------ Utilization & Costs tab ------------------------------ */}
          {tab === "costs" && (
            <div className="space-y-4">
              <div
                className={`flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-xl border px-4 py-2.5 text-[11px] font-semibold ${
                  isDark
                    ? "border-slate-800 bg-[#0d1c33] text-slate-300"
                    : "border-slate-200 bg-white text-slate-600 shadow-xs"
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Truck className="h-3.5 w-3.5 text-amber-500" />
                  Rented equipment:
                  <strong className="font-black text-slate-900 dark:text-white">
                    {fmtNum(costs?.kpis?.rentedEquipment || 0)}
                  </strong>
                </span>
                <span className="text-slate-400">|</span>
                <span>
                  Planned cost:{" "}
                  <strong className="font-black text-slate-900 dark:text-white">
                    {fmtCurrency(costs?.summary?.planned || 0)}
                  </strong>
                </span>
                <span className="text-slate-400">|</span>
                <span>
                  Equipment budget:{" "}
                  <strong className="font-black text-slate-900 dark:text-white">
                    {fmtCurrency(costs?.kpis?.equipmentBudget || 0)}
                  </strong>
                </span>
              </div>

              <div className={`rounded-2xl border p-4 ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <Field label="Equipment type">
                    <select
                      value={costFilters.ownership}
                      onChange={(e) => setCostFilters({ ...costFilters, ownership: e.target.value })}
                      className={`${inputClass(isDark)} mt-1`}
                    >
                      <option value="ALL">All types</option>
                      <option value="COMPANY_OWNED">Company-owned</option>
                      <option value="RENTED">Rented</option>
                    </select>
                  </Field>
                  <Field label="Activity">
                    <select
                      value={costFilters.activityId}
                      onChange={(e) => setCostFilters({ ...costFilters, activityId: e.target.value })}
                      className={`${inputClass(isDark)} mt-1`}
                    >
                      <option value="ALL">All activities</option>
                      {activities.map((activity) => (
                        <option key={activity.id} value={activity.id}>
                          {activity.title}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Status">
                    <select
                      value={costFilters.status}
                      onChange={(e) => setCostFilters({ ...costFilters, status: e.target.value })}
                      className={`${inputClass(isDark)} mt-1`}
                    >
                      <option value="ALL">All statuses</option>
                      <option value="AVAILABLE">Available</option>
                      <option value="IN_USE">In use</option>
                      <option value="MAINTENANCE">Maintenance</option>
                      <option value="RETURNED">Returned</option>
                    </select>
                  </Field>
                  <Field label="From date">
                    <input
                      type="date"
                      value={costFilters.dateFrom}
                      onChange={(e) => setCostFilters({ ...costFilters, dateFrom: e.target.value })}
                      className={`${inputClass(isDark)} mt-1`}
                    />
                  </Field>
                  <Field label="To date">
                    <input
                      type="date"
                      value={costFilters.dateTo}
                      onChange={(e) => setCostFilters({ ...costFilters, dateTo: e.target.value })}
                      className={`${inputClass(isDark)} mt-1`}
                    />
                  </Field>
                </div>
                <div className="flex items-center justify-between gap-3 mt-3">
                  <p className="text-[11px] font-semibold text-slate-500">
                    Read-only cost view. Rental charges follow agreed hourly, daily, weekly, monthly or fixed rates without double counting.
                  </p>
                  <button
                    type="button"
                    onClick={() => setCostFilters({ ownership: "ALL", activityId: "ALL", status: "ALL", dateFrom: "", dateTo: "" })}
                    className="shrink-0 text-[11px] font-black text-teal-600 dark:text-teal-400 hover:underline"
                  >
                    Clear filters
                  </button>
                </div>
              </div>

              <div className={`${panelClass(isDark)} overflow-x-auto`}>
                <table className="w-full text-left text-xs">
                  <thead className={`text-[10px] uppercase tracking-wide ${isDark ? "bg-slate-900/50 text-slate-400" : "bg-slate-50 text-slate-500"}`}>
                    <tr>
                      <th className={thClass}>Equipment</th>
                      <th className={thClass}>Ownership Type</th>
                      <th className={thClass}>Activity</th>
                      <th className={`${thClass} text-right`}>Operating Hours</th>
                      <th className={thClass}>Rental Period</th>
                      <th className={`${thClass} text-right`}>Actual Cost</th>
                      <th className={thClass}>Status</th>
                      <th className={`${thClass} text-right`}>Actions</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${isDark ? "divide-slate-800" : "divide-slate-100"}`}>
                    {filteredCostRows.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="px-4 py-10 text-center text-slate-500 font-semibold">
                          No equipment matches these filters.
                        </td>
                      </tr>
                    ) : (
                      filteredCostRows.map((row) => (
                        <tr key={row.id} className={isDark ? "hover:bg-slate-900/40" : "hover:bg-slate-50/70"}>
                          <td className={tdClass}>
                            <p className="font-black">{row.name}</p>
                            <p className="text-[10px] font-semibold text-slate-500">
                              {row.code} {row.model ? `ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· ${row.model}` : ""} ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· {labelize(row.category)}
                            </p>
                          </td>
                          <td className={tdClass}>{ownershipLabel(row.ownership)}</td>
                          <td className={tdClass}>{row.activityTitle || activityName(row.activityId) || "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â"}</td>
                          <td className={`${tdClass} text-right font-black tabular-nums`}>{fmtNum(row.operatingHours)} h</td>
                          <td className={`${tdClass} font-semibold`}>
                            {row.ownership === "RENTED"
                              ? `${fmtDate(row.rentalStartDate)} ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œ ${fmtDate(row.rentalEndDate)}`
                              : "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â"}
                          </td>
                          <td className={`${tdClass} text-right font-black tabular-nums`}>{fmtCurrency(row.actualCost)}</td>
                          <td className={tdClass}>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${utilizationTone(row.status)}`}>
                              {labelize(row.status)}
                            </span>
                          </td>
                          <td className={tdClass}>
                            <div className="flex flex-wrap justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setModal({ type: "costUsage", row })}
                                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[10px] font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                <Clock className="w-3 h-3" /> Usage reports
                              </button>
                              <button
                                type="button"
                                onClick={() => setModal({ type: "costReceipts", row })}
                                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[10px] font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                <FileText className="w-3 h-3" /> Receipts
                              </button>
                              <button
                                type="button"
                                onClick={() => setModal({ type: "rentalCharges", row })}
                                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[10px] font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                <DollarSign className="w-3 h-3" /> Rental charges
                              </button>
                              <button
                                type="button"
                                onClick={() => setModal({ type: "costHistory", row })}
                                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[10px] font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                <History className="w-3 h-3" /> Cost history
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* ------------------------------ Plan add/edit modal ------------------------------ */}
      {modal?.type === "planForm" && (
        <ModalShell
          isDark={isDark}
          icon={ClipboardList}
          title={modal.plan ? "Edit Equipment Plan" : "Add Equipment to Plan"}
          subtitle={modal.plan ? modal.plan.name : "Define equipment required for this project"}
          onClose={closeModal}
          disabled={saving}
          maxWidth="max-w-3xl"
        >
          <form onSubmit={submitPlan} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Equipment name">
                <input
                  type="text"
                  value={modal.form.name}
                  onChange={(e) => setModal({ ...modal, form: { ...modal.form, name: e.target.value } })}
                  className={`${inputClass(isDark)} mt-1`}
                  placeholder="e.g. Excavator 20T"
                  autoFocus
                />
              </Field>
              <Field label="Ownership type">
                <select
                  value={modal.form.ownership}
                  onChange={(e) => setModal({ ...modal, form: { ...modal.form, ownership: e.target.value } })}
                  className={`${inputClass(isDark)} mt-1`}
                >
                  {OWNERSHIP_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Planned quantity">
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={modal.form.plannedQuantity}
                  onChange={(e) => setModal({ ...modal, form: { ...modal.form, plannedQuantity: e.target.value } })}
                  className={`${inputClass(isDark)} mt-1`}
                />
              </Field>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Required duration">
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={modal.form.duration}
                    onChange={(e) => setModal({ ...modal, form: { ...modal.form, duration: e.target.value } })}
                    className={`${inputClass(isDark)} mt-1`}
                  />
                </Field>
                <Field label="Duration unit">
                  <select
                    value={modal.form.durationUnit}
                    onChange={(e) => setModal({ ...modal, form: { ...modal.form, durationUnit: e.target.value } })}
                    className={`${inputClass(isDark)} mt-1`}
                  >
                    {DURATION_UNITS.map((unit) => (
                      <option key={unit.value} value={unit.value}>
                        {unit.label}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Estimated rate (ETB)">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={modal.form.estimatedRate}
                    onChange={(e) => setModal({ ...modal, form: { ...modal.form, estimatedRate: e.target.value } })}
                    className={`${inputClass(isDark)} mt-1`}
                    placeholder="0.00"
                  />
                </Field>
                <Field label="Rate unit">
                  <select
                    value={modal.form.rateUnit}
                    onChange={(e) => setModal({ ...modal, form: { ...modal.form, rateUnit: e.target.value } })}
                    className={`${inputClass(isDark)} mt-1`}
                  >
                    {RATE_UNITS.map((unit) => (
                      <option key={unit.value} value={unit.value}>
                        {unit.label}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <Field label="Estimated total cost (automatic)">
                <input
                  type="text"
                  readOnly
                  value={fmtCurrency(planEstimate)}
                  className={`${inputClass(isDark)} mt-1 opacity-80`}
                />
              </Field>
              <Field label="Related activity (optional)">
                <select
                  value={modal.form.activityId}
                  onChange={(e) => setModal({ ...modal, form: { ...modal.form, activityId: e.target.value } })}
                  className={`${inputClass(isDark)} mt-1`}
                >
                  <option value="">Project-wide (no specific activity)</option>
                  {activities.map((activity) => (
                    <option key={activity.id} value={activity.id}>
                      {activity.title}
                    </option>
                  ))}
                </select>
              </Field>
              {modal.plan && (
                <Field label="Plan status">
                  <select
                    value={modal.form.status}
                    onChange={(e) => setModal({ ...modal, form: { ...modal.form, status: e.target.value } })}
                    className={`${inputClass(isDark)} mt-1`}
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="ARCHIVED">Archived</option>
                  </select>
                </Field>
              )}
            </div>
            <Field label="Notes">
              <textarea
                rows={2}
                value={modal.form.notes}
                onChange={(e) => setModal({ ...modal, form: { ...modal.form, notes: e.target.value } })}
                className={`${inputClass(isDark)} mt-1`}
                placeholder="Optional planning notes"
              />
            </Field>
            {modalError && <p className="text-xs font-bold text-rose-600 dark:text-rose-400">{modalError}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={closeModal} disabled={saving} className="px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="px-4 py-2 rounded-lg text-xs font-black bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-60">
                {saving ? "SavingÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â¦" : modal.plan ? "Save Plan" : "Add Equipment"}
              </button>
            </div>
          </form>
        </ModalShell>
      )}

      {/* ------------------------------ Plan view modal ------------------------------ */}
      {modal?.type === "planView" && (() => {
        const plan = modal.plan;
        const matched = activeAllocations.filter((a) => planMatchesAllocation(plan, a));
        const assigned = Math.max(
          Number(plan.assignedQuantity || 0),
          matched.reduce((sum, a) => sum + Number(a.remainingQuantity || 0), 0)
        );
        return (
          <ModalShell
            isDark={isDark}
            icon={ClipboardList}
            title="Equipment Plan Details"
            subtitle={plan.name}
            onClose={closeModal}
            maxWidth="max-w-3xl"
          >
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <ReadOnly label="Equipment" value={plan.name} />
                <ReadOnly label="Type" value={ownershipLabel(plan.ownership)} />
                <ReadOnly label="Category" value={labelize(plan.category)} />
                <ReadOnly label="Planned quantity" value={fmtNum(plan.plannedQuantity)} />
                <ReadOnly label="Assigned quantity" value={fmtNum(assigned)} />
                <ReadOnly label="Remaining quantity" value={fmtNum(Math.max(0, Number(plan.plannedQuantity || 0) - assigned))} />
                <ReadOnly label="Required duration" value={`${fmtNum(plan.duration)} ${String(plan.durationUnit || "DAYS").toLowerCase()}`} />
                <ReadOnly label="Estimated rate" value={`${fmtCurrency(plan.estimatedRate)} / ${labelize(plan.rateUnit || "DAY")}`} />
                <ReadOnly label="Estimated total cost" value={fmtCurrency(plan.estimatedCost)} />
                <ReadOnly label="Related activity" value={plan.activityId ? activityName(plan.activityId, plan.activityName) : "Project-wide"} />
                <ReadOnly label="Status" value={labelize(plan.status || "ACTIVE")} />
                <ReadOnly label="Created" value={fmtDate(plan.createdAt)} />
              </div>
              {plan.notes && <ReadOnly label="Notes" value={plan.notes} />}
              <div>
                <p className="text-[10px] font-black uppercase tracking-wide text-slate-400 mb-2">Active assignments matching this plan</p>
                <div className={`rounded-xl border overflow-x-auto ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                  <table className="w-full text-left text-xs">
                    <thead className={`text-[10px] uppercase tracking-wide ${isDark ? "bg-slate-900/50 text-slate-400" : "bg-slate-50 text-slate-500"}`}>
                      <tr>
                        <th className="px-3 py-2 font-black">Equipment</th>
                        <th className="px-3 py-2 font-black">Activity</th>
                        <th className="px-3 py-2 font-black">Dates</th>
                        <th className="px-3 py-2 font-black text-right">Qty</th>
                      </tr>
                    </thead>
                    <tbody className={`divide-y ${isDark ? "divide-slate-800" : "divide-slate-100"}`}>
                      {matched.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="px-3 py-5 text-center text-slate-500 font-semibold">
                            No active assignments linked to this plan line yet.
                          </td>
                        </tr>
                      ) : (
                        matched.map((a) => (
                          <tr key={a.id}>
                            <td className="px-3 py-2 font-semibold">{a.equipmentName} ({a.equipmentCode})</td>
                            <td className="px-3 py-2 font-semibold">{a.activityTitle || "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â"}</td>
                            <td className="px-3 py-2 font-semibold">{fmtDate(a.startDate)} ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œ {fmtDate(a.endDate)}</td>
                            <td className="px-3 py-2 text-right font-black tabular-nums">{fmtNum(a.remainingQuantity ?? a.quantity)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </ModalShell>
        );
      })()}

      {/* ------------------------------ Assign add/edit modal ------------------------------ */}
      {modal?.type === "assignForm" && (() => {
        const selectedEquipment = modal.allocation
          ? equipment.find((e) => e.id === modal.allocation.equipmentId)
          : equipment.find((e) => e.id === modal.form.equipmentId);
        const options = modal.allocation ? equipment : availableEquipment;
        return (
          <ModalShell
            isDark={isDark}
            icon={UserCheck}
            title={modal.allocation ? "Edit Equipment Assignment" : "Assign Equipment"}
            subtitle={modal.allocation ? modal.allocation.equipmentName : "Assign an available unit to a project activity"}
            onClose={closeModal}
            disabled={saving}
            maxWidth="max-w-3xl"
          >
            <form onSubmit={submitAssignment} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Equipment">
                  {modal.allocation ? (
                    <input
                      type="text"
                      readOnly
                      value={`${modal.allocation.equipmentName} (${modal.allocation.equipmentCode})`}
                      className={`${inputClass(isDark)} mt-1 opacity-80`}
                    />
                  ) : (
                    <select
                      value={modal.form.equipmentId}
                      onChange={(e) => setModal({ ...modal, form: { ...modal.form, equipmentId: e.target.value } })}
                      className={`${inputClass(isDark)} mt-1`}
                    >
                      <option value="">Select equipment</option>
                      {options.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name} ({item.code}) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â {ownershipLabel(item.ownership)} ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Available {fmtNum(item.availableQuantity)}
                        </option>
                      ))}
                    </select>
                  )}
                </Field>
                <Field label="Available quantity (read-only)">
                  <input
                    type="text"
                    readOnly
                    value={selectedEquipment ? fmtNum(selectedEquipment.availableQuantity) : "0"}
                    className={`${inputClass(isDark)} mt-1 opacity-80`}
                  />
                </Field>
                <Field label="Activity">
                  <select
                    value={modal.form.activityId}
                    onChange={(e) => setModal({ ...modal, form: { ...modal.form, activityId: e.target.value } })}
                    className={`${inputClass(isDark)} mt-1`}
                  >
                    <option value="">Select activity</option>
                    {activities.map((activity) => (
                      <option key={activity.id} value={activity.id}>
                        {activity.title}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Assignment quantity" hint="Each registered unit is assigned individually (quantity 1).">
                  <input
                    type="number"
                    min="1"
                    max="1"
                    step="1"
                    value={modal.form.quantity}
                    onChange={(e) => setModal({ ...modal, form: { ...modal.form, quantity: e.target.value } })}
                    className={`${inputClass(isDark)} mt-1`}
                  />
                </Field>
                <Field label="Start date">
                  <input
                    type="date"
                    value={modal.form.startDate}
                    onChange={(e) => setModal({ ...modal, form: { ...modal.form, startDate: e.target.value } })}
                    className={`${inputClass(isDark)} mt-1`}
                  />
                </Field>
                <Field label="End date">
                  <input
                    type="date"
                    value={modal.form.endDate}
                    onChange={(e) => setModal({ ...modal, form: { ...modal.form, endDate: e.target.value } })}
                    className={`${inputClass(isDark)} mt-1`}
                  />
                </Field>
              </div>
              <Field label="Notes">
                <textarea
                  rows={2}
                  value={modal.form.notes}
                  onChange={(e) => setModal({ ...modal, form: { ...modal.form, notes: e.target.value } })}
                  className={`${inputClass(isDark)} mt-1`}
                  placeholder="Optional handover or assignment notes"
                />
              </Field>
              {modalError && <p className="text-xs font-bold text-rose-600 dark:text-rose-400">{modalError}</p>}
              <div className="flex justify-end gap-2">
                <button type="button" onClick={closeModal} disabled={saving} className="px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="px-4 py-2 rounded-lg text-xs font-black bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-60">
                  {saving ? "SavingÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â¦" : modal.allocation ? "Save Assignment" : "Assign Equipment"}
                </button>
              </div>
            </form>
          </ModalShell>
        );
      })()}

      {/* ------------------------------ Allocation view modal ------------------------------ */}
      {modal?.type === "allocationView" && (
        <ModalShell
          isDark={isDark}
          icon={Truck}
          title="Assignment Details"
          subtitle={`${modal.allocation.equipmentName || "Equipment"} ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· ${modal.allocation.activityTitle || "Activity"}`}
          onClose={closeModal}
          maxWidth="max-w-2xl"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <ReadOnly label="Equipment" value={`${modal.allocation.equipmentName || "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â"}${modal.allocation.equipmentCode ? ` (${modal.allocation.equipmentCode})` : ""}`} />
            <ReadOnly label="Ownership type" value={ownershipLabel(modal.allocation.ownership)} />
            <ReadOnly label="Activity" value={modal.allocation.activityTitle || "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â"} />
            <ReadOnly label="Assigned quantity" value={fmtNum(modal.allocation.quantity)} />
            <ReadOnly label="Returned quantity" value={fmtNum(modal.allocation.returnedQuantity)} />
            <ReadOnly label="Remaining quantity" value={fmtNum(modal.allocation.remainingQuantity)} />
            <ReadOnly label="Start date" value={fmtDate(modal.allocation.startDate)} />
            <ReadOnly label="End date" value={fmtDate(modal.allocation.endDate)} />
            <ReadOnly label="Status" value={labelize(modal.allocation.status)} />
            <ReadOnly label="Handover condition" value={labelize(modal.allocation.handoverCondition || "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â")} />
            <ReadOnly label="Handover notes" value={modal.allocation.handoverNotes || "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â"} />
            <ReadOnly label="Dispatch / Gate pass" value={[modal.allocation.dispatchRef, modal.allocation.gatePassRef].filter(Boolean).join(" ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· ") || "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â"} />
            <ReadOnly label="Recipient" value={modal.allocation.recipientName || "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â"} />
            <ReadOnly label="Return date" value={fmtDate(modal.allocation.returnDate)} />
            <ReadOnly label="Return condition" value={labelize(modal.allocation.returnCondition || "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â")} />
            <ReadOnly label="Return report" value={modal.allocation.returnReport || "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â"} />
          </div>
        </ModalShell>
      )}

      {/* ------------------------------ Release modal ------------------------------ */}
      {modal?.type === "release" && (
        <ModalShell
          isDark={isDark}
          icon={RotateCcw}
          title="Release Equipment Assignment"
          subtitle={`${modal.allocation.equipmentName || "Equipment"} ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· ${modal.allocation.activityTitle || "Activity"}`}
          onClose={closeModal}
          disabled={saving}
        >
          <form onSubmit={submitRelease} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Returned quantity" hint={`Remaining assigned: ${fmtNum(modal.allocation.remainingQuantity ?? modal.allocation.quantity)}`}>
                <input
                  type="number"
                  min="1"
                  max={modal.allocation.remainingQuantity ?? modal.allocation.quantity}
                  step="1"
                  value={modal.form.returnedQuantity}
                  onChange={(e) => setModal({ ...modal, form: { ...modal.form, returnedQuantity: e.target.value } })}
                  className={`${inputClass(isDark)} mt-1`}
                />
              </Field>
              <Field label="Return date">
                <input
                  type="date"
                  value={modal.form.returnDate}
                  onChange={(e) => setModal({ ...modal, form: { ...modal.form, returnDate: e.target.value } })}
                  className={`${inputClass(isDark)} mt-1`}
                />
              </Field>
              <Field label="Condition">
                <select
                  value={modal.form.condition}
                  onChange={(e) => setModal({ ...modal, form: { ...modal.form, condition: e.target.value } })}
                  className={`${inputClass(isDark)} mt-1`}
                >
                  {CONDITION_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Return report">
              <textarea
                rows={3}
                value={modal.form.returnReport}
                onChange={(e) => setModal({ ...modal, form: { ...modal.form, returnReport: e.target.value } })}
                className={`${inputClass(isDark)} mt-1`}
                placeholder="Describe the condition and reason for release"
              />
            </Field>
            {modalError && <p className="text-xs font-bold text-rose-600 dark:text-rose-400">{modalError}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={closeModal} disabled={saving} className="px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="px-4 py-2 rounded-lg text-xs font-black bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-60">
                {saving ? "SavingÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â¦" : "Release Assignment"}
              </button>
            </div>
          </form>
        </ModalShell>
      )}

      {/* ------------------------------ Request review modal ------------------------------ */}
      {modal?.type === "review" && (() => {
        const req = modal.request;
        const requestedQty = Number(req.quantity || 1);
        const approvedInput = Number(modal.form.approvedQuantity);
        return (
          <ModalShell
            isDark={isDark}
            icon={CheckCircle2}
            title="Review Equipment Request"
            subtitle={`${req.requestNumber} ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· ${req.equipmentName}`}
            onClose={closeModal}
            disabled={saving}
            maxWidth="max-w-4xl"
          >
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <ReadOnly label="Request ID" value={req.requestNumber} />
                <ReadOnly label="Equipment" value={req.equipmentName} />
                <ReadOnly label="Ownership requested" value={ownershipLabel(req.ownershipPreference)} />
                <ReadOnly label="Related activity" value={req.relatedActivityName || "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â"} />
                <ReadOnly label="Requested quantity" value={fmtNum(requestedQty)} />
                <ReadOnly label="Priority" value={labelize(req.priority || "NORMAL")} />
                <ReadOnly label="Required start date" value={fmtDate(req.startDate)} />
                <ReadOnly label="Required end date" value={fmtDate(req.endDate)} />
                <ReadOnly label="Requested by" value={req.requestedBy?.fullName || "Site Engineer"} />
                <ReadOnly label="Submitted" value={fmtDate(req.createdAt)} />
                <ReadOnly label="Status" value={req.workflowStatus || "Requested"} />
              </div>
              <ReadOnly label="Reason for request" value={req.justification || "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â"} />

              <div>
                <p className="text-[10px] font-black uppercase tracking-wide text-slate-400 mb-2">Available equipment on this project</p>
                <div className={`rounded-xl border overflow-x-auto ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                  <table className="w-full text-left text-xs">
                    <thead className={`text-[10px] uppercase tracking-wide ${isDark ? "bg-slate-900/50 text-slate-400" : "bg-slate-50 text-slate-500"}`}>
                      <tr>
                        <th className="px-3 py-2 font-black">Equipment</th>
                        <th className="px-3 py-2 font-black">Type</th>
                        <th className="px-3 py-2 font-black">Activity</th>
                        <th className="px-3 py-2 font-black text-right">Available Qty</th>
                      </tr>
                    </thead>
                    <tbody className={`divide-y ${isDark ? "divide-slate-800" : "divide-slate-100"}`}>
                      {availableEquipment.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="px-3 py-5 text-center text-slate-500 font-semibold">
                            No project equipment is currently available. Procurement can allocate from the central fleet or arrange a rental.
                          </td>
                        </tr>
                      ) : (
                        availableEquipment.map((item) => (
                          <tr key={item.id}>
                            <td className="px-3 py-2 font-semibold">{item.name} ({item.code})</td>
                            <td className="px-3 py-2 font-semibold">{ownershipLabel(item.ownership)}</td>
                            <td className="px-3 py-2 font-semibold">{item.activityTitle || "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â"}</td>
                            <td className="px-3 py-2 text-right font-black tabular-nums">{fmtNum(item.availableQuantity)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Field label="Approved quantity" hint={`Maximum ${requestedQty}`}>
                  <input
                    type="number"
                    min="1"
                    max={requestedQty}
                    step="1"
                    value={modal.form.approvedQuantity}
                    onChange={(e) => setModal({ ...modal, form: { ...modal.form, approvedQuantity: e.target.value } })}
                    className={`${inputClass(isDark)} mt-1`}
                  />
                </Field>
                <div className="sm:col-span-2">
                  <Field label="Decision reason" hint="Required for partial approval or rejection.">
                    <textarea
                      rows={2}
                      value={modal.form.reason}
                      onChange={(e) => setModal({ ...modal, form: { ...modal.form, reason: e.target.value } })}
                      className={`${inputClass(isDark)} mt-1`}
                      placeholder="Explain the decision"
                    />
                  </Field>
                </div>
              </div>

              {modalError && <p className="text-xs font-bold text-rose-600 dark:text-rose-400">{modalError}</p>}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => openHistoryModal(req)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700"
                >
                  <History className="w-3.5 h-3.5" /> View history
                </button>
                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => submitReview("REJECTED")}
                    className="px-3.5 py-2 rounded-lg text-xs font-black border border-rose-300 dark:border-rose-900 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-60"
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    disabled={saving || !(approvedInput >= 1 && approvedInput < requestedQty)}
                    title={
                      requestedQty <= 1
                        ? "Full approval only when one unit is requested"
                        : "Set an approved quantity lower than requested"
                    }
                    onClick={() => submitReview("PARTIALLY_APPROVED")}
                    className="px-3.5 py-2 rounded-lg text-xs font-black border border-amber-300 dark:border-amber-900 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 disabled:opacity-40"
                  >
                    Partially approve
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => submitReview("APPROVED")}
                    className="px-3.5 py-2 rounded-lg text-xs font-black bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60"
                  >
                    Approve fully
                  </button>
                </div>
              </div>
            </div>
          </ModalShell>
        );
      })()}

      {/* ------------------------------ Request view modal ------------------------------ */}
      {modal?.type === "requestView" && (() => {
        const req = modal.request;
        const allocated = req.allocatedEquipment || {};
        return (
          <ModalShell
            isDark={isDark}
            icon={FileText}
            title="Equipment Request Details"
            subtitle={`${req.requestNumber} ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· ${req.equipmentName}`}
            onClose={closeModal}
            maxWidth="max-w-4xl"
          >
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <ReadOnly label="Request ID" value={req.requestNumber} />
                <ReadOnly label="Equipment" value={req.equipmentName} />
                <ReadOnly label="Ownership requested" value={ownershipLabel(req.ownershipPreference)} />
                <ReadOnly label="Related activity" value={req.relatedActivityName || "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â"} />
                <ReadOnly label="Requested quantity" value={fmtNum(req.quantity)} />
                <ReadOnly label="Approved quantity" value={req.approvedQuantity ? fmtNum(req.approvedQuantity) : "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â"} />
                <ReadOnly label="Delivered quantity" value={req.deliveredQuantity ? fmtNum(req.deliveredQuantity) : "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â"} />
                <ReadOnly label="Received quantity" value={fmtNum(req.receivedQuantity)} />
                <ReadOnly label="Required dates" value={`${fmtDate(req.startDate)} ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œ ${fmtDate(req.endDate)}`} />
                <ReadOnly label="Priority" value={labelize(req.priority || "NORMAL")} />
                <ReadOnly label="Status" value={req.workflowStatus} />
                <ReadOnly label="Delivery date" value={fmtDate(req.deliveryDate)} />
                <ReadOnly label="Delivered equipment" value={allocated.name ? `${allocated.name} (${allocated.code}) ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· ${ownershipLabel(allocated.ownership || req.ownershipPreference)}` : "Not yet allocated by Procurement"} />
                <ReadOnly label="Supplier" value={allocated.supplierName || "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â"} />
                <ReadOnly label="Rental rate & period" value={
                  allocated.ownership === "RENTED" || req.rentalRate
                    ? `${req.rentalRate ? `${fmtCurrency(req.rentalRate)} / ${labelize(req.rentalRateUnit || "DAY")}` : allocated.rentalRateDailyETB ? `${fmtCurrency(allocated.rentalRateDailyETB)} / day` : allocated.hourlyRate ? `${fmtCurrency(allocated.hourlyRate)} / hour` : "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â"} ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· ${fmtDate(req.rentalStartDate || allocated.rentalStartDate)} ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œ ${fmtDate(req.rentalEndDate || allocated.rentalEndDate)}`
                    : "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â"
                } />
              </div>
              <ReadOnly label="Reason for request" value={req.justification || "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â"} />
              {req.reviewNotes && <ReadOnly label="PM decision reason" value={req.reviewNotes} />}
              {(req.receiptReport || req.receivedAt) && (
                <div className="space-y-3">
                  <p className="text-[10px] font-black uppercase tracking-wide text-slate-400">Site Engineer receipt report</p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <ReadOnly label="Received quantity" value={`${fmtNum(req.receivedQuantity)} / ${fmtNum(req.approvedQuantity || req.quantity)}`} />
                    <ReadOnly label="Condition" value={labelize(req.receiptCondition || "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â")} />
                    <ReadOnly label="Received at" value={fmtDateTime(req.receivedAt)} />
                  </div>
                  <ReadOnly label="Receipt report" value={req.receiptReport || "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â"} />
                  {req.discrepancyReport && <ReadOnly label="Discrepancy report" value={req.discrepancyReport} />}
                  {req.receiptPhotoUrl && (
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-wide text-slate-400 mb-1">Photo</p>
                      <a href={req.receiptPhotoUrl} target="_blank" rel="noreferrer" className="text-xs font-bold text-teal-600 break-all underline">
                        {req.receiptPhotoUrl}
                      </a>
                    </div>
                  )}
                </div>
              )}
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => openHistoryModal(req)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700"
                >
                  <History className="w-3.5 h-3.5" /> View history
                </button>
              </div>
            </div>
          </ModalShell>
        );
      })()}

      {/* ------------------------------ Request history modal ------------------------------ */}
      {modal?.type === "requestHistory" && (
        <ModalShell
          isDark={isDark}
          icon={History}
          title="Request History"
          subtitle={`${modal.request.requestNumber} ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· ${modal.request.equipmentName}`}
          onClose={closeModal}
          maxWidth="max-w-2xl"
        >
          <div className="space-y-2">
            {(modal.request.approvalHistory || []).length === 0 ? (
              <p className="text-xs font-semibold text-slate-500 text-center py-6">No history recorded yet.</p>
            ) : (
              [...(modal.request.approvalHistory || [])].reverse().map((entry, index) => (
                <div key={index} className={`rounded-lg border px-3 py-2.5 text-[11px] ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-black">{labelize(entry.decision || entry.action || "Update")}</span>
                    <span className="text-slate-500 font-semibold">{fmtDateTime(entry.at || entry.createdAt)}</span>
                  </div>
                  {entry.approvedQuantity !== undefined && entry.approvedQuantity !== null && String(entry.decision || "").toUpperCase() !== "REQUESTED" && String(entry.decision || "").toUpperCase() !== "EDITED" ? (
                    <p className="mt-1 font-semibold text-slate-500">Approved quantity: {fmtNum(entry.approvedQuantity)}</p>
                  ) : null}
                  {entry.reason || entry.reviewNotes || entry.notes ? (
                    <p className="mt-1 font-semibold text-slate-500">{entry.reason || entry.reviewNotes || entry.notes}</p>
                  ) : null}
                  {entry.equipmentName ? (
                    <p className="mt-1 font-semibold text-slate-500">Equipment: {entry.equipmentName}{entry.equipmentCode ? ` (${entry.equipmentCode})` : ""}</p>
                  ) : null}
                  {entry.receivedQuantity ? (
                    <p className="mt-1 font-semibold text-slate-500">
                      Received {fmtNum(entry.receivedQuantity)}{entry.totalReceived ? ` (total ${fmtNum(entry.totalReceived)})` : ""}{entry.condition ? ` ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· ${labelize(entry.condition)}` : ""}
                      {entry.receiptReport ? ` ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· ${entry.receiptReport}` : ""}
                    </p>
                  ) : null}
                  {entry.discrepancyReport ? (
                    <p className="mt-1 font-semibold text-amber-600 dark:text-amber-400">Discrepancy: {entry.discrepancyReport}</p>
                  ) : null}
                </div>
              ))
            )}
          </div>
        </ModalShell>
      )}

      {/* ------------------------------ Cost usage modal ------------------------------ */}
      {modal?.type === "costUsage" && (() => {
        const logs = usageLogsForEquipment(modal.row.id);
        return (
          <ModalShell
            isDark={isDark}
            icon={Clock}
            title="Equipment Usage Reports"
            subtitle={`${modal.row.name} (${modal.row.code})`}
            onClose={closeModal}
            maxWidth="max-w-4xl"
          >
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <ReadOnly label="Operating hours" value={`${fmtNum(modal.row.operatingHours)} h`} />
                <ReadOnly label="Usage records" value={fmtNum(logs.length)} />
                <ReadOnly label="Recorded usage cost" value={fmtCurrency(modal.row.usageCost)} />
              </div>
              <div className={`rounded-xl border overflow-x-auto ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                <table className="w-full text-left text-xs">
                  <thead className={`text-[10px] uppercase tracking-wide ${isDark ? "bg-slate-900/50 text-slate-400" : "bg-slate-50 text-slate-500"}`}>
                    <tr>
                      <th className="px-3 py-2 font-black">Date</th>
                      <th className="px-3 py-2 font-black">Activity</th>
                      <th className="px-3 py-2 font-black">Time</th>
                      <th className="px-3 py-2 font-black text-right">Hours</th>
                      <th className="px-3 py-2 font-black text-right">Qty</th>
                      <th className="px-3 py-2 font-black text-right">Cost</th>
                      <th className="px-3 py-2 font-black">Condition</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${isDark ? "divide-slate-800" : "divide-slate-100"}`}>
                    {logs.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-3 py-6 text-center text-slate-500 font-semibold">
                          No usage records in the selected period.
                        </td>
                      </tr>
                    ) : (
                      logs.map((log) => (
                        <tr key={log.id}>
                          <td className="px-3 py-2 font-semibold">{fmtDate(log.activityDate)}</td>
                          <td className="px-3 py-2 font-semibold">{log.activityName || "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â"}</td>
                          <td className="px-3 py-2 font-semibold">{log.startTime && log.endTime ? `${log.startTime}ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œ${log.endTime}` : "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â"}</td>
                          <td className="px-3 py-2 text-right font-black tabular-nums">{fmtNum(log.operatingHours)}</td>
                          <td className="px-3 py-2 text-right font-black tabular-nums">{fmtNum(log.quantityUsed ?? 1)}</td>
                          <td className="px-3 py-2 text-right font-black tabular-nums">{fmtCurrency(log.usageCost)}</td>
                          <td className="px-3 py-2 font-semibold">{labelize(log.condition || "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â")}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </ModalShell>
        );
      })()}

      {/* ------------------------------ Cost receipts modal ------------------------------ */}
      {modal?.type === "costReceipts" && (() => {
        const receipts = receiptsForEquipment(modal.row);
        return (
          <ModalShell
            isDark={isDark}
            icon={FileText}
            title="Equipment Receipt Reports"
            subtitle={`${modal.row.name} (${modal.row.code})`}
            onClose={closeModal}
            maxWidth="max-w-4xl"
          >
            <div className="space-y-3">
              {receipts.length === 0 ? (
                <p className="text-xs font-semibold text-slate-500 text-center py-6">No receipt reports recorded for this equipment.</p>
              ) : (
                receipts.map((receipt) => (
                  <div key={receipt.id} className={`rounded-xl border p-4 space-y-3 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-black">{receipt.requestNumber} ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· {receipt.equipmentName}</p>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${workflowTone(receipt.status === "PARTIALLY_RECEIVED" ? "Delivered" : receipt.status === "CONFIRMED" ? "Confirmed" : receipt.status === "IN_USE" ? "In Use" : receipt.status === "RETURNED" ? "Returned" : receipt.status === "DELIVERED" ? "Delivered" : receipt.status === "REJECTED" ? "Rejected" : receipt.status === "CANCELLED" ? "Cancelled" : "Procurement Processing")}`}>
                        {labelize(receipt.status)}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <ReadOnly label="Approved quantity" value={fmtNum(receipt.approvedQuantity)} />
                      <ReadOnly label="Delivered quantity" value={fmtNum(receipt.deliveredQuantity)} />
                      <ReadOnly label="Received quantity" value={fmtNum(receipt.receivedQuantity)} />
                      <ReadOnly label="Delivery date" value={fmtDate(receipt.deliveryDate)} />
                      <ReadOnly label="Received at" value={fmtDateTime(receipt.receivedAt)} />
                      <ReadOnly label="Condition" value={labelize(receipt.receiptCondition || "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â")} />
                      <ReadOnly label="Activity" value={receipt.activityTitle || "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â"} />
                      <ReadOnly label="Rental rate" value={receipt.rentalRate ? `${fmtCurrency(receipt.rentalRate)} / ${labelize(receipt.rentalRateUnit || "DAY")}` : "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â"} />
                      <ReadOnly label="Rental period" value={`${fmtDate(receipt.rentalStartDate)} ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œ ${fmtDate(receipt.rentalEndDate)}`} />
                    </div>
                    <ReadOnly label="Receipt report" value={receipt.receiptReport || "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â"} />
                    {receipt.discrepancyReport && <ReadOnly label="Discrepancy report" value={receipt.discrepancyReport} />}
                    {receipt.receiptPhotoUrl && (
                      <a href={receipt.receiptPhotoUrl} target="_blank" rel="noreferrer" className="text-xs font-bold text-teal-600 break-all underline">
                        {receipt.receiptPhotoUrl}
                      </a>
                    )}
                  </div>
                ))
              )}
            </div>
          </ModalShell>
        );
      })()}

      {/* ------------------------------ Rental charges modal ------------------------------ */}
      {modal?.type === "rentalCharges" && (() => {
        const row = modal.row;
        const start = row.rentalStartDate ? new Date(row.rentalStartDate) : null;
        const end = row.rentalEndDate ? new Date(row.rentalEndDate) : null;
        const periodDays = start && end && end >= start ? Math.max(1, Math.ceil((end - start) / 86400000)) : null;
        const dailyRate = row.hourlyRate || row.rentalRateDailyETB;
        const rateLabel = row.hourlyRate && !row.rentalRateDailyETB ? "hour" : row.ownership === "RENTED" ? "day" : "unit";
        return (
          <ModalShell
            isDark={isDark}
            icon={DollarSign}
            title="Rental Charges"
            subtitle={`${row.name} (${row.code})`}
            onClose={closeModal}
            maxWidth="max-w-2xl"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <ReadOnly label="Ownership type" value={ownershipLabel(row.ownership)} />
              <ReadOnly label="Status" value={labelize(row.status)} />
              <ReadOnly label="Rental start" value={fmtDate(row.rentalStartDate)} />
              <ReadOnly label="Rental end" value={fmtDate(row.rentalEndDate)} />
              <ReadOnly label="Rental period" value={periodDays ? `${periodDays} day(s)` : "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â"} />
              <ReadOnly label="Agreed rate" value={dailyRate ? `${fmtCurrency(dailyRate)} / ${rateLabel}` : "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â"} />
              <ReadOnly label="Rental charges recorded" value={fmtCurrency(row.rentalCost)} />
              <ReadOnly label="Transportation cost" value={fmtCurrency(row.transportationCost)} />
              <ReadOnly label="Operating cost" value={fmtCurrency(row.operatingCost)} />
              <ReadOnly label="Fuel cost" value={fmtCurrency(row.fuelCost)} />
              <ReadOnly label="Maintenance cost" value={fmtCurrency(row.maintenanceCost)} />
              <ReadOnly label="Total actual cost" value={fmtCurrency(row.actualCost)} />
            </div>
            <p className="text-[10px] font-semibold text-slate-400 mt-3">
              Charges are derived from agreed hourly, daily, weekly, monthly or fixed rates recorded during usage and procurement. Rental costs are never counted twice in the project equipment budget.
            </p>
          </ModalShell>
        );
      })()}

      {/* ------------------------------ Cost history modal ------------------------------ */}
      {modal?.type === "costHistory" && (() => {
        const row = modal.row;
        const logs = usageLogsForEquipment(row.id);
        return (
          <ModalShell
            isDark={isDark}
            icon={History}
            title="Equipment Cost History"
            subtitle={`${row.name} (${row.code})`}
            onClose={closeModal}
            maxWidth="max-w-4xl"
          >
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <ReadOnly label="Rental cost" value={fmtCurrency(row.rentalCost)} />
                <ReadOnly label="Operating cost" value={fmtCurrency(row.operatingCost)} />
                <ReadOnly label="Fuel cost" value={fmtCurrency(row.fuelCost)} />
                <ReadOnly label="Maintenance cost" value={fmtCurrency(row.maintenanceCost)} />
                <ReadOnly label="Transportation" value={fmtCurrency(row.transportationCost)} />
                <ReadOnly label="Total actual cost" value={fmtCurrency(row.actualCost)} />
              </div>
              <div>
                <p className="text-[10px] font-black uppercase tracking-wide text-slate-400 mb-2">Usage & cost timeline</p>
                <div className={`rounded-xl border overflow-x-auto ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                  <table className="w-full text-left text-xs">
                    <thead className={`text-[10px] uppercase tracking-wide ${isDark ? "bg-slate-900/50 text-slate-400" : "bg-slate-50 text-slate-500"}`}>
                      <tr>
                        <th className="px-3 py-2 font-black">Date</th>
                        <th className="px-3 py-2 font-black">Activity</th>
                        <th className="px-3 py-2 font-black text-right">Hours</th>
                        <th className="px-3 py-2 font-black">Rate applied</th>
                        <th className="px-3 py-2 font-black text-right">Usage cost</th>
                        <th className="px-3 py-2 font-black">Notes</th>
                      </tr>
                    </thead>
                    <tbody className={`divide-y ${isDark ? "divide-slate-800" : "divide-slate-100"}`}>
                      {logs.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-3 py-6 text-center text-slate-500 font-semibold">
                            No cost history recorded in the selected period.
                          </td>
                        </tr>
                      ) : (
                        logs.map((log) => (
                          <tr key={log.id}>
                            <td className="px-3 py-2 font-semibold">{fmtDate(log.activityDate)}</td>
                            <td className="px-3 py-2 font-semibold">{log.activityName || "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â"}</td>
                            <td className="px-3 py-2 text-right font-black tabular-nums">{fmtNum(log.operatingHours)}</td>
                            <td className="px-3 py-2 font-semibold">
                              {log.rateApplied ? `${fmtCurrency(log.rateApplied)} / ${labelize(log.rateUnitApplied || "HOUR")}` : "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â"}
                            </td>
                            <td className="px-3 py-2 text-right font-black tabular-nums">{fmtCurrency(log.usageCost)}</td>
                            <td className="px-3 py-2 font-semibold max-w-[220px]">{log.remarks || "ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â"}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
              {row.fuelPricePerLiter !== undefined && row.fuelPricePerLiter !== null ? null : null}
            </div>
          </ModalShell>
        );
      })()}
    </div>
  );
}
