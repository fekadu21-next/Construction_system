import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  History,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Trash2,
  UserCheck,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { projectManagerService } from "../../services/projectManagerService.js";
import PageLoadingSkeleton from "../../components/common/PageLoadingSkeleton.jsx";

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

const TABS = [
  { key: "planning", label: "Planning", icon: ClipboardList },
  { key: "approvals", label: "Approvals", icon: UserCheck },
  { key: "history", label: "History", icon: History },
];

const tradeLabel = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());

const formatDate = (value) => {
  if (!value) return "â€”";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "â€”" : date.toLocaleDateString();
};

function KpiCard({ isDark, label, value, hint, tone = "slate" }) {
  const tones = {
    slate: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
    blue: "bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300",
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

function PlanModal({ isDark, mode, line, onClose, onSave, saving, error }) {
  const [form, setForm] = useState({
    trade: line?.trade || TRADE_OPTIONS[0],
    plannedWorkers: line?.plannedWorkers ?? 1,
    notes: line?.notes || "",
  });

  const submit = (event) => {
    event.preventDefault();
    onSave(form);
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm" onClick={saving ? undefined : onClose} />
      <form
        onSubmit={submit}
        className={`relative w-full max-w-md rounded-2xl border shadow-2xl p-5 ${
          isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-900"
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-black">{mode === "add" ? "Add workforce plan" : "Revise workforce plan"}</h2>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
              Set the headcount this project needs per trade.
            </p>
          </div>
          <button type="button" onClick={onClose} disabled={saving} className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 mt-4">
          <label className="block col-span-2">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Trade</span>
            <input
              list="pm-workforce-trades"
              value={form.trade}
              onChange={(event) => setForm((current) => ({ ...current, trade: event.target.value }))}
              className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-teal-500/30 ${
                isDark ? "bg-[#091426] border-slate-700" : "bg-white border-slate-300"
              }`}
              placeholder="MASON"
              required
            />
            <datalist id="pm-workforce-trades">
              {TRADE_OPTIONS.map((trade) => (
                <option key={trade} value={trade} />
              ))}
            </datalist>
          </label>

          <label className="block">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Planned workers</span>
            <input
              type="number"
              min="0"
              max="10000"
              value={form.plannedWorkers}
              onChange={(event) => setForm((current) => ({ ...current, plannedWorkers: event.target.value }))}
              className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-teal-500/30 ${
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
              className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs font-semibold outline-none focus:ring-2 focus:ring-teal-500/30 ${
                isDark ? "bg-[#091426] border-slate-700" : "bg-white border-slate-300"
              }`}
              placeholder="Shift coverage, experience level or timing."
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
            className="px-4 py-2 rounded-lg text-xs font-bold bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-60"
          >
            {saving ? "Savingâ€¦" : mode === "add" ? "Add plan" : "Save changes"}
          </button>
        </div>
      </form>
    </div>
  );
}

function DecisionModal({ isDark, registration, onClose, onDecide, busy, error }) {
  const [decision, setDecision] = useState("APPROVED");
  const [notes, setNotes] = useState("");

  const submit = (event) => {
    event.preventDefault();
    onDecide({ decision, reviewNotes: notes });
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm" onClick={busy ? undefined : onClose} />
      <form
        onSubmit={submit}
        className={`relative w-full max-w-md rounded-2xl border shadow-2xl p-5 ${
          isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-900"
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-black">Review workforce registration</h2>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
              {registration.fullName} Â· {tradeLabel(registration.trade)}
            </p>
          </div>
          <button type="button" onClick={onClose} disabled={busy} className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className={`rounded-xl border px-3 py-2.5 mt-4 text-[11px] font-semibold ${isDark ? "bg-slate-900/60 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
          <p><span className="text-slate-400">Registration:</span> {registration.registrationNumber}</p>
          <p><span className="text-slate-400">Phone:</span> {registration.phone || "â€”"}</p>
          <p><span className="text-slate-400">Daily rate:</span> {registration.dailyRate ? `${registration.dailyRate} ETB` : "Not set"}</p>
          {registration.notes && <p className="mt-1 text-slate-500 dark:text-slate-400">{registration.notes}</p>}
        </div>

        <div className="flex items-center gap-2 mt-4">
          {[
            { value: "APPROVED", label: "Approve & register employee", icon: CheckCircle2 },
            { value: "REJECTED", label: "Reject", icon: XCircle },
          ].map((option) => {
            const Icon = option.icon;
            const active = decision === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setDecision(option.value)}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-[11px] font-bold border ${
                  active
                    ? option.value === "APPROVED"
                      ? "bg-emerald-600 border-emerald-600 text-white"
                      : "bg-rose-600 border-rose-600 text-white"
                    : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {option.label}
              </button>
            );
          })}
        </div>

        <label className="block mt-3">
          <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">
            Review notes {decision === "REJECTED" ? "(required)" : "(optional)"}
          </span>
          <textarea
            rows={3}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs font-semibold outline-none focus:ring-2 focus:ring-teal-500/30 ${
              isDark ? "bg-[#091426] border-slate-700" : "bg-white border-slate-300"
            }`}
            placeholder={decision === "REJECTED" ? "Explain what the Site Engineer should fix." : "Optional note for the Site Engineer."}
          />
        </label>

        {error && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400 mt-3">{error}</p>}

        <div className="flex justify-end gap-2 mt-5">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy || (decision === "REJECTED" && notes.trim().length < 3)}
            className={`px-4 py-2 rounded-lg text-xs font-bold text-white disabled:opacity-60 ${
              decision === "APPROVED" ? "bg-emerald-600 hover:bg-emerald-700" : "bg-rose-600 hover:bg-rose-700"
            }`}
          >
            {busy ? "Savingâ€¦" : decision === "APPROVED" ? "Approve" : "Reject"}
          </button>
        </div>
      </form>
    </div>
  );
}

function StatusBadge({ status }) {
  const styles = {
    PENDING: "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
    APPROVED: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
    REJECTED: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300",
  };
  return (
    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${styles[status] || styles.PENDING}`}>
      {status}
    </span>
  );
}

export default function WorkforceOverviewPage() {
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
  const [decisionModal, setDecisionModal] = useState(null);
  const [deciding, setDeciding] = useState(false);
  const [decisionError, setDecisionError] = useState("");
  const [toast, setToast] = useState(null);

  const notify = (tone, message) => {
    setToast({ tone, message });
    window.setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    let active = true;
    (async () => {
      const params = selectedProjectId ? { projectId: selectedProjectId } : {};
      const response = await projectManagerService.getWorkforceOverview(params);
      if (!active) return;
      if (response.success) {
        setOverview(response.data);
        setError("");
      } else {
        setError(response.error || "Failed to load workforce data.");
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
  const registrations = overview?.registrations || [];
  const employees = overview?.employees || [];
  const summary = overview?.summary || {};
  const pendingRegistrations = registrations.filter((item) => item.status === "PENDING");
  const reviewedRegistrations = registrations.filter((item) => item.status !== "PENDING");

  const tradesInUse = Array.from(new Set(planning.map((line) => line.trade)));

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
        ? await projectManagerService.createWorkforcePlanItem({ ...payload, projectId: activeProject.id })
        : await projectManagerService.updateWorkforcePlanItem(planModal.line.id, payload);

    setSavingPlan(false);
    if (response.success) {
      setPlanModal(null);
      notify("success", planModal.mode === "add" ? "Workforce plan line added." : "Workforce plan updated.");
      setRefreshKey((key) => key + 1);
    } else {
      setPlanError(response.error || "Unable to save the plan line.");
    }
  };

  const removeLine = async (line) => {
    const confirmed = window.confirm(`Remove the ${tradeLabel(line.trade)} plan line?`);
    if (!confirmed) return;
    const response = await projectManagerService.deleteWorkforcePlanItem(line.id);
    if (response.success) {
      notify("success", "Workforce plan line removed.");
      setRefreshKey((key) => key + 1);
    } else {
      notify("error", response.error || "Unable to remove the plan line.");
    }
  };

  const decide = async ({ decision, reviewNotes }) => {
    if (!decisionModal) return;
    setDeciding(true);
    setDecisionError("");
    const response = await projectManagerService.decideWorkforceRegistration(decisionModal.id, {
      decision,
      reviewNotes,
    });
    setDeciding(false);
    if (response.success) {
      setDecisionModal(null);
      notify("success", decision === "APPROVED" ? "Worker approved and registered as an employee." : "Registration rejected.");
      setRefreshKey((key) => key + 1);
    } else {
      setDecisionError(response.error || "Unable to review the registration.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-black tracking-tight">Manage Workforce</h1>
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
            Plan trades, review Site Engineer registrations and track the approved workforce.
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
              className={`rounded-lg border px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-teal-500/30 ${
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
        <PageLoadingSkeleton
          isDark={isDark}
          kpiLabels={["Planned headcount", "Active workers", "Pending approvals", "Approved registrations"]}
          showTabs
          message="Loading workforce..."
        />
      ) : error ? (
        <div className={`rounded-2xl border p-8 text-center ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"}`}>
          <AlertTriangle className="w-6 h-6 mx-auto text-amber-500" />
          <p className="text-sm font-bold mt-2">Unable to load workforce</p>
          <p className="text-xs font-semibold text-slate-500 mt-1">{error}</p>
          <button onClick={() => setRefreshKey((key) => key + 1)} className="mt-3 text-xs font-bold text-teal-600">
            Try again
          </button>
        </div>
      ) : !activeProject ? (
        <div className={`rounded-2xl border p-8 text-center ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"}`}>
          <Users className="w-6 h-6 mx-auto text-slate-400" />
          <p className="text-sm font-bold mt-2">No assigned project</p>
          <p className="text-xs font-semibold text-slate-500 mt-1">You need an active project to manage workforce.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <KpiCard isDark={isDark} label="Planned headcount" value={summary.plannedHeadcount ?? 0} hint="Trades" tone="blue" />
            <KpiCard isDark={isDark} label="Active workers" value={summary.activeWorkers ?? 0} hint="Approved" tone="emerald" />
            <KpiCard
              isDark={isDark}
              label="Pending approval"
              value={summary.pendingRegistrations ?? 0}
              hint={pendingRegistrations.length > 0 ? "Needs review" : "Clear"}
              tone={pendingRegistrations.length > 0 ? "amber" : "slate"}
            />
            <KpiCard isDark={isDark} label="Registrations approved" value={summary.approvedRegistrations ?? 0} hint="History" tone="slate" />
          </div>

          <div className={`rounded-xl border px-4 py-2.5 flex items-center gap-2 ${isDark ? "bg-slate-900/60 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
            <UserCheck className="w-4 h-4 text-slate-400 shrink-0" />
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Site Engineers register workers. Approving a registration creates the employee record used by HR.
              {tradesInUse.length > 0 ? ` Planning ${tradesInUse.length} trade${tradesInUse.length > 1 ? "s" : ""}.` : ""}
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
                      ? "border-teal-600 text-teal-700 dark:text-teal-300"
                      : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                  {item.key === "approvals" && pendingRegistrations.length > 0 && (
                    <span className="ml-1 px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700 text-[9px] font-black">
                      {pendingRegistrations.length}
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
                  <h2 className="text-sm font-black">Trade plan</h2>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Compare planned headcount with approved workers.
                  </p>
                </div>
                <button
                  onClick={openAdd}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-teal-600 text-white text-xs font-bold hover:bg-teal-700"
                >
                  <Plus className="w-3.5 h-3.5" /> Add trade
                </button>
              </div>

              {planning.length === 0 ? (
                <div className="p-8 text-center">
                  <ClipboardList className="w-6 h-6 mx-auto text-slate-400" />
                  <p className="text-sm font-bold mt-2">No workforce plan yet</p>
                  <p className="text-xs font-semibold text-slate-500 mt-1">Add trades and headcount so the Site Engineer knows what to register.</p>
                </div>
              ) : (
                <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
                  {planning.map((line) => (
                    <div key={line.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-black">{tradeLabel(line.trade)}</p>
                        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          {line.assignedWorkers} approved Â· {line.gap > 0 ? `${line.gap} open` : line.gap < 0 ? `${Math.abs(line.gap)} over plan` : "fully covered"}
                        </p>
                        {line.notes && <p className="text-[11px] text-slate-400 mt-0.5">{line.notes}</p>}
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <p className="text-[10px] font-black uppercase tracking-wide text-slate-400">Planned</p>
                          <p className="text-lg font-black tabular-nums">{line.plannedWorkers}</p>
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
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => openEdit(line)}
                          className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                          title="Edit plan line"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => removeLine(line)}
                          className="p-2 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                          title="Remove plan line"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === "approvals" && (
            <div className="space-y-3">
              {pendingRegistrations.length === 0 ? (
                <div className={`rounded-2xl border p-8 text-center ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"}`}>
                  <CheckCircle2 className="w-6 h-6 mx-auto text-emerald-500" />
                  <p className="text-sm font-bold mt-2">No pending registrations</p>
                  <p className="text-xs font-semibold text-slate-500 mt-1">New Site Engineer registrations will appear here.</p>
                </div>
              ) : (
                pendingRegistrations.map((registration) => (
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
                          {tradeLabel(registration.trade)} Â· {registration.registrationNumber}
                        </p>
                        <div className="flex flex-wrap items-center gap-3 mt-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          <span className="inline-flex items-center gap-1"><Phone className="w-3 h-3" /> {registration.phone || "No phone"}</span>
                          <span>{registration.dailyRate ? `${registration.dailyRate} ETB / day` : "Rate not set"}</span>
                          <span>Submitted by {registration.requestedByName}</span>
                        </div>
                        {registration.notes && <p className="text-[11px] text-slate-400 mt-1">{registration.notes}</p>}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            setDecisionError("");
                            setDecisionModal(registration);
                          }}
                          className="px-3 py-2 rounded-lg bg-teal-600 text-white text-xs font-bold hover:bg-teal-700"
                        >
                          Review
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === "history" && (
            <div className="space-y-4">
              <div className={`rounded-2xl border overflow-hidden ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"}`}>
                <div className="px-4 py-3 border-b border-slate-200/70 dark:border-slate-800">
                  <h2 className="text-sm font-black">Registration history</h2>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Reviewed worker registrations for this project.
                  </p>
                </div>
                {reviewedRegistrations.length === 0 ? (
                  <div className="p-8 text-center">
                    <History className="w-6 h-6 mx-auto text-slate-400" />
                    <p className="text-sm font-bold mt-2">No reviewed registrations</p>
                    <p className="text-xs font-semibold text-slate-500 mt-1">Approved and rejected registrations will appear here.</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-900/60 text-[10px] uppercase tracking-wide text-slate-400">
                        <tr>
                          <th className="px-4 py-2.5 font-black">Worker</th>
                          <th className="px-4 py-2.5 font-black">Trade</th>
                          <th className="px-4 py-2.5 font-black">Status</th>
                          <th className="px-4 py-2.5 font-black">Employee</th>
                          <th className="px-4 py-2.5 font-black">Reviewed</th>
                          <th className="px-4 py-2.5 font-black">Notes</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                        {reviewedRegistrations.map((registration) => (
                          <tr key={registration.id}>
                            <td className="px-4 py-3">
                              <p className="font-bold">{registration.fullName}</p>
                              <p className="text-[10px] font-semibold text-slate-400">{registration.registrationNumber}</p>
                            </td>
                            <td className="px-4 py-3 font-semibold">{tradeLabel(registration.trade)}</td>
                            <td className="px-4 py-3"><StatusBadge status={registration.status} /></td>
                            <td className="px-4 py-3 font-mono text-[11px]">{registration.employeeCode || "â€”"}</td>
                            <td className="px-4 py-3 text-slate-500 dark:text-slate-400">
                              {formatDate(registration.reviewedAt)}
                              {registration.reviewedByName ? ` Â· ${registration.reviewedByName}` : ""}
                            </td>
                            <td className="px-4 py-3 text-slate-500 dark:text-slate-400">{registration.reviewNotes || "â€”"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className={`rounded-2xl border overflow-hidden ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"}`}>
                <div className="px-4 py-3 border-b border-slate-200/70 dark:border-slate-800">
                  <h2 className="text-sm font-black">Approved project workers</h2>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    These employee records are available to HR.
                  </p>
                </div>
                {employees.length === 0 ? (
                  <div className="p-8 text-center">
                    <Users className="w-6 h-6 mx-auto text-slate-400" />
                    <p className="text-sm font-bold mt-2">No approved workers yet</p>
                    <p className="text-xs font-semibold text-slate-500 mt-1">Approve a registration to add the first worker.</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-900/60 text-[10px] uppercase tracking-wide text-slate-400">
                        <tr>
                          <th className="px-4 py-2.5 font-black">Employee</th>
                          <th className="px-4 py-2.5 font-black">Trade</th>
                          <th className="px-4 py-2.5 font-black">Phone</th>
                          <th className="px-4 py-2.5 font-black">Daily rate</th>
                          <th className="px-4 py-2.5 font-black">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                        {employees.map((employee) => (
                          <tr key={employee.id}>
                            <td className="px-4 py-3">
                              <p className="font-bold">{employee.fullName}</p>
                              <p className="text-[10px] font-mono text-slate-400">{employee.employeeCode}</p>
                            </td>
                            <td className="px-4 py-3 font-semibold">{tradeLabel(employee.trade)}</td>
                            <td className="px-4 py-3 text-slate-500 dark:text-slate-400">{employee.phone}</td>
                            <td className="px-4 py-3 font-semibold">{employee.dailyRate ? `${employee.dailyRate} ${employee.currency}` : "â€”"}</td>
                            <td className="px-4 py-3">
                              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 text-[10px] font-black">
                                {employee.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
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

      {decisionModal && (
        <DecisionModal
          key={decisionModal.id}
          isDark={isDark}
          registration={decisionModal}
          busy={deciding}
          error={decisionError}
          onClose={() => {
            if (!deciding) setDecisionModal(null);
          }}
          onDecide={decide}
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
