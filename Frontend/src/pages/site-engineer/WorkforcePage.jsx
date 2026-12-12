import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Clock,
  Phone,
  Plus,
  RefreshCw,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { siteEngineerService } from "../../services/siteEngineerService.js";

const TRADE_OPTIONS = [
  "FOREMAN",
  "SURVEYOR",
  "SAFETY_OFFICER",
  "CARPENTER",
  "MASON",
  "ELECTRICIAN",
  "PLUMBER",
  "WELDER",
  "HEAVY_EQUIPMENT_OPERATOR",
  "SITE_LABORER",
  "STEEL_FIXER",
  "PAINTER",
  "SCAFFOLDER",
  "PLASTERER",
  "TILER",
  "GLAZIER",
  "ROOFER",
  "DRIVER",
];

const tradeLabel = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString();
};

function KpiCard({ isDark, label, value, hint, tone = "slate" }) {
  const tones = {
    slate: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
    blue: "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300",
    amber: "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
    emerald: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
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
  const styles = {
    PENDING: "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
    APPROVED: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
    REJECTED: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300",
  };
  const Icon = status === "APPROVED" ? CheckCircle2 : status === "REJECTED" ? XCircle : Clock;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${styles[status] || styles.PENDING}`}>
      <Icon className="w-3 h-3" /> {status}
    </span>
  );
}

function RegisterModal({ isDark, project, planning, onClose, onSave, saving, error }) {
  const plannedTrades = planning.map((line) => line.trade);
  const [form, setForm] = useState({
    fullName: "",
    phone: "",
    trade: plannedTrades[0] || TRADE_OPTIONS[0],
    dailyRate: "",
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
            <h2 className="text-sm font-black">Register a worker</h2>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
              {project?.projectName} · sends to the Project Manager for approval.
            </p>
          </div>
          <button type="button" onClick={onClose} disabled={saving} className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 mt-4">
          <label className="block col-span-2">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Full name</span>
            <input
              value={form.fullName}
              onChange={(event) => setForm((current) => ({ ...current, fullName: event.target.value }))}
              className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500/30 ${
                isDark ? "bg-[#091426] border-slate-700" : "bg-white border-slate-300"
              }`}
              placeholder="Worker full name"
              required
            />
          </label>

          <label className="block">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Phone</span>
            <input
              value={form.phone}
              onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))}
              className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500/30 ${
                isDark ? "bg-[#091426] border-slate-700" : "bg-white border-slate-300"
              }`}
              placeholder="+251..."
              required
            />
          </label>

          <label className="block">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Daily rate (ETB)</span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.dailyRate}
              onChange={(event) => setForm((current) => ({ ...current, dailyRate: event.target.value }))}
              className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500/30 ${
                isDark ? "bg-[#091426] border-slate-700" : "bg-white border-slate-300"
              }`}
              placeholder="Optional"
            />
          </label>

          <label className="block col-span-2">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Trade</span>
            <input
              list="se-workforce-trades"
              value={form.trade}
              onChange={(event) => setForm((current) => ({ ...current, trade: event.target.value }))}
              className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500/30 ${
                isDark ? "bg-[#091426] border-slate-700" : "bg-white border-slate-300"
              }`}
              required
            />
            <datalist id="se-workforce-trades">
              {Array.from(new Set([...plannedTrades, ...TRADE_OPTIONS])).map((trade) => (
                <option key={trade} value={trade} />
              ))}
            </datalist>
            {plannedTrades.length > 0 && (
              <p className="text-[10px] font-semibold text-slate-400 mt-1">
                Planned trades: {plannedTrades.map(tradeLabel).join(", ")}
              </p>
            )}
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
              placeholder="Experience, ID reference or start date."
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
            {saving ? "Sending…" : "Send to Project Manager"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function WorkforcePage() {
  const { isDark } = useTheme();

  const [workspace, setWorkspace] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState("");
  const [toast, setToast] = useState(null);

  const notify = (tone, message) => {
    setToast({ tone, message });
    window.setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    let active = true;
    (async () => {
      const params = selectedProjectId ? { projectId: selectedProjectId } : {};
      const response = await siteEngineerService.getWorkforceWorkspace(params);
      if (!active) return;
      if (response.success) {
        setWorkspace(response.data);
        setError("");
      } else {
        setError(response.error || "Failed to load workforce.");
      }
      setLoading(false);
      setRefreshing(false);
    })();
    return () => {
      active = false;
    };
  }, [selectedProjectId, refreshKey]);

  const project = workspace?.project || null;
  const planning = workspace?.planning || [];
  const registrations = workspace?.registrations || [];
  const summary = workspace?.summary || {};

  const save = async (form) => {
    if (!project) return;
    setSaving(true);
    setModalError("");
    const response = await siteEngineerService.registerWorkforce({ ...form, projectId: project.id });
    setSaving(false);
    if (response.success) {
      setModalOpen(false);
      notify("success", "Worker sent to the Project Manager for approval.");
      setRefreshKey((key) => key + 1);
    } else {
      setModalError(response.error || "Unable to register the worker.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-black tracking-tight">Workforce Registration</h1>
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
            Register workers for your project and send them to the Project Manager for approval.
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
          <p className="text-sm font-bold mt-2">Unable to load workforce</p>
          <p className="text-xs font-semibold text-slate-500 mt-1">{error}</p>
          <button onClick={() => setRefreshKey((key) => key + 1)} className="mt-3 text-xs font-bold text-blue-600">
            Try again
          </button>
        </div>
      ) : !project ? (
        <div className={`rounded-2xl border p-8 text-center ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"}`}>
          <Users className="w-6 h-6 mx-auto text-slate-400" />
          <p className="text-sm font-bold mt-2">No assigned project</p>
          <p className="text-xs font-semibold text-slate-500 mt-1">You need an active project to register workers.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <KpiCard isDark={isDark} label="Planned headcount" value={summary.plannedWorkers ?? 0} hint="PM plan" tone="blue" />
            <KpiCard isDark={isDark} label="Registered workers" value={summary.registeredWorkers ?? 0} hint="Approved" tone="emerald" />
            <KpiCard
              isDark={isDark}
              label="Waiting approval"
              value={summary.pending ?? 0}
              hint={summary.pending > 0 ? "Pending" : "Clear"}
              tone={summary.pending > 0 ? "amber" : "slate"}
            />
            <KpiCard isDark={isDark} label="Registrations approved" value={summary.approved ?? 0} hint="All time" tone="slate" />
          </div>

          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-black flex items-center gap-1.5">
              <ClipboardList className="w-4 h-4" /> Project workforce plan
            </h2>
            <button
              onClick={() => {
                setModalError("");
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 text-white text-xs font-bold hover:bg-blue-700"
            >
              <Plus className="w-3.5 h-3.5" /> Register worker
            </button>
          </div>

          <div className={`rounded-2xl border overflow-hidden ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"}`}>
            {planning.length === 0 ? (
              <div className="p-8 text-center">
                <ClipboardList className="w-6 h-6 mx-auto text-slate-400" />
                <p className="text-sm font-bold mt-2">No plan from the Project Manager</p>
                <p className="text-xs font-semibold text-slate-500 mt-1">You can still register a worker using their trade.</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
                {planning.map((line) => (
                  <div key={line.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-black">{tradeLabel(line.trade)}</p>
                      <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        {line.registeredWorkers} approved of {line.plannedWorkers} planned
                      </p>
                      {line.notes && <p className="text-[11px] text-slate-400 mt-0.5">{line.notes}</p>}
                    </div>
                    <span
                      className={`px-2 py-1 rounded-full text-[10px] font-black ${
                        line.gap > 0
                          ? "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
                          : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                      }`}
                    >
                      {line.gap > 0 ? `${line.gap} needed` : "Covered"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <h2 className="text-sm font-black flex items-center gap-1.5">
              <Users className="w-4 h-4" /> My registrations
            </h2>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
              Approval and rejection decisions from the Project Manager.
            </p>
          </div>

          {registrations.length === 0 ? (
            <div className={`rounded-2xl border p-8 text-center ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"}`}>
              <Users className="w-6 h-6 mx-auto text-slate-400" />
              <p className="text-sm font-bold mt-2">No registrations yet</p>
              <p className="text-xs font-semibold text-slate-500 mt-1">Register a worker to start the approval flow.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {registrations.map((registration) => (
                <div
                  key={registration.id}
                  className={`rounded-2xl border p-4 ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"}`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-black">{registration.fullName}</p>
                        <StatusBadge status={registration.status} />
                      </div>
                      <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                        {tradeLabel(registration.trade)} · {registration.registrationNumber} · {formatDate(registration.createdAt)}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 mt-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1"><Phone className="w-3 h-3" /> {registration.phone}</span>
                        <span>{registration.dailyRate ? `${registration.dailyRate} ETB / day` : "Rate not set"}</span>
                        {registration.employeeCode && <span className="font-mono">{registration.employeeCode}</span>}
                      </div>
                      {registration.notes && <p className="text-[11px] text-slate-400 mt-1">{registration.notes}</p>}
                      {registration.reviewNotes && (
                        <p className={`text-[11px] font-semibold mt-1 ${registration.status === "REJECTED" ? "text-rose-500" : "text-emerald-600 dark:text-emerald-400"}`}>
                          PM: {registration.reviewNotes}
                        </p>
                      )}
                    </div>
                    {registration.reviewedAt && (
                      <p className="text-[10px] font-semibold text-slate-400">
                        Reviewed {formatDate(registration.reviewedAt)}
                        {registration.reviewedByName ? ` · ${registration.reviewedByName}` : ""}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {modalOpen && project && (
        <RegisterModal
          isDark={isDark}
          project={project}
          planning={planning}
          saving={saving}
          error={modalError}
          onClose={() => {
            if (!saving) setModalOpen(false);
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
