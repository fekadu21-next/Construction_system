import { useEffect, useState } from "react";
import { AlertTriangle, Gauge, History, RefreshCw, Truck, Wrench, X } from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { siteEngineerService } from "../../services/siteEngineerService.js";

const STATUS_OPTIONS = [
  { value: "ON_SITE", label: "On site" },
  { value: "AVAILABLE", label: "Available" },
  { value: "STANDBY", label: "Standby" },
  { value: "MAINTENANCE", label: "Maintenance" },
  { value: "RETURNED", label: "Returned" },
];

const CONDITION_OPTIONS = [
  { value: "EXCELLENT", label: "Excellent" },
  { value: "GOOD", label: "Good" },
  { value: "FAIR", label: "Fair" },
  { value: "POOR", label: "Poor" },
];

const STATUS_CLASSES = {
  ON_SITE: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
  AVAILABLE: "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300",
  STANDBY: "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
  MAINTENANCE: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300",
  RETURNED: "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
};

const statusLabel = (value) => STATUS_OPTIONS.find((item) => item.value === value)?.label || value || "—";
const conditionLabel = (value) => CONDITION_OPTIONS.find((item) => item.value === value)?.label || value || "—";
const categoryLabel = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());

const formatDateTime = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
};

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
  return (
    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${STATUS_CLASSES[status] || STATUS_CLASSES.STANDBY}`}>
      {statusLabel(status)}
    </span>
  );
}

function UpdateStatusModal({ isDark, equipment, onClose, onSave, saving, error }) {
  const [form, setForm] = useState({
    status: equipment.status,
    condition: equipment.condition,
    hourMeter: equipment.currentHourMeter,
    notes: "",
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
            <h2 className="text-sm font-black">Update equipment status</h2>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
              {equipment.name} · {equipment.code}
            </p>
          </div>
          <button type="button" onClick={onClose} disabled={saving} className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className={`rounded-xl border px-3 py-2.5 mt-4 text-[11px] font-semibold ${isDark ? "bg-slate-900/60 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
          <p><span className="text-slate-400">Current status:</span> {statusLabel(equipment.status)}</p>
          <p><span className="text-slate-400">Condition:</span> {conditionLabel(equipment.condition)}</p>
          <p><span className="text-slate-400">Hour meter:</span> {equipment.currentHourMeter} hrs</p>
        </div>

        <div className="grid grid-cols-2 gap-3 mt-4">
          <label className="block">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">New status</span>
            <select
              value={form.status}
              onChange={(event) => setForm((current) => ({ ...current, status: event.target.value }))}
              className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500/30 ${
                isDark ? "bg-[#091426] border-slate-700" : "bg-white border-slate-300"
              }`}
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Condition</span>
            <select
              value={form.condition}
              onChange={(event) => setForm((current) => ({ ...current, condition: event.target.value }))}
              className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500/30 ${
                isDark ? "bg-[#091426] border-slate-700" : "bg-white border-slate-300"
              }`}
            >
              {CONDITION_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </label>

          <label className="block col-span-2">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Hour meter</span>
            <input
              type="number"
              min={equipment.currentHourMeter}
              step="0.01"
              value={form.hourMeter}
              onChange={(event) => setForm((current) => ({ ...current, hourMeter: event.target.value }))}
              className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500/30 ${
                isDark ? "bg-[#091426] border-slate-700" : "bg-white border-slate-300"
              }`}
            />
          </label>

          <label className="block col-span-2">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Update note</span>
            <textarea
              rows={3}
              value={form.notes}
              onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
              className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs font-semibold outline-none focus:ring-2 focus:ring-blue-500/30 ${
                isDark ? "bg-[#091426] border-slate-700" : "bg-white border-slate-300"
              }`}
              placeholder="What changed on site?"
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
            {saving ? "Updating…" : "Update status"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function EquipmentPage() {
  const { isDark } = useTheme();

  const [workspace, setWorkspace] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const [updateTarget, setUpdateTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [updateError, setUpdateError] = useState("");
  const [toast, setToast] = useState(null);

  const notify = (tone, message) => {
    setToast({ tone, message });
    window.setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    let active = true;
    (async () => {
      const params = selectedProjectId ? { projectId: selectedProjectId } : {};
      const response = await siteEngineerService.getEquipmentWorkspace(params);
      if (!active) return;
      if (response.success) {
        setWorkspace(response.data);
        setError("");
      } else {
        setError(response.error || "Failed to load equipment.");
      }
      setLoading(false);
      setRefreshing(false);
    })();
    return () => {
      active = false;
    };
  }, [selectedProjectId, refreshKey]);

  const project = workspace?.project || null;
  const equipment = workspace?.equipment || [];
  const history = workspace?.history || [];
  const summary = workspace?.summary || {};

  const save = async (form) => {
    if (!updateTarget) return;
    setSaving(true);
    setUpdateError("");
    const response = await siteEngineerService.updateEquipmentStatus(updateTarget.id, form);
    setSaving(false);
    if (response.success) {
      setUpdateTarget(null);
      notify("success", "Equipment status updated and sent to the Project Manager.");
      setRefreshKey((key) => key + 1);
    } else {
      setUpdateError(response.error || "Unable to update equipment status.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-black tracking-tight">Project Equipment</h1>
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
            Update the live status, condition and hour meter for equipment on your site.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {(workspace?.projects?.length || 0) > 0 && (
            <select
              value={selectedProjectId || project?.id || ""}
              onChange={(event) => {
                setLoading(true);
                setRefreshing(true);
                setSelectedProjectId(event.target.value);
              }}
              className={`rounded-lg border px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500/30 ${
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
      ) : !project ? (
        <div className={`rounded-2xl border p-8 text-center ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"}`}>
          <Truck className="w-6 h-6 mx-auto text-slate-400" />
          <p className="text-sm font-bold mt-2">No assigned project</p>
          <p className="text-xs font-semibold text-slate-500 mt-1">You need an active project to update equipment.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <KpiCard isDark={isDark} label="Project fleet" value={summary.fleetCount ?? 0} hint="Assigned" tone="blue" />
            <KpiCard isDark={isDark} label="On site" value={summary.onSite ?? 0} hint="Working" tone="emerald" />
            <KpiCard isDark={isDark} label="Standby" value={summary.standby ?? 0} hint="Idle" tone="amber" />
            <KpiCard
              isDark={isDark}
              label="Maintenance"
              value={summary.maintenance ?? 0}
              hint={summary.maintenance > 0 ? "Reported" : "Clear"}
              tone={summary.maintenance > 0 ? "rose" : "emerald"}
            />
          </div>

          <div className={`rounded-xl border px-4 py-2.5 flex items-center gap-2 ${isDark ? "bg-slate-900/60 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
            <Wrench className="w-4 h-4 text-slate-400 shrink-0" />
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Every status update is logged and sent to the Project Manager. Hour meter readings cannot go backwards.
            </p>
          </div>

          <div className={`rounded-2xl border overflow-hidden ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"}`}>
            <div className="px-4 py-3 border-b border-slate-200/70 dark:border-slate-800">
              <h2 className="text-sm font-black">Assigned equipment</h2>
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Update the status whenever equipment moves, starts work or needs maintenance.
              </p>
            </div>
            {equipment.length === 0 ? (
              <div className="p-8 text-center">
                <Truck className="w-6 h-6 mx-auto text-slate-400" />
                <p className="text-sm font-bold mt-2">No equipment assigned</p>
                <p className="text-xs font-semibold text-slate-500 mt-1">Procurement has not assigned equipment to this project.</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
                {equipment.map((item) => (
                  <div key={item.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <span className="h-9 w-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 flex items-center justify-center shrink-0">
                      <Truck className="w-4 h-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-xs font-black">{item.name}</p>
                        <StatusBadge status={item.status} />
                      </div>
                      <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        {item.code} · {categoryLabel(item.category)} · {conditionLabel(item.condition)} · {item.currentHourMeter} hrs
                      </p>
                      {item.notes && <p className="text-[11px] text-slate-400 mt-0.5">{item.notes}</p>}
                    </div>
                    <button
                      onClick={() => {
                        setUpdateError("");
                        setUpdateTarget(item);
                      }}
                      className="px-3 py-2 rounded-lg bg-blue-600 text-white text-xs font-bold hover:bg-blue-700"
                    >
                      Update status
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className={`rounded-2xl border overflow-hidden ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"}`}>
            <div className="px-4 py-3 border-b border-slate-200/70 dark:border-slate-800 flex items-center gap-2">
              <History className="w-4 h-4 text-slate-500" />
              <div>
                <h2 className="text-sm font-black">Recent status updates</h2>
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  The project's equipment usage log.
                </p>
              </div>
            </div>
            {history.length === 0 ? (
              <div className="p-8 text-center">
                <Gauge className="w-6 h-6 mx-auto text-slate-400" />
                <p className="text-sm font-bold mt-2">No updates yet</p>
                <p className="text-xs font-semibold text-slate-500 mt-1">Your equipment status changes will appear here.</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
                {history.map((log) => (
                  <div key={log.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-black">
                        {log.equipmentName} <span className="font-mono text-[10px] text-slate-400">{log.equipmentCode}</span>
                      </p>
                      <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        {log.recordedByName}{log.notes ? ` · ${log.notes}` : ""}
                      </p>
                    </div>
                    <StatusBadge status={log.status} />
                    <div className="text-right text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      <p>{conditionLabel(log.condition)}{log.hourMeter !== null ? ` · ${log.hourMeter} hrs` : ""}</p>
                      <p className="text-[10px] text-slate-400">{formatDateTime(log.createdAt)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {updateTarget && (
        <UpdateStatusModal
          key={updateTarget.id}
          isDark={isDark}
          equipment={updateTarget}
          saving={saving}
          error={updateError}
          onClose={() => {
            if (!saving) setUpdateTarget(null);
          }}
          onSave={save}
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
