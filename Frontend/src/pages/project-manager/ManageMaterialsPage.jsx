import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  Boxes,
  ClipboardCheck,
  ClipboardList,
  History,
  Loader2,
  PackageSearch,
  RefreshCw,
  ShieldCheck,
  X,
} from "lucide-react";
import { KpiCard, KpiGrid } from "../../components/WorkspaceKpiCard.jsx";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { projectManagerService } from "../../services/projectManagerService.js";
import MaterialPlanningTab from "../../components/project-manager/materials/MaterialPlanningTab.jsx";
import MaterialStockTab from "../../components/project-manager/materials/MaterialStockTab.jsx";
import MaterialRequestsTab from "../../components/project-manager/materials/MaterialRequestsTab.jsx";
import MaterialAllocateTab from "../../components/project-manager/materials/MaterialAllocateTab.jsx";
import PlanItemModal from "../../components/project-manager/materials/PlanItemModal.jsx";

const TABS = [
  { key: "planning", label: "Material Plan", icon: ClipboardList },
  { key: "allocate", label: "Allocations", icon: Boxes },
  { key: "requests", label: "Requests", icon: PackageSearch },
  { key: "stock", label: "Stock & Usage", icon: History },
];

const inputClass = (isDark) =>
  `w-full rounded-lg border px-3 py-2 text-sm font-semibold outline-none focus:ring-2 focus:ring-teal-500/30 ${
    isDark ? "bg-[#0b172d] border-slate-700 text-slate-100 placeholder:text-slate-500" : "bg-white border-slate-300 text-slate-900 placeholder:text-slate-400"
  }`;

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
            {busy ? "RemovingÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦" : "Remove"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function ManageMaterialsPage() {
  const { isDark } = useTheme();
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get("tab");

  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const initialProject = searchParams.get("projectId") || "ALL";
  const initialActivity = searchParams.get("activityId") || "ALL";
  const [selectedProjectId, setSelectedProjectId] = useState(initialProject);
  const [selectedActivityId, setSelectedActivityId] = useState(initialActivity);
  const [tab, setTab] = useState(TABS.some((item) => item.key === initialTab) ? initialTab : "planning");
  const [refreshKey, setRefreshKey] = useState(0);

  const [catalogue, setCatalogue] = useState([]);
  const [requestsState, setRequestsState] = useState([]);
  const [activities, setActivities] = useState([]);
  const [allocateModal, setAllocateModal] = useState(false);
  const [allocateSaving, setAllocateSaving] = useState(false);
  const [allocateError, setAllocateError] = useState("");
  const [allocateProjectId, setAllocateProjectId] = useState("");
  const [allocateActivityId, setAllocateActivityId] = useState("");
  const [allocateActivities, setAllocateActivities] = useState([]);
  const [allocatePlanOptions, setAllocatePlanOptions] = useState([]);
  const [allocateMaterialId, setAllocateMaterialId] = useState("");
  const [allocateQuantity, setAllocateQuantity] = useState("");
  const [requestsLoading, setRequestsLoading] = useState(false);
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

  const isAllProjects = selectedProjectId === "ALL";
  const isAllActivities = selectedActivityId === "ALL";

  useEffect(() => {
    let active = true;
    (async () => {
      const params = {};
      if (!isAllProjects) params.projectId = selectedProjectId;
      if (!isAllActivities) params.activityId = selectedActivityId;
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
  }, [selectedProjectId, selectedActivityId, isAllProjects, isAllActivities, refreshKey]);

  useEffect(() => {
    let active = true;
    (async () => {
      setRequestsLoading(true);
      const filters = {};
      if (!isAllActivities) filters.activityId = selectedActivityId;
      const response = await projectManagerService.getMaterialRequests(
        isAllProjects ? "" : selectedProjectId,
        filters
      );
      if (!active) return;
      if (response.success) setRequestsState(response.data || []);
      else setRequestsState([]);
      setRequestsLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [selectedProjectId, selectedActivityId, isAllProjects, isAllActivities, refreshKey]);

  useEffect(() => {
    let active = true;
    (async () => {
      const params = isAllProjects ? {} : { projectId: selectedProjectId };
      const activityResponse = await projectManagerService.getScheduleActivities(params);
      if (!active) return;
      const activityList = activityResponse.success
        ? activityResponse.data?.activities || activityResponse.data || []
        : [];
      setActivities(Array.isArray(activityList) ? activityList : []);
    })();
    return () => { active = false; };
  }, [selectedProjectId, isAllProjects, refreshKey]);

  const activeProject = overview?.project || null;
  const planning = overview?.planning || [];
  const allocations = overview?.allocations || [];
  const requests = requestsState || [];
  const stock = overview?.stock || [];
  const history = overview?.history || [];
  const summary = overview?.summary || {};
  const availableMaterials = stock.filter((row) => Number(row.available || 0) > 0).length;
  const projectList = overview?.projects || [];

  const loadAllocateContext = async (projectId, preferredActivityId = "") => {
    if (!projectId) return;
    setAllocateError("");
    const [activityResponse, planResponse] = await Promise.all([
      projectManagerService.getScheduleActivities({ projectId }),
      projectManagerService.getMaterialPlanOptions(projectId),
    ]);
    const activityList = activityResponse.success
      ? activityResponse.data?.activities || activityResponse.data || []
      : [];
    const planList = planResponse.success ? planResponse.data || [] : [];
    setAllocateActivities(Array.isArray(activityList) ? activityList : []);
    setAllocatePlanOptions(planList);
    setAllocateActivityId((current) => {
      const candidate = preferredActivityId || current;
      if (candidate && activityList.some((item) => item.id === candidate)) return candidate;
      return activityList[0]?.id || "";
    });
    setAllocateMaterialId("");
    return activityList;
  };

  const openAllocateModal = async () => {
    const projectId = !isAllProjects
      ? selectedProjectId
      : overview?.allocations?.[0]?.projectId || projectList[0]?.id || "";
    setAllocateProjectId(projectId);
    setAllocateQuantity("");
    setAllocateMaterialId("");
    setAllocateModal(true);
    if (!projectId) return;
    await loadAllocateContext(projectId, isAllActivities ? "" : selectedActivityId);
  };

  const actionableRequests = requests.filter((request) =>
    ["PENDING", "PARTIALLY_APPROVED", "CHANGES_REQUESTED"].includes(request.status)
  );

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
    const targetProjectId = payload.projectId || (!isAllProjects ? selectedProjectId : activeProject?.id);
    if (modal.mode === "add" && !targetProjectId) {
      setPlanError("Select a project for this planned material.");
      return;
    }
    setSavingPlan(true);
    setPlanError("");

    let response;
    if (modal.mode === "add") {
      response = await projectManagerService.createMaterialPlanItem({ ...payload, projectId: targetProjectId });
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

  const submitAllocate = async (event) => {
    event.preventDefault();
    setAllocateError("");
    if (!allocateProjectId) {
      setAllocateError("Select a project.");
      return;
    }
    if (!allocateActivityId) {
      setAllocateError("Select an activity.");
      return;
    }
    if (!allocateMaterialId) {
      setAllocateError("Select a planned material.");
      return;
    }
    const quantity = Number(allocateQuantity);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      setAllocateError("Enter an allocation quantity greater than zero.");
      return;
    }
    setAllocateSaving(true);
    const response = await projectManagerService.allocateActivityMaterial(allocateActivityId, {
      materialId: allocateMaterialId,
      quantity,
    });
    setAllocateSaving(false);
    if (response.success) {
      setAllocateModal(false);
      setAllocateQuantity("");
      setAllocateMaterialId("");
      setRefreshKey((key) => key + 1);
      notify("success", "Material allocated to activity.");
    } else {
      setAllocateError(response.error || "Unable to allocate material.");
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
        <div className="flex flex-wrap items-center gap-2">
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

          <KpiGrid>
            <KpiCard
              label="Planned Materials"
              value={summary.planLines ?? 0}
              hint="Planned lines"
              icon={ClipboardList}
              tone="blue"
            />
            <KpiCard
              label="Allocated Materials"
              value={summary.activityAllocations ?? 0}
              hint="Activity commitments"
              icon={Boxes}
              tone="emerald"
            />
            <KpiCard
              label="Pending Requests"
              value={actionableRequests.length}
              hint={actionableRequests.length > 0 ? "Awaiting review" : "None"}
              icon={ClipboardCheck}
              tone={actionableRequests.length > 0 ? "amber" : "slate"}
            />
            <KpiCard
              label="Available Materials"
              value={availableMaterials}
              hint="Materials with stock available"
              icon={PackageSearch}
              tone="emerald"
            />
          </KpiGrid>

          {projectList.length > 0 && (
            <div
              className={`rounded-2xl border p-3.5 flex flex-wrap items-center gap-3 ${
                isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Project</span>
                <select
                  value={selectedProjectId}
                  onChange={(event) => {
                    setLoading(true);
                    setRefreshing(true);
                    setSelectedProjectId(event.target.value);
                    setSelectedActivityId("ALL");
                    setTab("planning");
                  }}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-bold outline-none focus:ring-2 focus:ring-teal-500/30 ${
                    isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-slate-50 border-slate-200 text-slate-800"
                  }`}
                  aria-label="Project filter"
                >
                  <option value="ALL">All projects</option>
                  {projectList.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.projectName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Activity</span>
                <select
                  value={selectedActivityId}
                  onChange={(event) => {
                    setRefreshing(true);
                    setSelectedActivityId(event.target.value);
                  }}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-bold outline-none focus:ring-2 focus:ring-teal-500/30 ${
                    isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-slate-50 border-slate-200 text-slate-800"
                  }`}
                  aria-label="Activity filter"
                >
                  <option value="ALL">All activities</option>
                  {activities.map((activity) => (
                    <option key={activity.id} value={activity.id}>
                      {activity.title || activity.name || activity.id}
                      {isAllProjects && activity.project?.projectName
                        ? ` · ${activity.project.projectName}`
                        : ""}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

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
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>

          {loading ? (
            <div className={`rounded-2xl border p-12 flex flex-col items-center justify-center text-slate-500 ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}>
              <Loader2 className="w-6 h-6 animate-spin text-teal-600 mb-2" />
              <span className="text-xs font-semibold">Loading materials...</span>
            </div>
          ) : error ? (
            <div className={`rounded-2xl border p-8 text-center ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"}`}>
              <PackageSearch className="w-6 h-6 mx-auto text-slate-400" />
              <p className="text-sm font-bold mt-2">Unable to load materials</p>
              <p className="text-xs font-semibold text-slate-500 mt-1">{error}</p>
              <button onClick={() => setRefreshKey((key) => key + 1)} className="mt-3 text-xs font-bold text-teal-600">
                Try again
              </button>
            </div>
          ) : projectList.length === 0 ? (
            <div className={`rounded-2xl border p-8 text-center ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"}`}>
              <PackageSearch className="w-6 h-6 mx-auto text-slate-400" />
              <p className="text-sm font-bold mt-2">No assigned project</p>
              <p className="text-xs font-semibold text-slate-500 mt-1">You need an active project to manage materials.</p>
            </div>
          ) : (
            <>
              {tab === "planning" && (
            <MaterialPlanningTab
              isDark={isDark}
              planning={planning}
              allocations={allocations}
              currency={summary.currency || activeProject?.currency || projectList[0]?.currency || "ETB"}
              onAdd={openAdd}
              onRevise={openRevise}
              onLink={openLink}
              onAllocate={openAllocateModal}
              onArchive={(line) => {
                setRemoveError("");
                setConfirmLine(line);
              }}
            />
          )}

          {tab === "requests" && (
            <MaterialRequestsTab
              isDark={isDark}
              projectId={isAllProjects ? "ALL" : selectedProjectId}
              activityId={isAllActivities ? "ALL" : selectedActivityId}
              requests={requests}
              loading={requestsLoading}
              onRefresh={() => setRefreshKey((key) => key + 1)}
              onChanged={() => setRefreshKey((key) => key + 1)}
            />
          )}

          {tab === "allocate" && (
            <MaterialAllocateTab
              isDark={isDark}
              allocations={allocations}
              activities={activities}
              planning={planning}
              history={history}
              onAllocate={async (activityId, payload) => {
                const res = await projectManagerService.allocateActivityMaterial(activityId, payload);
                if (res.success) {
                  notify("success", "Material allocated to activity.");
                  setRefreshKey((key) => key + 1);
                }
                return res;
              }}
              onUpdateAllocation={async (allocationId, payload) => {
                const res = await projectManagerService.updateActivityMaterialAllocation(allocationId, payload);
                if (res.success) {
                  notify("success", "Allocation updated.");
                  setRefreshKey((key) => key + 1);
                }
                return res;
              }}
              onReleaseAllocation={async (allocationId) => {
                const res = await projectManagerService.removeActivityMaterialAllocation(allocationId);
                if (res.success) {
                  notify("success", "Unused allocation released.");
                  setRefreshKey((key) => key + 1);
                }
                return res;
              }}
            />
          )}

          {tab === "stock" && (
            <MaterialStockTab
              isDark={isDark}
              stock={stock}
              history={history}
              planning={planning}
              allocations={allocations}
              activities={activities}
              summary={summary}
              currency={summary.currency || activeProject?.currency || projectList[0]?.currency || "ETB"}
            />
          )}
            </>
          )}
      {modal && (
        <PlanItemModal
          key={`${modal.mode}-${modal.line?.id || "new"}`}
          isDark={isDark}
          mode={modal.mode}
          line={modal.line}
          projects={projectList}
          defaultProjectId={!isAllProjects ? selectedProjectId : modal.line?.projectId || ""}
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

{allocateModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm" onClick={allocateSaving ? undefined : () => setAllocateModal(false)} />
          <form onSubmit={submitAllocate} className={`relative w-full max-w-lg rounded-2xl border shadow-2xl overflow-hidden ${isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-900"}`}>
            <header className={`px-5 py-4 border-b flex items-center justify-between ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <h2 className="text-sm font-black tracking-tight">Allocate material to activity</h2>
              <button type="button" onClick={() => !allocateSaving && setAllocateModal(false)} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Close">
                <X className="w-4 h-4" />
              </button>
            </header>
            <div className="p-5 space-y-4">
              <label className="block">
                <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Activity</span>
                <select value={allocateActivityId} onChange={(event) => setAllocateActivityId(event.target.value)} className={`${inputClass(isDark)} mt-1`} disabled={allocateSaving}>
                  {allocateActivities.map((activity) => (
                    <option key={activity.id} value={activity.id}>{activity.title || activity.activityDescription || activity.id}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Planned material</span>
                <select value={allocateMaterialId} onChange={(event) => setAllocateMaterialId(event.target.value)} className={`${inputClass(isDark)} mt-1`} disabled={allocateSaving}>
                  <option value="">Select a materialÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦</option>
                  {allocatePlanOptions.map((option) => (
                    <option key={option.planItemId || option.materialId} value={option.materialId}>
                      {option.materialName} Ãƒâ€šÃ‚Â· {Number(option.availableToAllocate).toLocaleString()} {option.unit} available
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Quantity</span>
                <input type="number" min="0" step="0.01" value={allocateQuantity} onChange={(event) => setAllocateQuantity(event.target.value)} className={`${inputClass(isDark)} mt-1 tabular-nums`} disabled={allocateSaving} />
              </label>
              {allocateError && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">{allocateError}</p>}
            </div>
            <footer className={`px-5 py-4 border-t flex items-center justify-end gap-2 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <button type="button" onClick={() => !allocateSaving && setAllocateModal(false)} className="px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50">
                Cancel
              </button>
              <button type="submit" disabled={allocateSaving} className="px-4 py-2 rounded-lg text-xs font-bold bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-60">
                {allocateSaving ? "AllocatingÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦" : "Allocate"}
              </button>
            </footer>
          </form>
        </div>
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
