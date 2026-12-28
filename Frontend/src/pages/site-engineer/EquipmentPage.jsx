import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ClipboardList,
  History,
  Inbox,
  Plus,
  RefreshCw,
  Truck,
  Wrench,
  X,
  DollarSign,
  Hammer,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { siteEngineerService } from "../../services/siteEngineerService.js";
import PageLoadingSkeleton from "../../components/common/PageLoadingSkeleton.jsx";

const STATUS_OPTIONS = [
  { value: "ON_SITE", label: "On site" },
  { value: "AVAILABLE", label: "Available" },
  { value: "STANDBY", label: "Standby" },
  { value: "MAINTENANCE", label: "Maintenance" },
  { value: "UNDER_MAINTENANCE", label: "Under maintenance" },
  { value: "ASSIGNED", label: "Assigned" },
  { value: "RETURNED", label: "Returned" },
];

const CONDITION_OPTIONS = [
  { value: "EXCELLENT", label: "Excellent" },
  { value: "GOOD", label: "Good" },
  { value: "FAIR", label: "Fair" },
  { value: "POOR", label: "Poor" },
  { value: "NEEDS_REPAIR", label: "Needs repair" },
  { value: "DAMAGED", label: "Damaged" },
];

const TABS = [
  { key: "assigned", label: "Assigned Equipment", icon: Truck },
  { key: "requests", label: "Equipment Requests", icon: Inbox },
  { key: "usage", label: "Usage Logs", icon: History },
];

const categoryLabel = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
};

const formatDateTime = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
};

function KpiCard({ isDark, label, value, hint, tone = "slate", prefix = "" }) {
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
        <p className="text-2xl font-black tabular-nums leading-none">{prefix}{value}</p>
        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${tones[tone]}`}>{hint}</span>
      </div>
    </div>
  );
}

function StatusBadge({ status }) {
  const config = {
    AVAILABLE: { label: "Available", classes: "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300" },
    ON_SITE: { label: "On site", classes: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300" },
    STANDBY: { label: "Standby", classes: "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300" },
    MAINTENANCE: { label: "Maintenance", classes: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300" },
    UNDER_MAINTENANCE: { label: "Under maint.", classes: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300" },
    ASSIGNED: { label: "Assigned", classes: "bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300" },
    RETURNED: { label: "Returned", classes: "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300" },
  }[status] || { label: status, classes: "bg-slate-100 text-slate-600" };
  return <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${config.classes}`}>{config.label}</span>;
}

function ConditionBadge({ condition }) {
  const config = {
    EXCELLENT: { label: "Excellent", classes: "bg-emerald-100 text-emerald-700" },
    GOOD: { label: "Good", classes: "bg-blue-100 text-blue-700" },
    FAIR: { label: "Fair", classes: "bg-amber-100 text-amber-700" },
    POOR: { label: "Poor", classes: "bg-orange-100 text-orange-700" },
    NEEDS_REPAIR: { label: "Needs repair", classes: "bg-rose-100 text-rose-700" },
    DAMAGED: { label: "Damaged", classes: "bg-red-100 text-red-700" },
  }[condition] || { label: condition, classes: "bg-slate-100 text-slate-600" };
  return <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${config.classes}`}>{config.label}</span>;
}

function OwnershipBadge({ ownership }) {
  const config = {
    COMPANY_OWNED: { label: "Owned", classes: "bg-blue-100 text-blue-700" },
    RENTED: { label: "Rented", classes: "bg-purple-100 text-purple-700" },
  }[ownership] || { label: ownership, classes: "bg-slate-100 text-slate-600" };
  return <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${config.classes}`}>{config.label}</span>;
}

function InputLabel({ children }) {
  return <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">{children}</span>;
}

function FormInput({ value, onChange, className = "" }) {
  return (
    <input
      value={value}
      onChange={onChange}
      className={`w-full rounded-lg border px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500/30 ${className} bg-white border-slate-300 text-slate-900`}
    />
  );
}

function FormSelect({ value, onChange, options, className = "" }) {
  return (
    <select
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className={`w-full rounded-lg border px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500/30 ${className} bg-white border-slate-300 text-slate-900`}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

export default function SEEquipmentPage() {
  const { isDark } = useTheme();

  const [workspace, setWorkspace] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [tab, setTab] = useState("assigned");
  const [refreshKey, setRefreshKey] = useState(0);

  const [requests, setRequests] = useState([]);
  const [usageLogs, setUsageLogs] = useState([]);

  const [requestModal, setRequestModal] = useState(null);
  const [savingRequest, setSavingRequest] = useState(false);
  const [requestError, setRequestError] = useState("");

  const [usageModal, setUsageModal] = useState(null);
  const [savingUsage, setSavingUsage] = useState(false);
  const [usageError, setUsageError] = useState("");

  const [toast, setToast] = useState(null);

  const notify = (tone, message) => {
    setToast({ tone, message });
    window.setTimeout(() => setToast(null), 3500);
  };

  const loadWorkspace = async () => {
    setLoading(true);
    setError("");
    try {
      const params = selectedProjectId ? { projectId: selectedProjectId } : {};
      const response = await siteEngineerService.getEquipmentWorkspace(params);
      if (response.success) {
        setWorkspace(response.data);
        return response.data?.project?.id || "";
      }
      setError(response.error || "Failed to load equipment.");
      return "";
    } catch {
      setError("Failed to load equipment.");
      return "";
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const loadUsageLogs = async (pid) => {
    if (!pid) { setUsageLogs([]); return; }
    try {
      const response = await siteEngineerService.getEquipmentUsageLogs({ projectId: pid });
      if (response.success) setUsageLogs(response.data || []);
      else setUsageLogs([]);
    } catch {
      setUsageLogs([]);
    }
  };

  const loadRequests = async () => {
    try {
      const response = await siteEngineerService.getMyEquipmentRequests();
      if (response.success) setRequests(response.data || []);
      else setRequests([]);
    } catch {
      setRequests([]);
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      const pid = await loadWorkspace();
      if (!active) return;
      loadUsageLogs(pid);
    })();
    return () => { active = false; };
  }, [selectedProjectId, refreshKey]);

  useEffect(() => {
    let active = true;
    (async () => {
      loadRequests();
    })();
    return () => { active = false; };
  }, [refreshKey]);

  const activeProject = workspace?.project || null;
  const projects = workspace?.projects || [];
  const equipmentList = workspace?.equipment || [];
  const summary = workspace?.summary || {};

  const openRequestCreate = () => {
    setRequestModal({ mode: "create" });
    setRequestError("");
  };

  const saveRequest = async (form) => {
    if (!activeProject) return;
    setSavingRequest(true);
    setRequestError("");
    try {
      const payload = {
        projectId: activeProject.id,
        equipmentName: form.equipmentName,
        equipmentType: form.equipmentType,
        quantity: Number(form.quantity),
        startDate: form.startDate,
        endDate: form.endDate,
        location: form.location || activeProject.projectName,
        priority: form.priority,
        ownershipPreference: form.ownershipPreference,
        justification: form.justification,
      };
      const response = await siteEngineerService.createEquipmentRequest(payload);
      setSavingRequest(false);
      if (response.success) {
        setRequestModal(null);
        notify("success", "Equipment request submitted.");
        setRefreshKey((key) => key + 1);
      } else {
        setRequestError(response.error || "Unable to submit request.");
      }
    } catch {
      setSavingRequest(false);
      setRequestError("Unexpected error submitting request.");
    }
  };

  const cancelRequest = async (requestId) => {
    const response = await siteEngineerService.cancelEquipmentRequest(requestId);
    if (response.success) {
      notify("success", "Request cancelled.");
      setRefreshKey((key) => key + 1);
    } else {
      notify("error", response.error || "Failed to cancel request.");
    }
  };

  const openUsageCreate = () => {
    setUsageModal({ mode: "create" });
    setUsageError("");
  };

  const saveUsage = async (form) => {
    if (!activeProject) return;
    setSavingUsage(true);
    setUsageError("");
    try {
      const payload = {
        projectId: activeProject.id,
        equipmentId: form.equipmentId,
        activityDate: form.activityDate,
        operatingHours: Number(form.operatingHours),
        fuelConsumedLiters: Number(form.fuelConsumedLiters) || 0,
        activityId: form.activityId || null,
        activityName: form.activityName || null,
        operatorName: form.operatorName || null,
        remarks: form.remarks || null,
        condition: form.condition || null,
        hourMeterOut: form.hourMeterOut || null,
      };
      const response = await siteEngineerService.createEquipmentUsageLog(payload);
      setSavingUsage(false);
      if (response.success) {
        setUsageModal(null);
        notify("success", "Usage logged.");
        setRefreshKey((key) => key + 1);
      } else {
        setUsageError(response.error || "Unable to log usage.");
      }
    } catch {
      setSavingUsage(false);
      setUsageError("Unexpected error logging usage.");
    }
  };

  const tabConfig = TABS.find((t) => t.key === tab) || TABS[0];
  const TabIcon = tabConfig.icon;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-black tracking-tight">Equipment</h1>
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
            View assigned equipment, submit requests, and log usage.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={selectedProjectId}
            onChange={(event) => setSelectedProjectId(event.target.value)}
            className="rounded-lg border px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500/30 bg-white border-slate-300 text-slate-900"
          >
            <option value="">Select project</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.projectName} ({p.projectCode})
              </option>
            ))}
          </select>
          <button
            onClick={() => setRefreshKey((key) => key + 1)}
            disabled={refreshing}
            className={`rounded-lg border px-3 py-2 text-xs font-bold ${refreshing ? "opacity-50" : ""} bg-white border-slate-300 text-slate-900`}
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50/50 p-3 text-xs font-bold text-rose-700 dark:border-rose-800 dark:bg-rose-900/20 dark:text-rose-300">
          {error}
        </div>
      )}

      {toast && (
        <div className={`fixed bottom-4 right-4 z-[100] rounded-lg border px-4 py-3 text-xs font-bold shadow-xl ${
          toast.tone === "success"
            ? "bg-emerald-500 text-white border-emerald-600"
            : "bg-rose-500 text-white border-rose-600"
        }`}>
          {toast.message}
        </div>
      )}

      {!activeProject ? (
        <div className={`rounded-2xl border border-dashed p-12 text-center ${isDark ? "bg-slate-900 border-slate-700" : "bg-slate-50 border-slate-200"}`}>          <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">Select a project to view equipment.</p>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2">
            <div className="flex gap-2">
              {TABS.map((t) => (
                <button
                  key={t.key}
                  onClick={() => setTab(t.key)}
                  className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold transition-colors ${
                    tab === t.key
                      ? "bg-blue-600 border-blue-600 text-white shadow-sm"
                      : isDark
                      ? "bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800"
                      : "bg-white border-slate-300 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <TabIcon className="w-4 h-4" />
                  {t.label}
                </button>
              ))}
            </div>
            <div className="ml-auto">
              {tab === "requests" && (
                <button
                  onClick={openRequestCreate}
                  className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  <Plus className="w-3 h-3 mr-1" /> Request
                </button>
              )}
              {tab === "usage" && (
                <button
                  onClick={openUsageCreate}
                  className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  <Plus className="w-3 h-3 mr-1" /> Log Usage
                </button>
              )}
            </div>
          </div>

          {tab === "assigned" && (
            <div className="grid gap-3">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <KpiCard isDark={isDark} label="Fleet" value={equipmentList.length} hint={summary.fleetCount} tone="slate" />
                <KpiCard isDark={isDark} label="On site" value={summary.onSite} hint="units" tone="emerald" />
                <KpiCard isDark={isDark} label="Assigned" value={equipmentList.filter((e) => e.status === "ASSIGNED").length} hint="units" tone="purple" />
                <KpiCard isDark={isDark} label="Available" value={equipmentList.filter((e) => e.status === "AVAILABLE").length} hint="units" tone="blue" />
              </div>

              <div className={`rounded-xl border p-4 ${isDark ? "bg-slate-900 border-slate-700" : "bg-white border-slate-200"}`}>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-[10px] font-black uppercase tracking-wide text-slate-400">
                        <th className="text-left pb-2">Code</th>
                        <th className="text-left pb-2">Name</th>
                        <th className="text-left pb-2">Category</th>
                        <th className="text-left pb-2">Ownership</th>
                        <th className="text-left pb-2">Status</th>
                        <th className="text-left pb-2">Condition</th>
                        <th className="text-right pb-2">Hour meter</th>
                      </tr>
                    </thead>
                    <tbody>
                      {equipmentList.map((equip) => (
                        <tr key={equip.id} className="border-b hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                          <td className="py-2 font-semibold">{equip.code}</td>
                          <td className="py-2">{equip.name}</td>
                          <td className="py-2">{categoryLabel(equip.category)}</td>
                          <td className="py-2"><OwnershipBadge ownership={equip.ownership} /></td>
                          <td className="py-2"><StatusBadge status={equip.status} /></td>
                          <td className="py-2"><ConditionBadge condition={equip.condition} /></td>
                          <td className="py-2 text-right">{equip.currentHourMeter !== null ? equip.currentHourMeter.toFixed(0) : "—"}</td>
                        </tr>
                      ))}
                      {equipmentList.length === 0 && (
                        <tr>
                          <td colSpan={7} className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                            No equipment assigned to this project yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className={`rounded-xl border p-4 ${isDark ? "bg-slate-900 border-slate-700" : "bg-white border-slate-200"}`}>
                <h2 className="text-sm font-black mb-3">Status history</h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-[10px] font-black uppercase tracking-wide text-slate-400">
                        <th className="text-left pb-2">Equipment</th>
                        <th className="text-left pb-2">Status</th>
                        <th className="text-left pb-2">Condition</th>
                        <th className="text-left pb-2">Hour meter</th>
                        <th className="text-left pb-2">Recorded by</th>
                        <th className="text-left pb-2">Time</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(workspace?.history || []).map((log) => (
                        <tr key={log.id} className="border-b hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                          <td className="py-2 font-semibold">{log.equipmentName || log.equipmentCode}</td>
                          <td className="py-2"><StatusBadge status={log.status} /></td>
                          <td className="py-2">{log.condition || "—"}</td>
                          <td className="py-2 text-right">{log.hourMeter !== null ? log.hourMeter.toFixed(0) : "—"}</td>
                          <td className="py-2">{log.recordedByName || "—"}</td>
                          <td className="py-2">{formatDateTime(log.createdAt)}</td>
                        </tr>
                      ))}
                      {(workspace?.history || []).length === 0 && (
                        <tr>
                          <td colSpan={6} className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                            No status history yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === "requests" && (
            <div className="grid gap-3">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <KpiCard isDark={isDark} label="Total requests" value={requests.length} hint="records" tone="slate" />
                <KpiCard isDark={isDark} label="Pending" value={requests.filter((r) => r.status === "PENDING_PM").length} hint="awaiting" tone="amber" />
                <KpiCard isDark={isDark} label="Approved" value={requests.filter((r) => r.status === "PM_APPROVED").length} hint="approved" tone="emerald" />
                <KpiCard isDark={isDark} label="Rejected" value={requests.filter((r) => r.status === "REJECTED").length} hint="rejected" tone="rose" />
              </div>

              <div className={`rounded-xl border p-4 ${isDark ? "bg-slate-900 border-slate-700" : "bg-white border-slate-200"}`}>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-[10px] font-black uppercase tracking-wide text-slate-400">
                        <th className="text-left pb-2">Request</th>
                        <th className="text-left pb-2">Equipment</th>
                        <th className="text-left pb-2">Qty</th>
                        <th className="text-left pb-2">Start</th>
                        <th className="text-left pb-2">End</th>
                        <th className="text-left pb-2">Status</th>
                        <th className="text-right pb-2 w-20">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {requests.map((request) => (
                        <tr key={request.id} className="border-b hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                          <td className="py-2 font-semibold">{request.requestNumber || request.id}</td>
                          <td className="py-2">{request.equipmentName || "—"}</td>
                          <td className="py-2 text-right">{request.quantity}</td>
                          <td className="py-2">{formatDate(request.startDate)}</td>
                          <td className="py-2">{formatDate(request.endDate)}</td>
                          <td className="py-2">{request.status}</td>
                          <td className="py-2 text-right">
                            {request.status === "PENDING_PM" ? (
                              <button
                                onClick={() => cancelRequest(request.id)}
                                className="p-1 text-rose-600 hover:bg-rose-50 rounded"
                              >
                                <AlertTriangle className="w-3 h-3" />
                              </button>
                            ) : (
                              <span className="text-[10px] text-slate-400">{request.status}</span>
                            )}
                          </td>
                        </tr>
                      ))}
                      {requests.length === 0 && (
                        <tr>
                          <td colSpan={7} className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                            No equipment requests yet. Submit a request to get started.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === "usage" && (
            <div className="grid gap-3">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <KpiCard isDark={isDark} label="Usage logs" value={usageLogs.length} hint="records" tone="slate" />
                <KpiCard isDark={isDark} label="Total hours" value={usageLogs.reduce((s, l) => s + Number(l.operatingHours || 0), 0).toFixed(1)} hint="hours" tone="blue" />
                <KpiCard isDark={isDark} label="Fuel used" value={usageLogs.reduce((s, l) => s + Number(l.fuelConsumedLiters || 0), 0).toFixed(0)} hint="liters" tone="amber" />
              </div>

              <div className={`rounded-xl border p-4 ${isDark ? "bg-slate-900 border-slate-700" : "bg-white border-slate-200"}`}>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-[10px] font-black uppercase tracking-wide text-slate-400">
                        <th className="text-left pb-2">Equipment</th>
                        <th className="text-left pb-2">Activity</th>
                        <th className="text-left pb-2">Date</th>
                        <th className="text-right pb-2">Hours</th>
                        <th className="text-right pb-2">Fuel (L)</th>
                        <th className="text-left pb-2">Condition</th>
                        <th className="text-left pb-2">Logged</th>
                      </tr>
                    </thead>
                    <tbody>
                      {usageLogs.map((log) => (
                        <tr key={log.id} className="border-b hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                          <td className="py-2 font-semibold">{log.equipmentName || log.equipmentCode}</td>
                          <td className="py-2">{log.activityName || "—"}</td>
                          <td className="py-2">{formatDate(log.activityDate)}</td>
                          <td className="py-2 text-right">{log.operatingHours !== null ? log.operatingHours.toFixed(1) : "—"}</td>
                          <td className="py-2 text-right">{log.fuelConsumedLiters !== null ? log.fuelConsumedLiters.toFixed(0) : "—"}</td>
                          <td className="py-2">{log.condition || "—"}</td>
                          <td className="py-2">{formatDateTime(log.createdAt)}</td>
                        </tr>
                      ))}
                      {usageLogs.length === 0 && (
                        <tr>
                          <td colSpan={7} className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                            No usage logs yet. Log equipment usage to get started.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {requestModal && (
            <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
              <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm" onClick={savingRequest ? undefined : () => setRequestModal(null)} />
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  saveRequest({
                    equipmentName: event.target.elements.equipmentName.value,
                    equipmentType: event.target.elements.equipmentType.value,
                    quantity: event.target.elements.quantity.value,
                    startDate: event.target.elements.startDate.value,
                    endDate: event.target.elements.endDate.value,
                    location: event.target.elements.location.value,
                    priority: event.target.elements.priority.value,
                    ownershipPreference: event.target.elements.ownershipPreference.value,
                    justification: event.target.elements.justification.value,
                  });
                }}
                className={`relative w-full max-w-md rounded-2xl border shadow-2xl p-5 ${isDark ? "bg-slate-900 border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-900"}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-black">Request equipment</h2>
                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                      Submit an equipment request for Project Manager approval.
                    </p>
                  </div>
                  <button type="button" onClick={() => setRequestModal(null)} disabled={savingRequest} className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-3 mt-4">
                  <div className="col-span-2">
                    <InputLabel children="Equipment needed" />
                    <FormInput
                      value={""}
                      onChange={(event) => {}}
                    />
                  </div>
                  <div>
                    <InputLabel children="Type (e.g. Excavator 20T)" />
                    <FormInput value="" onChange={() => {}} />
                  </div>
                  <div>
                    <InputLabel children="Quantity" />
                    <FormInput type="number" value="1" onChange={() => {}} />
                  </div>
                  <div>
                    <InputLabel children="Priority" />
                    <FormSelect value="NORMAL" onChange={() => {}} options={[
                      { value: "LOW", label: "Low" },
                      { value: "NORMAL", label: "Normal" },
                      { value: "HIGH", label: "High" },
                      { value: "EMERGENCY", label: "Emergency" },
                      { value: "CRITICAL", label: "Critical" },
                    ]} />
                  </div>
                  <div>
                    <InputLabel children="Ownership preference" />
                    <FormSelect value="ANY" onChange={() => {}} options={[
                      { value: "ANY", label: "Any — fastest available" },
                      { value: "COMPANY_OWNED", label: "Company-owned preferred" },
                      { value: "RENTED", label: "Rental preferred" },
                    ]} />
                  </div>
                  <div className="col-span-2">
                    <InputLabel children="Justification" />
                    <textarea
                      rows={3}
                      className="w-full rounded-lg border px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-blue-500/30 bg-white border-slate-300 text-slate-900"
                    />
                  </div>
                </div>
                {requestError && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400 mt-2">{requestError}</p>}
                <div className="flex justify-end gap-2 mt-5">
                  <button
                    type="button"
                    onClick={() => setRequestModal(null)}
                    disabled={savingRequest}
                    className="px-4 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingRequest}
                    className="px-4 py-2 rounded-lg text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60"
                  >
                    {savingRequest ? "Submitting…" : "Submit request"}
                  </button>
                </div>
              </form>
            </div>
          )}

          {usageModal && (
            <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
              <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm" onClick={savingUsage ? undefined : () => setUsageModal(null)} />
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  saveUsage({
                    equipmentId: event.target.elements.equipmentId.value,
                    activityDate: event.target.elements.activityDate.value,
                    operatingHours: event.target.elements.operatingHours.value,
                    fuelConsumedLiters: event.target.elements.fuelConsumedLiters.value,
                    activityId: event.target.elements.activityId.value,
                    activityName: event.target.elements.activityName.value,
                    operatorName: event.target.elements.operatorName.value,
                    remarks: event.target.elements.remarks.value,
                    condition: event.target.elements.condition.value,
                    hourMeterOut: event.target.elements.hourMeterOut.value,
                  });
                }}
                className={`relative w-full max-w-md rounded-2xl border shadow-2xl p-5 ${isDark ? "bg-slate-900 border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-900"}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-black">Log equipment usage</h2>
                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                      Record operating hours and fuel consumption.
                    </p>
                  </div>
                  <button type="button" onClick={() => setUsageModal(null)} disabled={savingUsage} className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-3 mt-4">
                  <div>
                    <InputLabel children="Equipment" />
                    <select
                      value=""
                      onChange={() => {}}
                      className="w-full rounded-lg border px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-blue-500/30 bg-white border-slate-300 text-slate-900"
                    >
                      <option value="">Select equipment</option>
                      {equipmentList.map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.code} — {e.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <InputLabel children="Activity date" />
                    <input
                      type="date"
                      className="w-full rounded-lg border px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-blue-500/30 bg-white border-slate-300 text-slate-900"
                    />
                  </div>
                  <div>
                    <InputLabel children="Operating hours" />
                    <FormInput type="number" value="0" onChange={() => {}} />
                  </div>
                  <div>
                    <InputLabel children="Fuel consumed (L)" />
                    <FormInput type="number" value="0" onChange={() => {}} />
                  </div>
                  <div className="col-span-2">
                    <InputLabel children="Activity name" />
                    <FormInput value="" onChange={() => {}} />
                  </div>
                  <div className="col-span-2">
                    <InputLabel children="Operator name" />
                    <FormInput value="" onChange={() => {}} />
                  </div>
                  <div className="col-span-2">
                    <InputLabel children="Condition" />
                    <FormSelect value="GOOD" onChange={() => {}} options={CONDITION_OPTIONS} />
                  </div>
                  <div>
                    <InputLabel children="Hour meter reading" />
                    <FormInput type="number" value="" onChange={() => {}} />
                  </div>
                  <div className="col-span-2">
                    <InputLabel children="Remarks" />
                    <FormInput value="" onChange={() => {}} />
                  </div>
                </div>
                {usageError && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400 mt-2">{usageError}</p>}
                <div className="flex justify-end gap-2 mt-5">
                  <button
                    type="button"
                    onClick={() => setUsageModal(null)}
                    disabled={savingUsage}
                    className="px-4 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingUsage}
                    className="px-4 py-2 rounded-lg text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60"
                  >
                    {savingUsage ? "Logging…" : "Log usage"}
                  </button>
                </div>
              </form>
            </div>
          )}
        </>
      )}
    </div>
  );
}
