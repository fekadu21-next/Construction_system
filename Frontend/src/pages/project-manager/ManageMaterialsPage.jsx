import { useEffect, useState } from "react";
import { AlertTriangle, Boxes, ClipboardList, History, PackageSearch, RefreshCw, ShieldCheck, X } from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { projectManagerService } from "../../services/projectManagerService.js";
import PageLoadingSkeleton from "../../components/common/PageLoadingSkeleton.jsx";
import MaterialPlanningTab from "../../components/project-manager/materials/MaterialPlanningTab.jsx";
import MaterialHistoryTab from "../../components/project-manager/materials/MaterialHistoryTab.jsx";
import MaterialStockTab from "../../components/project-manager/materials/MaterialStockTab.jsx";
import PlanItemModal from "../../components/project-manager/materials/PlanItemModal.jsx";

const TABS = [
  { key: "planning", label: "Planning", icon: ClipboardList },
  { key: "history", label: "History", icon: History },
  { key: "stock", label: "Stock", icon: Boxes },
];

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

function ConfirmRemoveModal({ isDark, line, busy, error, onClose, onConfirm }) {
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm" onClick={busy ? undefined : onClose} />
      <div
        className={`relative w-full max-w-sm rounded-2xl border shadow-2xl p-5 ${
          isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-900"
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="h-9 w-9 rounded-xl bg-rose-500/10 text-rose-500 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" />
            </span>
            <h2 className="text-sm font-black">Remove planned material</h2>
          </div>
          <button onClick={onClose} disabled={busy} className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-3">
          Remove <span className="font-black text-slate-800 dark:text-slate-100">{line?.materialName}</span> from the
          project material plan? Materials already allocated to activities cannot be removed.
        </p>
        {error && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400 mt-2">{error}</p>}
        <div className="flex justify-end gap-2 mt-5">
          <button
            onClick={onClose}
            disabled={busy}
            className="px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Keep
          </button>
          <button
            onClick={onConfirm}
            disabled={busy}
            className="px-4 py-2 rounded-lg text-xs font-bold bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-60"
          >
            {busy ? "Removing…" : "Remove"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function ManageMaterialsPage() {
  const { isDark } = useTheme();

  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [tab, setTab] = useState("planning");
  const [refreshKey, setRefreshKey] = useState(0);

  const [catalogue, setCatalogue] = useState([]);
  const [modal, setModal] = useState(null);
  const [savingPlan, setSavingPlan] = useState(false);
  const [planError, setPlanError] = useState("");
  const [confirmLine, setConfirmLine] = useState(null);
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState("");
  const [toast, setToast] = useState(null);

  const notify = (tone, message) => {
    setToast({ tone, message });
    window.setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    let active = true;
    (async () => {
      const params = selectedProjectId ? { projectId: selectedProjectId } : {};
      const response = await projectManagerService.getMaterialOverview(params);
      if (!active) return;
      if (response.success) {
        setOverview(response.data);
        setError("");
      } else {
        setError(response.error || "Failed to load material data.");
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
  const allocations = overview?.allocations || [];
  const requests = overview?.requests || [];
  const stock = overview?.stock || [];
  const history = overview?.history || [];
  const summary = overview?.summary || {};

  const pendingActivityRequests = requests.filter((request) => request.activityId).length;

  const openAdd = () => {
    setModal({ mode: "add", line: null });
    setPlanError("");
  };

  const openRevise = (line) => {
    setModal({ mode: "revise", line });
    setPlanError("");
  };

  const openLink = async (line) => {
    setModal({ mode: "link", line });
    setPlanError("");
    if (catalogue.length === 0) {
      const response = await projectManagerService.getMaterialCatalogue();
      if (response.success) setCatalogue(response.data || []);
    }
  };

  const savePlan = async (payload) => {
    if (!activeProject) return;
    setSavingPlan(true);
    setPlanError("");

    let response;
    if (modal.mode === "add") {
      response = await projectManagerService.createMaterialPlanItem({ ...payload, projectId: activeProject.id });
    } else {
      response = await projectManagerService.updateMaterialPlanItem(modal.line.id, payload);
    }

    setSavingPlan(false);
    if (response.success) {
      setModal(null);
      notify("success", modal.mode === "add" ? "Planned material added." : "Material plan updated.");
      setRefreshKey((key) => key + 1);
    } else {
      setPlanError(response.error || "Unable to save the plan line.");
    }
  };

  const removeLine = async () => {
    if (!confirmLine) return;
    setRemoving(true);
    setRemoveError("");
    const response = await projectManagerService.deleteMaterialPlanItem(confirmLine.id);
    setRemoving(false);
    if (response.success) {
      setConfirmLine(null);
      notify("success", "Planned material removed.");
      setRefreshKey((key) => key + 1);
    } else {
      setRemoveError(response.error || "Unable to remove this plan line.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-black tracking-tight">Manage Materials</h1>
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
            Plan project materials, track every transaction and view live project stock.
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
        <PageLoadingSkeleton
          isDark={isDark}
          kpiLabels={["Planned items", "Allocated to activities", "Pending requests", "Materials in stock"]}
          showTabs
          message="Loading materials..."
        />
      ) : error ? (
        <div className={`rounded-2xl border p-8 text-center ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"}`}>
          <PackageSearch className="w-6 h-6 mx-auto text-slate-400" />
          <p className="text-sm font-bold mt-2">Unable to load materials</p>
          <p className="text-xs font-semibold text-slate-500 mt-1">{error}</p>
          <button onClick={() => setRefreshKey((key) => key + 1)} className="mt-3 text-xs font-bold text-blue-600">
            Try again
          </button>
        </div>
      ) : !activeProject ? (
        <div className={`rounded-2xl border p-8 text-center ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"}`}>
          <PackageSearch className="w-6 h-6 mx-auto text-slate-400" />
          <p className="text-sm font-bold mt-2">No assigned project</p>
          <p className="text-xs font-semibold text-slate-500 mt-1">You need an active project to manage materials.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <KpiCard isDark={isDark} label="Plan lines" value={summary.planLines ?? 0} hint="Planned" tone="blue" />
            <KpiCard isDark={isDark} label="Activity allocations" value={summary.activityAllocations ?? 0} hint="Committed" tone="emerald" />
            <KpiCard
              isDark={isDark}
              label="Pending requests"
              value={pendingActivityRequests}
              hint={pendingActivityRequests > 0 ? "Review in activities" : "None"}
              tone={pendingActivityRequests > 0 ? "amber" : "slate"}
            />
            <KpiCard isDark={isDark} label="Stock lines" value={summary.stockLines ?? 0} hint="Read-only" tone="slate" />
          </div>

          {(summary.unlinkedLines || 0) > 0 && (
            <div className={`rounded-xl border px-4 py-2.5 flex items-center gap-2 ${isDark ? "bg-amber-950/20 border-amber-900/60" : "bg-amber-50 border-amber-200"}`}>
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <p className="text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                {summary.unlinkedLines} legacy plan line{summary.unlinkedLines > 1 ? "s" : ""} are not linked to the
                material catalogue. Link them before allocating to activities.
              </p>
            </div>
          )}

          <div className={`rounded-xl border px-4 py-2.5 flex items-center gap-2 ${isDark ? "bg-slate-900/60 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
            <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0" />
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              The Project Manager plans and approves materials. Procurement orders, the Site Engineer confirms receipts,
              and the system calculates stock.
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
                </button>
              );
            })}
          </div>

          {tab === "planning" && (
            <MaterialPlanningTab
              isDark={isDark}
              planning={planning}
              allocations={allocations}
              requests={requests}
              onAdd={openAdd}
              onRevise={openRevise}
              onLink={openLink}
              onArchive={(line) => {
                setRemoveError("");
                setConfirmLine(line);
              }}
            />
          )}
          {tab === "history" && <MaterialHistoryTab isDark={isDark} history={history} />}
          {tab === "stock" && <MaterialStockTab isDark={isDark} stock={stock} />}
        </>
      )}

      {modal && (
        <PlanItemModal
          key={`${modal.mode}-${modal.line?.id || "new"}`}
          isDark={isDark}
          mode={modal.mode}
          line={modal.line}
          catalogue={modal.mode === "link" ? catalogue : []}
          saving={savingPlan}
          error={planError}
          onClose={() => {
            if (!savingPlan) setModal(null);
          }}
          onSave={savePlan}
        />
      )}

      {confirmLine && (
        <ConfirmRemoveModal
          isDark={isDark}
          line={confirmLine}
          busy={removing}
          error={removeError}
          onClose={() => {
            if (!removing) setConfirmLine(null);
          }}
          onConfirm={removeLine}
        />
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 z-[80]">
          <div
            className={`px-4 py-3 rounded-xl shadow-lg text-xs font-bold text-white ${
              toast.tone === "error" ? "bg-rose-600" : "bg-emerald-600"
            }`}
          >
            {toast.message}
          </div>
        </div>
      )}
    </div>
  );
}
