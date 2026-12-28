import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Boxes,
  ClipboardList,
  Clock,
  History,
  Inbox,
  Plus,
  RefreshCw,
  ShieldCheck,
  Truck,
  Wrench,
  X,
  DollarSign,
  Hammer,
  UserCheck,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { projectManagerService } from "../../services/projectManagerService.js";
import PageLoadingSkeleton from "../../components/common/PageLoadingSkeleton.jsx";

const CATEGORY_OPTIONS = [
  { value: "EARTHMOVING", label: "Earthmoving & Excavation" },
  { value: "CONCRETE", label: "Concrete & Pours" },
  { value: "LIFTING", label: "Lifting & Cranes" },
  { value: "HAULAGE_TRANSPORT", label: "Haulage & Dump Trucks" },
  { value: "POWER_ENERGY", label: "Power, Generators & Pumps" },
];

const STATUS_OPTIONS = [
  { value: "AVAILABLE", label: "Available" },
  { value: "ON_SITE", label: "On site" },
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

const OWNERSHIP_OPTIONS = [
  { value: "COMPANY_OWNED", label: "Company owned" },
  { value: "RENTED", label: "Rented" },
];

const TABS = [
  { key: "plan", label: "Plan", icon: ClipboardList },
  { key: "inventory", label: "Inventory", icon: Truck },
  { key: "allocation", label: "Allocation", icon: UserCheck },
  { key: "requests", label: "Requests", icon: Inbox },
  { key: "usage", label: "Usage & Costs", icon: DollarSign },
];

const categoryLabel = (value) =>
  CATEGORY_OPTIONS.find((item) => item.value === value)?.label || value || "Equipment";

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

function InputLabel({ children, isDark }) {
  return (
    <span className={`text-[10px] font-black uppercase tracking-wide text-slate-400 ${isDark ? "dark:text-slate-400" : ""}`}>{children}</span>
  );
}

function FormInput({ value, onChange, isDark, className = "" }) {
  return (
    <input
      value={value}
      onChange={onChange}
      className={`w-full rounded-lg border px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500/30 ${className} ${
        isDark ? "bg-[#091426] border-slate-700 text-slate-100" : "bg-white border-slate-300 text-slate-900"
      }`}
    />
  );
}

function FormSelect({ value, onChange, options, isDark, className = "" }) {
  return (
    <select
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className={`w-full rounded-lg border px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500/30 ${className} ${
        isDark ? "bg-[#091426] border-slate-700 text-slate-100" : "bg-white border-slate-300 text-slate-900"
      }`}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

function ModalBackdrop({ isDark, onClose, saving }) {
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm" onClick={saving ? undefined : onClose} />
      <div className="relative w-full max-w-md" />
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
  const [tab, setTab] = useState("plan");
  const [refreshKey, setRefreshKey] = useState(0);

  const [workspace, setWorkspace] = useState(null);
  const [inventory, setInventory] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [requests, setRequests] = useState([]);
  const [usageLogs, setUsageLogs] = useState([]);
  const [maintenances, setMaintenances] = useState([]);
  const [costs, setCosts] = useState(null);

  const [planModal, setPlanModal] = useState(null);
  const [savingPlan, setSavingPlan] = useState(false);
  const [planError, setPlanError] = useState("");

  const [equipModal, setEquipModal] = useState(null);
  const [savingEquip, setSavingEquip] = useState(false);
  const [equipError, setEquipError] = useState("");

  const [allocModal, setAllocModal] = useState(null);
  const [savingAlloc, setSavingAlloc] = useState(false);
  const [allocError, setAllocError] = useState("");

  const [maintModal, setMaintModal] = useState(null);
  const [savingMaint, setSavingMaint] = useState(false);
  const [maintError, setMaintError] = useState("");

  const [confirmDelete, setConfirmDelete] = useState(null);
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState("");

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
      const response = await projectManagerService.getEquipmentWorkspace(params);
      if (response.success) {
        setWorkspace(response.data);
        return response.data?.project?.id || "";
      }
      setError(response.error || "Failed to load equipment workspace.");
      return "";
    } catch {
      setError("Failed to load equipment workspace.");
      return "";
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const loadInventory = async (pid) => {
    if (!pid) { setInventory([]); return; }
    try {
      const response = await projectManagerService.listEquipmentInventory({ projectId: pid });
      if (response.success) setInventory(response.data || []);
      else setInventory([]);
    } catch {
      setInventory([]);
    }
  };

  const loadAllocations = async (pid) => {
    if (!pid) { setAllocations([]); return; }
    try {
      const response = await projectManagerService.listEquipmentAllocations({ projectId: pid });
      if (response.success) setAllocations(response.data || []);
      else setAllocations([]);
    } catch {
      setAllocations([]);
    }
  };

  const loadRequests = async () => {
    try {
      const response = await projectManagerService.getEquipmentRequestsForReview({});
      if (response.success) setRequests(response.data || []);
      else setRequests([]);
    } catch {
      setRequests([]);
    }
  };

  const loadUsageLogs = async (pid) => {
    if (!pid) { setUsageLogs([]); return; }
    try {
      const response = await projectManagerService.listEquipmentUsageLogs({ projectId: pid });
      if (response.success) setUsageLogs(response.data || []);
      else setUsageLogs([]);
    } catch {
      setUsageLogs([]);
    }
  };

  const loadMaintenances = async (pid) => {
    if (!pid) { setMaintenances([]); return; }
    try {
      const response = await projectManagerService.listEquipmentMaintenances({ projectId: pid });
      if (response.success) setMaintenances(response.data || []);
      else setMaintenances([]);
    } catch {
      setMaintenances([]);
    }
  };

  const loadCosts = async (pid) => {
    if (!pid) { setCosts(null); return; }
    try {
      const response = await projectManagerService.getEquipmentCosts({ projectId: pid });
      if (response.success) setCosts(response.data);
      else setCosts(null);
    } catch {
      setCosts(null);
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      const pid = await loadWorkspace();
      if (!active) return;
      loadInventory(pid);
      loadAllocations(pid);
      loadUsageLogs(pid);
      loadMaintenances(pid);
      loadCosts(pid);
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

  const activeProject = overview?.project || workspace?.project || null;
  const projects = overview?.projects || workspace?.projects || [];
  const planItems = workspace?.planItems || [];
  const equipmentList = workspace?.equipment || inventory || [];
  const summary = workspace?.summary || {};

  const openPlanAdd = () => {
    setPlanModal({ mode: "add", line: null });
    setPlanError("");
  };

  const openPlanRevise = (line) => {
    setPlanModal({ mode: "revise", line });
    setPlanError("");
  };

  const savePlan = async (form) => {
    if (!activeProject) return;
    setSavingPlan(true);
    setPlanError("");
    try {
      const payload = {
        projectId: activeProject.id,
        name: form.name,
        category: form.category,
        plannedQuantity: form.plannedQuantity,
        notes: form.notes,
      };
      const response =
        planModal.mode === "add"
          ? await projectManagerService.createEquipmentPlanItem(payload)
          : await projectManagerService.updateEquipmentPlanItem(planModal.line.id, payload);
      setSavingPlan(false);
      if (response.success) {
        setPlanModal(null);
        notify("success", planModal.mode === "add" ? "Equipment plan line added." : "Equipment plan updated.");
        setRefreshKey((key) => key + 1);
      } else {
        setPlanError(response.error || "Unable to save the plan line.");
      }
    } catch {
      setSavingPlan(false);
      setPlanError("Unexpected error saving plan line.");
    }
  };

  const deletePlanLine = async (id) => {
    setRemoving(true);
    setRemoveError("");
    try {
      const response = await projectManagerService.deleteEquipmentPlanItem(id);
      setRemoving(false);
      if (response.success) {
        setConfirmDelete(null);
        notify("success", "Equipment plan line removed.");
        setRefreshKey((key) => key + 1);
      } else {
        setRemoveError(response.error || "Unable to remove plan line.");
      }
    } catch {
      setRemoving(false);
      setRemoveError("Unexpected error.");
    }
  };

  const updateActualCost = async (planItemId, actualCost) => {
    const response = await projectManagerService.updateEquipmentPlanActual(planItemId, { actualCost });
    if (response.success) {
      notify("success", "Actual cost updated.");
      setRefreshKey((key) => key + 1);
    } else {
      notify("error", response.error || "Failed to update actual cost.");
    }
  };

  const openEquipAdd = () => {
    setEquipModal({ mode: "add", equip: null });
    setEquipError("");
  };

  const openEquipEdit = (equip) => {
    setEquipModal({ mode: "edit", equip });
    setEquipError("");
  };

  const saveEquipment = async (form) => {
    if (!activeProject) return;
    setSavingEquip(true);
    setEquipError("");
    try {
      const payload = {
        projectId: activeProject.id,
        projectName: activeProject.projectName,
        name: form.name,
        code: form.code,
        model: form.model,
        category: form.category,
        ownership: form.ownership,
        status: form.status,
        condition: form.condition,
        supplierName: form.supplierName,
        supplierContact: form.supplierContact,
        serialOrPlate: form.serialOrPlate,
        currentHourMeter: form.currentHourMeter || null,
        nextServiceHours: form.nextServiceHours || null,
        rentalRateDailyETB: form.rentalRateDailyETB || null,
        internalCostPerDayETB: form.internalCostPerDayETB || null,
        rentalStartDate: form.rentalStartDate || null,
        rentalEndDate: form.rentalEndDate || null,
        agreementRef: form.agreementRef || null,
        rentalTransportationCost: form.rentalTransportationCost || null,
        fuelPricePerLiter: form.fuelPricePerLiter || null,
        notes: form.notes,
      };
      const response =
        equipModal.mode === "add"
          ? await projectManagerService.registerEquipment(payload)
          : await projectManagerService.updateEquipment(equipModal.equip.id, payload);
      setSavingEquip(false);
      if (response.success) {
        setEquipModal(null);
        notify("success", equipModal.mode === "add" ? "Equipment registered." : "Equipment updated.");
        setRefreshKey((key) => key + 1);
      } else {
        setEquipError(response.error || "Unable to save equipment.");
      }
    } catch {
      setSavingEquip(false);
      setEquipError("Unexpected error saving equipment.");
    }
  };

  const openAllocCreate = () => {
    setAllocModal({ mode: "create", alloc: null });
    setAllocError("");
  };

  const openAllocEdit = (alloc) => {
    setAllocModal({ mode: "edit", alloc });
    setAllocError("");
  };

  const saveAllocation = async (form) => {
    if (!activeProject) return;
    setSavingAlloc(true);
    setAllocError("");
    try {
      const payload = {
        projectId: activeProject.id,
        equipmentId: form.equipmentId,
        activityId: form.activityId || null,
        startDate: form.startDate,
        endDate: form.endDate,
        handoverCondition: form.handoverCondition || null,
        handoverNotes: form.handoverNotes || null,
      };
      const response =
        allocModal.mode === "create"
          ? await projectManagerService.createEquipmentAllocation(payload)
          : await projectManagerService.reassignEquipmentAllocation(allocModal.alloc.id, {
              activityId: form.activityId || null,
              startDate: form.startDate,
              endDate: form.endDate,
            });
      setSavingAlloc(false);
      if (response.success) {
        setAllocModal(null);
        notify("success", allocModal.mode === "create" ? "Equipment allocated." : "Allocation updated.");
        setRefreshKey((key) => key + 1);
      } else {
        setAllocError(response.error || "Unable to save allocation.");
      }
    } catch {
      setSavingAlloc(false);
      setAllocError("Unexpected error saving allocation.");
    }
  };

  const releaseAllocation = async (allocId, form) => {
    const response = await projectManagerService.releaseEquipmentAllocation(allocId, {
      returnCondition: form.returnCondition || null,
      finalHourMeter: form.finalHourMeter || null,
      returnNotes: form.returnNotes || null,
      returnToSupplier: form.returnToSupplier === true,
    });
    if (response.success) {
      notify("success", "Equipment released.");
      setRefreshKey((key) => key + 1);
    } else {
      notify("error", response.error || "Failed to release equipment.");
    }
  };

  const openMaintCreate = () => {
    setMaintModal({ mode: "create" });
    setMaintError("");
  };

  const saveMaintenance = async (form) => {
    if (!activeProject) return;
    setSavingMaint(true);
    setMaintError("");
    try {
      const payload = {
        projectId: activeProject.id,
        equipmentId: form.equipmentId,
        reportDate: form.reportDate,
        issueType: form.issueType,
        severity: form.severity,
        description: form.description,
        breakdownCause: form.breakdownCause || null,
        actionTaken: form.actionTaken || null,
        status: form.status,
        downtimeHours: form.downtimeHours || 0,
        estimatedCost: form.estimatedCost || null,
        actualCost: form.actualCost || null,
        repairDate: form.repairDate || null,
        repairedBy: form.repairedBy || null,
        notes: form.notes,
      };
      const response = await projectManagerService.createEquipmentMaintenance(payload);
      setSavingMaint(false);
      if (response.success) {
        setMaintModal(null);
        notify("success", "Maintenance recorded.");
        setRefreshKey((key) => key + 1);
      } else {
        setMaintError(response.error || "Unable to record maintenance.");
      }
    } catch {
      setSavingMaint(false);
      setMaintError("Unexpected error recording maintenance.");
    }
  };

  const resolveMaintenance = async (maintId, form) => {
    const response = await projectManagerService.resolveEquipmentMaintenance(maintId, {
      status: form.status || "RESOLVED",
      actionTaken: form.actionTaken || null,
      actualCost: form.actualCost !== undefined ? form.actualCost : null,
      repairDate: form.repairDate || null,
      repairedBy: form.repairedBy || null,
    });
    if (response.success) {
      notify("success", "Maintenance resolved.");
      setRefreshKey((key) => key + 1);
    } else {
      notify("error", response.error || "Failed to resolve maintenance.");
    }
  };

  const reviewRequest = async (requestId, decision, notes) => {
    const response = await projectManagerService.reviewEquipmentRequest(requestId, {
      approvalDecision: decision,
      reviewNotes: notes || "",
    });
    if (response.success) {
      notify("success", `Equipment request ${decision.toLowerCase()}.`);
      setRefreshKey((key) => key + 1);
    } else {
      notify("error", response.error || "Failed to review equipment request.");
    }
  };

  const tabConfig = TABS.find((t) => t.key === tab) || TABS[0];
  const TabIcon = tabConfig.icon;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-black tracking-tight">Manage Equipment</h1>
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
            Plan equipment needs, manage the project fleet, track allocations, usage and costs.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={selectedProjectId}
            onChange={(event) => setSelectedProjectId(event.target.value)}
            className={`rounded-lg border px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500/30 ${
              isDark ? "bg-[#091426] border-slate-700 text-slate-100" : "bg-white border-slate-300 text-slate-900"
            }`}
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
            className={`rounded-lg border px-3 py-2 text-xs font-bold ${refreshing ? "opacity-50" : ""} ${
              isDark ? "bg-[#091426] border-slate-700 text-slate-100" : "bg-white border-slate-300 text-slate-900"
            }`}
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
        <div className={`rounded-2xl border border-dashed p-12 text-center ${isDark ? "bg-slate-900 border-slate-700" : "bg-slate-50 border-slate-200"}`}>
          <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">Select a project to manage equipment.</p>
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
                  <TabIcon key={t.key} className="w-4 h-4" />
                  {t.label}
                </button>
              ))}
            </div>
            <div className="ml-auto flex items-center gap-2">
              {tab === "inventory" && (
                <button
                  onClick={openEquipAdd}
                  className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  <Plus className="w-3 h-3 mr-1" /> Register
                </button>
              )}
              {tab === "allocation" && (
                <button
                  onClick={openAllocCreate}
                  className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  <Plus className="w-3 h-3 mr-1" /> Allocate
                </button>
              )}
              {tab === "usage" && (
                <button
                  onClick={openMaintCreate}
                  className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  <Hammer className="w-3 h-3 mr-1" /> Maintenance
                </button>
              )}
            </div>
          </div>

          {tab === "plan" && (
            <div className="grid gap-3">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <KpiCard isDark={isDark} label="Plan lines" value={planItems.length} hint={summary.planLines} tone="slate" />
                <KpiCard isDark={isDark} label="Planned units" value={summary.plannedUnits} hint="units" tone="blue" />
                <KpiCard isDark={isDark} label="Fleet count" value={equipmentList.length} hint={summary.fleetCount} tone="emerald" />
                <KpiCard isDark={isDark} label="On site" value={summary.onSite} hint="units" tone="emerald" />
              </div>
            
              <div className={`rounded-xl border p-4 ${isDark ? "bg-slate-900 border-slate-700" : "bg-white border-slate-200"}`}>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-black">Equipment plan</h2>
                  <button
                    onClick={openPlanAdd}
                    className="rounded px-2 py-1 text-[10px] font-bold border border-blue-500/30 text-blue-600 hover:bg-blue-50"
                  >
                    + Add plan line
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-[10px] font-black uppercase tracking-wide text-slate-400">
                        <th className="text-left pb-2">Name</th>
                        <th className="text-left pb-2">Category</th>
                        <th className="text-right pb-2">Planned</th>
                        <th className="text-right pb-2">Allocated</th>
                        <th className="text-right pb-2">Gap</th>
                        <th className="text-right pb-2">Est. cost</th>
                        <th className="text-right pb-2">Actual cost</th>
                        <th className="text-right pb-2">Status</th>
                        <th className="text-right pb-2 w-24">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {planItems.map((item) => (
                        <tr key={item.id} className="border-b hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                          <td className="py-2 font-semibold">{item.name}</td>
                          <td className="py-2">{categoryLabel(item.category)}</td>
                          <td className="py-2 text-right">{item.plannedQuantity}</td>
                          <td className="py-2 text-right">{item.allocatedQuantity}</td>
                          <td className={`py-2 text-right font-bold ${item.gap > 0 ? "text-rose-600" : "text-emerald-600"}`}>
                            {item.gap}
                          </td>
                          <td className="py-2 text-right">{item.estimatedCost !== null && item.estimatedCost !== undefined ? item.estimatedCost.toFixed(0) : "—"}</td>
                          <td className="py-2 text-right">{item.actualCost !== null && item.actualCost !== undefined ? item.actualCost.toFixed(0) : "—"}</td>
                          <td className="py-2 text-right">
                            <StatusBadge status={item.status} />
                          </td>
                          <td className="py-2 text-right">
                            <div className="flex gap-1">
                              <button
                                onClick={() => openPlanRevise(item)}
                                className="p-1 text-blue-600 hover:bg-blue-50 rounded"
                              >
                                <X className="w-3 h-3" />
                              </button>
                              <button
                                onClick={() => setConfirmDelete(item.id)}
                                className="p-1 text-rose-600 hover:bg-rose-50 rounded"
                              >
                                <AlertTriangle className="w-3 h-3" />
                              </button>
                              <button
                                onClick={() => {
                                  const cost = window.prompt("Enter actual cost:", String(item.actualCost || ""));
                                  if (cost !== null) updateActualCost(item.id, Number(cost));
                                }}
                                className="p-1 text-emerald-600 hover:bg-emerald-50 rounded"
                              >
                                <DollarSign className="w-3 h-3" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {planItems.length === 0 && (
                        <tr>
                          <td colSpan={9} className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                            No equipment plan lines yet. Add a plan line to get started.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === "inventory" && (
            <div className="grid gap-3">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <KpiCard isDark={isDark} label="Fleet" value={equipmentList.length} hint={summary.fleetCount} tone="slate" />
                <KpiCard isDark={isDark} label="On site" value={summary.onSite} hint="units" tone="emerald" />
                <KpiCard isDark={isDark} label="Maintenance" value={summary.maintenance} hint="units" tone="rose" />
                <KpiCard isDark={isDark} label="Available" value={equipmentList.filter((e) => e.status === "AVAILABLE").length} hint="units" tone="blue" />
              </div>

              <div className="flex flex-wrap gap-3 mb-4">
                <select
                  className={`rounded-lg border px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-blue-500/30 ${isDark ? "bg-[#091426] border-slate-700 text-slate-100" : "bg-white border-slate-300 text-slate-900"}`}
                  onChange={(event) => {
                    const val = event.target.value;
                    const params = { projectId: activeProject.id };
                    if (val) params.category = val;
                    projectManagerService.listEquipmentInventory(params).then((r) => {
                      if (r.success) setInventory(r.data || []);
                    });
                  }}
                >
                  <option value="">All categories</option>
                  {CATEGORY_OPTIONS.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <select
                  className={`rounded-lg border px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-blue-500/30 ${isDark ? "bg-[#091426] border-slate-700 text-slate-100" : "bg-white border-slate-300 text-slate-900"}`}
                  onChange={(event) => {
                    const val = event.target.value;
                    const params = { projectId: activeProject.id };
                    if (val) params.status = val;
                    projectManagerService.listEquipmentInventory(params).then((r) => {
                      if (r.success) setInventory(r.data || []);
                    });
                  }}
                >
                  <option value="">All statuses</option>
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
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
                        <th className="text-right pb-2 w-20">Actions</th>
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
                          <td className="py-2 text-right">
                            <div className="flex gap-1">
                              <button
                                onClick={() => openEquipEdit(equip)}
                                className="p-1 text-blue-600 hover:bg-blue-50 rounded"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {equipmentList.length === 0 && (
                        <tr>
                          <td colSpan={8} className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                            No equipment registered yet. Register equipment to get started.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === "allocation" && (
            <div className="grid gap-3">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <KpiCard isDark={isDark} label="Active allocations" value={allocations.filter((a) => a.status === "ACTIVE").length} hint="units" tone="slate" />
                <KpiCard isDark={isDark} label="Total allocations" value={allocations.length} hint="records" tone="blue" />
                <KpiCard isDark={isDark} label="Released" value={allocations.filter((a) => a.status === "RETURNED").length} hint="units" tone="emerald" />
                <KpiCard isDark={isDark} label="Available fleet" value={equipmentList.filter((e) => e.status === "AVAILABLE").length} hint="units" tone="emerald" />
              </div>

              <div className={`rounded-xl border p-4 ${isDark ? "bg-slate-900 border-slate-700" : "bg-white border-slate-200"}`}>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-[10px] font-black uppercase tracking-wide text-slate-400">
                        <th className="text-left pb-2">Equipment</th>
                        <th className="text-left pb-2">Activity</th>
                        <th className="text-left pb-2">Start</th>
                        <th className="text-left pb-2">End</th>
                        <th className="text-left pb-2">Status</th>
                        <th className="text-left pb-2">Handover cond.</th>
                        <th className="text-right pb-2 w-24">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {allocations.map((alloc) => (
                        <tr key={alloc.id} className="border-b hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                          <td className="py-2 font-semibold">{alloc.equipmentName || alloc.equipmentCode}</td>
                          <td className="py-2">{alloc.activityTitle || "—"}</td>
                          <td className="py-2">{formatDate(alloc.startDate)}</td>
                          <td className="py-2">{formatDate(alloc.endDate)}</td>
                          <td className="py-2"><StatusBadge status={alloc.status} /></td>
                          <td className="py-2">{alloc.handoverCondition || "—"}</td>
                          <td className="py-2 text-right">
                            <div className="flex gap-1">
                              {alloc.status === "ACTIVE" && (
                                <button
                                  onClick={() => openAllocEdit(alloc)}
                                  className="p-1 text-blue-600 hover:bg-blue-50 rounded"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              )}
                              {alloc.status === "ACTIVE" && (
                                <button
                                  onClick={() => {
                                    const condition = window.prompt("Return condition:", "");
                                    if (condition !== null) {
                                      releaseAllocation(alloc.id, { returnCondition: condition });
                                    }
                                  }}
                                  className="p-1 text-rose-600 hover:bg-rose-50 rounded"
                                >
                                  <AlertTriangle className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                      {allocations.length === 0 && (
                        <tr>
                          <td colSpan={7} className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                            No allocations yet. Allocate equipment to activities.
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
                        <th className="text-right pb-2 w-24">Decision</th>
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
                              <div className="flex gap-1">
                                <button
                                  onClick={() => reviewRequest(request.id, "PM_APPROVED", "Approved by Project Manager")}
                                  className="px-2 py-1 text-[10px] font-bold bg-emerald-50 text-emerald-600 rounded hover:bg-emerald-100"
                                >
                                  Approve
                                </button>
                                <button
                                  onClick={() => reviewRequest(request.id, "REJECTED", "Rejected by Project Manager")}
                                  className="px-2 py-1 text-[10px] font-bold bg-rose-50 text-rose-600 rounded hover:bg-rose-100"
                                >
                                  Reject
                                </button>
                              </div>
                            ) : (
                              <span className="text-[10px] text-slate-400">{request.status}</span>
                            )}
                          </td>
                        </tr>
                      ))}
                      {requests.length === 0 && (
                        <tr>
                          <td colSpan={7} className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                            No equipment requests yet.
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
                <KpiCard isDark={isDark} label="Maintenance" value={maintenances.length} hint="records" tone="rose" />
                {costs && (
                  <KpiCard isDark={isDark} label="Planned" value={costs.summary.planned.toFixed(0)} hint="ETB" tone="blue" />
                )}
                {costs && (
                  <KpiCard isDark={isDark} label="Actual" value={costs.summary.actualTotal.toFixed(0)} hint="ETB" tone="emerald" />
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className={`rounded-xl border p-4 ${isDark ? "bg-slate-900 border-slate-700" : "bg-white border-slate-200"}`}>
                  <h2 className="text-sm font-black mb-3">Usage logs</h2>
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
                          </tr>
                        ))}
                        {usageLogs.length === 0 && (
                          <tr>
                            <td colSpan={6} className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                              No usage logs yet.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

              <div className={`rounded-xl border p-4 ${isDark ? "bg-slate-900 border-slate-700" : "bg-white border-slate-200"}`}>
                  <h2 className="text-sm font-black mb-3">Maintenance records</h2>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b text-[10px] font-black uppercase tracking-wide text-slate-400">
                          <th className="text-left pb-2">Equipment</th>
                          <th className="text-left pb-2">Type</th>
                          <th className="text-left pb-2">Severity</th>
                          <th className="text-left pb-2">Status</th>
                          <th className="text-right pb-2">Est. cost</th>
                          <th className="text-right pb-2">Actual cost</th>
                          <th className="text-right pb-2 w-20">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {maintenances.map((m) => (
                          <tr key={m.id} className="border-b hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                            <td className="py-2 font-semibold">{m.equipmentName || m.equipmentCode}</td>
                            <td className="py-2">{m.issueType}</td>
                            <td className="py-2">{m.severity}</td>
                            <td className="py-2"><StatusBadge status={m.status} /></td>
                            <td className="py-2 text-right">{m.estimatedCost !== null ? m.estimatedCost.toFixed(0) : "—"}</td>
                            <td className="py-2 text-right">{m.actualCost !== null ? m.actualCost.toFixed(0) : "—"}</td>
                            <td className="py-2 text-right">
                              {m.status !== "RESOLVED" ? (
                                <button
                                  onClick={() => {
                                    const action = window.prompt("Action taken:", "");
                                    if (action !== null) {
                                      resolveMaintenance(m.id, { status: "RESOLVED", actionTaken: action });
                                    }
                                  }}
                                  className="p-1 text-blue-600 hover:bg-blue-50 rounded"
                                >
                                  <Hammer className="w-3 h-3" />
                                </button>
                              ) : (
                                <span className="text-[10px] text-slate-400">Resolved</span>
                              )}
                            </td>
                          </tr>
                        ))}
                        {maintenances.length === 0 && (
                          <tr>
                            <td colSpan={7} className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                              No maintenance records yet.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {costs && (
                <div className={`rounded-xl border p-4 ${isDark ? "bg-slate-900 border-slate-700" : "bg-white border-slate-200"}`}>
                  <h2 className="text-sm font-black mb-3">Cost summary</h2>
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                    <div className="rounded-lg p-3 bg-slate-50/50 dark:bg-slate-800/50">
                      <p className="text-[10px] font-black uppercase text-slate-400">Planned</p>
                      <p className="text-xl font-black tabular-nums">{costs.summary.planned.toFixed(0)} ETB</p>
                    </div>
                    <div className="rounded-lg p-3 bg-blue-50/50 dark:bg-blue-900/10">
                      <p className="text-[10px] font-black uppercase text-blue-600">Rental</p>
                      <p className="text-xl font-black tabular-nums">{costs.summary.actual.rental.toFixed(0)} ETB</p>
                    </div>
                    <div className="rounded-lg p-3 bg-amber-50/50 dark:bg-amber-900/10">
                      <p className="text-[10px] font-black uppercase text-amber-600">Fuel</p>
                      <p className="text-xl font-black tabular-nums">{costs.summary.actual.fuel.toFixed(0)} ETB</p>
                    </div>
                    <div className="rounded-lg p-3 bg-rose-50/50 dark:bg-rose-900/10">
                      <p className="text-[10px] font-black uppercase text-rose-600">Maintenance</p>
                      <p className="text-xl font-black tabular-nums">{costs.summary.actual.maintenance.toFixed(0)} ETB</p>
                    </div>
                  </div>
                  <div className="mt-3 pt-3 border-t">
                    <p className="text-xs font-bold">Variance: {costs.summary.variance >= 0 ? "+" : ""}{costs.summary.variance.toFixed(0)} ETB</p>
                  </div>
                </div>
              )}
            </div>
          )}

          {planModal && (
            <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
              <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm" onClick={savingPlan ? undefined : () => setPlanModal(null)} />
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  savePlan({
                    name: event.target.elements.name.value,
                    category: event.target.elements.category.value,
                    plannedQuantity: Number(event.target.elements.plannedQuantity.value),
                    notes: event.target.elements.notes.value,
                  });
                }}
                className={`relative w-full max-w-md rounded-2xl border shadow-2xl p-5 ${
                  isDark ? "bg-slate-900 border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-900"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-black">{planModal.mode === "add" ? "Plan equipment" : "Revise equipment plan"}</h2>
                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                      Record the equipment the project will need.
                    </p>
                  </div>
                  <button type="button" onClick={() => setPlanModal(null)} disabled={savingPlan} className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-3 mt-4">
                  <div className="col-span-2">
                    <InputLabel children="Equipment name" isDark={isDark} />
                    <FormInput
                      value={planModal.line?.name || ""}
                      onChange={(event) => {
                        if (planModal.line) setPlanModal({ ...planModal, line: { ...planModal.line, name: event.target.value } });
                      }}
                      isDark={isDark}
                    />
                  </div>
                  <div className="col-span-2">
                    <InputLabel children="Category" isDark={isDark} />
                    <FormSelect
                      value={planModal.line?.category || "EARTHMOVING"}
                      onChange={(value) => {
                        if (planModal.line) setPlanModal({ ...planModal, line: { ...planModal.line, category: value } });
                      }}
                      options={CATEGORY_OPTIONS}
                      isDark={isDark}
                    />
                  </div>
                  <div>
                    <InputLabel children="Planned quantity" isDark={isDark} />
                    <FormInput
                      type="number"
                      value={planModal.line?.plannedQuantity ?? 1}
                      onChange={(event) => {
                        if (planModal.line) setPlanModal({ ...planModal, line: { ...planModal.line, plannedQuantity: Number(event.target.value) } });
                      }}
                      isDark={isDark}
                    />
                  </div>
                  <div className="col-span-2">
                    <InputLabel children="Notes" isDark={isDark} />
                    <FormInput
                      value={planModal.line?.notes || ""}
                      onChange={(event) => {
                        if (planModal.line) setPlanModal({ ...planModal, line: { ...planModal.line, notes: event.target.value } });
                      }}
                      isDark={isDark}
                    />
                  </div>
                </div>
                {planError && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400 mt-2">{planError}</p>}
                <div className="flex justify-end gap-2 mt-5">
                  <button
                    type="button"
                    onClick={() => setPlanModal(null)}
                    disabled={savingPlan}
                    className="px-4 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingPlan}
                    className="px-4 py-2 rounded-lg text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60"
                  >
                    {savingPlan ? "Saving…" : planModal.mode === "add" ? "Add plan line" : "Update plan"}
                  </button>
                </div>
              </form>
            </div>
          )}

          {equipModal && (
            <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
              <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm" onClick={savingEquip ? undefined : () => setEquipModal(null)} />
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  saveEquipment({
                    code: event.target.elements.code.value,
                    name: event.target.elements.name.value,
                    model: event.target.elements.model.value,
                    category: event.target.elements.category.value,
                    ownership: event.target.elements.ownership.value,
                    status: event.target.elements.status.value,
                    condition: event.target.elements.condition.value,
                    supplierName: event.target.elements.supplierName.value,
                    supplierContact: event.target.elements.supplierContact.value,
                    serialOrPlate: event.target.elements.serialOrPlate.value,
                    currentHourMeter: event.target.elements.currentHourMeter.value,
                    nextServiceHours: event.target.elements.nextServiceHours.value,
                    rentalRateDailyETB: event.target.elements.rentalRateDailyETB.value,
                    internalCostPerDayETB: event.target.elements.internalCostPerDayETB.value,
                    rentalStartDate: event.target.elements.rentalStartDate.value,
                    rentalEndDate: event.target.elements.rentalEndDate.value,
                    agreementRef: event.target.elements.agreementRef.value,
                    rentalTransportationCost: event.target.elements.rentalTransportationCost.value,
                    fuelPricePerLiter: event.target.elements.fuelPricePerLiter.value,
                    notes: event.target.elements.notes.value,
                  });
                }}
                className={`relative w-full max-w-md rounded-2xl border shadow-2xl p-5 ${
                  isDark ? "bg-slate-900 border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-900"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-black">{equipModal.mode === "add" ? "Register equipment" : "Edit equipment"}</h2>
                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                      Add equipment to the project fleet.
                    </p>
                  </div>
                  <button type="button" onClick={() => setEquipModal(null)} disabled={savingEquip} className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-3 mt-4">
                  <div>
                    <InputLabel children="Equipment code" isDark={isDark} />
                    <FormInput
                      value={equipModal.equip?.code || ""}
                      onChange={(event) => {
                        if (equipModal.equip) setEquipModal({ ...equipModal, equip: { ...equipModal.equip, code: event.target.value } });
                      }}
                      isDark={isDark}
                    />
                  </div>
                  <div>
                    <InputLabel children="Name" isDark={isDark} />
                    <FormInput
                      value={equipModal.equip?.name || ""}
                      onChange={(event) => {
                        if (equipModal.equip) setEquipModal({ ...equipModal, equip: { ...equipModal.equip, name: event.target.value } });
                      }}
                      isDark={isDark}
                    />
                  </div>
                  <div className="col-span-2">
                    <InputLabel children="Model" isDark={isDark} />
                    <FormInput
                      value={equipModal.equip?.model || ""}
                      onChange={(event) => {
                        if (equipModal.equip) setEquipModal({ ...equipModal, equip: { ...equipModal.equip, model: event.target.value } });
                      }}
                      isDark={isDark}
                    />
                  </div>
                  <div>
                    <InputLabel children="Category" isDark={isDark} />
                    <FormSelect
                      value={equipModal.equip?.category || "EARTHMOVING"}
                      onChange={(value) => {
                        if (equipModal.equip) setEquipModal({ ...equipModal, equip: { ...equipModal.equip, category: value } });
                      }}
                      options={CATEGORY_OPTIONS}
                      isDark={isDark}
                    />
                  </div>
                  <div>
                    <InputLabel children="Ownership" isDark={isDark} />
                    <FormSelect
                      value={equipModal.equip?.ownership || "COMPANY_OWNED"}
                      onChange={(value) => {
                        if (equipModal.equip) setEquipModal({ ...equipModal, equip: { ...equipModal.equip, ownership: value } });
                      }}
                      options={OWNERSHIP_OPTIONS}
                      isDark={isDark}
                    />
                  </div>
                  <div>
                    <InputLabel children="Status" isDark={isDark} />
                    <FormSelect
                      value={equipModal.equip?.status || "AVAILABLE"}
                      onChange={(value) => {
                        if (equipModal.equip) setEquipModal({ ...equipModal, equip: { ...equipModal.equip, status: value } });
                      }}
                      options={STATUS_OPTIONS}
                      isDark={isDark}
                    />
                  </div>
                  <div>
                    <InputLabel children="Condition" isDark={isDark} />
                    <FormSelect
                      value={equipModal.equip?.condition || "GOOD"}
                      onChange={(value) => {
                        if (equipModal.equip) setEquipModal({ ...equipModal, equip: { ...equipModal.equip, condition: value } });
                      }}
                      options={CONDITION_OPTIONS}
                      isDark={isDark}
                    />
                  </div>
                  <div className="col-span-2">
                    <InputLabel children="Serial / plate" isDark={isDark} />
                    <FormInput
                      value={equipModal.equip?.serialOrPlate || ""}
                      onChange={(event) => {
                        if (equipModal.equip) setEquipModal({ ...equipModal, equip: { ...equipModal.equip, serialOrPlate: event.target.value } });
                      }}
                      isDark={isDark}
                    />
                  </div>
                </div>
                {equipError && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400 mt-2">{equipError}</p>}
                <div className="flex justify-end gap-2 mt-5">
                  <button
                    type="button"
                    onClick={() => setEquipModal(null)}
                    disabled={savingEquip}
                    className="px-4 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingEquip}
                    className="px-4 py-2 rounded-lg text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60"
                  >
                    {savingEquip ? "Saving…" : equipModal.mode === "add" ? "Register" : "Update"}
                  </button>
                </div>
              </form>
            </div>
          )}

          {allocModal && (
            <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
              <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm" onClick={savingAlloc ? undefined : () => setAllocModal(null)} />
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  saveAllocation({
                    equipmentId: event.target.elements.equipmentId.value,
                    activityId: event.target.elements.activityId.value,
                    startDate: event.target.elements.startDate.value,
                    endDate: event.target.elements.endDate.value,
                    handoverCondition: event.target.elements.handoverCondition.value,
                    handoverNotes: event.target.elements.handoverNotes.value,
                  });
                }}
                className={`relative w-full max-w-md rounded-2xl border shadow-2xl p-5 ${
                  isDark ? "bg-slate-900 border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-900"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-black">{allocModal.mode === "create" ? "Allocate equipment" : "Edit allocation"}</h2>
                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                      Assign equipment to an activity for a date range.
                    </p>
                  </div>
                  <button type="button" onClick={() => setAllocModal(null)} disabled={savingAlloc} className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-3 mt-4">
                  <div className="col-span-2">
                    <InputLabel children="Equipment" isDark={isDark} />
                    <select
                      value={allocModal.alloc?.equipmentId || ""}
                      onChange={(event) => {
                        if (allocModal.alloc) setAllocModal({ ...allocModal, alloc: { ...allocModal.alloc, equipmentId: event.target.value } });
                      }}
                      className={`w-full rounded-lg border px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-blue-500/30 ${isDark ? "bg-[#091426] border-slate-700 text-slate-100" : "bg-white border-slate-300 text-slate-900"}`}
                    >
                      <option value="">Select equipment</option>
                      {equipmentList
                        .filter((e) => e.status === "AVAILABLE" || e.status === "ON_SITE" || e.status === "STANDBY")
                        .map((e) => (
                          <option key={e.id} value={e.id}>
                            {e.code} — {e.name}
                          </option>
                        ))}
                    </select>
                  </div>
                  <div>
                    <InputLabel children="Activity" isDark={isDark} />
                    <input
                      value={allocModal.alloc?.activityId || ""}
                      onChange={(event) => {
                        if (allocModal.alloc) setAllocModal({ ...allocModal, alloc: { ...allocModal.alloc, activityId: event.target.value } });
                      }}
                      className={`w-full rounded-lg border px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-blue-500/30 ${isDark ? "bg-[#091426] border-slate-700 text-slate-100" : "bg-white border-slate-300 text-slate-900"}`}
                      placeholder="Activity ID"
                    />
                  </div>
                  <div>
                    <InputLabel children="Start date" isDark={isDark} />
                    <input
                      type="date"
                      value={allocModal.alloc?.startDate || ""}
                      onChange={(event) => {
                        if (allocModal.alloc) setAllocModal({ ...allocModal, alloc: { ...allocModal.alloc, startDate: event.target.value } });
                      }}
                      className={`w-full rounded-lg border px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-blue-500/30 ${isDark ? "bg-[#091426] border-slate-700 text-slate-100" : "bg-white border-slate-300 text-slate-900"}`}
                    />
                  </div>
                  <div>
                    <InputLabel children="End date" isDark={isDark} />
                    <input
                      type="date"
                      value={allocModal.alloc?.endDate || ""}
                      onChange={(event) => {
                        if (allocModal.alloc) setAllocModal({ ...allocModal, alloc: { ...allocModal.alloc, endDate: event.target.value } });
                      }}
                      className={`w-full rounded-lg border px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-blue-500/30 ${isDark ? "bg-[#091426] border-slate-700 text-slate-100" : "bg-white border-slate-300 text-slate-900"}`}
                    />
                  </div>
                  <div className="col-span-2">
                    <InputLabel children="Handover condition" isDark={isDark} />
                    <FormInput
                      value={allocModal.alloc?.handoverCondition || ""}
                      onChange={(event) => {
                        if (allocModal.alloc) setAllocModal({ ...allocModal, alloc: { ...allocModal.alloc, handoverCondition: event.target.value } });
                      }}
                      isDark={isDark}
                    />
                  </div>
                  <div className="col-span-2">
                    <InputLabel children="Handover notes" isDark={isDark} />
                    <FormInput
                      value={allocModal.alloc?.handoverNotes || ""}
                      onChange={(event) => {
                        if (allocModal.alloc) setAllocModal({ ...allocModal, alloc: { ...allocModal.alloc, handoverNotes: event.target.value } });
                      }}
                      isDark={isDark}
                    />
                  </div>
                </div>
                {allocError && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400 mt-2">{allocError}</p>}
                <div className="flex justify-end gap-2 mt-5">
                  <button
                    type="button"
                    onClick={() => setAllocModal(null)}
                    disabled={savingAlloc}
                    className="px-4 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingAlloc}
                    className="px-4 py-2 rounded-lg text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60"
                  >
                    {savingAlloc ? "Saving…" : allocModal.mode === "create" ? "Allocate" : "Update"}
                  </button>
                </div>
              </form>
            </div>
          )}

          {maintModal && (
            <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
              <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm" onClick={savingMaint ? undefined : () => setMaintModal(null)} />
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  saveMaintenance({
                    equipmentId: event.target.elements.equipmentId.value,
                    reportDate: event.target.elements.reportDate.value,
                    issueType: event.target.elements.issueType.value,
                    severity: event.target.elements.severity.value,
                    description: event.target.elements.description.value,
                    breakdownCause: event.target.elements.breakdownCause.value,
                    actionTaken: event.target.elements.actionTaken.value,
                    status: event.target.elements.status.value,
                    downtimeHours: event.target.elements.downtimeHours.value,
                    estimatedCost: event.target.elements.estimatedCost.value,
                    actualCost: event.target.elements.actualCost.value,
                    repairDate: event.target.elements.repairDate.value,
                    repairedBy: event.target.elements.repairedBy.value,
                    notes: event.target.elements.notes.value,
                  });
                }}
                className={`relative w-full max-w-md rounded-2xl border shadow-2xl p-5 ${
                  isDark ? "bg-slate-900 border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-900"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-black">Record maintenance</h2>
                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                      Report equipment breakdown or maintenance.
                    </p>
                  </div>
                  <button type="button" onClick={() => setMaintModal(null)} disabled={savingMaint} className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-3 mt-4">
                  <div>
                    <InputLabel children="Equipment" isDark={isDark} />
                    <select
                      value={""}
                      onChange={(event) => {}}
                      className={`w-full rounded-lg border px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-blue-500/30 ${isDark ? "bg-[#091426] border-slate-700 text-slate-100" : "bg-white border-slate-300 text-slate-900"}`}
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
                    <InputLabel children="Issue type" isDark={isDark} />
                    <select
                      value="BREAKDOWN"
                      className={`w-full rounded-lg border px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-blue-500/30 ${isDark ? "bg-[#091426] border-slate-700 text-slate-100" : "bg-white border-slate-300 text-slate-900"}`}
                    >
                      <option value="BREAKDOWN">Breakdown</option>
                      <option value="PREVENTIVE">Preventive</option>
                      <option value="INSPECTION">Inspection</option>
                    </select>
                  </div>
                  <div>
                    <InputLabel children="Severity" isDark={isDark} />
                    <select
                      value="MEDIUM"
                      className={`w-full rounded-lg border px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-blue-500/30 ${isDark ? "bg-[#091426] border-slate-700 text-slate-100" : "bg-white border-slate-300 text-slate-900"}`}
                    >
                      <option value="LOW">Low</option>
                      <option value="MEDIUM">Medium</option>
                      <option value="HIGH">High</option>
                      <option value="CRITICAL">Critical</option>
                    </select>
                  </div>
                  <div className="col-span-2">
                    <InputLabel children="Description" isDark={isDark} />
                    <textarea
                      rows={3}
                      className={`w-full rounded-lg border px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-blue-500/30 ${isDark ? "bg-[#091426] border-slate-700 text-slate-100" : "bg-white border-slate-300 text-slate-900"}`}
                    />
                  </div>
                </div>
                {maintError && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400 mt-2">{maintError}</p>}
                <div className="flex justify-end gap-2 mt-5">
                  <button
                    type="button"
                    onClick={() => setMaintModal(null)}
                    disabled={savingMaint}
                    className="px-4 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingMaint}
                    className="px-4 py-2 rounded-lg text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60"
                  >
                    {savingMaint ? "Saving…" : "Record"}
                  </button>
                </div>
              </form>
            </div>
          )}

          {confirmDelete && (
            <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
              <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm" onClick={() => setConfirmDelete(null)} />
              <div className={`relative w-full max-w-sm rounded-2xl border shadow-2xl p-5 ${isDark ? "bg-slate-900 border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-900"}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="h-8 w-8 rounded-xl bg-rose-500/10 text-rose-500 flex items-center justify-center">
                      <AlertTriangle className="w-4 h-4" />
                    </span>
                    <h2 className="text-sm font-black">Remove plan line</h2>
                  </div>
                  <button onClick={() => setConfirmDelete(null)} className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-3">
                  Remove this equipment plan line? Allocations linked to it may be affected.
                </p>
                <div className="flex justify-end gap-2 mt-5">
                  <button
                    onClick={() => setConfirmDelete(null)}
                    disabled={removing}
                    className="px-4 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
                  >
                    Keep
                  </button>
                  <button
                    onClick={() => deletePlanLine(confirmDelete)}
                    disabled={removing}
                    className="px-4 py-2 rounded-lg text-xs font-bold bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-60"
                  >
                    {removing ? "Removing…" : "Remove"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
