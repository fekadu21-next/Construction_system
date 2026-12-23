import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ClipboardList,
  Check,
  Eye,
  Gauge,
  History,
  Inbox,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  Truck,
  Wrench,
  X,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { projectManagerService } from "../../services/projectManagerService.js";

const CATEGORY_OPTIONS = [
  { value: "EARTHMOVING", label: "Earthmoving & Excavation" },
  { value: "CONCRETE", label: "Concrete & Pours" },
  { value: "LIFTING", label: "Lifting & Cranes" },
  { value: "HAULAGE_TRANSPORT", label: "Haulage & Dump Trucks" },
  { value: "POWER_ENERGY", label: "Power, Generators & Pumps" },
];

const STATUS_CONFIG = {
  ON_SITE: { label: "On site", classes: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300" },
  AVAILABLE: { label: "Available", classes: "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300" },
  STANDBY: { label: "Standby", classes: "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300" },
  MAINTENANCE: { label: "Maintenance", classes: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300" },
  RETURNED: { label: "Returned", classes: "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300" },
};

const TABS = [
  { key: "planning", label: "Planning", icon: ClipboardList },
  { key: "requests", label: "Equipment requests", icon: Inbox },
  { key: "fleet", label: "Project fleet", icon: Truck },
  { key: "history", label: "Usage history", icon: History },
];

const categoryLabel = (value) =>
  CATEGORY_OPTIONS.find((item) => item.value === value)?.label || value || "Equipment";

const formatDateTime = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
};

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
};

const REQUEST_STATUS_CONFIG = {
  PENDING_PM: { label: "Awaiting your approval", classes: "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300" },
  PM_APPROVED: { label: "Approved — with Procurement", classes: "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-cyan-300" },
  PENDING: { label: "With Procurement", classes: "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-cyan-300" },
  ALLOCATED: { label: "Allocated", classes: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300" },
  PARTIALLY_ALLOCATED: { label: "Partly allocated", classes: "bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300" },
  REJECTED: { label: "Rejected", classes: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300" },
  CANCELLED: { label: "Cancelled", classes: "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300" },
  COMPLETED: { label: "Completed", classes: "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300" },
};

function RequestStatusBadge({ status }) {
  const config = REQUEST_STATUS_CONFIG[status] || REQUEST_STATUS_CONFIG.PENDING_PM;
  return <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${config.classes}`}>{config.label}</span>;
}

function KpiCard({ isDark, label, value, hint, tone = "slate" }) {
  const tones = {
    slate: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
    blue: "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300",
    amber: "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
    emerald: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
    rose: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300",
  };
  return (
    <div className={`rounded-2xl border p-4 ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}>
      <p className="text-[10px] font-black uppercase tracking-wide text-slate-400">{label}</p>
      <div className="flex items-end justify-between gap-2 mt-1">
        <p className="text-2xl font-black tabular-nums leading-none">{value}</p>
        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${tones[tone]}`}>{hint}</span>
      </div>
    </div>
  );
}

function StatusBadge({ status }) {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.STANDBY;
  return <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${config.classes}`}>{config.label}</span>;
}

function PlanModal({ isDark, mode, line, onClose, onSave, saving, error }) {
  const [form, setForm] = useState({
    name: line?.name || "",
    category: line?.category || CATEGORY_OPTIONS[0].value,
    plannedQuantity: line?.plannedQuantity ?? 1,
    notes: line?.notes || "",
  });

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm" onClick={saving ? undefined : onClose} />
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onSave(form);
        }}
        className={`relative w-full max-w-md rounded-2xl border shadow-2xl p-5 ${
          isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-900"
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-black">{mode === "add" ? "Plan equipment" : "Revise equipment plan"}</h2>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
              Record the equipment the project will need.
            </p>
          </div>
          <button type="button" onClick={onClose} disabled={saving} className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 mt-4">
          <label className="block col-span-2">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Equipment name</span>
            <input
              value={form.name}
              onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
              className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500/30 ${
                isDark ? "bg-[#091426] border-slate-700" : "bg-white border-slate-300"
              }`}
              placeholder="Excavator 20t"
              required
            />
          </label>

          <label className="block col-span-2">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Category</span>
            <select
              value={form.category}
              onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))}
              className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500/30 ${
                isDark ? "bg-[#091426] border-slate-700" : "bg-white border-slate-300"
              }`}
            >
              {CATEGORY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block col-span-2">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Planned quantity</span>
            <input
              type="number"
              min="1"
              max="999"
              value={form.plannedQuantity}
              onChange={(event) => setForm((current) => ({ ...current, plannedQuantity: event.target.value }))}
              className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500/30 ${
                isDark ? "bg-[#091426] border-slate-700" : "bg-white border-slate-300"
              }`}
              required
            />
          </label>

          <label className="block col-span-2">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Notes</span>
            <textarea
              rows={3}
              value={form.notes}
              onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
              className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs font-semibold outline-none focus:ring-2 focus:ring-blue-500/30 ${
                isDark ? "bg-[#091426] border-slate-700" : "bg-white border-slate-300"
              }`}
              placeholder="Duration, capacity or mobilisation notes."
            />
          </label>
        </div>

        {error && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400 mt-3">{error}</p>}

        <div className="flex justify-end gap-2 mt-5">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-lg text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {saving ? "Saving…" : mode === "add" ? "Add plan" : "Save changes"}
          </button>
        </div>
      </form>
    </div>
  );
}

function EquipmentDetailModal({ isDark, data, loading, error, onClose }) {
  const equipment = data?.equipment;
  const history = data?.history || [];

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm" onClick={onClose} />
      <div
        className={`relative w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-2xl border shadow-2xl p-5 ${
          isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-900"
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-black">Equipment details</h2>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
              Current status and Site Engineer updates.
            </p>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        {loading ? (
          <div className="py-10 text-center text-xs font-bold text-slate-500">Loading equipment…</div>
        ) : error ? (
          <div className="py-10 text-center">
            <AlertTriangle className="w-6 h-6 mx-auto text-amber-500" />
            <p className="text-xs font-bold mt-2">{error}</p>
          </div>
        ) : equipment ? (
          <>
            <div className={`rounded-xl border p-3 mt-4 ${isDark ? "bg-slate-900/60 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-black">{equipment.name}</p>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {equipment.code} · {equipment.model || "No model"} · {categoryLabel(equipment.category)}
                  </p>
                </div>
                <StatusBadge status={equipment.status} />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3 text-[11px] font-semibold">
                <div><p className="text-slate-400 text-[9px] uppercase font-black">Condition</p><p>{equipment.condition}</p></div>
                <div><p className="text-slate-400 text-[9px] uppercase font-black">Hour meter</p><p>{equipment.currentHourMeter} hrs</p></div>
                <div><p className="text-slate-400 text-[9px] uppercase font-black">Ownership</p><p>{equipment.ownership.replace(/_/g, " ")}</p></div>
                <div><p className="text-slate-400 text-[9px] uppercase font-black">Supplier</p><p>{equipment.supplierName || "—"}</p></div>
              </div>
              {equipment.notes && <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2">{equipment.notes}</p>}
            </div>

            <div className="mt-5">
              <h3 className="text-xs font-black flex items-center gap-1.5"><History className="w-3.5 h-3.5" /> Status history</h3>
              {history.length === 0 ? (
                <p className="text-[11px] font-semibold text-slate-500 mt-2">No Site Engineer status updates yet.</p>
              ) : (
                <div className="space-y-2 mt-2">
                  {history.map((log) => (
                    <div key={log.id} className={`rounded-lg border px-3 py-2 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <StatusBadge status={log.status} />
                          <span className="text-[11px] font-bold">{log.condition || "—"}</span>
                          {log.hourMeter !== null && <span className="text-[11px] font-semibold text-slate-400">{log.hourMeter} hrs</span>}
                        </div>
                        <span className="text-[10px] font-semibold text-slate-400">{formatDateTime(log.createdAt)}</span>
                      </div>
                      <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1">
                        {log.recordedByName}{log.notes ? ` · ${log.notes}` : ""}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}

export default function ManageEquipmentPage() {
  const { isDark } = useTheme();

  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [tab, setTab] = useState("planning");
  const [refreshKey, setRefreshKey] = useState(0);

  const [planModal, setPlanModal] = useState(null);
  const [savingPlan, setSavingPlan] = useState(false);
  const [planError, setPlanError] = useState("");
  const [toast, setToast] = useState(null);

  const [detailId, setDetailId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");

  const [equipmentRequests, setEquipmentRequests] = useState([]);
  const [reviewNotesById, setReviewNotesById] = useState({});
  const [reviewingId, setReviewingId] = useState(null);

  const notify = (tone, message) => {
    setToast({ tone, message });
    window.setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    let active = true;
    (async () => {
      const params = selectedProjectId ? { projectId: selectedProjectId } : {};
      const [response, requestsResponse] = await Promise.all([
        projectManagerService.getEquipmentOverview(params),
        projectManagerService.getEquipmentRequestsForReview({ status: "ALL" }),
      ]);
      if (!active) return;
      if (response.success) {
        setOverview(response.data);
        setError("");
      } else {
        setError(response.error || "Failed to load equipment data.");
      }
      if (requestsResponse.success) {
        const rows = requestsResponse.data || [];
        rows.sort((a, b) => {
          const rank = (s) => (s === "PENDING_PM" ? 0 : 1);
          return rank(a.status) - rank(b.status);
        });
        setEquipmentRequests(rows);
      } else {
        setEquipmentRequests([]);
      }
      setLoading(false);
      setRefreshing(false);
    })();
    return () => {
      active = false;
    };
  }, [selectedProjectId, refreshKey]);

  const activeProject = overview?.project || null;
  const planning = overview?.planning || [];
  const equipment = overview?.equipment || [];
  const history = overview?.history || [];
  const summary = overview?.summary || {};

  const openAdd = () => {
    setPlanModal({ mode: "add", line: null });
    setPlanError("");
  };

  const openEdit = (line) => {
    setPlanModal({ mode: "edit", line });
    setPlanError("");
  };

  const savePlan = async (payload) => {
    if (!activeProject) return;
    setSavingPlan(true);
    setPlanError("");
    const response =
      planModal.mode === "add"
        ? await projectManagerService.createEquipmentPlanItem({ ...payload, projectId: activeProject.id })
        : await projectManagerService.updateEquipmentPlanItem(planModal.line.id, payload);
    setSavingPlan(false);
    if (response.success) {
      setPlanModal(null);
      notify("success", planModal.mode === "add" ? "Equipment plan line added." : "Equipment plan updated.");
      setRefreshKey((key) => key + 1);
    } else {
      setPlanError(response.error || "Unable to save the plan line.");
    }
  };

  const removeLine = async (line) => {
    const confirmed = window.confirm(`Remove ${line.name} from the equipment plan?`);
    if (!confirmed) return;
    const response = await projectManagerService.deleteEquipmentPlanItem(line.id);
    if (response.success) {
      notify("success", "Equipment plan line removed.");
      setRefreshKey((key) => key + 1);
    } else {
      notify("error", response.error || "Unable to remove the plan line.");
    }
  };

  const pendingRequestCount = equipmentRequests.filter((r) => r.status === "PENDING_PM").length;

  const reviewRequest = async (request, decision) => {
    const reviewNotes = (reviewNotesById[request.id] || "").trim();
    if (decision === "REJECTED" && reviewNotes.length < 3) {
      notify("error", "Enter a short reason before rejecting this request.");
      return;
    }
    setReviewingId(request.id);
    const response = await projectManagerService.reviewEquipmentRequest(request.id, { decision, reviewNotes });
    setReviewingId(null);
    if (response.success) {
      notify(
        "success",
        decision === "APPROVED"
          ? `${request.requestNumber} approved — now with Procurement to allocate a unit or arrange rental.`
          : `${request.requestNumber} rejected. The Site Engineer has been notified.`
      );
      setEquipmentRequests((current) =>
        current.map((row) =>
          row.id === request.id
            ? { ...row, status: decision === "APPROVED" ? "PM_APPROVED" : "REJECTED", reviewNotes: reviewNotes || null, reviewedBy: { fullName: "You" } }
            : row
        )
      );
    } else {
      notify("error", response.error || "Unable to review this request.");
    }
  };

  const openDetail = async (equipmentId) => {
    setDetailId(equipmentId);
    setDetail(null);
    setDetailError("");
    setDetailLoading(true);
    const response = await projectManagerService.getEquipmentDetail(equipmentId);
    if (response.success) {
      setDetail(response.data);
    } else {
      setDetailError(response.error || "Unable to load equipment details.");
    }
    setDetailLoading(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-black tracking-tight">Manage Equipment</h1>
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
            Plan plant and machinery, monitor the project fleet and review status updates from the site.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {(overview?.projects?.length || 0) > 0 && (
            <select
              value={selectedProjectId || activeProject?.id || ""}
              onChange={(event) => {
                setLoading(true);
                setRefreshing(true);
                setSelectedProjectId(event.target.value);
                setTab("planning");
              }}
              className={`rounded-lg border px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500/30 ${
                isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-300 text-slate-800"
              }`}
            >
              {overview.projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.projectName}
                </option>
              ))}
            </select>
          )}
          <button
            onClick={() => {
              setRefreshing(true);
              setRefreshKey((key) => key + 1);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border ${
              isDark
                ? "border-slate-700 text-slate-300 hover:bg-slate-800"
                : "border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} /> Refresh
          </button>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((item) => (
            <div key={item} className={`h-24 rounded-2xl border animate-pulse ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"}`} />
          ))}
        </div>
      ) : error ? (
        <div className={`rounded-2xl border p-8 text-center ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"}`}>
          <AlertTriangle className="w-6 h-6 mx-auto text-amber-500" />
          <p className="text-sm font-bold mt-2">Unable to load equipment</p>
          <p className="text-xs font-semibold text-slate-500 mt-1">{error}</p>
          <button onClick={() => setRefreshKey((key) => key + 1)} className="mt-3 text-xs font-bold text-blue-600">
            Try again
          </button>
        </div>
      ) : !activeProject ? (
        <div className={`rounded-2xl border p-8 text-center ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"}`}>
          <Truck className="w-6 h-6 mx-auto text-slate-400" />
          <p className="text-sm font-bold mt-2">No assigned project</p>
          <p className="text-xs font-semibold text-slate-500 mt-1">You need an active project to manage equipment.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <KpiCard isDark={isDark} label="Planned units" value={summary.plannedUnits ?? 0} hint={`${summary.planLines ?? 0} lines`} tone="blue" />
            <KpiCard isDark={isDark} label="Project fleet" value={summary.fleetCount ?? 0} hint="Assigned" tone="emerald" />
            <KpiCard isDark={isDark} label="On site" value={summary.onSite ?? 0} hint="Working" tone="slate" />
            <KpiCard
              isDark={isDark}
              label="Maintenance"
              value={summary.maintenance ?? 0}
              hint={summary.maintenance > 0 ? "Needs attention" : "Healthy"}
              tone={summary.maintenance > 0 ? "rose" : "emerald"}
            />
          </div>

          <div className={`rounded-xl border px-4 py-2.5 flex items-center gap-2 ${isDark ? "bg-slate-900/60 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
            <Wrench className="w-4 h-4 text-slate-400 shrink-0" />
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              The Project Manager plans equipment. Site Engineers update the live status, condition and hour meter, and every change is kept in the usage history.
            </p>
          </div>

          <div className={`flex items-center gap-1 border-b ${isDark ? "border-slate-800" : "border-slate-200"}`}>
            {TABS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => setTab(item.key)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold border-b-2 -mb-px ${
                    active
                      ? "border-blue-600 text-blue-700 dark:text-blue-300"
                      : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                  {item.key === "requests" && pendingRequestCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-amber-500 text-white">
                      {pendingRequestCount} pending
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {tab === "planning" && (
            <div className={`rounded-2xl border overflow-hidden ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"}`}>
              <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-200/70 dark:border-slate-800">
                <div>
                  <h2 className="text-sm font-black">Equipment plan</h2>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Planned units compared with equipment currently assigned to the project.
                  </p>
                </div>
                <button
                  onClick={openAdd}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 text-white text-xs font-bold hover:bg-blue-700"
                >
                  <Plus className="w-3.5 h-3.5" /> Add equipment
                </button>
              </div>

              {planning.length === 0 ? (
                <div className="p-8 text-center">
                  <ClipboardList className="w-6 h-6 mx-auto text-slate-400" />
                  <p className="text-sm font-bold mt-2">No equipment plan yet</p>
                  <p className="text-xs font-semibold text-slate-500 mt-1">Add the plant and machinery this project needs.</p>
                </div>
              ) : (
                <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
                  {planning.map((line) => (
                    <div key={line.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-black">{line.name}</p>
                        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          {categoryLabel(line.category)} · {line.assignedCount} assigned
                          {line.gap > 0 ? ` · ${line.gap} short` : line.gap < 0 ? ` · ${Math.abs(line.gap)} extra` : " · covered"}
                        </p>
                        {line.notes && <p className="text-[11px] text-slate-400 mt-0.5">{line.notes}</p>}
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] font-black uppercase tracking-wide text-slate-400">Planned</p>
                        <p className="text-lg font-black tabular-nums">{line.plannedQuantity}</p>
                      </div>
                      <span
                        className={`px-2 py-1 rounded-full text-[10px] font-black ${
                          line.gap > 0
                            ? "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
                            : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                        }`}
                      >
                        {line.gap > 0 ? `${line.gap} gap` : "Covered"}
                      </span>
                      <div className="flex items-center gap-1">
                        <button onClick={() => openEdit(line)} className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" title="Edit plan line">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => removeLine(line)} className="p-2 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30" title="Remove plan line">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === "fleet" && (
            <div className={`rounded-2xl border overflow-hidden ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"}`}>
              <div className="px-4 py-3 border-b border-slate-200/70 dark:border-slate-800">
                <h2 className="text-sm font-black">Project fleet</h2>
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Equipment assigned to this project by procurement.
                </p>
              </div>
              {equipment.length === 0 ? (
                <div className="p-8 text-center">
                  <Truck className="w-6 h-6 mx-auto text-slate-400" />
                  <p className="text-sm font-bold mt-2">No equipment assigned</p>
                  <p className="text-xs font-semibold text-slate-500 mt-1">Procurement will assign equipment to the project.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-900/60 text-[10px] uppercase tracking-wide text-slate-400">
                      <tr>
                        <th className="px-4 py-2.5 font-black">Equipment</th>
                        <th className="px-4 py-2.5 font-black">Category</th>
                        <th className="px-4 py-2.5 font-black">Status</th>
                        <th className="px-4 py-2.5 font-black">Condition</th>
                        <th className="px-4 py-2.5 font-black">Hour meter</th>
                        <th className="px-4 py-2.5 font-black">Updated</th>
                        <th className="px-4 py-2.5 font-black text-right">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                      {equipment.map((item) => (
                        <tr key={item.id}>
                          <td className="px-4 py-3">
                            <p className="font-bold">{item.name}</p>
                            <p className="text-[10px] font-mono text-slate-400">{item.code}{item.model ? ` · ${item.model}` : ""}</p>
                          </td>
                          <td className="px-4 py-3 font-semibold">{categoryLabel(item.category)}</td>
                          <td className="px-4 py-3"><StatusBadge status={item.status} /></td>
                          <td className="px-4 py-3 font-semibold">{item.condition}</td>
                          <td className="px-4 py-3 font-semibold">{item.currentHourMeter} hrs</td>
                          <td className="px-4 py-3 text-slate-500 dark:text-slate-400">{formatDateTime(item.updatedAt)}</td>
                          <td className="px-4 py-3 text-right">
                            <button
                              onClick={() => openDetail(item.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                            >
                              <Eye className="w-3.5 h-3.5" /> View
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {tab === "history" && (
            <div className={`rounded-2xl border overflow-hidden ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"}`}>
              <div className="px-4 py-3 border-b border-slate-200/70 dark:border-slate-800">
                <h2 className="text-sm font-black">Equipment usage history</h2>
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Status, condition and hour meter updates recorded by the Site Engineer.
                </p>
              </div>
              {history.length === 0 ? (
                <div className="p-8 text-center">
                  <History className="w-6 h-6 mx-auto text-slate-400" />
                  <p className="text-sm font-bold mt-2">No usage history yet</p>
                  <p className="text-xs font-semibold text-slate-500 mt-1">Updates from the site will appear here.</p>
                </div>
              ) : (
                <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
                  {history.map((log) => (
                    <div key={log.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                      <span className="h-8 w-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 flex items-center justify-center shrink-0">
                        <Gauge className="w-4 h-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-black">{log.equipmentName} <span className="font-mono text-[10px] text-slate-400">{log.equipmentCode}</span></p>
                        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          {log.recordedByName}{log.notes ? ` · ${log.notes}` : ""}
                        </p>
                      </div>
                      <StatusBadge status={log.status} />
                      <div className="text-right text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        <p>{log.condition || "—"}{log.hourMeter !== null ? ` · ${log.hourMeter} hrs` : ""}</p>
                        <p className="text-[10px] text-slate-400">{formatDateTime(log.createdAt)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          {tab === "requests" && (
            <div className={`rounded-2xl border overflow-hidden ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"}`}>
              <div className="px-4 py-3 border-b border-slate-200/70 dark:border-slate-800">
                <h2 className="text-sm font-black">Equipment requests from site</h2>
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Approve to send to Procurement for a company-owned allocation or rental. Reject with a reason so the Site Engineer can adjust.
                </p>
              </div>
              {equipmentRequests.length === 0 ? (
                <div className="p-8 text-center">
                  <Inbox className="w-6 h-6 mx-auto text-slate-400" />
                  <p className="text-sm font-bold mt-2">No equipment requests</p>
                  <p className="text-xs font-semibold text-slate-500 mt-1">Site Engineer requests for machinery will appear here for your approval.</p>
                </div>
              ) : (
                <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
                  {equipmentRequests.map((request) => {
                    const isPending = request.status === "PENDING_PM";
                    const busy = reviewingId === request.id;
                    return (
                      <div key={request.id} className="px-4 py-4">
                        <div className="flex flex-wrap items-start gap-3">
                          <span className="h-9 w-9 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                            <Truck className="w-4 h-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-xs font-black">{request.quantity} × {request.equipmentName}</p>
                              <RequestStatusBadge status={request.status} />
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${request.priority === "HIGH" || request.priority === "EMERGENCY" || request.priority === "CRITICAL" ? "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300" : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"}`}>
                                {request.priority}
                              </span>
                            </div>
                            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                              {request.requestNumber} · {request.project?.projectName || activeProject?.projectName} · requested by {request.requestedBy?.fullName || "Site Engineer"}
                            </p>
                            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                              Needed {formatDate(request.startDate)} – {formatDate(request.endDate)}
                              {request.location ? ` · ${request.location}` : ""}
                              {" · "}
                              {request.ownershipPreference === "RENTED" ? "Rental preferred" : request.ownershipPreference === "COMPANY_OWNED" ? "Company-owned preferred" : "Company-owned or rented"}
                            </p>
                            {request.justification && <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{request.justification}</p>}
                            {!isPending && request.reviewNotes && (
                              <p className="text-[11px] text-slate-400 mt-1">Your note: {request.reviewNotes}</p>
                            )}
                            {request.allocatedEquipment && (
                              <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                                Allocated: {request.allocatedEquipment.code} — {request.allocatedEquipment.name} ({request.allocatedEquipment.ownership === "RENTED" ? "Rented" : "Company-owned"})
                              </p>
                            )}
                          </div>
                        </div>

                        {isPending && (
                          <div className="mt-3 flex flex-wrap items-center gap-2 pl-12">
                            <input
                              value={reviewNotesById[request.id] || ""}
                              onChange={(e) => setReviewNotesById((c) => ({ ...c, [request.id]: e.target.value }))}
                              placeholder="Optional note — required when rejecting"
                              className={`flex-1 min-w-[220px] rounded-lg border px-3 py-2 text-xs font-semibold outline-none focus:ring-2 focus:ring-blue-500/30 ${
                                isDark ? "bg-[#091426] border-slate-700 text-slate-100" : "bg-white border-slate-300 text-slate-800"
                              }`}
                            />
                            <button
                              onClick={() => reviewRequest(request, "APPROVED")}
                              disabled={busy}
                              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60"
                            >
                              <Check className="w-3.5 h-3.5" /> {busy ? "Submitting…" : "Approve → Procurement"}
                            </button>
                            <button
                              onClick={() => reviewRequest(request, "REJECTED")}
                              disabled={busy}
                              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border border-rose-200 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-60"
                            >
                              <X className="w-3.5 h-3.5" /> Reject
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {planModal && (
        <PlanModal
          key={`${planModal.mode}-${planModal.line?.id || "new"}`}
          isDark={isDark}
          mode={planModal.mode}
          line={planModal.line}
          saving={savingPlan}
          error={planError}
          onClose={() => {
            if (!savingPlan) setPlanModal(null);
          }}
          onSave={savePlan}
        />
      )}

      {detailId && (
        <EquipmentDetailModal
          isDark={isDark}
          data={detail}
          loading={detailLoading}
          error={detailError}
          onClose={() => {
            setDetailId(null);
            setDetail(null);
            setDetailError("");
          }}
        />
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 z-[80]">
          <div className={`px-4 py-3 rounded-xl shadow-lg text-xs font-bold text-white ${toast.tone === "error" ? "bg-rose-600" : "bg-emerald-600"}`}>
            {toast.message}
          </div>
        </div>
      )}
    </div>
  );
}
