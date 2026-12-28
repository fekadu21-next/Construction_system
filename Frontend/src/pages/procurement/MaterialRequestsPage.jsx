import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  FileText,
  Loader2,
  MapPin,
  Package,
  PackageCheck,
  RefreshCw,
  Search,
  ShoppingCart,
  Truck,
  User,
  UserCheck,
  Warehouse,
  X,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { Link, useSearchParams } from "react-router-dom";
import { procurementRequestService } from "../../services/procurement/requestService.js";
import { equipmentService } from "../../services/procurement/equipmentService.js";

const URGENT = ["CRITICAL", "EMERGENCY", "HIGH"];

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
};

const formatMoney = (value) => {
  if (value === null || value === undefined) return "—";
  return `ETB ${Number(value).toLocaleString()}`;
};

const humanize = (value) =>
  String(value || "").toLowerCase().replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

const durationDays = (start, end) => {
  if (!start || !end) return null;
  const s = new Date(start);
  const e = new Date(end);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return null;
  return Math.max(1, Math.round((e - s) / 86400000) + 1);
};

const SYSTEM_PO_REF = /^(PO|RENT|MOB)-\d{4}-\d{6,}$/i;

const getLinkedPurchaseOrder = (request) => {
  const orders = Array.isArray(request?.purchaseOrders) ? request.purchaseOrders : [];
  const linked = orders.find((po) => po?.orderNumber && !["CANCELLED", "CLOSED"].includes(po.status)) || orders[0];
  if (linked?.orderNumber) return linked;
  const ref = String(request?.purchaseOrderRef || "").trim();
  return SYSTEM_PO_REF.test(ref) ? { orderNumber: ref, status: null } : null;
};

const MATERIAL_STATUS_CONFIG = {
  APPROVED: { label: "PM approved", classes: "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-cyan-300" },
  PARTIALLY_APPROVED: { label: "Partly approved", classes: "bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300" },
  SENT_TO_PROCUREMENT: { label: "With Procurement", classes: "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-cyan-300" },
  PROCESSING: { label: "Being processed", classes: "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300" },
  FULFILLED: { label: "Fulfilled", classes: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300" },
};

const PROCUREMENT_STATUS_CONFIG = {
  NOT_ORDERED: { label: "Not started", classes: "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300" },
  ISSUED_FROM_STOCK: { label: "Issued from stock", classes: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300" },
  ORDERED: { label: "Ordered", classes: "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-cyan-300" },
  IN_TRANSIT: { label: "In transit", classes: "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300" },
  DELIVERED: { label: "Delivered", classes: "bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300" },
  FULFILLED: { label: "Fulfilled", classes: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300" },
  CANCELLED: { label: "Cancelled", classes: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300" },
};

const EQUIPMENT_STATUS_CONFIG = {
  PENDING_PM: { label: "Awaiting PM", classes: "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300" },
  APPROVED: { label: "PM approved", classes: "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-cyan-300" },
  PM_APPROVED: { label: "With Procurement", classes: "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-cyan-300" },
  PENDING: { label: "With Procurement", classes: "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-cyan-300" },
  ALLOCATED: { label: "Allocated", classes: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300" },
  PARTIALLY_ALLOCATED: { label: "Partly allocated", classes: "bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300" },
  REJECTED: { label: "Rejected", classes: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300" },
  CANCELLED: { label: "Cancelled", classes: "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300" },
  COMPLETED: { label: "Completed", classes: "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300" },
};

const COVERAGE_CONFIG = {
  IN_STOCK: { label: "In stock", classes: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300" },
  PARTIAL: { label: "Partial stock", classes: "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300" },
  TO_ORDER: { label: "To order", classes: "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-cyan-300" },
  UNLINKED: { label: "Not in catalogue", classes: "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300" },
};

const HISTORY_LABELS = {
  APPROVED: "Approved by Project Manager",
  PARTIALLY_APPROVED: "Partly approved by Project Manager",
  REJECTED: "Rejected by Project Manager",
  ISSUED_FROM_STOCK: "Issued from warehouse stock",
  PROCUREMENT_ORDERED: "Ordered from supplier",
  PROCUREMENT_IN_TRANSIT: "Marked in transit",
  PROCUREMENT_DELIVERED: "Marked delivered",
  PROCUREMENT_FULFILLED: "Marked fulfilled",
  PROCUREMENT_CANCELLED: "Cancelled by Procurement",
  ALLOCATED: "Company unit allocated",
  RENTED: "Rented unit allocated",
  REJECTED_BY_PROCUREMENT: "Rejected by Procurement",
  COMPLETED: "Completed by Procurement",
};

function Badge({ config, fallback }) {
  const c = config || fallback;
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-black/5 px-2.5 py-1 text-[10px] font-bold dark:border-white/10 ${c.classes}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {c.label}
    </span>
  );
}

function UrgencyBadge({ urgency }) {
  const isUrgent = URGENT.includes(urgency);
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-black/5 px-2.5 py-1 text-[10px] font-bold dark:border-white/10 ${isUrgent ? "bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300" : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${isUrgent ? "animate-pulse bg-rose-500" : "bg-current opacity-60"}`} />
      {humanize(urgency)}
    </span>
  );
}

const PAGE_SIZE = 8;

function ProjectFilterPopover({ label, value, options, onChange, isDark }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const ref = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const selected = options.find((o) => o.value === value);
  const filteredOpts = options.filter((o) =>
    o.label.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
          value !== ""
            ? "bg-[#2563eb]/10 border-[#2563eb]/40 text-[#2563eb]"
            : isDark
            ? "bg-slate-900/90 border-slate-800 text-slate-200 hover:border-slate-700"
            : "bg-white border-slate-200 text-slate-700 hover:border-slate-300 shadow-sm"
        }`}
      >
        <Building2 className="w-3.5 h-3.5 shrink-0 opacity-80" />
        <span className="max-w-[170px] truncate">{selected ? selected.label : label}</span>
        <ChevronDown className={`w-3.5 h-3.5 opacity-60 transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div
          className={`absolute right-0 mt-2 w-72 rounded-2xl border backdrop-blur-xl shadow-2xl z-40 overflow-hidden ${
            isDark ? "bg-slate-950/95 border-slate-800" : "bg-white/95 border-slate-200"
          }`}
        >
          {options.length > 6 && (
            <div className="p-2 border-b border-slate-200/70 dark:border-slate-800">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  autoFocus
                  placeholder="Filter projects..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className={`w-full pl-8 pr-3 py-1.5 rounded-xl text-xs focus:outline-none ${
                    isDark ? "bg-slate-900 text-white placeholder-slate-500" : "bg-slate-100 text-slate-900"
                  }`}
                />
              </div>
            </div>
          )}
          <div className="max-h-60 overflow-y-auto p-1.5 space-y-0.5">
            {filteredOpts.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value || "__ALL__"}
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                    setQuery("");
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-left transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-[#2563eb] text-white"
                      : isDark
                      ? "hover:bg-slate-800 text-slate-200"
                      : "hover:bg-slate-100 text-slate-700"
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function KpiCard({ label, value, hint, active, onClick, accent = "#2563eb", icon: Icon }) {
  return (
    <button
      onClick={onClick}
      className={`group relative overflow-hidden text-left rounded-3xl border p-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl cursor-pointer focus:outline-none ${
        active
          ? "ring-2 ring-[#2563eb] border-[#2563eb]/50 bg-[#2563eb]/5"
          : "border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900/75 shadow-sm"
      }`}
      title="Click to filter the list below"
    >
      <div
        className="absolute top-0 left-0 right-0 h-1"
        style={{ background: `linear-gradient(to right, ${accent}, transparent)` }}
      />
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">{label}</p>
        {Icon && (
          <span
            className="p-2 rounded-xl transition-transform group-hover:scale-110"
            style={{ backgroundColor: `${accent}20`, color: accent }}
          >
            <Icon className="w-4 h-4" />
          </span>
        )}
      </div>
      <div className="flex items-end justify-between gap-2 mt-3">
        <p className="text-2xl font-black tabular-nums leading-none">{value}</p>
        <span className="text-[11px] font-bold text-slate-400">{active ? "Active filter" : hint}</span>
      </div>
    </button>
  );
}

const inputClassFor = (isDark) =>
  `mt-1 h-10 w-full rounded-xl border px-3 text-xs font-semibold outline-none transition focus:ring-2 focus:ring-blue-500/30 ${
    isDark ? "bg-[#091426] border-slate-700 text-slate-100 placeholder:text-slate-500" : "bg-white border-slate-300 text-slate-800 placeholder:text-slate-400"
  }`;

const labelClass = "text-[10px] font-bold uppercase tracking-wider text-slate-400";

function ModalShell({ isDark, title, subtitle, onClose, saving, children, wide }) {
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4">
      <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm" onClick={saving ? undefined : onClose} />
      <div className={`mr-pop relative max-h-[92vh] w-full overflow-y-auto rounded-3xl border shadow-2xl ${wide ? "max-w-2xl" : "max-w-lg"} ${isDark ? "border-slate-700 bg-[#0b172d] text-slate-100" : "border-slate-200 bg-white text-slate-900"}`}>
        <div className={`sticky top-0 z-10 border-b px-5 py-4 sm:px-6 ${isDark ? "border-slate-800 bg-[#0b172d]/95" : "border-slate-100 bg-white/95"}`}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="truncate text-base font-black tracking-tight">{title}</h2>
              {subtitle && <p className="mt-0.5 text-[11px] font-medium leading-relaxed text-slate-500 dark:text-slate-400">{subtitle}</p>}
            </div>
            <button type="button" onClick={onClose} disabled={saving} className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition ${isDark ? "bg-slate-800 text-slate-300 hover:bg-slate-700" : "bg-slate-100 text-slate-500 hover:bg-slate-200"}`} aria-label="Close">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="px-5 py-4 sm:px-6 sm:py-5">{children}</div>
      </div>
    </div>
  );
}

function Timeline({ history }) {
  const entries = Array.isArray(history) ? [...history].reverse() : [];
  if (!entries.length) return <p className="text-[11px] font-semibold text-slate-400">No activity recorded yet.</p>;
  return (
    <ol className="relative space-y-4 before:absolute before:bottom-1 before:left-[5px] before:top-1 before:w-px before:bg-slate-200 dark:before:bg-slate-800">
      {entries.map((entry, index) => (
        <li key={index} className="relative flex gap-3">
          <span className="z-10 mt-1 h-[11px] w-[11px] shrink-0 rounded-full border-2 border-white bg-blue-600 shadow dark:border-slate-900" />
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-900 dark:text-white">{HISTORY_LABELS[entry.decision] || humanize(entry.decision || "Update")}</p>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {formatDate(entry.at)}
              {entry.supplierName ? ` · ${entry.supplierName}` : ""}
              {entry.purchaseOrderRef ? ` · PO ${entry.purchaseOrderRef}` : ""}
              {entry.equipmentCode ? ` · ${entry.equipmentCode}` : ""}
            </p>
            {(entry.notes || entry.reason) && <p className="mt-0.5 text-[11px] leading-relaxed text-slate-400">{entry.notes || entry.reason}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

export default function MaterialRequestsPage() {
  const { isDark } = useTheme();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestParamHandledRef = useRef(false);
  const [section, setSection] = useState("materials");

  const [materials, setMaterials] = useState([]);
  const [materialStats, setMaterialStats] = useState({ awaiting: 0, processing: 0, fulfilled: 0, urgentAwaiting: 0, total: 0 });
  const [materialProjects, setMaterialProjects] = useState([]);

  const [equipmentRequests, setEquipmentRequests] = useState([]);
  const [equipmentStats, setEquipmentStats] = useState({ awaiting: 0, allocated: 0, completed: 0, urgentAwaiting: 0, rentedOnSite: 0, total: 0 });
  const [equipmentProjects, setEquipmentProjects] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(null);

  const [matQueue, setMatQueue] = useState("awaiting");
  const [matSearchInput, setMatSearchInput] = useState("");
  const [matSearch, setMatSearch] = useState("");
  const [matProjectId, setMatProjectId] = useState("");
  const [matPage, setMatPage] = useState(1);

  const [eqQueue, setEqQueue] = useState("awaiting");
  const [eqSearchInput, setEqSearchInput] = useState("");
  const [eqSearch, setEqSearch] = useState("");
  const [eqProjectId, setEqProjectId] = useState("");
  const [eqPage, setEqPage] = useState(1);

  const [detail, setDetail] = useState(null);
  const [modal, setModal] = useState(null);
  const [availableUnits, setAvailableUnits] = useState([]);
  const [activeSuppliers, setActiveSuppliers] = useState([]);
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState("");

  const notify = (tone, message) => {
    setToast({ tone, message });
    window.setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    const timer = window.setTimeout(() => setMatSearch(matSearchInput.trim()), 400);
    return () => window.clearTimeout(timer);
  }, [matSearchInput]);

  useEffect(() => {
    const timer = window.setTimeout(() => setEqSearch(eqSearchInput.trim()), 400);
    return () => window.clearTimeout(timer);
  }, [eqSearchInput]);

  useEffect(() => {
    setMatPage(1);
  }, [matQueue, matSearch, matProjectId]);

  useEffect(() => {
    setEqPage(1);
  }, [eqQueue, eqSearch, eqProjectId]);

  const matTotalPages = Math.max(1, Math.ceil(materials.length / PAGE_SIZE));
  const pagedMaterials = materials.slice((matPage - 1) * PAGE_SIZE, matPage * PAGE_SIZE);

  const eqTotalPages = Math.max(1, Math.ceil(equipmentRequests.length / PAGE_SIZE));
  const pagedEquipment = equipmentRequests.slice((eqPage - 1) * PAGE_SIZE, eqPage * PAGE_SIZE);

  const loadAll = useCallback(async ({ keepLoading = false } = {}) => {
    if (!keepLoading) setRefreshing(true);
    const [matRes, eqRes] = await Promise.all([
      procurementRequestService.listMaterialRequests({
        queue: matQueue,
        search: matSearch || undefined,
        projectId: matProjectId || undefined,
        limit: 50,
      }),
      procurementRequestService.listEquipmentRequests({
        queue: eqQueue,
        search: eqSearch || undefined,
        projectId: eqProjectId || undefined,
        limit: 50,
      }),
    ]);

    if (matRes.success) {
      setMaterials(matRes.data?.requests || []);
      setMaterialStats(matRes.data?.stats || materialStats);
      setMaterialProjects(matRes.data?.projects || []);
    }
    if (eqRes.success) {
      setEquipmentRequests(eqRes.data?.requests || []);
      setEquipmentStats(eqRes.data?.stats || equipmentStats);
      setEquipmentProjects(eqRes.data?.projects || []);
    }
    if (!matRes.success && !eqRes.success) {
      setError(matRes.error || eqRes.error || "Failed to load requests.");
    } else {
      setError("");
    }
    setLoading(false);
    setRefreshing(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matQueue, matSearch, matProjectId, eqQueue, eqSearch, eqProjectId]);

  useEffect(() => {
    equipmentService.getActiveSuppliers().then((res) => {
      if (res?.success && Array.isArray(res.data)) {
        setActiveSuppliers(res.data);
      }
    });
  }, []);

  useEffect(() => {
    loadAll({ keepLoading: true });
  }, [loadAll]);

  const projects = useMemo(() => {
    const byId = new Map();
    [...materialProjects, ...equipmentProjects].forEach((p) => byId.set(p.id, p));
    return [...byId.values()];
  }, [materialProjects, equipmentProjects]);

  const openDetail = async (kind, request) => {
    setDetail({ kind, data: request, loading: true });
    const response =
      kind === "material"
        ? await procurementRequestService.getMaterialRequest(request.id)
        : await procurementRequestService.getEquipmentRequest(request.id);
    if (response.success && response.data) {
      setDetail({ kind, data: response.data, loading: false });
      if (kind === "material") {
        setMaterials((c) => c.map((r) => (r.id === response.data.id ? response.data : r)));
      } else {
        setEquipmentRequests((c) => c.map((r) => (r.id === response.data.id ? response.data : r)));
      }
    } else {
      setDetail({ kind, data: request, loading: false });
    }
  };

  useEffect(() => {
    const requestId = searchParams.get("requestId");
    if (!requestId || requestParamHandledRef.current) return;
    requestParamHandledRef.current = true;
    (async () => {
      const material = await procurementRequestService.getMaterialRequest(requestId);
      if (material.success && material.data) {
        setSection("materials");
        openDetail("material", material.data);
      } else {
        const equipment = await procurementRequestService.getEquipmentRequest(requestId);
        if (equipment.success && equipment.data) {
          setSection("equipment");
          openDetail("equipment", equipment.data);
        }
      }
      setSearchParams({}, { replace: true });
    })();
    // openDetail is recreated each render; the ref guard makes this run once per deep link.
  }, [searchParams, setSearchParams]);

  const loadAvailableUnits = async () => {
    const [available, standby] = await Promise.all([
      equipmentService.getEquipment({ status: "AVAILABLE" }),
      equipmentService.getEquipment({ status: "STANDBY" }),
    ]);
    const units = [...(available.data || []), ...(standby.data || [])];
    setAvailableUnits(units);
    return units;
  };

  const openModal = async (kind, request) => {
    setModalError("");
    setModal({ kind, request });
    if (kind === "allocate" || kind === "rent") await loadAvailableUnits();
  };

  const closeModal = () => {
    if (!saving) setModal(null);
  };

  const afterSuccess = (message) => {
    setModal(null);
    notify("success", message);
    loadAll();
  };

  const submitIssueFromStock = async (form) => {
    const items = (form.items || [])
      .map(([itemId, quantity]) => ({ itemId, quantity: Number(quantity) }))
      .filter((line) => line.quantity > 0);
    if (!items.length) {
      setModalError("Enter a quantity greater than zero for at least one item in stock.");
      return;
    }
    setSaving(true);
    setModalError("");
    const response = await procurementRequestService.issueMaterialFromStock(modal.request.id, {
      items,
      notes: form.notes,
    });
    setSaving(false);
    if (response.success) {
      afterSuccess(`Issued from warehouse stock for ${modal.request.requestNumber}. Site Engineer and Project Manager notified.`);
    } else {
      setModalError(response.error || "Unable to issue from stock.");
    }
  };

  const submitPurchaseProgress = async (form) => {
    setSaving(true);
    setModalError("");
    const response = await procurementRequestService.updateMaterialProcurement(modal.request.id, {
      procurementStatus: form.procurementStatus,
      purchaseOrderRef: form.purchaseOrderRef || undefined,
      supplierName: form.supplierName || undefined,
      expectedDeliveryDate: form.expectedDeliveryDate || undefined,
      notes: form.notes || undefined,
    });
    setSaving(false);
    if (response.success) {
      afterSuccess(`${modal.request.requestNumber} marked as ${humanize(form.procurementStatus).toLowerCase()}. Site notified.`);
    } else {
      setModalError(response.error || "Unable to update procurement progress.");
    }
  };

  const submitAllocate = async (form) => {
    if (!form.equipmentId) {
      setModalError("Select the available unit to allocate.");
      return;
    }
    setSaving(true);
    setModalError("");
    const response = await procurementRequestService.allocateEquipment(modal.request.id, {
      equipmentId: form.equipmentId,
      startDate: form.startDate || undefined,
      endDate: form.endDate || undefined,
      recipientName: form.recipientName || undefined,
      gatePassRef: form.gatePassRef || undefined,
      notes: form.notes || undefined,
    });
    setSaving(false);
    if (response.success) {
      afterSuccess(`${form.equipmentCode || "Unit"} allocated for ${modal.request.requestNumber}.`);
    } else {
      setModalError(response.error || "Unable to allocate equipment.");
    }
  };

  const submitRent = async (form) => {
    setSaving(true);
    setModalError("");
    const payload = form.existingEquipmentId
      ? {
          existingEquipmentId: form.existingEquipmentId,
          dailyRateETB: form.dailyRateETB || undefined,
          supplierName: form.supplierName || undefined,
          agreementRef: form.agreementRef || undefined,
          startDate: form.startDate || undefined,
          endDate: form.endDate || undefined,
          recipientName: form.recipientName || undefined,
          notes: form.notes || undefined,
        }
      : {
          supplierId: form.supplierId || undefined,
          supplierName: form.supplierName,
          dailyRateETB: Number(form.dailyRateETB),
          equipmentName: form.equipmentName || undefined,
          model: form.model || undefined,
          agreementRef: form.agreementRef || undefined,
          serialOrPlate: form.serialOrPlate || undefined,
          startDate: form.startDate || undefined,
          endDate: form.endDate || undefined,
          recipientName: form.recipientName || undefined,
          notes: form.notes || undefined,
        };
    const response = await procurementRequestService.rentEquipment(modal.request.id, payload);
    setSaving(false);
    if (response.success) {
      afterSuccess(`Rental arranged for ${modal.request.requestNumber}.`);
    } else {
      setModalError(response.error || "Unable to arrange rental.");
    }
  };

  const submitReject = async (form) => {
    if ((form.reason || "").trim().length < 3) {
      setModalError("Enter a reason of at least 3 characters.");
      return;
    }
    setSaving(true);
    setModalError("");
    const response = await procurementRequestService.rejectEquipment(modal.request.id, { reason: form.reason });
    setSaving(false);
    if (response.success) {
      afterSuccess(`${modal.request.requestNumber} rejected. Site Engineer and Project Manager notified.`);
    } else {
      setModalError(response.error || "Unable to reject this request.");
    }
  };

  const completeEquipment = async (request) => {
    const confirmed = window.confirm(`Mark ${request.requestNumber} as completed?`);
    if (!confirmed) return;
    const response = await procurementRequestService.completeEquipment(request.id, {});
    if (response.success) {
      notify("success", `${request.requestNumber} completed.`);
      loadAll();
    } else {
      notify("error", response.error || "Unable to complete this request.");
    }
  };

  const clearModalError = () => setModalError("");

  const detailLinkedPO = detail?.kind === "material" ? getLinkedPurchaseOrder(detail.data) : null;
  const detailHasOpenPO = Boolean(
    detailLinkedPO?.orderNumber && !["CANCELLED", "CLOSED"].includes(detailLinkedPO.status)
  );
  const detailIsFulfilled =
    detail?.data?.status === "FULFILLED" || detail?.data?.procurementStatus === "FULFILLED";

  return (
    <div className="space-y-5">
      <style>{`
        @keyframes mrFadeUp { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes mrPop { from { opacity: 0; transform: scale(.97) translateY(6px); } to { opacity: 1; transform: scale(1) translateY(0); } }
        .mr-fade-up { animation: mrFadeUp .55s cubic-bezier(.22,1,.36,1) backwards; }
        .mr-pop { animation: mrPop .35s cubic-bezier(.22,1,.36,1) backwards; }
      `}</style>

      {/* Compact Executive Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mr-fade-up">
        <div>
          <h1 className="text-2xl font-black tracking-tight">Material &amp; Equipment Requests</h1>
          <p className="text-xs font-medium text-slate-400 mt-1">
            PM-approved site requests — issue from warehouse stock or create a Purchase Order for the shortfall
          </p>
        </div>

      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className={`inline-flex items-center gap-1 rounded-2xl border p-1.5 shadow-sm ${isDark ? "border-slate-800 bg-[#0d1c33]" : "border-slate-200/80 bg-white"}`}>
          <button
            onClick={() => setSection("materials")}
            className={`inline-flex h-10 items-center gap-2 rounded-xl px-4 text-xs font-bold transition ${section === "materials" ? "bg-blue-600 text-white shadow-sm" : "text-slate-500 hover:bg-slate-50 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-200"}`}
          >
            <Package className="h-4 w-4" /> Materials
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${section === "materials" ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300"}`}>{materialStats.total}</span>
          </button>
          <button
            onClick={() => setSection("equipment")}
            className={`inline-flex h-10 items-center gap-2 rounded-xl px-4 text-xs font-bold transition ${section === "equipment" ? "bg-blue-600 text-white shadow-sm" : "text-slate-500 hover:bg-slate-50 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-200"}`}
          >
            <Truck className="h-4 w-4" /> Equipment
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${section === "equipment" ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300"}`}>{equipmentStats.total}</span>
          </button>
        </div>
        <p className="hidden items-center gap-2 text-[11px] font-medium text-slate-400 xl:inline-flex">
          <Warehouse className="h-4 w-4" /> “Stock Ready” means at least one item can be issued now.
        </p>
      </div>

      {error && !loading && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-700 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-300">
          <span className="inline-flex items-center gap-2"><AlertTriangle className="h-4 w-4 shrink-0" /> {error}</span>
          <button onClick={() => loadAll()} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white px-3 text-[11px] font-bold text-amber-700 shadow-sm transition hover:bg-amber-100 dark:bg-slate-900 dark:text-amber-300">
            <RefreshCw className="h-3.5 w-3.5" /> Retry
          </button>
        </div>
      )}

      {section === "materials" && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <KpiCard label="Awaiting Action" value={materialStats.awaiting} hint="PM-approved, not started" accent="#2563eb" icon={Clock} active={matQueue === "awaiting"} onClick={() => setMatQueue(matQueue === "awaiting" ? "all" : "awaiting")} />
            <KpiCard label="In Progress" value={materialStats.processing} hint="Ordered or partially issued" accent="#2daebf" icon={ShoppingCart} active={matQueue === "processing"} onClick={() => setMatQueue(matQueue === "processing" ? "all" : "processing")} />
            <KpiCard label="Fulfilled" value={materialStats.fulfilled} hint="Issued or delivered to site" accent="#16a34a" icon={CheckCircle2} active={matQueue === "fulfilled"} onClick={() => setMatQueue(matQueue === "fulfilled" ? "all" : "fulfilled")} />
            <KpiCard label="Urgent Priority" value={materialStats.urgentAwaiting} hint="High / Critical awaiting action" accent="#ff5c00" icon={AlertTriangle} active={matQueue === "urgent"} onClick={() => setMatQueue(matQueue === "urgent" ? "all" : "urgent")} />
          </div>

          <div className={`flex flex-wrap items-center gap-2 rounded-3xl border p-3 shadow-sm ${isDark ? "border-slate-800 bg-[#0d1c33]" : "border-slate-200/80 bg-white"}`}>
            <div className={`flex h-11 min-w-[220px] flex-1 items-center gap-2.5 rounded-xl border px-3.5 transition focus-within:ring-2 focus-within:ring-blue-500/30 ${isDark ? "border-slate-700 bg-[#091426]" : "border-slate-300 bg-white"}`}>
              <Search className="h-4 w-4 shrink-0 text-slate-400" />
              <input value={matSearchInput} onChange={(e) => setMatSearchInput(e.target.value)} placeholder="Search request number, material, or project…" className="w-full bg-transparent text-xs font-medium outline-none placeholder:text-slate-400" />
            </div>
            <ProjectFilterPopover
              label="All Projects"
              value={matProjectId}
              isDark={isDark}
              onChange={setMatProjectId}
              options={[
                { value: "", label: "All Projects" },
                ...projects.map((p) => ({ value: p.id, label: p.projectName })),
              ]}
            />
            {(matQueue !== "all" || matSearch || matProjectId) && (
              <button onClick={() => { setMatQueue("all"); setMatSearchInput(""); setMatSearch(""); setMatProjectId(""); }} className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-blue-50 px-3.5 text-xs font-bold text-blue-700 transition hover:bg-blue-100 dark:bg-blue-950/50 dark:text-blue-300 dark:hover:bg-blue-950/80">
                <X className="h-3.5 w-3.5" /> Clear filters
              </button>
            )}
          </div>

          <div className={`overflow-hidden rounded-3xl border shadow-sm ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"}`}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-4 dark:border-slate-800 sm:px-5">
              <div>
                <h2 className="text-sm font-black tracking-tight">Material Requests</h2>
                <p className="mt-0.5 text-[11px] font-medium text-slate-400">Stock coverage per item — issue from stock now, or create a PO for the shortfall.</p>
              </div>
              <span className="hidden rounded-full bg-slate-100 px-3 py-1.5 text-[11px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-300 sm:inline-flex">{materials.length} shown</span>
            </div>
            {loading ? (
              <div className="flex items-center justify-center gap-2.5 p-12 text-xs font-bold text-slate-400">
                <Loader2 className="h-5 w-5 animate-spin text-blue-600" /> Loading material requests…
              </div>
            ) : materials.length === 0 ? (
              <div className="p-10 text-center sm:p-12">
                <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-3xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-300">
                  <Package className="h-7 w-7" />
                </span>
                <p className="mt-4 text-sm font-black">No material requests in this queue</p>
                <p className="mx-auto mt-1 max-w-md text-xs font-medium leading-relaxed text-slate-400">
                  {matQueue !== "all" || matSearch || matProjectId
                    ? "No requests match the current filters. Clear the filters to see the full queue."
                    : "PM-approved material requests from Site Engineers will appear here for triage."}
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <Link to="/procurement/goods-receiving" className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-4 text-xs font-bold shadow-sm transition ${isDark ? "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}>
                    <PackageCheck className="h-4 w-4" /> Open Goods Receiving
                  </Link>
                </div>
              </div>
            ) : (
              <div className="p-4 space-y-3">
                {pagedMaterials.map((request, index) => {
                  const remainingItems = (request.items || []).filter((i) => (i.remainingQuantity || 0) > 0);
                  const canIssue = request.status !== "FULFILLED" && remainingItems.some((i) => i.materialId && (i.stock || 0) > 0);
                  const allInStock = request.status !== "FULFILLED" && remainingItems.length > 0 && remainingItems.every((i) => i.materialId && (i.stock || 0) >= i.remainingQuantity);
                  const isFulfilled = request.status === "FULFILLED" || request.procurementStatus === "FULFILLED";
                  const isUrgent = URGENT.includes(request.urgency);
                  const linkedPO = getLinkedPurchaseOrder(request);
                  const hasOpenPO = Boolean(linkedPO?.orderNumber && !["CANCELLED", "CLOSED"].includes(linkedPO.status));
                  return (
                    <div
                      key={request.id}
                      style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}
                      className={`mr-fade-up flex flex-wrap items-center gap-3 rounded-3xl border border-l-4 p-4 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg ${
                        isFulfilled
                          ? "border-l-[#16a34a]"
                          : isUrgent
                          ? "border-l-[#ff5c00]"
                          : "border-l-[#2563eb]"
                      } ${isDark ? "bg-slate-950/50 border-slate-800" : "border-slate-200/90 bg-slate-50/70 shadow-sm"}`}
                    >
                      <span className="h-10 w-10 rounded-xl bg-[#2563eb]/15 text-[#2563eb] flex items-center justify-center shrink-0">
                        <Package className="w-4 h-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-xs font-black">{request.requestNumber}</p>
                          <Badge config={MATERIAL_STATUS_CONFIG[request.status]} fallback={MATERIAL_STATUS_CONFIG.APPROVED} />
                          <Badge config={PROCUREMENT_STATUS_CONFIG[request.procurementStatus || "NOT_ORDERED"]} fallback={PROCUREMENT_STATUS_CONFIG.NOT_ORDERED} />
                          <UrgencyBadge urgency={request.urgency} />
                        </div>
                        <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5 lg:grid-cols-4">
                          <div className="min-w-0">
                            <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400"><MapPin className="h-3 w-3" /> Project</p>
                            <p className="mt-0.5 truncate text-[11px] font-semibold text-slate-700 dark:text-slate-200" title={request.project?.projectName || "Project"}>{request.project?.projectName || "Project"}</p>
                          </div>
                          <div className="min-w-0">
                            <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400"><User className="h-3 w-3 text-[#2563eb]" /> Site Engineer</p>
                            <p className="mt-0.5 truncate text-[11px] font-semibold text-slate-700 dark:text-slate-200" title={request.requestedBy?.fullName || request.project?.siteEngineer?.fullName || "Site Engineer"}>{request.requestedBy?.fullName || request.project?.siteEngineer?.fullName || "Site Engineer"}</p>
                          </div>
                          <div className="min-w-0">
                            <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400"><UserCheck className="h-3 w-3 text-[#16a34a]" /> Project Manager</p>
                            <p className="mt-0.5 truncate text-[11px] font-semibold text-slate-700 dark:text-slate-200" title={request.reviewedBy?.fullName || request.project?.projectManager?.fullName || "Project Manager"}>{request.reviewedBy?.fullName || request.project?.projectManager?.fullName || "Project Manager"}</p>
                          </div>
                          <div className="min-w-0">
                            <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400"><CalendarDays className="h-3 w-3" /> Raised</p>
                            <p className="mt-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200">{formatDate(request.createdAt)}</p>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {(request.items || []).slice(0, 4).map((item) => (
                            <span key={item.id} className="inline-flex items-center gap-1 text-[10px] font-bold rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-2.5 py-0.5 text-slate-600 dark:text-slate-300">
                              {item.itemName} × {item.approvedQuantity ?? item.quantity} {item.unit}
                              <Badge config={COVERAGE_CONFIG[item.coverage] || COVERAGE_CONFIG.UNLINKED} />
                            </span>
                          ))}
                          {(request.items || []).length > 4 && (
                            <span className="text-[10px] font-bold text-slate-400">+{(request.items || []).length - 4} more</span>
                          )}
                        </div>
                        {(request.supplierName || linkedPO?.orderNumber || request.purchaseOrderRef || request.expectedDeliveryDate) && (
                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            {request.supplierName && (
                              <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                                <Building2 className="h-3 w-3 text-slate-400" /> {request.supplierName}
                              </span>
                            )}
                            {linkedPO?.orderNumber ? (
                              <span className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-700 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-300">
                                <ShoppingCart className="h-3 w-3" /> Linked PO {linkedPO.orderNumber}
                              </span>
                            ) : request.purchaseOrderRef ? (
                              <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                                External ref {request.purchaseOrderRef}
                              </span>
                            ) : null}
                            {request.expectedDeliveryDate && (
                              <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                                <CalendarDays className="h-3 w-3 text-slate-400" /> Expected {formatDate(request.expectedDeliveryDate)}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-2 shrink-0">
                        <span
                          className={`hidden sm:inline-flex px-2.5 py-1 rounded-lg text-[10px] font-black border ${
                            allInStock
                              ? "bg-[#16a34a]/10 text-[#16a34a] border-[#16a34a]/30"
                              : canIssue
                              ? "bg-amber-500/10 text-amber-600 border-amber-500/30 dark:text-amber-400"
                              : "bg-slate-500/10 text-slate-400 border-slate-500/20"
                          }`}
                          title={allInStock ? "Warehouse stock covers 100% of this request" : canIssue ? "Partial warehouse stock available — order remainder via PO" : "Zero warehouse stock — create PO from supplier"}
                        >
                          {allInStock ? "In Stock" : canIssue ? "Partial Stock" : "Order Only"}
                        </span>
                        <button onClick={() => openDetail("material", request)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer" title="View details">
                          <Eye className="w-3.5 h-3.5" /> View
                        </button>
                        {canIssue && !isFulfilled && (
                          <button onClick={() => openModal("issue", request)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[11px] font-bold bg-[#16a34a] text-white hover:bg-emerald-600 cursor-pointer" title="Issue available items from warehouse stock">
                            <Warehouse className="w-3.5 h-3.5" /> Order from Stock
                          </button>
                        )}
                        {!isFulfilled && !hasOpenPO && !allInStock && (
                          <Link
                            to={`/procurement/purchase-orders?createFrom=${encodeURIComponent(request.id)}`}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[11px] font-bold bg-[#2563eb] text-white hover:bg-blue-500 cursor-pointer"
                            title="Create a purchase order for items not covered by stock"
                          >
                            <ShoppingCart className="w-3.5 h-3.5" /> Create PO
                          </Link>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {materials.length > PAGE_SIZE && (
              <div className="px-6 py-3.5 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-400">
                  {(matPage - 1) * PAGE_SIZE + 1}–{Math.min(matPage * PAGE_SIZE, materials.length)} of {materials.length}
                </span>
                <div className="flex items-center gap-2">
                  <button type="button" disabled={matPage <= 1} onClick={() => setMatPage((p) => Math.max(1, p - 1))} className="flex items-center gap-1 px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer disabled:opacity-40">
                    <ChevronLeft className="w-4 h-4" /> Previous
                  </button>
                  <button type="button" disabled={matPage >= matTotalPages} onClick={() => setMatPage((p) => Math.min(matTotalPages, p + 1))} className="flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-[#2563eb] text-white text-xs font-bold cursor-pointer disabled:opacity-40">
                    Next <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {section === "equipment" && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <KpiCard label="Awaiting fulfilment" value={equipmentStats.awaiting} hint="PM approved" accent="#2563eb" icon={Clock} active={eqQueue === "awaiting"} onClick={() => setEqQueue(eqQueue === "awaiting" ? "all" : "awaiting")} />
            <KpiCard label="Allocated" value={equipmentStats.allocated} hint="On site / part" accent="#16a34a" icon={CheckCircle2} active={eqQueue === "allocated"} onClick={() => setEqQueue(eqQueue === "allocated" ? "all" : "allocated")} />
            <KpiCard label="Completed" value={equipmentStats.completed} hint="Closed" accent="#2daebf" icon={Truck} active={eqQueue === "completed"} onClick={() => setEqQueue(eqQueue === "completed" ? "all" : "completed")} />
            <KpiCard label="Urgent awaiting" value={equipmentStats.urgentAwaiting} hint={`${equipmentStats.rentedOnSite} rented on site`} accent="#ff5c00" icon={AlertTriangle} active={eqQueue === "urgent"} onClick={() => setEqQueue(eqQueue === "urgent" ? "all" : "urgent")} />
          </div>

          <div className={`flex flex-wrap items-center gap-2 rounded-3xl border p-3 shadow-sm ${isDark ? "border-slate-800 bg-[#0d1c33]" : "border-slate-200/80 bg-white"}`}>
            <div className={`flex h-11 min-w-[220px] flex-1 items-center gap-2.5 rounded-xl border px-3.5 transition focus-within:ring-2 focus-within:ring-blue-500/30 ${isDark ? "border-slate-700 bg-[#091426]" : "border-slate-300 bg-white"}`}>
              <Search className="h-4 w-4 shrink-0 text-slate-400" />
              <input value={eqSearchInput} onChange={(e) => setEqSearchInput(e.target.value)} placeholder="Search request number, equipment, or project…" className="w-full bg-transparent text-xs font-medium outline-none placeholder:text-slate-400" />
            </div>
            <ProjectFilterPopover
              label="All Projects"
              value={eqProjectId}
              isDark={isDark}
              onChange={setEqProjectId}
              options={[
                { value: "", label: "All Projects" },
                ...projects.map((p) => ({ value: p.id, label: p.projectName })),
              ]}
            />
            {(eqQueue !== "all" || eqSearch || eqProjectId) && (
              <button onClick={() => { setEqQueue("all"); setEqSearchInput(""); setEqSearch(""); setEqProjectId(""); }} className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-blue-50 px-3.5 text-xs font-bold text-blue-700 transition hover:bg-blue-100 dark:bg-blue-950/50 dark:text-blue-300 dark:hover:bg-blue-950/80">
                <X className="h-3.5 w-3.5" /> Clear filters
              </button>
            )}
          </div>

          <div className={`overflow-hidden rounded-3xl border shadow-sm ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"}`}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-4 dark:border-slate-800 sm:px-5">
              <div>
                <h2 className="text-sm font-black tracking-tight">Equipment Requests</h2>
                <p className="mt-0.5 text-[11px] font-medium text-slate-400">PM-approved machinery needs — allocate a company-owned unit or hire a rental.</p>
              </div>
              <span className="hidden rounded-full bg-slate-100 px-3 py-1.5 text-[11px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-300 sm:inline-flex">{equipmentRequests.length} shown</span>
            </div>
            {loading ? (
              <div className="flex items-center justify-center gap-2.5 p-12 text-xs font-bold text-slate-400">
                <Loader2 className="h-5 w-5 animate-spin text-blue-600" /> Loading equipment requests…
              </div>
            ) : equipmentRequests.length === 0 ? (
              <div className="p-10 text-center sm:p-12">
                <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-3xl bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-300">
                  <Truck className="h-7 w-7" />
                </span>
                <p className="mt-4 text-sm font-black">No equipment requests in this queue</p>
                <p className="mx-auto mt-1 max-w-md text-xs font-medium leading-relaxed text-slate-400">
                  {eqQueue !== "all" || eqSearch || eqProjectId
                    ? "No requests match the current filters. Clear the filters to see the full queue."
                    : "After PM approval, Site Engineer equipment requests will appear here."}
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <Link to="/procurement/goods-receiving" className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-4 text-xs font-bold shadow-sm transition ${isDark ? "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}>
                    <PackageCheck className="h-4 w-4" /> Open Goods Receiving
                  </Link>
                </div>
              </div>
            ) : (
              <div className="p-4 space-y-3">
                {pagedEquipment.map((request, index) => {
                  const canFulfil = ["APPROVED", "PM_APPROVED", "PENDING", "PARTIALLY_ALLOCATED"].includes(request.status);
                  const canComplete = ["ALLOCATED", "PARTIALLY_ALLOCATED"].includes(request.status);
                  const allocated = request.allocatedCount || 0;
                  const pct = request.quantity ? Math.min(100, Math.round((allocated / request.quantity) * 100)) : 0;
                  const companyMatchCount = request.availability?.companyOwned || 0;
                  const rentedMatchCount = request.availability?.rented || 0;
                  const totalFleetMatches = request.availability?.totalFleetMatches || 0;
                  const hasCompanyMatch = companyMatchCount > 0;
                  const days = durationDays(request.startDate, request.endDate);
                  const pmName = request.reviewedBy?.fullName || request.project?.projectManager?.fullName;
                  const linkedOrder = getLinkedPurchaseOrder(request);
                  const hasOpenOrder = Boolean(linkedOrder && !["CANCELLED", "CLOSED"].includes(linkedOrder.status));
                  return (
                    <div
                      key={request.id}
                      style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}
                      className={`mr-fade-up flex flex-wrap items-center gap-3 rounded-3xl border p-4 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg ${isDark ? "border-slate-800 bg-slate-950/50" : "border-slate-200/90 bg-slate-50/70"}`}
                    >
                      <span className="h-10 w-10 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                        <Truck className="w-4 h-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-xs font-black">{request.requestNumber} · {request.quantity} × {request.equipmentName}</p>
                          <Badge config={EQUIPMENT_STATUS_CONFIG[request.status]} fallback={EQUIPMENT_STATUS_CONFIG.PM_APPROVED} />
                          <UrgencyBadge urgency={request.priority} />
                          {request.equipmentType && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">
                              {humanize(request.equipmentType)}
                            </span>
                          )}
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            {["RENTED", "RENTAL"].includes(request.ownershipPreference) ? "Rental preferred" : request.ownershipPreference === "COMPANY_OWNED" ? "Company-owned preferred" : "Either ownership"}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1">
                          <span className="inline-flex items-center gap-1">
                            <Building2 className="w-3 h-3 text-slate-400" />
                            {request.project?.projectName || "Project"}{request.project?.projectCode ? ` (${request.project.projectCode})` : ""}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <User className="w-3 h-3 text-[#2563eb]" />
                            SE: <strong className={isDark ? "text-slate-200" : "text-slate-700"}>{request.requestedBy?.fullName || "Site Engineer"}</strong>
                          </span>
                          {pmName && (
                            <span className="inline-flex items-center gap-1">
                              <UserCheck className="w-3 h-3 text-[#16a34a]" />
                              PM: <strong className={isDark ? "text-slate-200" : "text-slate-700"}>{pmName}</strong>
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-slate-400" />
                            {request.location || request.project?.location || "Main site"}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <CalendarDays className="w-3 h-3 text-slate-400" />
                            {formatDate(request.startDate)} – {formatDate(request.endDate)}{days ? ` (${days}d)` : ""}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 mt-2">
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 w-32 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                              <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${pct}%` }} />
                            </div>
                            <span className="text-[10px] font-bold text-slate-400">{allocated} of {request.quantity} unit(s) fulfilled</span>
                          </div>
                          {request.availability && canFulfil && (
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                                hasCompanyMatch
                                  ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                                  : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                              }`}
                            >
                              {hasCompanyMatch
                                ? `${companyMatchCount} company unit(s) in yard${rentedMatchCount > 0 ? ` · ${rentedMatchCount} standby rental` : ""}`
                                : `No company unit in yard — Rental required${totalFleetMatches > 0 ? ` (${totalFleetMatches} similar deployed/maint.)` : ""}`}
                            </span>
                          )}
                        </div>
                        {request.allocatedEquipment && (
                          <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                            Latest unit: {request.allocatedEquipment.code} — {request.allocatedEquipment.name} ({request.allocatedEquipment.ownership === "RENTED" ? "Rented" : "Company-owned"})
                          </p>
                        )}
                        {linkedOrder?.orderNumber && (
                          <div className="mt-1.5 flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-700 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-300">
                              <FileText className="h-3 w-3" /> Linked Order {linkedOrder.orderNumber}{linkedOrder.status ? ` · ${humanize(linkedOrder.status)}` : ""}
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button onClick={() => openDetail("equipment", request)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer" title="View full request details">
                          <Eye className="w-3.5 h-3.5" /> View
                        </button>
                        {canFulfil && (
                          <>
                            {hasCompanyMatch && (
                              <button onClick={() => openModal("allocate", request)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[11px] font-bold bg-[#16a34a] text-white hover:bg-emerald-600 cursor-pointer shadow-sm" title="Allocate matched company-owned unit from yard">
                                <Truck className="w-3.5 h-3.5" /> Allocate unit
                              </button>
                            )}
                            {!hasOpenOrder && (
                              <Link
                                to={`/procurement/purchase-orders?section=equipment&createEquipmentFrom=${encodeURIComponent(request.id)}`}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[11px] font-bold bg-[#ff5c00] text-white hover:bg-orange-600 cursor-pointer shadow-sm"
                                title="Create rental / equipment order on the Orders page"
                              >
                                <ShoppingCart className="w-3.5 h-3.5" /> Rent / Create PO
                              </Link>
                            )}
                          </>
                        )}
                        {canComplete && (
                          <button onClick={() => completeEquipment(request)} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-600 text-white hover:bg-emerald-700" title="Mark completed">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Complete
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {equipmentRequests.length > PAGE_SIZE && (
              <div className="px-6 py-3.5 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-400">
                  {(eqPage - 1) * PAGE_SIZE + 1}–{Math.min(eqPage * PAGE_SIZE, equipmentRequests.length)} of {equipmentRequests.length}
                </span>
                <div className="flex items-center gap-2">
                  <button type="button" disabled={eqPage <= 1} onClick={() => setEqPage((p) => Math.max(1, p - 1))} className="flex items-center gap-1 px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer disabled:opacity-40">
                    <ChevronLeft className="w-4 h-4" /> Previous
                  </button>
                  <button type="button" disabled={eqPage >= eqTotalPages} onClick={() => setEqPage((p) => Math.min(eqTotalPages, p + 1))} className="flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-[#2563eb] text-white text-xs font-bold cursor-pointer disabled:opacity-40">
                    Next <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {detail && (
        <ModalShell isDark={isDark} title={`${detail.kind === "material" ? "Material request" : "Equipment request"}: ${detail.data.requestNumber}`} subtitle={detail.loading ? "Refreshing latest details…" : "Requested by site → approved by PM → fulfilled by Procurement"} onClose={() => setDetail(null)} saving={false} wide>
          {detail.kind === "material" ? (
            <div className="space-y-4 mt-4">
              <div className="flex flex-wrap gap-2">
                <Badge config={MATERIAL_STATUS_CONFIG[detail.data.status]} fallback={MATERIAL_STATUS_CONFIG.APPROVED} />
                <Badge config={PROCUREMENT_STATUS_CONFIG[detail.data.procurementStatus || "NOT_ORDERED"]} fallback={PROCUREMENT_STATUS_CONFIG.NOT_ORDERED} />
                <UrgencyBadge urgency={detail.data.urgency} />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                <div className={`p-3 rounded-2xl border ${isDark ? "border-slate-800 bg-slate-950/60" : "border-slate-200 bg-slate-50"}`}>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Project &amp; Code</span>
                  <span className="font-black block truncate mt-0.5">{detail.data.project?.projectName || "—"}</span>
                  <span className="text-[10px] text-slate-400">{detail.data.project?.projectCode || "—"}</span>
                </div>
                <div className={`p-3 rounded-2xl border ${isDark ? "border-slate-800 bg-slate-950/60" : "border-slate-200 bg-slate-50"}`}>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Requested By</span>
                  <span className="font-black block truncate mt-0.5">{detail.data.requestedBy?.fullName || "Site Engineer"}</span>
                  <span className="text-[10px] text-slate-400">{formatDate(detail.data.createdAt)}</span>
                </div>
                <div className={`p-3 rounded-2xl border ${isDark ? "border-slate-800 bg-slate-950/60" : "border-slate-200 bg-slate-50"}`}>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">PM Reviewer</span>
                  <span className="font-black block truncate mt-0.5">{detail.data.reviewedBy?.fullName || "Approved"}</span>
                  <span className="text-[10px] text-slate-400">
                    {detail.data.requiredDate ? `Needed ${formatDate(detail.data.requiredDate)}` : "Standard schedule"}
                  </span>
                </div>
              </div>

              {(detail.data.requestedMaterials || detail.data.notes || detail.data.reviewNotes) && (
                <div className={`p-3.5 rounded-2xl border text-xs space-y-1.5 ${isDark ? "border-slate-800 bg-slate-950/50" : "border-slate-200 bg-slate-50"}`}>
                  {detail.data.requestedMaterials && (
                    <p><strong className="text-slate-400">Summary:</strong> {detail.data.requestedMaterials}</p>
                  )}
                  {detail.data.notes && (
                    <p><strong className="text-slate-400">Site Notes:</strong> {detail.data.notes}</p>
                  )}
                  {detail.data.reviewNotes && (
                    <p><strong className="text-slate-400">PM Review Notes:</strong> {detail.data.reviewNotes}</p>
                  )}
                </div>
              )}

              <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-900/60 text-[10px] uppercase tracking-wide text-slate-400">
                    <tr>
                      <th className="px-3 py-2.5 font-black">Item</th>
                      <th className="px-3 py-2.5 font-black">Requested</th>
                      <th className="px-3 py-2.5 font-black">Approved</th>
                      <th className="px-3 py-2.5 font-black">In Stock</th>
                      <th className="px-3 py-2.5 font-black">Issued</th>
                      <th className="px-3 py-2.5 font-black">Remaining</th>
                      <th className="px-3 py-2.5 font-black">Coverage</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                    {(detail.data.items || []).map((item) => (
                      <tr key={item.id}>
                        <td className="px-3 py-2.5">
                          <p className="font-bold">{item.itemName}</p>
                          <p className="text-[10px] text-slate-400">{item.stockCode || "Not linked to catalogue"}</p>
                        </td>
                        <td className="px-3 py-2.5 font-semibold text-slate-400">{item.quantity} {item.unit}</td>
                        <td className="px-3 py-2.5 font-bold">{item.approvedQuantity ?? item.quantity} {item.unit}</td>
                        <td className="px-3 py-2.5 font-semibold">{item.stock === null || item.stock === undefined ? "—" : `${item.stock} ${item.unit}`}</td>
                        <td className="px-3 py-2.5 font-semibold text-[#16a34a]">{item.issuedQuantity || 0}</td>
                        <td className="px-3 py-2.5 font-black text-[#2563eb]">{item.remainingQuantity ?? 0}</td>
                        <td className="px-3 py-2.5"><Badge config={COVERAGE_CONFIG[item.coverage] || COVERAGE_CONFIG.UNLINKED} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {(detail.data.supplierName || detailLinkedPO?.orderNumber || detail.data.purchaseOrderRef || detail.data.expectedDeliveryDate || detail.data.totalEstimatedCost) && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                  {detail.data.totalEstimatedCost ? (
                    <div className={`p-3 rounded-2xl border ${isDark ? "border-slate-800 bg-slate-950/60" : "border-slate-200 bg-slate-50"}`}>
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">Estimated Cost</span>
                      <span className="font-black text-[#2563eb]">{formatMoney(detail.data.totalEstimatedCost)}</span>
                    </div>
                  ) : null}
                  {detail.data.supplierName && (
                    <div className={`p-3 rounded-2xl border ${isDark ? "border-slate-800 bg-slate-950/60" : "border-slate-200 bg-slate-50"}`}>
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">Supplier</span>
                      <span className="font-bold truncate block">{detail.data.supplierName}</span>
                    </div>
                  )}
                  {(detailLinkedPO?.orderNumber || detail.data.purchaseOrderRef) && (
                    <div className={`p-3 rounded-2xl border ${isDark ? "border-slate-800 bg-slate-950/60" : "border-slate-200 bg-slate-50"}`}>
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">PO Reference</span>
                      <span className="font-mono font-bold block">{detailLinkedPO?.orderNumber || detail.data.purchaseOrderRef}</span>
                    </div>
                  )}
                </div>
              )}

              <div>
                <h3 className="text-[11px] font-black uppercase tracking-wide text-slate-400 mb-2">Timeline</h3>
                <Timeline history={detail.data.approvalHistory} />
              </div>
            </div>
          ) : (
            <div className="space-y-4 mt-4">
              <div className="flex flex-wrap gap-2">
                <Badge config={EQUIPMENT_STATUS_CONFIG[detail.data.status]} fallback={EQUIPMENT_STATUS_CONFIG.PM_APPROVED} />
                <UrgencyBadge urgency={detail.data.priority} />
                {detail.data.equipmentType && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">
                    {humanize(detail.data.equipmentType)}
                  </span>
                )}
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {["RENTED", "RENTAL"].includes(detail.data.ownershipPreference) ? "Rental preferred" : detail.data.ownershipPreference === "COMPANY_OWNED" ? "Company-owned preferred" : "Either ownership"}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div className={`p-3 rounded-2xl border ${isDark ? "border-slate-800 bg-slate-950/60" : "border-slate-200 bg-slate-50"}`}>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Equipment Requested</span>
                  <span className="font-black block truncate mt-0.5">{detail.data.quantity} × {detail.data.equipmentName}</span>
                  <span className="text-[10px] text-slate-400">Fulfilled: {detail.data.allocatedCount || 0} / {detail.data.quantity} unit(s)</span>
                </div>
                <div className={`p-3 rounded-2xl border ${isDark ? "border-slate-800 bg-slate-950/60" : "border-slate-200 bg-slate-50"}`}>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Project &amp; Site Zone</span>
                  <span className="font-black block truncate mt-0.5">{detail.data.project?.projectName || "—"}</span>
                  <span className="text-[10px] text-slate-400">{detail.data.location || detail.data.project?.location || "Main site"}</span>
                </div>
                <div className={`p-3 rounded-2xl border ${isDark ? "border-slate-800 bg-slate-950/60" : "border-slate-200 bg-slate-50"}`}>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Schedule Window</span>
                  <span className="font-bold block mt-0.5">{formatDate(detail.data.startDate)} – {formatDate(detail.data.endDate)}</span>
                  <span className="text-[10px] text-slate-400">
                    {durationDays(detail.data.startDate, detail.data.endDate) ? `${durationDays(detail.data.startDate, detail.data.endDate)} day(s) required` : "Duration not set"}
                  </span>
                </div>
                <div className={`p-3 rounded-2xl border ${isDark ? "border-slate-800 bg-slate-950/60" : "border-slate-200 bg-slate-50"}`}>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Site Engineer (Requester)</span>
                  <span className="font-black block truncate mt-0.5">{detail.data.requestedBy?.fullName || "—"}</span>
                  <span className="text-[10px] text-slate-400 truncate block">{detail.data.requestedBy?.email || "Site Engineer"}</span>
                </div>
                <div className={`p-3 rounded-2xl border ${isDark ? "border-slate-800 bg-slate-950/60" : "border-slate-200 bg-slate-50"}`}>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Project Manager (Approver)</span>
                  <span className="font-black block truncate mt-0.5">
                    {detail.data.reviewedBy?.fullName || detail.data.project?.projectManager?.fullName || "—"}
                  </span>
                  <span className="text-[10px] text-slate-400 truncate block">
                    {detail.data.reviewedBy?.email || detail.data.project?.projectManager?.email || "Project Manager"}
                  </span>
                </div>
                <div className={`p-3 rounded-2xl border ${isDark ? "border-slate-800 bg-slate-950/60" : "border-slate-200 bg-slate-50"}`}>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Activity / Task Link</span>
                  <span className="font-bold block truncate mt-0.5">{detail.data.relatedActivityName || "General site works"}</span>
                  <span className="text-[10px] text-slate-400">{detail.data.reviewedAt ? `Approved ${formatDate(detail.data.reviewedAt)}` : "Awaiting fulfilment"}</span>
                </div>
              </div>
              {detail.data.justification && (
                <div className={`p-3.5 rounded-2xl border text-xs ${isDark ? "border-slate-800 bg-slate-950/50" : "border-slate-200 bg-slate-50"}`}>
                  <strong className="text-slate-400 block mb-0.5">Site Engineer Justification:</strong>
                  <p>{detail.data.justification}</p>
                </div>
              )}
              {detail.data.reviewNotes && (
                <div className={`p-3.5 rounded-2xl border text-xs ${isDark ? "border-slate-800 bg-slate-950/50" : "border-slate-200 bg-slate-50"}`}>
                  <strong className="text-slate-400 block mb-0.5">Project Manager Review Note:</strong>
                  <p>{detail.data.reviewNotes}</p>
                </div>
              )}
              {detail.data.availability && (
                <div className={`p-3.5 rounded-2xl border text-xs ${
                  detail.data.availability.companyOwned > 0
                    ? "border-emerald-200 bg-emerald-50/70 dark:border-emerald-900 dark:bg-emerald-950/20"
                    : "border-amber-200 bg-amber-50/70 dark:border-amber-900 dark:bg-amber-950/20"
                }`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black">
                      Yard Fleet Check: {detail.data.availability.companyOwned} company-owned · {detail.data.availability.rented} standby rented available
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wide">
                      {detail.data.availability.companyOwned > 0 ? "Ready to allocate" : "Rental required"}
                    </span>
                  </div>
                  {(detail.data.availability.companyUnits || []).length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {detail.data.availability.companyUnits.map((u) => (
                        <span key={u.id} className="px-2 py-1 rounded-lg text-[10px] font-bold bg-white/90 dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800">
                          {u.code} · {u.name}{u.model ? ` (${u.model})` : ""}
                        </span>
                      ))}
                    </div>
                  )}
                  {detail.data.availability.companyOwned === 0 && (
                    <p className="mt-1 text-[11px] font-semibold opacity-85">
                      No matching company-owned unit is currently available in the yard
                      {detail.data.availability.totalFleetMatches > 0 ? ` (${detail.data.availability.totalFleetMatches} similar unit(s) are deployed on site or under maintenance)` : ""}. Use Rent to hire from a supplier.
                    </p>
                  )}
                </div>
              )}
              {detail.data.allocatedEquipment && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 dark:border-emerald-900 px-3 py-2.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                  Latest allocated unit: {detail.data.allocatedEquipment.code} — {detail.data.allocatedEquipment.name}
                  {detail.data.allocatedEquipment.model ? ` · ${detail.data.allocatedEquipment.model}` : ""}
                  {" · "}{detail.data.allocatedEquipment.ownership === "RENTED" ? "Rented" : "Company-owned"}
                  {detail.data.allocatedEquipment.supplierName ? ` · ${detail.data.allocatedEquipment.supplierName}` : ""}
                </div>
              )}
              <div>
                <h3 className="text-[11px] font-black uppercase tracking-wide text-slate-400 mb-2">Timeline</h3>
                <Timeline history={detail.data.approvalHistory} />
              </div>
            </div>
          )}
          <div className="flex justify-end mt-5">
            <button onClick={() => setDetail(null)} className="px-4 py-2 rounded-lg text-xs font-bold bg-blue-600 text-white hover:bg-blue-700">Done</button>
          </div>
        </ModalShell>
      )}

      {modal?.kind === "issue" && (
        <IssueFromStockModal isDark={isDark} request={modal.request} saving={saving} error={modalError} onClose={closeModal} onSubmit={submitIssueFromStock} onClearError={clearModalError} />
      )}
      {modal?.kind === "purchase" && (
        <PurchaseProgressModal isDark={isDark} request={modal.request} suppliers={activeSuppliers} saving={saving} error={modalError} onClose={closeModal} onSubmit={submitPurchaseProgress} />
      )}
      {modal?.kind === "allocate" && (
        <AllocateModal isDark={isDark} request={modal.request} saving={saving} error={modalError} onClose={closeModal} onSubmit={submitAllocate} />
      )}
      {modal?.kind === "rent" && (
        <RentModal isDark={isDark} request={modal.request} suppliers={activeSuppliers} saving={saving} error={modalError} onClose={closeModal} onSubmit={submitRent} />
      )}
      {modal?.kind === "reject" && (
        <RejectModal isDark={isDark} request={modal.request} saving={saving} error={modalError} onClose={closeModal} onSubmit={submitReject} />
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 z-[80] max-w-sm">
          <div className={`mr-pop flex items-start gap-2.5 rounded-2xl px-4 py-3.5 text-xs font-semibold text-white shadow-xl ring-1 ring-black/5 ${toast.tone === "error" ? "bg-rose-600" : "bg-emerald-600"}`}>
            {toast.tone === "error" ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />}
            <span className="leading-relaxed">{toast.message}</span>
          </div>
        </div>
      )}
    </div>
  );
}

function IssueFromStockModal({ isDark, request, saving, error, onClose, onSubmit, onClearError }) {
  const [quantities, setQuantities] = useState(() => {
    const initial = {};
    (request.items || []).forEach((item) => {
      if (item.materialId && item.stock > 0 && item.remainingQuantity > 0) {
        initial[item.id] = String(Math.min(item.remainingQuantity, item.stock));
      }
    });
    return initial;
  });
  const [notes, setNotes] = useState("");
  const inputClass = inputClassFor(isDark);

  const fillMaxAvailable = () => {
    const next = {};
    (request.items || []).forEach((item) => {
      if (item.materialId && (item.stock || 0) > 0 && item.remainingQuantity > 0) {
        next[item.id] = String(Math.min(item.remainingQuantity, item.stock));
      }
    });
    onClearError();
    setQuantities(next);
  };

  return (
    <ModalShell isDark={isDark} title={`Issue Warehouse Stock — ${request.requestNumber}`} subtitle={`${request.project?.projectName || "Project"} · Stock is deducted immediately and a Store Issue Voucher (SIV) is logged.`} onClose={onClose} saving={saving} wide>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit({ items: Object.entries(quantities), notes });
        }}
        className="mt-4 space-y-3.5"
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-slate-400">Specify issue quantity per item</span>
          <button
            type="button"
            onClick={fillMaxAvailable}
            className="text-[11px] font-bold text-[#16a34a] hover:underline cursor-pointer"
          >
            Fill Max Available
          </button>
        </div>

        {(request.items || []).map((item) => {
          const issuable = Boolean(item.materialId) && (item.stock || 0) > 0 && item.remainingQuantity > 0;
          const unitPrice = Number(item.catalogueUnitPrice || item.effectiveUnitPrice || item.estimatedUnitCost || 0);
          const issueQty = Number(quantities[item.id] || 0);
          const lineTotal = issueQty * unitPrice;
          return (
            <div
              key={item.id}
              className={`flex flex-wrap items-center gap-3 rounded-2xl border p-3.5 ${
                issuable
                  ? isDark
                    ? "border-[#16a34a]/35 bg-[#16a34a]/5"
                    : "border-[#16a34a]/30 bg-[#16a34a]/[0.03]"
                  : isDark
                  ? "border-slate-800 bg-slate-950/40 opacity-70"
                  : "border-slate-200 bg-slate-50 opacity-75"
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="text-xs font-black">{item.itemName}</p>
                  <Badge config={COVERAGE_CONFIG[item.coverage] || COVERAGE_CONFIG.UNLINKED} />
                </div>
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1">
                  Approved: <strong>{item.approvedQuantity ?? item.quantity} {item.unit}</strong> · Issued: {item.issuedQuantity || 0} · Remaining: <strong className="text-[#2563eb]">{item.remainingQuantity}</strong>
                  {" · "}In Warehouse:{" "}
                  <strong className={(item.stock || 0) > 0 ? "text-[#16a34a]" : "text-[#ff5c00]"}>
                    {item.stock === null || item.stock === undefined ? "Not linked" : `${item.stock} ${item.unit}`}
                  </strong>
                  {" · "}Unit Price:{" "}
                  <strong className="font-mono text-slate-800 dark:text-slate-200">
                    {unitPrice > 0 ? `ETB ${unitPrice.toLocaleString()}` : "Not set"}
                  </strong>
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                {unitPrice > 0 && issueQty > 0 && (
                  <span className="text-xs font-mono font-extrabold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                    ETB {lineTotal.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                  </span>
                )}
                <input
                  type="number"
                  min="0"
                  step="any"
                  disabled={!issuable || saving}
                  value={quantities[item.id] || ""}
                  onChange={(e) => {
                    onClearError();
                    setQuantities((c) => ({ ...c, [item.id]: e.target.value }));
                  }}
                  className={`${inputClass} w-28 mt-0 disabled:opacity-40`}
                  placeholder="Qty"
                />
              </div>
            </div>
          );
        })}

        {(() => {
          const totalValue = (request.items || []).reduce((sum, item) => {
            const unitPrice = Number(item.catalogueUnitPrice || item.effectiveUnitPrice || item.estimatedUnitCost || 0);
            const qty = Number(quantities[item.id] || 0);
            return sum + qty * unitPrice;
          }, 0);
          return (
            <div className={`flex items-center justify-between rounded-xl border px-4 py-2.5 ${isDark ? "border-emerald-500/30 bg-emerald-500/10" : "border-emerald-200 bg-emerald-50/70"}`}>
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200">Total Warehouse Issue Value</span>
              <span className="text-sm font-black font-mono text-emerald-700 dark:text-emerald-400">
                ETB {totalValue.toLocaleString(undefined, { maximumFractionDigits: 2 })}
              </span>
            </div>
          );
        })()}

        <label className="block">
          <span className={labelClass}>Store Issue Notes / Gate Pass Ref (optional)</span>
          <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} placeholder="e.g. Gate pass #GP-204 issued to site storekeeper" />
        </label>
        {error && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">{error}</p>}
        <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-400">
          <Clock className="w-3.5 h-3.5" /> Partial issues stay open — remaining quantities can be ordered from a supplier.
        </div>
        <div className="flex justify-end gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
          <button type="button" onClick={onClose} disabled={saving} className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">Cancel</button>
          <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-bold bg-[#16a34a] text-white hover:bg-emerald-600 disabled:opacity-60 cursor-pointer">
            <Warehouse className="w-3.5 h-3.5" /> {saving ? "Issuing…" : "Confirm Stock Issue"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

function PurchaseProgressModal({ isDark, request, suppliers = [], saving, error, onClose, onSubmit }) {
  const [form, setForm] = useState({
    procurementStatus: request.procurementStatus === "NOT_ORDERED" || !request.procurementStatus ? "ORDERED" : request.procurementStatus,
    purchaseOrderRef: request.purchaseOrderRef || "",
    supplierName: request.supplierName || "",
    expectedDeliveryDate: request.expectedDeliveryDate ? String(request.expectedDeliveryDate).slice(0, 10) : "",
    notes: "",
  });
  const [supplierOpen, setSupplierOpen] = useState(false);
  const [supplierQuery, setSupplierQuery] = useState("");
  const inputClass = inputClassFor(isDark);

  const filteredSuppliers = suppliers.filter((s) =>
    `${s.name} ${s.city || ""}`.toLowerCase().includes(supplierQuery.trim().toLowerCase())
  );

  const itemsToOrder = (request.items || []).filter((i) => i.remainingQuantity > 0);
  const linkedPO = getLinkedPurchaseOrder(request);

  return (
    <ModalShell isDark={isDark} title={`Track delivery progress — ${request.requestNumber}`} subtitle={`${request.project?.projectName || "Project"} · Update supplier/delivery status for an external or manually tracked order. For a system commitment, create or open the Purchase Order instead.`} onClose={onClose} saving={saving} wide>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(form);
        }}
        className="mt-4 space-y-4"
      >
        {itemsToOrder.length > 0 && (
          <div className={`p-3 rounded-2xl border ${isDark ? "border-slate-800 bg-slate-950/60" : "border-slate-200 bg-slate-50"}`}>
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-2">
              Items Remaining to Order ({itemsToOrder.length})
            </span>
            <div className="flex flex-wrap gap-1.5">
              {itemsToOrder.map((item) => (
                <span key={item.id} className="px-2.5 py-1 rounded-lg bg-[#2563eb]/10 text-[#2563eb] text-[11px] font-bold">
                  {item.itemName}: {item.remainingQuantity} {item.unit}
                </span>
              ))}
            </div>
          </div>
        )}

        {linkedPO?.orderNumber && (
          <div className={`p-3 rounded-2xl border text-[11px] font-semibold ${isDark ? "border-blue-900 bg-blue-950/30 text-blue-200" : "border-blue-200 bg-blue-50 text-blue-800"}`}>
            This request already has system Purchase Order <strong>{linkedPO.orderNumber}</strong>. Saving here only updates request progress — it does not change PO lines, VAT, GM approval, issue status, or goods receiving. Use <strong>View PO</strong> on the request row for the commercial record.
          </div>
        )}

        <div>
          <span className={labelClass}>Order &amp; Delivery Stage</span>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 mt-1.5">
            {[
              { value: "ORDERED", label: "Ordered" },
              { value: "IN_TRANSIT", label: "In Transit" },
              { value: "DELIVERED", label: "Delivered" },
              { value: "FULFILLED", label: "Fulfilled" },
              { value: "CANCELLED", label: "Cancelled" },
            ].map((st) => {
              const active = form.procurementStatus === st.value;
              return (
                <button
                  key={st.value}
                  type="button"
                  onClick={() => setForm((c) => ({ ...c, procurementStatus: st.value }))}
                  className={`py-2 px-2 rounded-xl border text-[11px] font-bold transition-all cursor-pointer ${
                    active
                      ? st.value === "CANCELLED"
                        ? "bg-rose-600 text-white border-rose-600"
                        : st.value === "FULFILLED"
                        ? "bg-[#16a34a] text-white border-[#16a34a]"
                        : "bg-[#2563eb] text-white border-[#2563eb]"
                      : isDark
                      ? "border-slate-800 bg-slate-950/50 text-slate-300 hover:border-slate-700"
                      : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                  }`}
                >
                  {st.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block">
            <span className={labelClass}>External / manual PO reference (optional)</span>
            <input value={form.purchaseOrderRef} onChange={(e) => setForm((c) => ({ ...c, purchaseOrderRef: e.target.value }))} className={inputClass} placeholder="Supplier quote or external PO no." />
          </label>

          {/* Searchable Active Suppliers Dropdown */}
          <div className="relative">
            <span className={labelClass}>Supplier (Active Directory)</span>
            <button
              type="button"
              onClick={() => setSupplierOpen((p) => !p)}
              className={`mt-1 w-full flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs font-bold text-left cursor-pointer ${
                isDark ? "bg-[#091426] border-slate-700 text-slate-100" : "bg-white border-slate-300 text-slate-800"
              }`}
            >
              <span className="truncate">{form.supplierName || "Select registered supplier…"}</span>
              <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-60" />
            </button>

            {supplierOpen && (
              <div className={`absolute left-0 right-0 mt-1.5 rounded-2xl border shadow-2xl z-50 overflow-hidden ${isDark ? "bg-slate-950 border-slate-800" : "bg-white border-slate-200"}`}>
                <div className="p-2 border-b border-slate-200/70 dark:border-slate-800">
                  <input
                    type="text"
                    autoFocus
                    placeholder="Search supplier or type custom..."
                    value={supplierQuery}
                    onChange={(e) => setSupplierQuery(e.target.value)}
                    className={`w-full px-2.5 py-1.5 rounded-lg text-xs focus:outline-none ${isDark ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-900"}`}
                  />
                </div>
                <div className="max-h-48 overflow-y-auto p-1 space-y-0.5">
                  {filteredSuppliers.map((sup) => (
                    <button
                      key={sup.id}
                      type="button"
                      onClick={() => {
                        setForm((c) => ({ ...c, supplierName: sup.name }));
                        setSupplierOpen(false);
                        setSupplierQuery("");
                      }}
                      className={`w-full text-left px-3 py-2 rounded-xl text-xs transition-colors cursor-pointer ${
                        form.supplierName === sup.name
                          ? "bg-[#2563eb] text-white"
                          : isDark
                          ? "hover:bg-slate-800 text-slate-200"
                          : "hover:bg-slate-100 text-slate-700"
                      }`}
                    >
                      <div className="font-bold truncate">{sup.name}</div>
                      <div className="text-[10px] opacity-75 truncate">
                        {[sup.city, sup.phone, sup.paymentTerms].filter(Boolean).join(" · ") || "Active Supplier"}
                      </div>
                    </button>
                  ))}
                  {supplierQuery.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        setForm((c) => ({ ...c, supplierName: supplierQuery.trim() }));
                        setSupplierOpen(false);
                        setSupplierQuery("");
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold text-[#2563eb] hover:bg-[#2563eb]/10 cursor-pointer"
                    >
                      Use custom supplier: &ldquo;{supplierQuery.trim()}&rdquo;
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        <label className="block">
          <span className={labelClass}>Expected Delivery Date</span>
          <input type="date" value={form.expectedDeliveryDate} onChange={(e) => setForm((c) => ({ ...c, expectedDeliveryDate: e.target.value }))} className={inputClass} />
        </label>
        <label className="block">
          <span className={labelClass}>Order &amp; Gate Delivery Notes</span>
          <textarea rows={2} value={form.notes} onChange={(e) => setForm((c) => ({ ...c, notes: e.target.value }))} className={inputClass} placeholder="Delivery terms, gate instructions, contact…" />
        </label>
        {error && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">{error}</p>}
        <div className="flex justify-end gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
          <button type="button" onClick={onClose} disabled={saving} className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">Cancel</button>
          <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-bold bg-[#2563eb] text-white hover:bg-blue-500 disabled:opacity-60 cursor-pointer">
            <ShoppingCart className="w-3.5 h-3.5" /> {saving ? "Saving…" : "Save delivery progress"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

function AllocateModal({ isDark, request, saving, error, onClose, onSubmit }) {
  const matchedUnits = request.availability?.companyUnits || [];
  const [form, setForm] = useState(() => ({
    equipmentId: matchedUnits[0]?.id || "",
    equipmentCode: matchedUnits[0]?.code || "",
    startDate: request.startDate ? String(request.startDate).slice(0, 10) : "",
    endDate: request.endDate ? String(request.endDate).slice(0, 10) : "",
    recipientName: request.requestedBy?.fullName || "",
    gatePassRef: "",
    notes: "",
  }));
  const inputClass = inputClassFor(isDark);
  const pmName = request.reviewedBy?.fullName || request.project?.projectManager?.fullName;

  return (
    <ModalShell
      isDark={isDark}
      title={`Allocate Company Unit — ${request.requestNumber}`}
      subtitle={`${request.project?.projectName || "Project"} · ${request.location || "Main site"}`}
      onClose={onClose}
      saving={saving}
      wide
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(form);
        }}
        className="mt-4 space-y-3.5"
      >
        <div className={`rounded-2xl border p-3.5 text-xs ${isDark ? "border-slate-800 bg-slate-950/60" : "border-slate-200 bg-slate-50"}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-400 block">Requested Equipment</span>
              <span className="font-black text-sm">{request.quantity} × {request.equipmentName}</span>
            </div>
            {request.equipmentType && (
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">
                {humanize(request.equipmentType)}
              </span>
            )}
          </div>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <span>Site Engineer: <strong className={isDark ? "text-slate-200" : "text-slate-700"}>{request.requestedBy?.fullName || "—"}</strong></span>
            {pmName && <span>Approved by PM: <strong className={isDark ? "text-slate-200" : "text-slate-700"}>{pmName}</strong></span>}
          </div>
        </div>

        <div>
          <span className={labelClass}>Matched Company-Owned Units in Yard ({matchedUnits.length})</span>
          {matchedUnits.length === 0 ? (
            <div className="mt-1.5 rounded-2xl border border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/30 p-3 text-xs font-bold text-amber-800 dark:text-amber-300">
              No matching company-owned units are currently available in the yard. Close this and use Rent instead.
            </div>
          ) : (
            <div className="mt-1.5 space-y-2 max-h-52 overflow-y-auto">
              {matchedUnits.map((unit) => {
                const selected = form.equipmentId === unit.id;
                return (
                  <button
                    key={unit.id}
                    type="button"
                    onClick={() => setForm((c) => ({ ...c, equipmentId: unit.id, equipmentCode: unit.code }))}
                    className={`w-full text-left rounded-2xl border p-3 transition cursor-pointer flex items-center justify-between gap-3 ${
                      selected
                        ? "border-[#2563eb] bg-blue-50/70 dark:bg-blue-950/30 ring-1 ring-[#2563eb]"
                        : isDark
                          ? "border-slate-800 bg-slate-950/50 hover:border-slate-700"
                          : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-black">
                        {unit.code} — {unit.name}
                      </p>
                      <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        {[unit.model, unit.serialOrPlate ? `Plate/SN: ${unit.serialOrPlate}` : null, unit.condition ? `Condition: ${humanize(unit.condition)}` : null].filter(Boolean).join(" · ") || humanize(unit.category)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                        {humanize(unit.status)}
                      </span>
                      <span className={`h-4 w-4 rounded-full border flex items-center justify-center ${selected ? "border-[#2563eb] bg-[#2563eb] text-white" : "border-slate-300 dark:border-slate-600"}`}>
                        {selected && <Check className="w-2.5 h-2.5" />}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className={labelClass}>Dispatch From</span>
            <input type="date" value={form.startDate} onChange={(e) => setForm((c) => ({ ...c, startDate: e.target.value }))} className={inputClass} />
          </label>
          <label className="block">
            <span className={labelClass}>Until</span>
            <input type="date" value={form.endDate} min={form.startDate} onChange={(e) => setForm((c) => ({ ...c, endDate: e.target.value }))} className={inputClass} />
          </label>
          <label className="block">
            <span className={labelClass}>Receiving Site Engineer</span>
            <input value={form.recipientName} onChange={(e) => setForm((c) => ({ ...c, recipientName: e.target.value }))} className={inputClass} placeholder="Site Engineer name" />
          </label>
          <label className="block">
            <span className={labelClass}>Gate Pass Ref (Optional)</span>
            <input value={form.gatePassRef} onChange={(e) => setForm((c) => ({ ...c, gatePassRef: e.target.value }))} className={inputClass} placeholder="Auto-generated if blank" />
          </label>
        </div>
        <label className="block">
          <span className={labelClass}>Dispatch &amp; Handover Notes</span>
          <textarea rows={2} value={form.notes} onChange={(e) => setForm((c) => ({ ...c, notes: e.target.value }))} className={inputClass} placeholder="Low-bed transport, operator assignment, site gate…" />
        </label>
        {error && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">{error}</p>}
        <div className="flex justify-end gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
          <button type="button" onClick={onClose} disabled={saving} className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">Cancel</button>
          <button type="submit" disabled={saving || matchedUnits.length === 0 || !form.equipmentId} className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-bold bg-[#2563eb] text-white hover:bg-blue-500 disabled:opacity-60 cursor-pointer">
            <Truck className="w-3.5 h-3.5" /> {saving ? "Allocating…" : "Dispatch & Allocate Unit"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

function RentModal({ isDark, request, suppliers = [], saving, error, onClose, onSubmit }) {
  const matchedRentedUnits = request.availability?.rentedUnits || [];
  const [useExisting, setUseExisting] = useState(false);
  const [supplierOpen, setSupplierOpen] = useState(false);
  const [supplierQuery, setSupplierQuery] = useState("");
  const supplierBoxRef = useRef(null);
  const [form, setForm] = useState({
    existingEquipmentId: matchedRentedUnits[0]?.id || "",
    supplierId: "",
    supplierName: "",
    dailyRateETB: "",
    agreementRef: "",
    equipmentName: request.equipmentName || "",
    model: "",
    serialOrPlate: "",
    startDate: request.startDate ? String(request.startDate).slice(0, 10) : "",
    endDate: request.endDate ? String(request.endDate).slice(0, 10) : "",
    recipientName: request.requestedBy?.fullName || "",
    notes: "",
  });
  const inputClass = inputClassFor(isDark);
  const pmName = request.reviewedBy?.fullName || request.project?.projectManager?.fullName;
  const days = durationDays(form.startDate, form.endDate);
  const estTotal = days && Number(form.dailyRateETB) > 0 ? days * Number(form.dailyRateETB) * (request.quantity || 1) : null;

  useEffect(() => {
    const onOutside = (e) => {
      if (supplierBoxRef.current && !supplierBoxRef.current.contains(e.target)) {
        setSupplierOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  const filteredSuppliers = useMemo(() => {
    const q = supplierQuery.trim().toLowerCase();
    if (!q) return suppliers;
    return suppliers.filter((s) =>
      [s.name, s.code, s.city, s.contactPerson].some((f) => String(f || "").toLowerCase().includes(q))
    );
  }, [suppliers, supplierQuery]);

  return (
    <ModalShell
      isDark={isDark}
      title={`Arrange Equipment Rental — ${request.requestNumber}`}
      subtitle={`${request.project?.projectName || "Project"} · ${request.location || "Main site"}`}
      onClose={onClose}
      saving={saving}
      wide
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(useExisting ? { ...form, existingEquipmentId: form.existingEquipmentId } : { ...form, existingEquipmentId: "" });
        }}
        className="mt-4 space-y-3.5"
      >
        <div className={`rounded-2xl border p-3.5 text-xs ${isDark ? "border-slate-800 bg-slate-950/60" : "border-slate-200 bg-slate-50"}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-400 block">Requested Equipment</span>
              <span className="font-black text-sm">{request.quantity} × {request.equipmentName}</span>
            </div>
            {request.equipmentType && (
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">
                {humanize(request.equipmentType)}
              </span>
            )}
          </div>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <span>Site Engineer: <strong className={isDark ? "text-slate-200" : "text-slate-700"}>{request.requestedBy?.fullName || "—"}</strong></span>
            {pmName && <span>Approved by PM: <strong className={isDark ? "text-slate-200" : "text-slate-700"}>{pmName}</strong></span>}
          </div>
        </div>

        {matchedRentedUnits.length > 0 && (
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setUseExisting(false)} className={`px-3 py-2 rounded-xl text-xs font-black border cursor-pointer ${!useExisting ? "bg-[#ff5c00] text-white border-[#ff5c00]" : "border-slate-200 dark:border-slate-700 text-slate-500"}`}>
              Hire from rental supplier
            </button>
            <button type="button" onClick={() => setUseExisting(true)} className={`px-3 py-2 rounded-xl text-xs font-black border cursor-pointer ${useExisting ? "bg-[#ff5c00] text-white border-[#ff5c00]" : "border-slate-200 dark:border-slate-700 text-slate-500"}`}>
              Use standby yard rental ({matchedRentedUnits.length})
            </button>
          </div>
        )}

        {useExisting ? (
          <>
            <div className="space-y-2">
              <span className={labelClass}>Matching Standby Rented Units</span>
              {matchedRentedUnits.map((unit) => {
                const selected = form.existingEquipmentId === unit.id;
                return (
                  <button
                    key={unit.id}
                    type="button"
                    onClick={() => setForm((c) => ({ ...c, existingEquipmentId: unit.id, dailyRateETB: unit.rentalRateDailyETB ?? c.dailyRateETB }))}
                    className={`w-full text-left rounded-2xl border p-3 transition cursor-pointer flex items-center justify-between gap-3 ${
                      selected ? "border-[#ff5c00] bg-orange-50/70 dark:bg-orange-950/20 ring-1 ring-[#ff5c00]" : "border-slate-200 dark:border-slate-800"
                    }`}
                  >
                    <div>
                      <p className="text-xs font-black">{unit.code} — {unit.name}</p>
                      <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        {[unit.model, unit.supplierName, unit.rentalRateDailyETB ? `${formatMoney(unit.rentalRateDailyETB)}/day` : null].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                      {humanize(unit.status)}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className={labelClass}>Daily rate (ETB, optional update)</span>
                <input type="number" min="0" step="any" value={form.dailyRateETB} onChange={(e) => setForm((c) => ({ ...c, dailyRateETB: e.target.value }))} className={inputClass} />
              </label>
              <label className="block">
                <span className={labelClass}>Agreement ref (optional)</span>
                <input value={form.agreementRef} onChange={(e) => setForm((c) => ({ ...c, agreementRef: e.target.value }))} className={inputClass} />
              </label>
            </div>
          </>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <div ref={supplierBoxRef} className="relative col-span-2 sm:col-span-1">
              <span className={labelClass}>Rental Supplier *</span>
              <button
                type="button"
                onClick={() => setSupplierOpen((o) => !o)}
                className={`${inputClass} flex items-center justify-between gap-2 text-left cursor-pointer`}
              >
                <span className={`truncate ${form.supplierName ? "" : "text-slate-400"}`}>
                  {form.supplierName || "Select registered supplier…"}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </button>
              {supplierOpen && (
                <div className={`absolute z-30 mt-1.5 w-full rounded-2xl border shadow-2xl p-2 ${isDark ? "border-slate-700 bg-slate-900" : "border-slate-200 bg-white"}`}>
                  <div className="relative mb-1.5">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      value={supplierQuery}
                      onChange={(e) => setSupplierQuery(e.target.value)}
                      placeholder="Search supplier…"
                      className={`w-full pl-8 pr-2.5 py-1.5 rounded-xl border text-xs outline-none ${isDark ? "border-slate-700 bg-slate-950 text-white" : "border-slate-200 bg-slate-50 text-slate-800"}`}
                    />
                  </div>
                  <div className="max-h-44 overflow-y-auto space-y-0.5">
                    {filteredSuppliers.map((sup) => (
                      <button
                        key={sup.id}
                        type="button"
                        onClick={() => {
                          setForm((c) => ({ ...c, supplierId: sup.id, supplierName: sup.name }));
                          setSupplierOpen(false);
                          setSupplierQuery("");
                        }}
                        className={`w-full text-left px-2.5 py-2 rounded-xl text-xs transition cursor-pointer ${
                          form.supplierId === sup.id
                            ? "bg-[#ff5c00]/10 text-[#ff5c00] font-bold"
                            : isDark ? "hover:bg-slate-800 text-slate-200" : "hover:bg-slate-100 text-slate-700"
                        }`}
                      >
                        <div className="font-bold truncate">{sup.name}</div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {[sup.city, sup.phone, sup.paymentTerms].filter(Boolean).join(" · ") || "Active Supplier"}
                        </div>
                      </button>
                    ))}
                    {supplierQuery.trim() && (
                      <button
                        type="button"
                        onClick={() => {
                          setForm((c) => ({ ...c, supplierId: "", supplierName: supplierQuery.trim() }));
                          setSupplierOpen(false);
                          setSupplierQuery("");
                        }}
                        className="w-full text-left px-2.5 py-2 rounded-xl text-xs font-bold text-[#2563eb] hover:bg-[#2563eb]/10 cursor-pointer"
                      >
                        Use custom supplier: &ldquo;{supplierQuery.trim()}&rdquo;
                      </button>
                    )}
                  </div>
                </div>
              )}
              <input type="text" required={!useExisting} value={form.supplierName} onChange={() => {}} className="sr-only" tabIndex={-1} />
            </div>

            <label className="block col-span-2 sm:col-span-1">
              <span className={labelClass}>Daily Rate (ETB) *</span>
              <input required={!useExisting} type="number" min="0" step="any" value={form.dailyRateETB} onChange={(e) => setForm((c) => ({ ...c, dailyRateETB: e.target.value }))} className={inputClass} placeholder="e.g. 12500" />
            </label>
            <label className="block col-span-2 sm:col-span-1">
              <span className={labelClass}>Equipment Name</span>
              <input value={form.equipmentName} onChange={(e) => setForm((c) => ({ ...c, equipmentName: e.target.value }))} className={inputClass} />
            </label>
            <label className="block col-span-2 sm:col-span-1">
              <span className={labelClass}>Model / Capacity</span>
              <input value={form.model} onChange={(e) => setForm((c) => ({ ...c, model: e.target.value }))} className={inputClass} placeholder="e.g. CAT 320D 20-Ton" />
            </label>
            <label className="block">
              <span className={labelClass}>Plate / Serial No.</span>
              <input value={form.serialOrPlate} onChange={(e) => setForm((c) => ({ ...c, serialOrPlate: e.target.value }))} className={inputClass} placeholder="e.g. ET-AA-4821" />
            </label>
            <label className="block">
              <span className={labelClass}>Agreement / Contract Ref</span>
              <input value={form.agreementRef} onChange={(e) => setForm((c) => ({ ...c, agreementRef: e.target.value }))} className={inputClass} placeholder="e.g. RNT-AGR-2026-04" />
            </label>
          </div>
        )}

        <div className="grid grid-cols-3 gap-3">
          <label className="block">
            <span className={labelClass}>Rental From</span>
            <input type="date" value={form.startDate} onChange={(e) => setForm((c) => ({ ...c, startDate: e.target.value }))} className={inputClass} />
          </label>
          <label className="block">
            <span className={labelClass}>Rental Until</span>
            <input type="date" value={form.endDate} min={form.startDate} onChange={(e) => setForm((c) => ({ ...c, endDate: e.target.value }))} className={inputClass} />
          </label>
          <label className="block">
            <span className={labelClass}>Site Recipient</span>
            <input value={form.recipientName} onChange={(e) => setForm((c) => ({ ...c, recipientName: e.target.value }))} className={inputClass} placeholder="Site Engineer" />
          </label>
        </div>

        {estTotal !== null && (
          <div className="rounded-2xl border border-orange-200 dark:border-orange-900 bg-orange-50/70 dark:bg-orange-950/20 px-3.5 py-2.5 flex items-center justify-between text-xs">
            <span className="font-bold text-slate-600 dark:text-slate-300">
              Estimated Rental Commitment ({days} day(s) × {request.quantity || 1} unit(s))
            </span>
            <span className="font-black text-[#ff5c00]">{formatMoney(estTotal)}</span>
          </div>
        )}

        <label className="block">
          <span className={labelClass}>Mobilization &amp; Rental Notes</span>
          <textarea rows={2} value={form.notes} onChange={(e) => setForm((c) => ({ ...c, notes: e.target.value }))} className={inputClass} placeholder="Operator included, dry/wet rate, delivery gate instructions…" />
        </label>
        {error && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">{error}</p>}
        <div className="flex justify-end gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
          <button type="button" onClick={onClose} disabled={saving} className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">Cancel</button>
          <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-bold bg-[#ff5c00] text-white hover:bg-orange-600 disabled:opacity-60 cursor-pointer">
            <ShoppingCart className="w-3.5 h-3.5" /> {saving ? "Saving…" : "Confirm & Dispatch Rental"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

function RejectModal({ isDark, request, saving, error, onClose, onSubmit }) {
  const [reason, setReason] = useState("");
  const inputClass = inputClassFor(isDark);
  return (
    <ModalShell isDark={isDark} title={`Reject — ${request.requestNumber}`} subtitle="The Site Engineer and Project Manager will be notified with your reason." onClose={onClose} saving={saving}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit({ reason });
        }}
        className="mt-4 space-y-3"
      >
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          {request.quantity} × {request.equipmentName} for {request.project?.projectName || "the project"}
        </p>
        <label className="block">
          <span className={labelClass}>Reason *</span>
          <textarea required rows={3} value={reason} onChange={(e) => setReason(e.target.value)} className={inputClass} placeholder="e.g. No suitable unit available this month — defer to next phase" />
        </label>
        {error && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">{error}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} disabled={saving} className="px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800">Cancel</button>
          <button type="submit" disabled={saving} className="px-4 py-2 rounded-lg text-xs font-bold bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-60">
            {saving ? "Rejecting…" : "Reject request"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
