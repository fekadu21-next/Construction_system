import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  History,
  Inbox,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Truck,
  X,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { siteEngineerService } from "../../services/siteEngineerService.js";
import { KpiCard, KpiGrid } from "../../components/WorkspaceKpiCard.jsx";
import Pagination, { usePagination } from "../../components/common/Pagination.jsx";

const TABS = [
  { key: "assigned", label: "Assigned Equipment", icon: Truck },
  { key: "requests", label: "Equipment Requests", icon: Inbox },
  { key: "usage", label: "Equipment Usage", icon: History },
];

const CONDITION_OPTIONS = [
  { value: "EXCELLENT", label: "Excellent" },
  { value: "GOOD", label: "Good" },
  { value: "FAIR", label: "Fair" },
  { value: "POOR", label: "Poor" },
  { value: "NEEDS_REPAIR", label: "Needs repair" },
  { value: "DAMAGED", label: "Damaged" },
];

const PRIORITY_OPTIONS = ["LOW", "NORMAL", "HIGH", "EMERGENCY", "CRITICAL"];

const todayInput = () => new Date().toISOString().slice(0, 10);

const fmtNum = (value) => Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });
const fmtCurrency = (value) =>
  new Intl.NumberFormat(undefined, { style: "currency", currency: "ETB", maximumFractionDigits: 2 }).format(Number(value || 0));
const fmtDate = (value) => {
  if (!value) return "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â" : date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
};
const fmtDateTime = (value) => {
  if (!value) return "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â" : date.toLocaleString();
};

const categoryLabel = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

const ownershipLabel = (value) =>
  ({ COMPANY_OWNED: "Company-owned", RENTED: "Rented", ANY: "Any" }[String(value || "").toUpperCase()] || value || "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â");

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

const equipmentStatusTone = (status) => {
  switch (String(status || "").toUpperCase()) {
    case "AVAILABLE":
      return "bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300";
    case "ON_SITE":
    case "ASSIGNED":
      return "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300";
    case "STANDBY":
      return "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300";
    case "MAINTENANCE":
    case "UNDER_MAINTENANCE":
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
    <div className={`rounded-lg border px-3 py-2 ${"border-slate-200 dark:border-slate-700"}`}>
      <p className="text-[10px] font-black uppercase tracking-wide text-slate-400">{label}</p>
      <p className="text-sm font-bold mt-0.5 break-words">{value || "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â"}</p>
    </div>
  );
}

export default function SEEquipmentPage() {
  const { isDark } = useTheme();
  const [workspace, setWorkspace] = useState(null);
  const [requests, setRequests] = useState([]);
  const [usageLogs, setUsageLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [tab, setTab] = useState("assigned");
  const [ownershipFilter, setOwnershipFilter] = useState("ALL");
  const [notice, setNotice] = useState(null);
  const [modal, setModal] = useState(null);
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState("");
  const [details, setDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);

  const notify = (type, message) => {
    setNotice({ type, message });
    window.setTimeout(() => setNotice(null), 4000);
  };

  const loadData = useCallback(
    async (projectIdParam, { silent = false } = {}) => {
      if (!silent) setLoading(true);
      setError("");
      try {
        const wsResponse = await siteEngineerService.getEquipmentWorkspace(
          projectIdParam ? { projectId: projectIdParam } : {}
        );
        if (!wsResponse.success) throw new Error(wsResponse.error || "Failed to load equipment");
        const ws = wsResponse.data || {};
        setWorkspace(ws);
        const pid = ws.project?.id || projectIdParam || "";
        if (pid && pid !== selectedProjectId) setSelectedProjectId(pid);

        const [requestsResponse, usageResponse] = await Promise.all([
          siteEngineerService.getMyEquipmentRequests(),
          pid ? siteEngineerService.getEquipmentUsageLogs({ projectId: pid }) : Promise.resolve({ success: true, data: [] }),
        ]);
        setRequests(requestsResponse.success ? requestsResponse.data || [] : []);
        const usageData = usageResponse.success ? usageResponse.data?.data || usageResponse.data : [];
        setUsageLogs(Array.isArray(usageData) ? usageData : []);
      } catch (err) {
        setError(err.message || "Unable to load equipment data");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [selectedProjectId]
  );

  useEffect(() => {
    loadData(selectedProjectId || "", { silent: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleProjectChange = (nextProjectId) => {
    setSelectedProjectId(nextProjectId);
    setRefreshing(true);
    setDetails(null);
    setTab("assigned");
    loadData(nextProjectId, { silent: true });
  };

  const refresh = () => {
    setRefreshing(true);
    loadData(selectedProjectId, { silent: true });
  };

  const project = workspace?.project || null;
  const equipment = workspace?.equipment || [];
  const allocations = workspace?.allocations || [];
  const activities = workspace?.activities || [];
  const filteredEquipment = useMemo(
    () =>
      equipment.filter((item) => {
        if (ownershipFilter === "ALL") return true;
        return ownershipFilter === "RENTED" ? item.ownership === "RENTED" : item.ownership === "COMPANY_OWNED";
      }),
    [equipment, ownershipFilter]
  );

  const projectRequests = requests.filter((r) => !project?.id || r.projectId === project.id);
  const {
    page: requestsPage,
    setPage: setRequestsPage,
    pageSize: requestsPageSize,
    setPageSize: setRequestsPageSize,
    totalPages: requestsTotalPages,
    paginatedItems: pagedProjectRequests,
  } = usePagination(projectRequests, {
    initialPageSize: 5,
    resetKey: `${selectedProjectId}|${requests.length}|${requests[0]?.id || ""}`,
  });
  const tabUsageLogs = usageLogs.filter((l) => !project?.id || l.projectId === project.id);

  const summary = useMemo(() => {
    const assigned = equipment.filter((e) => e.assignedQuantity > 0).length;
    const available = equipment.reduce((sum, e) => sum + Number(e.availableQuantity || 0), 0);
    const pending = projectRequests.filter((r) => r.workflowStatus === "Requested").length;
    const hours = tabUsageLogs.reduce((sum, l) => sum + Number(l.operatingHours || 0), 0);
    return { assigned, available, pending, hours: Math.round(hours * 100) / 100 };
  }, [equipment, projectRequests, tabUsageLogs]);

  const closeModal = () => {
    if (saving) return;
    setModal(null);
    setModalError("");
  };

  const openDetails = async (equip, mode = "details") => {
    setModal({ type: mode, equipment: equip });
    setModalError("");
    setDetails(null);
    setDetailsLoading(true);
    const response = await siteEngineerService.getEquipmentDetails(equip.id);
    setDetailsLoading(false);
    if (response.success) setDetails(response.data);
  };

  const openRequestModal = (request = null) => {
    setModalError("");
    const planItems = workspace?.planItems || [];
    const matchedPlan =
      request?.equipmentName
        ? planItems.find((p) => String(p.name).toLowerCase() === String(request.equipmentName).toLowerCase())
        : null;
    setModal({
      type: "request",
      request,
      form: {
        equipmentId: matchedPlan?.id || "",
        equipmentName: matchedPlan?.name || request?.equipmentName || "",
        relatedActivityId: request?.relatedActivityId || "",
        quantity: String(request?.quantity ?? 1),
        startDate: request?.startDate ? String(request.startDate).slice(0, 10) : todayInput(),
        endDate: request?.endDate
          ? String(request.endDate).slice(0, 10)
          : new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
        priority: request?.priority || "NORMAL",
        justification: request?.justification || "",
      },
    });
  };

  const openReceiveModal = (request) => {
    const approved = Number(request.approvedQuantity || request.quantity || 1);
    const delivered = Number(request.deliveredQuantity || approved);
    const received = Number(request.receivedQuantity || 0);
    const remaining = Math.max(1, approved - received);
    setModalError("");
    setModal({
      type: "receive",
      request,
      form: {
        actualReceivedQuantity: String(Math.min(remaining, Math.max(1, delivered - received))),
        condition: request.allocatedEquipment?.condition || "GOOD",
        receiptDate: todayInput(),
        receiptReport: "",
        discrepancyReport: "",
        receiptPhotoUrl: "",
      },
    });
  };

  const openUsageModal = (presetEquipmentId = "") => {
    setModalError("");
    setModal({
      type: "usage",
      form: {
        activityId: "",
        equipmentId: presetEquipmentId || "",
        quantityUsed: "1",
        activityDate: todayInput(),
        startTime: "08:00",
        endTime: "10:00",
        condition: "GOOD",
        notes: "",
      },
    });
  };

  const openReturnModal = (equip) => {
    const activeAlloc = allocations.find((a) => a.id === equip.allocationId && a.status === "ACTIVE") || null;
    if (!activeAlloc) {
      notify("error", "This equipment has no active assignment to return.");
      return;
    }
    const remaining = activeAlloc.remainingQuantity || activeAlloc.quantity || 1;
    setModalError("");
    setModal({
      type: "return",
      equipment: equip,
      allocation: activeAlloc,
      form: {
        returnedQuantity: String(remaining),
        returnDate: todayInput(),
        condition: equip.condition || "GOOD",
        returnReport: "",
      },
    });
  };

  const submitRequest = async (event) => {
    event.preventDefault();
    const form = modal.form;
    setModalError("");
    const planItems = workspace?.planItems || [];
    const selectedPlan = form.equipmentId ? planItems.find((p) => p.id === form.equipmentId) : null;
    if (!selectedPlan) return setModalError("Select equipment from the project plan.");
    if (!Number.isInteger(Number(form.quantity)) || Number(form.quantity) < 1) {
      return setModalError("Required quantity must be a whole number of at least 1.");
    }
    if (!form.startDate || !form.endDate) return setModalError("Required start and end dates are required.");
    if (new Date(form.endDate) < new Date(form.startDate)) return setModalError("End date cannot be before start date.");
    if (!form.justification.trim()) return setModalError("Enter the reason for requesting this equipment.");

    setSaving(true);
    const payload = {
      projectId: project.id,
      equipmentName: selectedPlan.name,
      relatedActivityId: form.relatedActivityId || null,
      quantity: Number(form.quantity),
      startDate: form.startDate,
      endDate: form.endDate,
      priority: form.priority,
      justification: form.justification.trim(),
    };
    const response = modal.request
      ? await siteEngineerService.updateEquipmentRequest(modal.request.id, payload)
      : await siteEngineerService.createEquipmentRequest(payload);
    setSaving(false);
    if (!response.success) return setModalError(response.error || "Unable to save equipment request.");
    setModal(null);
    notify("success", modal.request ? "Equipment request updated." : "Equipment request submitted for PM approval.");
    loadData(selectedProjectId, { silent: true });
  };

  const submitReceive = async (event) => {
    event.preventDefault();
    const form = modal.form;
    const request = modal.request;
    setModalError("");
    const qty = Number(form.actualReceivedQuantity);
    if (!Number.isInteger(qty) || qty < 1) return setModalError("Actual received quantity must be a whole number of at least 1.");
    if (!form.receiptReport.trim()) return setModalError("Enter a short receipt report.");
    setSaving(true);
    const response = await siteEngineerService.receiveEquipmentRequest(request.id, {
      actualReceivedQuantity: qty,
      condition: form.condition,
      receiptDate: form.receiptDate,
      receiptReport: form.receiptReport.trim(),
      discrepancyReport: form.discrepancyReport.trim() || null,
      receiptPhotoUrl: form.receiptPhotoUrl.trim() || null,
    });
    setSaving(false);
    if (!response.success) return setModalError(response.error || "Unable to confirm receipt.");
    setModal(null);
    notify("success", "Receipt confirmed. Equipment availability updated.");
    loadData(selectedProjectId, { silent: true });
  };

  const submitUsage = async (event) => {
    event.preventDefault();
    const form = modal.form;
    setModalError("");
    if (!form.activityId) return setModalError("Select an activity.");
    if (!form.equipmentId) return setModalError("Select assigned equipment.");
    const qty = Number(form.quantityUsed);
    const equip = equipment.find((e) => e.id === form.equipmentId);
    if (!Number.isFinite(qty) || qty <= 0) return setModalError("Quantity used must be greater than zero.");
    if (equip && qty > Number(equip.availableQuantity || 0)) {
      return setModalError(`Quantity used cannot exceed the available assigned quantity (${equip.availableQuantity || 0}).`);
    }
    if (!form.startTime || !form.endTime) return setModalError("Start and end time are required.");
    if (form.endTime <= form.startTime) return setModalError("End time must be after start time.");
    setSaving(true);
    const response = await siteEngineerService.createEquipmentUsageLog({
      projectId: project.id,
      equipmentId: form.equipmentId,
      activityId: form.activityId,
      quantityUsed: qty,
      activityDate: form.activityDate,
      startTime: form.startTime,
      endTime: form.endTime,
      condition: form.condition,
      notes: form.notes.trim(),
    });
    setSaving(false);
    if (!response.success) return setModalError(response.error || "Unable to save equipment usage.");
    setModal(null);
    notify("success", "Usage recorded, equipment costs updated and saved to My Activity.");
    loadData(selectedProjectId, { silent: true });
  };

  const submitReturn = async (event) => {
    event.preventDefault();
    const form = modal.form;
    setModalError("");
    const qty = Number(form.returnedQuantity);
    if (!Number.isInteger(qty) || qty < 1) return setModalError("Return quantity must be a whole number of at least 1.");
    if (qty > Number(modal.allocation.remainingQuantity || modal.allocation.quantity || 1)) {
      return setModalError("Return quantity cannot exceed the remaining assigned quantity.");
    }
    if (!form.returnReport.trim()) return setModalError("Enter a short return report.");
    setSaving(true);
    const response = await siteEngineerService.returnEquipment(modal.allocation.id, {
      returnedQuantity: qty,
      returnDate: form.returnDate,
      condition: form.condition,
      returnReport: form.returnReport.trim(),
    });
    setSaving(false);
    if (!response.success) return setModalError(response.error || "Unable to record equipment return.");
    setModal(null);
    notify("success", "Equipment return recorded and assignment released.");
    loadData(selectedProjectId, { silent: true });
  };

  const activityName = (id, fallback = "") => activities.find((a) => a.id === id)?.title || fallback || "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â";
  const equipmentLogsFor = (equipmentId) => tabUsageLogs.filter((l) => l.equipmentId === equipmentId);

  const usageHoursPreview = (() => {
    if (modal?.type !== "usage") return "";
    const { startTime, endTime } = modal.form;
    if (!startTime || !endTime || endTime <= startTime) return "0.00";
    const [sh, sm] = startTime.split(":").map(Number);
    const [eh, em] = endTime.split(":").map(Number);
    const diff = eh * 60 + em - (sh * 60 + sm);
    return diff > 0 ? (diff / 60).toFixed(2) : "0.00";
  })();

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-black tracking-tight">Manage Equipment</h1>
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
            Track assigned equipment, request equipment and record usage against site activities.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {(workspace?.projects?.length || 0) > 0 && (
            <select
              value={selectedProjectId || project?.id || ""}
              onChange={(event) => handleProjectChange(event.target.value)}
              className={`rounded-lg border px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-teal-500/30 ${
                isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-300 text-slate-800"
              }`}
            >
              {workspace.projects.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.projectName}
                </option>
              ))}
            </select>
          )}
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
          icon={Truck}
          label="Assigned Equipment"
          value={summary.assigned}
          hint={`${equipment.length} in fleet`}
          tone="blue"
        />
        <KpiCard
          icon={CheckCircle2}
          label="Available Units"
          value={summary.available}
          hint="Ready to use"
          tone="emerald"
        />
        <KpiCard
          icon={Clock}
          label="Pending Requests"
          value={summary.pending}
          hint={summary.pending ? "Awaiting PM" : "None pending"}
          tone={summary.pending ? "amber" : "slate"}
        />
        <KpiCard
          icon={History}
          label="Usage Hours"
          value={fmtNum(summary.hours)}
          hint="Recorded usage"
          tone="violet"
        />
      </KpiGrid>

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
              {item.key === "requests" && summary.pending > 0 ? (
                <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${active ? "bg-white/20" : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"}`}>
                  {summary.pending}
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
          <p className="text-sm font-bold mt-2">No assigned project</p>
          <p className="text-xs font-semibold text-slate-500 mt-1">You need an active project to manage equipment.</p>
        </div>
      ) : (
        <>
          {tab === "assigned" && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <label className="text-[10px] font-black uppercase tracking-wide text-slate-400">Ownership type</label>
                  <select
                    value={ownershipFilter}
                    onChange={(event) => setOwnershipFilter(event.target.value)}
                    className={`rounded-lg border px-3 py-2 text-xs font-bold outline-none ${isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-300 text-slate-800"}`}
                  >
                    <option value="ALL">All types</option>
                    <option value="COMPANY_OWNED">Company-owned</option>
                    <option value="RENTED">Rented</option>
                  </select>
                </div>
                <span className="text-[11px] font-bold text-slate-500">{filteredEquipment.length} unit(s)</span>
              </div>
              <div className={`${panelClass(isDark)} overflow-x-auto`}>
                <table className="w-full text-left text-xs">
                  <thead className={`text-[10px] uppercase tracking-wide ${isDark ? "bg-slate-900/50 text-slate-400" : "bg-slate-50 text-slate-500"}`}>
                    <tr>
                      <th className="px-4 py-3 font-black">Equipment</th>
                      <th className="px-4 py-3 font-black">Ownership Type</th>
                      <th className="px-4 py-3 font-black">Activity</th>
                      <th className="px-4 py-3 font-black text-right">Assigned Qty</th>
                      <th className="px-4 py-3 font-black text-right">Available Qty</th>
                      <th className="px-4 py-3 font-black">Status</th>
                      <th className="px-4 py-3 font-black text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${isDark ? "divide-slate-800" : "divide-slate-100"}`}>
                    {filteredEquipment.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-10 text-center text-slate-500 font-semibold">
                          No equipment assigned to this project yet.
                        </td>
                      </tr>
                    ) : (
                      filteredEquipment.map((equip) => (
                        <tr key={equip.id} className={isDark ? "hover:bg-slate-900/40" : "hover:bg-slate-50/70"}>
                          <td className="px-4 py-3">
                            <p className="font-black">{equip.name}</p>
                            <p className="text-[10px] font-semibold text-slate-500">
                              {equip.code} {equip.model ? `ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· ${equip.model}` : ""} ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· {categoryLabel(equip.category)}
                            </p>
                          </td>
                          <td className="px-4 py-3 font-semibold">{ownershipLabel(equip.ownership)}</td>
                          <td className="px-4 py-3 font-semibold">{equip.activityTitle || equip.assignedActivityName || "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â"}</td>
                          <td className="px-4 py-3 text-right font-black tabular-nums">{fmtNum(equip.assignedQuantity)}</td>
                          <td className="px-4 py-3 text-right font-black tabular-nums text-emerald-600 dark:text-emerald-400">{fmtNum(equip.availableQuantity)}</td>
                          <td className="px-4 py-3">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${equipmentStatusTone(equip.status)}`}>
                              {categoryLabel(equip.status)}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => openDetails(equip, "details")}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                <Eye className="w-3 h-3" /> View details
                              </button>
                              <button
                                type="button"
                                onClick={() => openDetails(equip, "assignments")}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                <FileText className="w-3 h-3" /> Assignment history
                              </button>
                              <button
                                type="button"
                                onClick={() => openDetails(equip, "usage")}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                <History className="w-3 h-3" /> Usage history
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

          {tab === "requests" && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[11px] font-semibold text-slate-500">
                  Submit equipment requests for Project Manager approval and confirm deliveries when they arrive.
                </p>
                <button
                  type="button"
                  onClick={() => openRequestModal(null)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-black bg-teal-600 text-white hover:bg-teal-700"
                >
                  <Plus className="w-3.5 h-3.5" /> Request Equipment
                </button>
              </div>
              <div className={`${panelClass(isDark)} overflow-x-auto`}>
                <table className="w-full text-left text-xs">
                  <thead className={`text-[10px] uppercase tracking-wide ${isDark ? "bg-slate-900/50 text-slate-400" : "bg-slate-50 text-slate-500"}`}>
                    <tr>
                      <th className="px-4 py-3 font-black">Request ID</th>
                      <th className="px-4 py-3 font-black">Equipment</th>
                      <th className="px-4 py-3 font-black">Activity</th>
                      <th className="px-4 py-3 font-black text-right">Requested</th>
                      <th className="px-4 py-3 font-black text-right">Approved</th>
                      <th className="px-4 py-3 font-black text-right">Delivered</th>
                      <th className="px-4 py-3 font-black">Status</th>
                      <th className="px-4 py-3 font-black text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${isDark ? "divide-slate-800" : "divide-slate-100"}`}>
                    {projectRequests.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="px-4 py-10 text-center text-slate-500 font-semibold">
                          No equipment requests yet. Use ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Â¦ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œRequest EquipmentÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â to raise one.
                        </td>
                      </tr>
                    ) : (
                      pagedProjectRequests.map((req) => {
                        const status = req.workflowStatus || "Requested";
                        const pending = status === "Requested";
                        const delivered = status === "Delivered";
                        const hasReport = ["Confirmed", "In Use", "Returned"].includes(status);
                        return (
                          <tr key={req.id} className={isDark ? "hover:bg-slate-900/40" : "hover:bg-slate-50/70"}>
                            <td className="px-4 py-3">
                              <p className="font-black">{req.requestNumber}</p>
                              <p className="text-[10px] font-semibold text-slate-500">{fmtDate(req.createdAt)}</p>
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-black">{req.equipmentName}</p>
                              <p className="text-[10px] font-semibold text-slate-500">{ownershipLabel(req.ownershipPreference)} ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· {req.priority}</p>
                            </td>
                            <td className="px-4 py-3 font-semibold">{req.relatedActivityName || "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â"}</td>
                            <td className="px-4 py-3 text-right font-black tabular-nums">{fmtNum(req.quantity)}</td>
                            <td className="px-4 py-3 text-right font-black tabular-nums">{req.approvedQuantity ? fmtNum(req.approvedQuantity) : "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â"}</td>
                            <td className="px-4 py-3 text-right font-black tabular-nums">{req.deliveredQuantity ? fmtNum(req.deliveredQuantity) : "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â"}</td>
                            <td className="px-4 py-3">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${workflowTone(status)}`}>{status}</span>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex flex-wrap justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setModalError("");
                                    setModal({ type: "requestView", request: req });
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                                >
                                  <Eye className="w-3 h-3" /> View
                                </button>
                                {pending && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => openRequestModal(req)}
                                      className="px-2.5 py-1.5 rounded-lg border border-teal-200 dark:border-teal-900 text-[11px] font-bold text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40"
                                    >
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        setSaving(true);
                                        const response = await siteEngineerService.cancelEquipmentRequest(req.id);
                                        setSaving(false);
                                        if (response.success) {
                                          notify("success", "Equipment request cancelled.");
                                          loadData(selectedProjectId, { silent: true });
                                        } else notify("error", response.error || "Unable to cancel request.");
                                      }}
                                      className="px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900 text-[11px] font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                    >
                                      Cancel
                                    </button>
                                  </>
                                )}
                                {delivered && (
                                  <button
                                    type="button"
                                    onClick={() => openReceiveModal(req)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-black hover:bg-emerald-700"
                                  >
                                    <CheckCircle2 className="w-3 h-3" /> Receive
                                  </button>
                                )}
                                {hasReport && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setModalError("");
                                      setModal({ type: "receiptReport", request: req });
                                    }}
                                    className="px-2.5 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-900 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                                  >
                                    Receipt report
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
              {projectRequests.length > 0 && (
                <div className={`${panelClass(isDark)} px-3`}>
                  <Pagination
                    page={requestsPage}
                    totalPages={requestsTotalPages}
                    totalItems={projectRequests.length}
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

          {tab === "usage" && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[11px] font-semibold text-slate-500">
                  Record equipment usage; operating hours and cost are calculated automatically and saved to My Activity.
                </p>
                <button
                  type="button"
                  onClick={() => openUsageModal()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-black bg-teal-600 text-white hover:bg-teal-700"
                >
                  <Plus className="w-3.5 h-3.5" /> Record Usage
                </button>
              </div>
              <div className={`${panelClass(isDark)} overflow-x-auto`}>
                <table className="w-full text-left text-xs">
                  <thead className={`text-[10px] uppercase tracking-wide ${isDark ? "bg-slate-900/50 text-slate-400" : "bg-slate-50 text-slate-500"}`}>
                    <tr>
                      <th className="px-4 py-3 font-black">Equipment</th>
                      <th className="px-4 py-3 font-black">Activity</th>
                      <th className="px-4 py-3 font-black">Date</th>
                      <th className="px-4 py-3 font-black text-right">Operating Hours</th>
                      <th className="px-4 py-3 font-black text-right">Usage Cost</th>
                      <th className="px-4 py-3 font-black">Condition</th>
                      <th className="px-4 py-3 font-black text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${isDark ? "divide-slate-800" : "divide-slate-100"}`}>
                    {tabUsageLogs.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-10 text-center text-slate-500 font-semibold">
                          No equipment usage recorded for this project yet.
                        </td>
                      </tr>
                    ) : (
                      tabUsageLogs.map((log) => (
                        <tr key={log.id} className={isDark ? "hover:bg-slate-900/40" : "hover:bg-slate-50/70"}>
                          <td className="px-4 py-3">
                            <p className="font-black">{log.equipmentName}</p>
                            <p className="text-[10px] font-semibold text-slate-500">{log.equipmentCode}</p>
                          </td>
                          <td className="px-4 py-3 font-semibold">{log.activityName || "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â"}</td>
                          <td className="px-4 py-3 font-semibold">{fmtDate(log.activityDate)}</td>
                          <td className="px-4 py-3 text-right font-black tabular-nums">{fmtNum(log.operatingHours)}</td>
                          <td className="px-4 py-3 text-right font-black tabular-nums">{fmtCurrency(log.usageCost)}</td>
                          <td className="px-4 py-3 font-semibold">{categoryLabel(log.condition || "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â")}</td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setModalError("");
                                  setModal({ type: "usageReport", log });
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                <Eye className="w-3 h-3" /> View usage report
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setModalError("");
                                  setModal({ type: "usageHistory", equipmentId: log.equipmentId, equipmentName: log.equipmentName });
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                <History className="w-3 h-3" /> History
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

      {/* Request create/edit modal */}
      {modal?.type === "request" && (
        <ModalShell
          isDark={isDark}
          icon={Inbox}
          title={modal.request ? "Edit Equipment Request" : "Request Equipment"}
          subtitle={modal.request ? modal.request.requestNumber : "Submit a new equipment request for PM approval"}
          onClose={closeModal}
          disabled={saving}
        >
          <form onSubmit={submitRequest} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Equipment (from plan)">
                <select
                  value={modal.form.equipmentId}
                  onChange={(e) => {
                    const planItems = workspace?.planItems || [];
                    const selected = planItems.find((p) => p.id === e.target.value);
                    setModal({
                      ...modal,
                      form: {
                        ...modal.form,
                        equipmentId: e.target.value,
                        equipmentName: selected ? selected.name : "",
                      },
                    });
                  }}
                  className={`${inputClass(isDark)} mt-1`}
                  autoFocus
                >
                  <option value="">Select planned equipmentÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¦</option>
                  {(workspace?.planItems || []).map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}{item.category ? ` ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· ${item.category}` : ""}
                    </option>
                  ))}
                </select>
                {(workspace?.planItems || []).length === 0 ? (
                  <p className="text-[10px] font-semibold text-rose-600 dark:text-rose-400 mt-1">
                    No planned equipment for this project. Ask the Project Manager to add equipment to the plan first.
                  </p>
                ) : null}
              </Field>
              <Field label="Related activity">
                <select
                  value={modal.form.relatedActivityId}
                  onChange={(e) => setModal({ ...modal, form: { ...modal.form, relatedActivityId: e.target.value } })}
                  className={`${inputClass(isDark)} mt-1`}
                >
                  <option value="">No specific activity</option>
                  {activities.map((activity) => (
                    <option key={activity.id} value={activity.id}>{activity.title}</option>
                  ))}
                </select>
              </Field>
              <Field label="Required quantity">
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={modal.form.quantity}
                  onChange={(e) => setModal({ ...modal, form: { ...modal.form, quantity: e.target.value } })}
                  className={`${inputClass(isDark)} mt-1`}
                />
              </Field>
              <Field label="Required start date">
                <input
                  type="date"
                  value={modal.form.startDate}
                  onChange={(e) => setModal({ ...modal, form: { ...modal.form, startDate: e.target.value } })}
                  className={`${inputClass(isDark)} mt-1`}
                />
              </Field>
              <Field label="Required end date">
                <input
                  type="date"
                  value={modal.form.endDate}
                  onChange={(e) => setModal({ ...modal, form: { ...modal.form, endDate: e.target.value } })}
                  className={`${inputClass(isDark)} mt-1`}
                />
              </Field>
              <Field label="Priority">
                <select
                  value={modal.form.priority}
                  onChange={(e) => setModal({ ...modal, form: { ...modal.form, priority: e.target.value } })}
                  className={`${inputClass(isDark)} mt-1`}
                >
                  {PRIORITY_OPTIONS.map((p) => (
                    <option key={p} value={p}>{categoryLabel(p)}</option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Reason">
              <textarea
                rows={3}
                value={modal.form.justification}
                onChange={(e) => setModal({ ...modal, form: { ...modal.form, justification: e.target.value } })}
                className={`${inputClass(isDark)} mt-1`}
                placeholder="Explain why the site needs this equipment"
              />
            </Field>
            {modalError && <p className="text-xs font-bold text-rose-600 dark:text-rose-400">{modalError}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={closeModal} disabled={saving} className="px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="px-4 py-2 rounded-lg text-xs font-black bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-60">
                {saving ? "SavingÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¦" : modal.request ? "Save Changes" : "Submit Request"}
              </button>
            </div>
          </form>
        </ModalShell>
      )}

      {/* Request view modal */}
      {modal?.type === "requestView" && (
        <ModalShell
          isDark={isDark}
          icon={FileText}
          title={`Request ${modal.request.requestNumber}`}
          subtitle={`${modal.request.equipmentName} ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· ${modal.request.workflowStatus}`}
          onClose={closeModal}
          maxWidth="max-w-3xl"
        >
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <ReadOnly label="Equipment" value={modal.request.equipmentName} />
              <ReadOnly label="Ownership type" value={ownershipLabel(modal.request.ownershipPreference)} />
              <ReadOnly label="Related activity" value={modal.request.relatedActivityName || "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â"} />
              <ReadOnly label="Requested quantity" value={fmtNum(modal.request.quantity)} />
              <ReadOnly label="Approved quantity" value={fmtNum(modal.request.approvedQuantity)} />
              <ReadOnly label="Delivered quantity" value={fmtNum(modal.request.deliveredQuantity)} />
              <ReadOnly label="Received quantity" value={fmtNum(modal.request.receivedQuantity)} />
              <ReadOnly label="Required start" value={fmtDate(modal.request.startDate)} />
              <ReadOnly label="Required end" value={fmtDate(modal.request.endDate)} />
              <ReadOnly label="Priority" value={categoryLabel(modal.request.priority)} />
              <ReadOnly label="Status" value={modal.request.workflowStatus} />
              <ReadOnly label="Delivery date" value={fmtDate(modal.request.deliveryDate)} />
            </div>
            <ReadOnly label="Reason" value={modal.request.justification || "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â"} />
            {modal.request.reviewNotes && <ReadOnly label="PM decision reason" value={modal.request.reviewNotes} />}
            {modal.request.approvalHistory?.length > 0 && (
              <div>
                <p className="text-[10px] font-black uppercase tracking-wide text-slate-400 mb-2">Approval & workflow history</p>
                <div className="space-y-2">
                  {modal.request.approvalHistory.map((entry, index) => (
                    <div key={index} className={`rounded-lg border px-3 py-2 text-[11px] ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-black">{categoryLabel(entry.decision)}</span>
                        <span className="text-slate-500 font-semibold">{fmtDateTime(entry.at)}</span>
                      </div>
                      {entry.reason || entry.reviewNotes || entry.notes ? (
                        <p className="mt-1 font-semibold text-slate-500">{entry.reason || entry.reviewNotes || entry.notes}</p>
                      ) : null}
                      {entry.approvedQuantity !== undefined && entry.decision !== "REQUESTED" && entry.decision !== "EDITED" ? (
                        <p className="mt-1 font-semibold text-slate-500">Approved quantity: {fmtNum(entry.approvedQuantity)}</p>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            )}
            {modal.request.workflowStatus === "Delivered" && (
              <div className="flex justify-end">
                <button type="button" onClick={() => openReceiveModal(modal.request)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-black bg-emerald-600 text-white hover:bg-emerald-700">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Receive Equipment
                </button>
              </div>
            )}
          </div>
        </ModalShell>
      )}

      {/* Receive modal */}
      {modal?.type === "receive" && (() => {
        const req = modal.request;
        const allocated = req.allocatedEquipment || {};
        const approved = Number(req.approvedQuantity || req.quantity || 1);
        const delivered = Number(req.deliveredQuantity || approved);
        const received = Number(req.receivedQuantity || 0);
        const remaining = Math.max(0, approved - received);
        const ownership = allocated.ownership || req.ownershipPreference;
        const isRented = ownership === "RENTED" || req.ownershipPreference === "RENTED";
        const rentalRate = req.rentalRate ?? allocated.rentalRateDailyETB ?? allocated.hourlyRate ?? null;
        const rentalUnit = req.rentalRateUnit || (allocated.hourlyRate && !allocated.rentalRateDailyETB ? "HOUR" : "DAY");
        return (
          <ModalShell
            isDark={isDark}
            icon={CheckCircle2}
            title="Receive Equipment"
            subtitle={`${req.requestNumber} ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· ${req.equipmentName}`}
            onClose={closeModal}
            disabled={saving}
            maxWidth="max-w-3xl"
          >
            <form onSubmit={submitReceive} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <ReadOnly label="Equipment" value={allocated.name || req.equipmentName} />
                <ReadOnly label="Delivered quantity" value={`${fmtNum(delivered)} (${fmtNum(remaining)} remaining to receive)`} />
                <ReadOnly label="Ownership type" value={ownershipLabel(ownership)} />
                <ReadOnly label="Delivery date" value={fmtDate(req.deliveryDate)} />
                {isRented && (
                  <>
                    <ReadOnly label="Rental rate" value={rentalRate !== null ? `${fmtCurrency(rentalRate)} / ${String(rentalUnit).toLowerCase()}` : "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â"} />
                    <ReadOnly
                      label="Rental period"
                      value={`${fmtDate(req.rentalStartDate || allocated.rentalStartDate)} ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã¢â‚¬Å“ ${fmtDate(req.rentalEndDate || allocated.rentalEndDate)}`}
                    />
                  </>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Field label="Actual received quantity">
                  <input
                    type="number"
                    min="1"
                    max={Math.max(1, Math.min(remaining || delivered, delivered - received || delivered))}
                    step="1"
                    value={modal.form.actualReceivedQuantity}
                    onChange={(e) => setModal({ ...modal, form: { ...modal.form, actualReceivedQuantity: e.target.value } })}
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
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Receipt date">
                  <input
                    type="date"
                    value={modal.form.receiptDate}
                    onChange={(e) => setModal({ ...modal, form: { ...modal.form, receiptDate: e.target.value } })}
                    className={`${inputClass(isDark)} mt-1`}
                  />
                </Field>
              </div>
              <Field label="Receipt report">
                <textarea
                  rows={3}
                  value={modal.form.receiptReport}
                  onChange={(e) => setModal({ ...modal, form: { ...modal.form, receiptReport: e.target.value } })}
                  className={`${inputClass(isDark)} mt-1`}
                  placeholder="Describe the equipment received, its condition and any remarks"
                />
              </Field>
              {Number(modal.form.actualReceivedQuantity || 0) < delivered - received && (
                <Field label="Discrepancy report">
                  <textarea
                    rows={2}
                    value={modal.form.discrepancyReport}
                    onChange={(e) => setModal({ ...modal, form: { ...modal.form, discrepancyReport: e.target.value } })}
                    className={`${inputClass(isDark)} mt-1`}
                    placeholder="Explain the difference between delivered and received quantity"
                  />
                </Field>
              )}
              <Field label="Photo (optional URL)">
                <input
                  type="url"
                  value={modal.form.receiptPhotoUrl}
                  onChange={(e) => setModal({ ...modal, form: { ...modal.form, receiptPhotoUrl: e.target.value } })}
                  className={`${inputClass(isDark)} mt-1`}
                  placeholder="https://..."
                />
              </Field>
              {modalError && <p className="text-xs font-bold text-rose-600 dark:text-rose-400">{modalError}</p>}
              <div className="flex justify-end gap-2">
                <button type="button" onClick={closeModal} disabled={saving} className="px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="px-4 py-2 rounded-lg text-xs font-black bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60">
                  {saving ? "ConfirmingÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¦" : "Confirm Receipt"}
                </button>
              </div>
            </form>
          </ModalShell>
        );
      })()}

      {/* Receipt report modal */}
      {modal?.type === "receiptReport" && (
        <ModalShell
          isDark={isDark}
          icon={FileText}
          title="Receipt Report"
          subtitle={`${modal.request.requestNumber} ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· ${modal.request.equipmentName}`}
          onClose={closeModal}
        >
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <ReadOnly label="Received quantity" value={`${fmtNum(modal.request.receivedQuantity)} / ${fmtNum(modal.request.approvedQuantity || modal.request.quantity)}`} />
              <ReadOnly label="Condition" value={categoryLabel(modal.request.receiptCondition || "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â")} />
              <ReadOnly label="Received at" value={fmtDateTime(modal.request.receivedAt)} />
              <ReadOnly label="Status" value={modal.request.workflowStatus} />
            </div>
            <ReadOnly label="Receipt report" value={modal.request.receiptReport || "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â"} />
            {modal.request.discrepancyReport && <ReadOnly label="Discrepancy report" value={modal.request.discrepancyReport} />}
            {modal.request.receiptPhotoUrl && (
              <div>
                <p className="text-[10px] font-black uppercase tracking-wide text-slate-400 mb-1">Photo</p>
                <a href={modal.request.receiptPhotoUrl} target="_blank" rel="noreferrer" className="text-xs font-bold text-teal-600 break-all underline">
                  {modal.request.receiptPhotoUrl}
                </a>
              </div>
            )}
            {modal.request.rentalRate !== null && modal.request.rentalRate !== undefined && (
              <ReadOnly
                label="Rental rate & period"
                value={`${fmtCurrency(modal.request.rentalRate)} / ${String(modal.request.rentalRateUnit || "DAY").toLowerCase()} ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· ${fmtDate(modal.request.rentalStartDate)} ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã¢â‚¬Å“ ${fmtDate(modal.request.rentalEndDate)}`}
              />
            )}
          </div>
        </ModalShell>
      )}

      {/* Usage modal */}
      {modal?.type === "usage" && (
        <ModalShell
          isDark={isDark}
          icon={Clock}
          title="Record Equipment Usage"
          subtitle="Usage is saved to the project activity register and updates equipment costs"
          onClose={closeModal}
          disabled={saving}
        >
          <form onSubmit={submitUsage} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Activity">
                <select
                  value={modal.form.activityId}
                  onChange={(e) => setModal({ ...modal, form: { ...modal.form, activityId: e.target.value } })}
                  className={`${inputClass(isDark)} mt-1`}
                >
                  <option value="">Select activity</option>
                  {activities.map((activity) => (
                    <option key={activity.id} value={activity.id}>{activity.title}</option>
                  ))}
                </select>
              </Field>
              <Field label="Assigned equipment" hint={
                modal.form.equipmentId
                  ? (() => {
                      const selected = equipment.find((e) => e.id === modal.form.equipmentId);
                      return selected
                        ? `${ownershipLabel(selected.ownership)} ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· ${selected.activityTitle || "No activity"} ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· Available ${fmtNum(selected.availableQuantity)}`
                        : "";
                    })()
                  : "Select equipment assigned to this project"
              }>
                <select
                  value={modal.form.equipmentId}
                  onChange={(e) => setModal({ ...modal, form: { ...modal.form, equipmentId: e.target.value } })}
                  className={`${inputClass(isDark)} mt-1`}
                >
                  <option value="">Select equipment</option>
                  {equipment.map((equip) => (
                    <option key={equip.id} value={equip.id} disabled={Number(equip.availableQuantity || 0) <= 0}>
                      {equip.name} ({equip.code}) ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â {equip.activityTitle || "Unassigned"} ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â Available {fmtNum(equip.availableQuantity)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Usage date">
                <input
                  type="date"
                  value={modal.form.activityDate}
                  onChange={(e) => setModal({ ...modal, form: { ...modal.form, activityDate: e.target.value } })}
                  className={`${inputClass(isDark)} mt-1`}
                />
              </Field>
              <Field label="Quantity used">
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={modal.form.quantityUsed}
                  onChange={(e) => setModal({ ...modal, form: { ...modal.form, quantityUsed: e.target.value } })}
                  className={`${inputClass(isDark)} mt-1`}
                />
              </Field>
              <Field label="Start time">
                <input
                  type="time"
                  value={modal.form.startTime}
                  onChange={(e) => setModal({ ...modal, form: { ...modal.form, startTime: e.target.value } })}
                  className={`${inputClass(isDark)} mt-1`}
                />
              </Field>
              <Field label="End time">
                <input
                  type="time"
                  value={modal.form.endTime}
                  onChange={(e) => setModal({ ...modal, form: { ...modal.form, endTime: e.target.value } })}
                  className={`${inputClass(isDark)} mt-1`}
                />
              </Field>
              <Field label="Operating hours (automatic)">
                <input
                  type="text"
                  readOnly
                  value={usageHoursPreview}
                  className={`${inputClass(isDark)} mt-1 opacity-80`}
                />
              </Field>
              <Field label="Equipment condition">
                <select
                  value={modal.form.condition}
                  onChange={(e) => setModal({ ...modal, form: { ...modal.form, condition: e.target.value } })}
                  className={`${inputClass(isDark)} mt-1`}
                >
                  {CONDITION_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Notes">
              <textarea
                rows={2}
                value={modal.form.notes}
                onChange={(e) => setModal({ ...modal, form: { ...modal.form, notes: e.target.value } })}
                className={`${inputClass(isDark)} mt-1`}
                placeholder="Optional notes about the usage"
              />
            </Field>
            {modalError && <p className="text-xs font-bold text-rose-600 dark:text-rose-400">{modalError}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={closeModal} disabled={saving} className="px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="px-4 py-2 rounded-lg text-xs font-black bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-60">
                {saving ? "SavingÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¦" : "Save Usage"}
              </button>
            </div>
          </form>
        </ModalShell>
      )}

      {/* Usage report modal */}
      {modal?.type === "usageReport" && (
        <ModalShell
          isDark={isDark}
          icon={FileText}
          title="Equipment Usage Report"
          subtitle={`${modal.log.equipmentName} ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· ${fmtDate(modal.log.activityDate)}`}
          onClose={closeModal}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <ReadOnly label="Equipment" value={`${modal.log.equipmentName} (${modal.log.equipmentCode})`} />
            <ReadOnly label="Activity" value={modal.log.activityName || "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â"} />
            <ReadOnly label="Date" value={fmtDate(modal.log.activityDate)} />
            <ReadOnly label="Time window" value={`${modal.log.startTime || "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â"} ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã¢â‚¬Å“ ${modal.log.endTime || "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â"}`} />
            <ReadOnly label="Operating hours" value={fmtNum(modal.log.operatingHours)} />
            <ReadOnly label="Quantity used" value={fmtNum(modal.log.quantityUsed)} />
            <ReadOnly label="Rate applied" value={modal.log.rateApplied !== null ? `${fmtCurrency(modal.log.rateApplied)} / ${String(modal.log.rateUnitApplied || "").toLowerCase()}` : "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â"} />
            <ReadOnly label="Usage cost" value={fmtCurrency(modal.log.usageCost)} />
            <ReadOnly label="Condition" value={categoryLabel(modal.log.condition || "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â")} />
            <ReadOnly label="Saved to My Activity" value={modal.log.dailyActivityId ? "Yes" : "No"} />
            <div className="sm:col-span-2">
              <ReadOnly label="Notes" value={modal.log.remarks || "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â"} />
            </div>
          </div>
        </ModalShell>
      )}

      {/* Usage history modal */}
      {modal?.type === "usageHistory" && (
        <ModalShell
          isDark={isDark}
          icon={History}
          title="Usage History"
          subtitle={modal.equipmentName}
          onClose={closeModal}
          maxWidth="max-w-3xl"
        >
          <UsageHistoryTable logs={equipmentLogsFor(modal.equipmentId)} isDark={isDark} />
        </ModalShell>
      )}

      {/* Equipment details / assignment history / usage history modal */}
      {["details", "assignments", "usage"].includes(modal?.type) && (
        <ModalShell
          isDark={isDark}
          icon={modal.type === "assignments" ? FileText : modal.type === "usage" ? History : Eye}
          title={modal.type === "assignments" ? "Assignment History" : modal.type === "usage" ? "Usage History" : "Equipment Details"}
          subtitle={`${modal.equipment.name} (${modal.equipment.code})`}
          onClose={closeModal}
          maxWidth="max-w-4xl"
        >
          {detailsLoading || !details ? (
            <div className="py-10 text-center text-xs font-bold text-slate-500">Loading equipment detailsÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¦</div>
          ) : (
            <div className="space-y-4">
              {modal.type === "details" && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <ReadOnly label="Equipment name" value={`${details.equipment.name} (${details.equipment.code})`} />
                    <ReadOnly label="Ownership type" value={ownershipLabel(details.equipment.ownership)} />
                    <ReadOnly label="Category" value={categoryLabel(details.equipment.category)} />
                    <ReadOnly label="Activity" value={modal.equipment.activityTitle || details.equipment.assignedActivityName || "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â"} />
                    <ReadOnly label="Assigned quantity" value={fmtNum(modal.equipment.assignedQuantity)} />
                    <ReadOnly label="Available quantity" value={fmtNum(modal.equipment.availableQuantity)} />
                    <ReadOnly label="Assignment dates" value={
                      modal.equipment.allocationStartDate || modal.equipment.allocationEndDate
                        ? `${fmtDate(modal.equipment.allocationStartDate)} ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã¢â‚¬Å“ ${fmtDate(modal.equipment.allocationEndDate)}`
                        : "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â"
                    } />
                    <ReadOnly label="Equipment condition" value={categoryLabel(details.equipment.condition)} />
                    <ReadOnly label="Availability" value={Number(modal.equipment.availableQuantity || 0) > 0 ? "Available for use" : "Not available"} />
                    <ReadOnly label="Status" value={categoryLabel(details.equipment.status)} />
                    <ReadOnly label="Current hour meter" value={`${fmtNum(details.equipment.currentHourMeter)} h`} />
                    <ReadOnly label="Operating hours" value={`${fmtNum(details.equipment.operatingHours)} h`} />
                    {(details.equipment.ownership === "RENTED" || modal.equipment.ownership === "RENTED") && (
                      <>
                        <ReadOnly
                          label="Rental period"
                          value={`${fmtDate(details.equipment.rentalStartDate || modal.equipment.rentalStartDate)} ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã¢â‚¬Å“ ${fmtDate(details.equipment.rentalEndDate || modal.equipment.rentalEndDate)}`}
                        />
                        <ReadOnly
                          label="Rental rate"
                          value={
                            details.equipment.hourlyRate
                              ? `${fmtCurrency(details.equipment.hourlyRate)} / hour`
                              : details.equipment.rentalRateDailyETB
                                ? `${fmtCurrency(details.equipment.rentalRateDailyETB)} / day`
                                : "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â"
                          }
                        />
                      </>
                    )}
                  </div>
                  {details.equipment.notes && <ReadOnly label="Notes" value={details.equipment.notes} />}
                  {modal.equipment.allocationId && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => openReturnModal(modal.equipment)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-black border border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Record Return
                      </button>
                    </div>
                  )}
                </>
              )}
              {modal.type === "assignments" && (
                <AssignmentsTable allocations={details.allocations || []} isDark={isDark} />
              )}
              {modal.type === "usage" && (
                <UsageHistoryTable logs={details.usageLogs || []} isDark={isDark} />
              )}
            </div>
          )}
        </ModalShell>
      )}

      {/* Return modal */}
      {modal?.type === "return" && (
        <ModalShell
          isDark={isDark}
          icon={RotateCcw}
          title="Record Equipment Return"
          subtitle={`${modal.equipment.name} ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· ${modal.allocation.activityTitle || "Assignment"}`}
          onClose={closeModal}
          disabled={saving}
        >
          <form onSubmit={submitReturn} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Returned quantity" hint={`Remaining assigned: ${fmtNum(modal.allocation.remainingQuantity)}`}>
                <input
                  type="number"
                  min="1"
                  max={modal.allocation.remainingQuantity}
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
                    <option key={option.value} value={option.value}>{option.label}</option>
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
                placeholder="Describe the condition and reason for return"
              />
            </Field>
            {modalError && <p className="text-xs font-bold text-rose-600 dark:text-rose-400">{modalError}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={closeModal} disabled={saving} className="px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="px-4 py-2 rounded-lg text-xs font-black bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-60">
                {saving ? "SavingÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¦" : "Record Return"}
              </button>
            </div>
          </form>
        </ModalShell>
      )}
    </div>
  );
}

function AssignmentsTable({ allocations, isDark }) {
  return (
    <div className={`rounded-xl border overflow-x-auto ${isDark ? "border-slate-800" : "border-slate-200"}`}>
      <table className="w-full text-left text-xs">
        <thead className={`text-[10px] uppercase tracking-wide ${isDark ? "bg-slate-900/50 text-slate-400" : "bg-slate-50 text-slate-500"}`}>
          <tr>
            <th className="px-3 py-2 font-black">Activity</th>
            <th className="px-3 py-2 font-black">Dates</th>
            <th className="px-3 py-2 font-black text-right">Qty</th>
            <th className="px-3 py-2 font-black">Status</th>
            <th className="px-3 py-2 font-black">Handover / Return</th>
            <th className="px-3 py-2 font-black">Report</th>
          </tr>
        </thead>
        <tbody className={`divide-y ${isDark ? "divide-slate-800" : "divide-slate-100"}`}>
          {allocations.length === 0 ? (
            <tr>
              <td colSpan={6} className="px-3 py-6 text-center text-slate-500 font-semibold">No assignment history.</td>
            </tr>
          ) : (
            allocations.map((a) => (
              <tr key={a.id}>
                <td className="px-3 py-2 font-semibold">{a.activityTitle || "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â"}</td>
                <td className="px-3 py-2 font-semibold">{fmtDate(a.startDate)} ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã¢â‚¬Å“ {fmtDate(a.endDate)}</td>
                <td className="px-3 py-2 text-right font-black tabular-nums">{fmtNum(a.quantity)}</td>
                <td className="px-3 py-2 font-semibold">{categoryLabel(a.status)}</td>
                <td className="px-3 py-2 font-semibold">
                  {categoryLabel(a.handoverCondition || "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â")}
                  {a.returnCondition ? ` ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ ${categoryLabel(a.returnCondition)}` : ""}
                  {a.returnDate ? ` ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· ${fmtDate(a.returnDate)}` : ""}
                </td>
                <td className="px-3 py-2 font-semibold max-w-[220px]">{a.returnReport || a.handoverNotes || "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â"}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

function UsageHistoryTable({ logs, isDark }) {
  return (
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
              <td colSpan={7} className="px-3 py-6 text-center text-slate-500 font-semibold">No usage history.</td>
            </tr>
          ) : (
            logs.map((log) => (
              <tr key={log.id}>
                <td className="px-3 py-2 font-semibold">{fmtDate(log.activityDate)}</td>
                <td className="px-3 py-2 font-semibold">{log.activityName || "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â"}</td>
                <td className="px-3 py-2 font-semibold">{log.startTime && log.endTime ? `${log.startTime}ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã¢â‚¬Å“${log.endTime}` : "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â"}</td>
                <td className="px-3 py-2 text-right font-black tabular-nums">{fmtNum(log.operatingHours)}</td>
                <td className="px-3 py-2 text-right font-black tabular-nums">{fmtNum(log.quantityUsed)}</td>
                <td className="px-3 py-2 text-right font-black tabular-nums">{fmtCurrency(log.usageCost)}</td>
                <td className="px-3 py-2 font-semibold">{categoryLabel(log.condition || "ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â")}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
