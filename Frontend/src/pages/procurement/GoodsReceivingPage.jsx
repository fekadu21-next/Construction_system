import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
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
import { Link } from "react-router-dom";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { goodsReceivingService } from "../../services/procurement/goodsReceivingService.js";

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
};

const formatDateTime = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return `${date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })} · ${date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}`;
};

const formatQty = (value, unit) => `${Number(value || 0).toLocaleString()}${unit ? ` ${unit}` : ""}`;

const formatMoney = (value) => `ETB ${Number(value || 0).toLocaleString()}`;

const humanize = (value) =>
  String(value || "").toLowerCase().replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

const DELIVERY_STATUS_CONFIG = {
  ORDERED: { label: "Ordered", dot: "bg-blue-500", classes: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-900" },
  PENDING: { label: "Ordered", dot: "bg-blue-500", classes: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-900" },
  SCHEDULED: { label: "Scheduled", dot: "bg-slate-400", classes: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700" },
  IN_TRANSIT: { label: "In transit", dot: "bg-amber-500", classes: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900" },
  PARTIAL: { label: "Partially received", dot: "bg-teal-500", classes: "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-900" },
  PARTIALLY_RECEIVED: { label: "Partially received", dot: "bg-teal-500", classes: "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-900" },
  DELIVERED: { label: "Delivered", dot: "bg-emerald-500", classes: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900" },
};

const EQUIPMENT_CONDITIONS = ["EXCELLENT", "GOOD", "FAIR", "POOR", "NEEDS_REPAIR", "DAMAGED"];
const GRN_CONDITIONS = ["Good", "Fair", "Poor", "Damaged"];

const KPI_TONES = {
  blue: "bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-300",
  amber: "bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-300",
  emerald: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300",
  teal: "bg-teal-50 text-teal-600 dark:bg-teal-950/60 dark:text-teal-300",
  rose: "bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300",
  cyan: "bg-cyan-50 text-cyan-600 dark:bg-cyan-950/60 dark:text-cyan-300",
};

function KpiCard({ label, value, hint, active, onClick, danger, icon: Icon, tone = "blue" }) {
  return (
    <button
      onClick={onClick}
      className={`group relative overflow-hidden rounded-2xl border p-4 text-left shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-blue-500/40 ${
        active
          ? "border-blue-500 bg-blue-50/70 ring-2 ring-blue-500/20 dark:bg-blue-950/30"
          : `bg-white dark:bg-[#0d1c33] ${danger && value > 0 ? "border-rose-300 dark:border-rose-800/80" : "border-slate-200/80 dark:border-slate-800"}`
      }`}
      title="Click to filter the list below"
    >
      <div className="flex items-start justify-between gap-3">
        <span className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${KPI_TONES[tone] || KPI_TONES.blue}`}>
          {Icon ? <Icon className="h-5 w-5" /> : <PackageCheck className="h-5 w-5" />}
        </span>
        {active && <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[9px] font-black uppercase tracking-wide text-white">Filter on</span>}
      </div>
      <p className="mt-3 text-[11px] font-bold uppercase tracking-wide text-slate-400">{label}</p>
      <div className="mt-1 flex items-end justify-between gap-2">
        <p className="text-[28px] font-black leading-none tabular-nums text-slate-900 dark:text-white">{value}</p>
        <p className="pb-0.5 text-right text-[11px] font-semibold leading-tight text-slate-400">{active ? "Click again to clear" : hint}</p>
      </div>
    </button>
  );
}

const inputClassFor = (isDark) =>
  `mt-1 h-10 w-full rounded-xl border px-3 text-xs font-semibold outline-none transition focus:ring-2 focus:ring-blue-500/30 ${
    isDark ? "bg-[#091426] border-slate-700 text-slate-100 placeholder:text-slate-500" : "bg-white border-slate-300 text-slate-800 placeholder:text-slate-400"
  }`;

function ProjectFilterPopover({ label, value, options, onChange, isDark }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const boxRef = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const selectedLabel = options.find((o) => o.value === value)?.label || label;
  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return options;
    return options.filter((o) => o.label.toLowerCase().includes(term));
  }, [options, q]);

  return (
    <div ref={boxRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`flex h-11 items-center gap-2 rounded-xl border px-3.5 text-xs font-bold shadow-sm transition cursor-pointer ${
          value
            ? "border-[#2563eb] bg-[#2563eb]/10 text-[#2563eb]"
            : isDark
              ? "border-slate-700 bg-[#091426] text-slate-200 hover:border-slate-600"
              : "border-slate-300 bg-white text-slate-700 hover:border-slate-400"
        }`}
      >
        <Building2 className="h-3.5 w-3.5 shrink-0" />
        <span className="max-w-[160px] truncate">{selectedLabel}</span>
        <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className={`absolute right-0 z-40 mt-1.5 w-64 rounded-2xl border p-2 shadow-2xl ${isDark ? "border-slate-700 bg-slate-900" : "border-slate-200 bg-white"}`}>
          <div className="relative mb-1.5">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Filter project…"
              className={`w-full rounded-xl border py-1.5 pl-8 pr-2.5 text-xs outline-none ${isDark ? "border-slate-700 bg-slate-950 text-white" : "border-slate-200 bg-slate-50 text-slate-800"}`}
            />
          </div>
          <div className="max-h-52 space-y-0.5 overflow-y-auto">
            {filtered.map((opt) => (
              <button
                key={opt.value || "all"}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                  setQ("");
                }}
                className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs transition cursor-pointer ${
                  value === opt.value
                    ? "bg-[#2563eb]/10 font-bold text-[#2563eb]"
                    : isDark
                      ? "text-slate-200 hover:bg-slate-800"
                      : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {value === opt.value && <Check className="h-3.5 w-3.5 shrink-0" />}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

const labelClass = "text-[10px] font-bold uppercase tracking-wider text-slate-400";

function ModalShell({ isDark, title, subtitle, onClose, saving, children, wide }) {
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4">
      <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm" onClick={saving ? undefined : onClose} />
      <div className={`gr-pop relative max-h-[92vh] w-full overflow-y-auto rounded-3xl border shadow-2xl ${wide ? "max-w-2xl" : "max-w-lg"} ${isDark ? "border-slate-700 bg-[#0b172d] text-slate-100" : "border-slate-200 bg-white text-slate-900"}`}>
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

function StatusPill({ config }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[10px] font-bold ${config.classes}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${config.dot || "bg-current"}`} />
      {config.label}
    </span>
  );
}

export default function GoodsReceivingPage() {
  const { isDark } = useTheme();
  const [section, setSection] = useState("materials");

  const [deliveries, setDeliveries] = useState([]);
  const [matStats, setMatStats] = useState({ awaitingArrival: 0, inTransit: 0, overdue: 0, partial: 0, completed: 0, discrepancies: 0, total: 0 });
  const [matProjects, setMatProjects] = useState([]);

  const [receipts, setReceipts] = useState([]);
  const [eqStats, setEqStats] = useState({ awaiting: 0, received: 0, rentedOnSite: 0, companyOnSite: 0, rentedReceived: 0, companyReceived: 0, total: 0 });
  const [eqProjects, setEqProjects] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(null);

  const [matQueue, setMatQueue] = useState("delivered");
  const [matSearchInput, setMatSearchInput] = useState("");
  const [matSearch, setMatSearch] = useState("");
  const [matProjectId, setMatProjectId] = useState("");
  const [matPage, setMatPage] = useState(1);

  const [eqQueue, setEqQueue] = useState("received");
  const [eqOwnership, setEqOwnership] = useState("ALL");
  const [eqSearchInput, setEqSearchInput] = useState("");
  const [eqSearch, setEqSearch] = useState("");
  const [eqProjectId, setEqProjectId] = useState("");
  const [eqPage, setEqPage] = useState(1);

  const GR_PAGE_SIZE = 8;

  const [detail, setDetail] = useState(null);
  const [modal, setModal] = useState(null);
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState("");

  const notify = (tone, message) => {
    setToast({ tone, message });
    window.setTimeout(() => setToast(null), 4500);
  };

  useEffect(() => {
    const timer = window.setTimeout(() => setMatSearch(matSearchInput.trim()), 400);
    return () => window.clearTimeout(timer);
  }, [matSearchInput]);

  useEffect(() => {
    const timer = window.setTimeout(() => setEqSearch(eqSearchInput.trim()), 400);
    return () => window.clearTimeout(timer);
  }, [eqSearchInput]);

  useEffect(() => { setMatPage(1); }, [matQueue, matSearch, matProjectId]);
  useEffect(() => { setEqPage(1); }, [eqQueue, eqOwnership, eqSearch, eqProjectId]);

  const matTotalPages = Math.max(1, Math.ceil(deliveries.length / GR_PAGE_SIZE));
  const pagedDeliveries = deliveries.slice((matPage - 1) * GR_PAGE_SIZE, matPage * GR_PAGE_SIZE);
  const eqTotalPages = Math.max(1, Math.ceil(receipts.length / GR_PAGE_SIZE));
  const pagedReceipts = receipts.slice((eqPage - 1) * GR_PAGE_SIZE, eqPage * GR_PAGE_SIZE);

  const loadAll = useCallback(async ({ keepLoading = false } = {}) => {
    if (!keepLoading) setRefreshing(true);
    const [matRes, eqRes] = await Promise.all([
      goodsReceivingService.listMaterialDeliveries({
        queue: matQueue,
        search: matSearch || undefined,
        projectId: matProjectId || undefined,
        limit: 50,
      }),
      goodsReceivingService.listEquipmentReceipts({
        queue: eqQueue,
        ownership: eqOwnership !== "ALL" ? eqOwnership : undefined,
        search: eqSearch || undefined,
        projectId: eqProjectId || undefined,
        limit: 50,
      }),
    ]);

    if (matRes.success) {
      setDeliveries(matRes.data?.deliveries || []);
      setMatStats((c) => ({ ...c, ...(matRes.data?.stats || {}) }));
      setMatProjects(matRes.data?.projects || []);
    }
    if (eqRes.success) {
      setReceipts(eqRes.data?.receipts || []);
      setEqStats((c) => ({ ...c, ...(eqRes.data?.stats || {}) }));
      setEqProjects(eqRes.data?.projects || []);
    }
    if (!matRes.success && !eqRes.success) {
      setError(matRes.error || eqRes.error || "Failed to load deliveries.");
    } else {
      setError("");
    }
    setLoading(false);
    setRefreshing(false);
  }, [matQueue, matSearch, matProjectId, eqQueue, eqOwnership, eqSearch, eqProjectId]);

  useEffect(() => {
    loadAll({ keepLoading: true });
  }, [loadAll]);

  const projects = useMemo(() => {
    const byId = new Map();
    [...matProjects, ...eqProjects].forEach((p) => byId.set(p.id, p));
    return [...byId.values()];
  }, [matProjects, eqProjects]);

  const patchDelivery = (updated) => {
    setDeliveries((c) => c.map((d) => (d.id === updated.id ? updated : d)));
    setDetail((c) => (c?.kind === "material" && c.data?.id === updated.id ? { ...c, data: updated, loading: false } : c));
  };

  const openDetail = async (kind, item) => {
    setDetail({ kind, data: item, loading: true });
    if (kind === "material") {
      const response = await goodsReceivingService.getMaterialDelivery(item.id);
      if (response.success && response.data) {
        patchDelivery(response.data);
        setDetail({ kind, data: response.data, loading: false });
        return;
      }
    }
    setDetail({ kind, data: item, loading: false });
  };

  const openModal = (kind, item) => {
    setModalError("");
    setModal({ kind, item });
  };

  const closeModal = () => {
    if (!saving) setModal(null);
  };

  const runAction = async (action, successMessage) => {
    setSaving(true);
    setModalError("");
    const response = await action();
    setSaving(false);
    if (response.success) {
      notify("success", successMessage);
      setModal(null);
      loadAll();
    } else {
      setModalError(response.error || "Action failed.");
      notify("error", response.error || "Action failed.");
    }
    return response;
  };

  const submitInTransit = (delivery, form) => {
    if (!form.carrier.trim() && !form.trackingNumber.trim()) {
      setModalError("Enter the carrier or a tracking number.");
      return Promise.resolve({ success: false });
    }
    return runAction(
      () => goodsReceivingService.markInTransit(delivery.id, { carrier: form.carrier, trackingNumber: form.trackingNumber, notes: form.notes }),
      `${delivery.deliveryNumber} marked in transit — site notified.`
    );
  };

  const submitGrn = (delivery, form) => {
    const received = Number(form.receivedQuantity);
    const damaged = Number(form.damagedQuantity) || 0;
    const missing = Number(form.missingQuantity) || 0;
    if (!(received > 0)) {
      setModalError("Received quantity for this batch must be greater than zero.");
      return Promise.resolve({ success: false });
    }
    if (received > delivery.remainingQuantity) {
      setModalError(`Received quantity cannot exceed the remaining ${delivery.remainingQuantity} ${delivery.unit}.`);
      return Promise.resolve({ success: false });
    }
    if (damaged + missing > received) {
      setModalError("Damaged plus missing cannot exceed the received quantity.");
      return Promise.resolve({ success: false });
    }
    return runAction(
      () =>
        goodsReceivingService.inspectMaterialDelivery(delivery.id, {
          receivedQuantity: received,
          damagedQuantity: damaged,
          missingQuantity: missing,
          receivedCondition: form.receivedCondition,
          waybillRef: form.waybillRef || undefined,
          binLocation: form.binLocation || undefined,
          discrepancyReason: form.discrepancyReason || undefined,
          notes: form.notes || undefined,
        }),
      `GRN recorded for ${delivery.deliveryNumber} — accepted stock posted to warehouse.`
    );
  };

  const submitEdin = (unit, form) =>
    runAction(
      () =>
        goodsReceivingService.confirmEquipmentReceipt(unit.id, {
          condition: form.condition,
          hourMeter: form.hourMeter === "" ? undefined : Number(form.hourMeter),
          operatorName: form.operatorName || undefined,
          serialOrPlate: form.serialOrPlate || undefined,
          fuelLevel: form.fuelLevel || undefined,
          notes: form.notes || undefined,
        }),
      `Equipment receipt verified (EDIN-${new Date().getFullYear()}-${unit.code}) — site notified.`
    );

  const cardClass = `overflow-hidden rounded-3xl border shadow-sm ${isDark ? "border-slate-800 bg-[#0d1c33]" : "border-slate-200/80 bg-white"}`;
  const btn = "inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-60";
  const secondaryBtn = `${btn} border border-slate-200 bg-white text-slate-600 shadow-sm hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800`;

  const renderMaterialActions = (delivery) => {
    const canTransit = ["ORDERED", "PENDING", "SCHEDULED", "IN_TRANSIT"].includes(delivery.deliveryStatus);
    const canGrn = delivery.remainingQuantity > 0 && delivery.deliveryStatus !== "DELIVERED";
    const poNumber = delivery.purchaseOrder?.orderNumber || delivery.purchaseOrderId;
    return (
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button onClick={() => openDetail("material", delivery)} className={secondaryBtn} title="View delivery & inspection">
          <Eye className="h-4 w-4" /> View
        </button>
        {poNumber && (
          <Link to={`/procurement/purchase-orders?search=${encodeURIComponent(poNumber)}`} className={`${btn} border border-blue-200 bg-blue-50/60 text-blue-700 hover:bg-blue-50 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-300`} title={`Open ${poNumber} in Purchase Orders`}>
            <ShoppingCart className="h-4 w-4" /> View PO
          </Link>
        )}
        {canTransit && (
          <button onClick={() => openModal("transit", delivery)} className={`${btn} bg-amber-600 text-white shadow-sm hover:bg-amber-700`} title="Mark shipment dispatched / in transit">
            <Truck className="h-4 w-4" /> In transit
          </button>
        )}
        {canGrn && (
          <button onClick={() => openModal("grn", delivery)} className={`${btn} bg-emerald-600 text-white shadow-sm hover:bg-emerald-700`} title="Log GRN inspection and post stock">
            <PackageCheck className="h-4 w-4" /> Log GRN
          </button>
        )}
      </div>
    );
  };

  const renderEquipmentActions = (unit) => (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <button onClick={() => openDetail("equipment", unit)} className={secondaryBtn} title="View unit & linked order">
        <Eye className="h-4 w-4" /> View
      </button>
      {unit.purchaseOrder?.orderNumber && (
        <Link to={`/procurement/purchase-orders?search=${encodeURIComponent(unit.purchaseOrder.orderNumber)}`} className={`${btn} border border-blue-200 bg-blue-50/60 text-blue-700 hover:bg-blue-50 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-300`} title={`Open ${unit.purchaseOrder.orderNumber} in Purchase Orders`}>
          <ShoppingCart className="h-4 w-4" /> View PO
        </Link>
      )}
      {unit.receiptStatus === "AWAITING_CHECK" && (
        <button onClick={() => openModal("edin", unit)} className={`${btn} bg-emerald-600 text-white shadow-sm hover:bg-emerald-700`} title="Accept equipment delivery (EDIN)">
          <PackageCheck className="h-4 w-4" /> Confirm receipt
        </button>
      )}
    </div>
  );

  const materialAccent = (delivery) => {
    if (delivery.deliveryStatus === "DELIVERED") return "border-l-[#16a34a]";
    if (delivery.isOverdue || delivery.hasDiscrepancy) return "border-l-rose-500";
    if (["IN_TRANSIT", "PARTIAL", "PARTIALLY_RECEIVED"].includes(delivery.deliveryStatus)) return "border-l-[#ff5c00]";
    return "border-l-[#2563eb]";
  };

  const renderMaterialCard = (delivery, index = 0) => {
    const statusConfig = DELIVERY_STATUS_CONFIG[delivery.deliveryStatus] || DELIVERY_STATUS_CONFIG.ORDERED;
    const pct = delivery.orderedQuantity > 0 ? Math.min(100, Math.round((delivery.confirmedQuantity / delivery.orderedQuantity) * 100)) : 0;
    const poNumber = delivery.purchaseOrder?.orderNumber || delivery.purchaseOrderId;
    const seName = delivery.materialRequest?.requestedBy?.fullName || delivery.project?.siteEngineer?.fullName;
    const pmName = delivery.materialRequest?.reviewedBy?.fullName || delivery.project?.projectManager?.fullName;
    const metaItems = [
      { label: "Supplier", value: delivery.supplierName || "Supplier TBD", icon: Building2 },
      { label: "Project", value: delivery.project?.projectName || "Project", icon: MapPin },
      { label: "Purchase order", value: poNumber || "—", icon: ShoppingCart, href: poNumber ? `/procurement/purchase-orders?search=${encodeURIComponent(poNumber)}` : "" },
      { label: "Material request", value: delivery.materialRequest?.requestNumber || "—", icon: FileText, href: delivery.materialRequest?.id ? `/procurement/material-requests?requestId=${encodeURIComponent(delivery.materialRequest.id)}` : "" },
    ];
    return (
      <div key={delivery.id} style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }} className={`gr-fade-up rounded-3xl border border-l-4 p-4 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg sm:p-5 ${materialAccent(delivery)} ${isDark ? "border-slate-800 bg-slate-950/50" : "border-slate-200/90 bg-slate-50/70"}`}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
          <div className="flex min-w-0 flex-1 gap-3.5">
            <span className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#2563eb]/15 text-[#2563eb] sm:inline-flex">
              <PackageCheck className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-mono text-sm font-black tracking-tight text-slate-900 dark:text-white">{delivery.deliveryNumber}</p>
                <StatusPill config={statusConfig} />
                {delivery.isOverdue && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[10px] font-bold text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300">
                    <Clock className="h-3 w-3" /> Overdue
                  </span>
                )}
                {delivery.inspectionStatus === "CONFIRMED" && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" /> Inspected
                  </span>
                )}
                {delivery.hasDiscrepancy && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[10px] font-bold text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300">
                    <AlertTriangle className="h-3 w-3" /> Discrepancy
                  </span>
                )}
              </div>

              <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 xl:grid-cols-4">
                {metaItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.label} className="min-w-0">
                      <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        <Icon className="h-3 w-3" /> {item.label}
                      </p>
                      {item.href ? (
                        <Link to={item.href} className="mt-0.5 block truncate text-[11px] font-semibold text-blue-600 hover:underline dark:text-blue-300" title={item.value}>{item.value}</Link>
                      ) : (
                        <p className="mt-0.5 truncate text-[11px] font-semibold text-slate-700 dark:text-slate-200" title={item.value}>{item.value}</p>
                      )}
                    </div>
                  );
                })}
              </div>

              {(seName || pmName) && (
                <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {seName && (
                    <span className="inline-flex items-center gap-1">
                      <User className="h-3 w-3 text-[#2563eb]" /> SE: <strong className={isDark ? "text-slate-200" : "text-slate-700"}>{seName}</strong>
                    </span>
                  )}
                  {pmName && (
                    <span className="inline-flex items-center gap-1">
                      <UserCheck className="h-3 w-3 text-[#16a34a]" /> PM: <strong className={isDark ? "text-slate-200" : "text-slate-700"}>{pmName}</strong>
                    </span>
                  )}
                </div>
              )}

              <div className="mt-2.5 flex flex-wrap gap-1.5">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                  <Package className="h-3 w-3 text-slate-400" /> {delivery.materialName} × {formatQty(delivery.orderedQuantity, delivery.unit)}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                  <CalendarDays className="h-3 w-3 text-slate-400" /> Expected: {formatDateTime(delivery.expectedDeliveryDate)}
                </span>
                {delivery.actualDeliveryDate && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" /> Arrived: {formatDateTime(delivery.actualDeliveryDate)}
                  </span>
                )}
                {delivery.deliveryStatus === "IN_TRANSIT" && (delivery.carrier || delivery.trackingNumber) && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
                    <Truck className="h-3 w-3" /> {delivery.carrier || "Carrier"}{delivery.trackingNumber ? ` · ${delivery.trackingNumber}` : ""}
                  </span>
                )}
                {delivery.receivedCondition && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                    Condition: {delivery.receivedCondition}
                  </span>
                )}
              </div>

              <div className="mt-3 max-w-md">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <span>Accepted {formatQty(delivery.acceptedQuantity, delivery.unit)} / {formatQty(delivery.orderedQuantity, delivery.unit)}</span>
                  <span>{pct}% confirmed</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-emerald-600 transition-all duration-500" style={{ width: `${pct}%` }} />
                </div>
                {(delivery.damagedQuantity > 0 || delivery.missingQuantity > 0) && (
                  <p className="mt-1.5 text-[11px] font-semibold text-rose-500">
                    {delivery.damagedQuantity > 0 ? `Damaged ${formatQty(delivery.damagedQuantity, delivery.unit)}` : ""}
                    {delivery.damagedQuantity > 0 && delivery.missingQuantity > 0 ? " · " : ""}
                    {delivery.missingQuantity > 0 ? `Missing ${formatQty(delivery.missingQuantity, delivery.unit)}` : ""}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="w-full shrink-0 lg:w-60 lg:border-l lg:border-slate-100 lg:pl-5 dark:lg:border-slate-800">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Remaining to confirm</p>
            <p className="mt-1 text-lg font-black tabular-nums tracking-tight text-slate-900 dark:text-white">{formatQty(delivery.remainingQuantity, delivery.unit)}</p>
            <p className="mt-1 text-[11px] font-medium leading-relaxed text-slate-400">
              Confirmed {formatQty(delivery.confirmedQuantity, delivery.unit)} at the gate. GRN posts accepted quantity to stock.
            </p>
            <div className="mt-3">{renderMaterialActions(delivery)}</div>
          </div>
        </div>
      </div>
    );
  };

  const renderEquipmentCard = (unit, index = 0) => {
    const isRented = unit.ownership === "RENTED";
    const awaiting = unit.receiptStatus === "AWAITING_CHECK";
    const poNumber = unit.purchaseOrder?.orderNumber;
    const seName = unit.equipmentRequest?.requestedBy?.fullName || unit.project?.siteEngineer?.fullName;
    const pmName = unit.equipmentRequest?.reviewedBy?.fullName || unit.project?.projectManager?.fullName;
    const metaItems = [
      { label: "Project", value: unit.project?.projectName || unit.projectName || "Project", icon: MapPin },
      { label: "Supplier / Source", value: isRented ? unit.supplierName || unit.supplier?.name || "Rental supplier" : "Company fleet", icon: Building2 },
      { label: "Linked order", value: poNumber || "—", icon: ShoppingCart, href: poNumber ? `/procurement/purchase-orders?search=${encodeURIComponent(poNumber)}` : "" },
      { label: "Equipment request", value: unit.equipmentRequest?.requestNumber || "—", icon: FileText, href: unit.equipmentRequest?.id ? `/procurement/material-requests?requestId=${encodeURIComponent(unit.equipmentRequest.id)}` : "" },
    ];
    return (
      <div key={unit.id} style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }} className={`gr-fade-up rounded-3xl border border-l-4 p-4 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg sm:p-5 ${awaiting ? "border-l-[#ff5c00]" : "border-l-[#16a34a]"} ${isDark ? "border-slate-800 bg-slate-950/50" : "border-slate-200/90 bg-slate-50/70"}`}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
          <div className="flex min-w-0 flex-1 gap-3.5">
            <span className={`hidden h-11 w-11 shrink-0 items-center justify-center rounded-2xl sm:inline-flex ${isRented ? "bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-300" : "bg-cyan-50 text-cyan-600 dark:bg-cyan-950/60 dark:text-cyan-300"}`}>
              {isRented ? <Truck className="h-5 w-5" /> : <Building2 className="h-5 w-5" />}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-mono text-sm font-black tracking-tight text-slate-900 dark:text-white">{unit.code} — {unit.name}</p>
                <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-bold ${isRented ? "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-300" : "border-cyan-200 bg-cyan-50 text-cyan-700 dark:border-cyan-900 dark:bg-cyan-950/50 dark:text-cyan-300"}`}>
                  {isRented ? <Truck className="h-3 w-3" /> : <Building2 className="h-3 w-3" />}
                  {isRented ? "Rented" : "Company-owned"}
                </span>
                {awaiting ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-700 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-300">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500" /> Awaiting gate check
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" /> Received on site
                  </span>
                )}
              </div>

              <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 xl:grid-cols-4">
                {metaItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.label} className="min-w-0">
                      <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        <Icon className="h-3 w-3" /> {item.label}
                      </p>
                      {item.href ? (
                        <Link to={item.href} className="mt-0.5 block truncate text-[11px] font-semibold text-blue-600 hover:underline dark:text-blue-300" title={item.value}>{item.value}</Link>
                      ) : (
                        <p className="mt-0.5 truncate text-[11px] font-semibold text-slate-700 dark:text-slate-200" title={item.value}>{item.value}</p>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {seName && (
                  <span className="inline-flex items-center gap-1">
                    <User className="h-3 w-3 text-[#2563eb]" /> SE: <strong className={isDark ? "text-slate-200" : "text-slate-700"}>{seName}</strong>
                  </span>
                )}
                {pmName && (
                  <span className="inline-flex items-center gap-1">
                    <UserCheck className="h-3 w-3 text-[#16a34a]" /> PM: <strong className={isDark ? "text-slate-200" : "text-slate-700"}>{pmName}</strong>
                  </span>
                )}
                <span className="inline-flex items-center gap-1">
                  <CalendarDays className="h-3 w-3 text-slate-400" /> Arrived: <strong className={isDark ? "text-slate-200" : "text-slate-700"}>{formatDateTime(unit.arrivalDate)}</strong>
                </span>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {unit.model && (
                  <span className="inline-flex items-center rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                    {unit.model}
                  </span>
                )}
                {isRented && unit.supplierName && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                    <Building2 className="h-3 w-3 text-slate-400" /> {unit.supplierName}
                  </span>
                )}
                {isRented && unit.rentalRateDailyETB > 0 && (
                  <span className="inline-flex items-center rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                    {formatMoney(unit.rentalRateDailyETB)}/day
                  </span>
                )}
                {!isRented && unit.internalCostPerDayETB > 0 && (
                  <span className="inline-flex items-center rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                    Internal {formatMoney(unit.internalCostPerDayETB)}/day
                  </span>
                )}
                {!awaiting && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" />
                    EDIN verified: {humanize(unit.initialCondition)}
                    {unit.currentHourMeter !== null && unit.currentHourMeter !== undefined ? ` · ${unit.currentHourMeter} hrs` : ""}
                    {unit.operatorName ? ` · ${unit.operatorName}` : ""}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="w-full shrink-0 lg:w-60 lg:border-l lg:border-slate-100 lg:pl-5 dark:lg:border-slate-800">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Gate status</p>
            <p className="mt-1 text-base font-black tracking-tight text-slate-900 dark:text-white">{awaiting ? "EDIN pending" : "Received on site"}</p>
            <p className="mt-1 text-[11px] font-medium leading-relaxed text-slate-400">
              {awaiting ? "Confirm condition, hour meter, serial and operator to accept the unit." : "Unit is live in the site fleet; rental record is active where applicable."}
            </p>
            <div className="mt-3">{renderEquipmentActions(unit)}</div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <style>{`
        @keyframes grFadeUp { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes grPop { from { opacity: 0; transform: scale(.97) translateY(6px); } to { opacity: 1; transform: scale(1) translateY(0); } }
        .gr-fade-up { animation: grFadeUp .55s cubic-bezier(.22,1,.36,1) backwards; }
        .gr-pop { animation: grPop .35s cubic-bezier(.22,1,.36,1) backwards; }
      `}</style>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 gr-fade-up">
        <div>
          <h1 className="text-2xl font-black tracking-tight">Deliveries &amp; Goods Receiving</h1>
          <p className="text-xs font-medium text-slate-400 mt-1">
            Track supplier deliveries, inspect quantities via GRN, and confirm equipment arrivals at site
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/procurement/purchase-orders"
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#2563eb] hover:bg-blue-500 px-4 text-xs font-bold text-white shadow-md shadow-blue-600/20 transition"
          >
            <ShoppingCart className="h-4 w-4" /> Purchase Orders
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className={`inline-flex items-center gap-1 rounded-2xl border p-1.5 shadow-sm ${isDark ? "border-slate-800 bg-[#0d1c33]" : "border-slate-200/80 bg-white"}`}>
          <button onClick={() => setSection("materials")} className={`inline-flex h-10 items-center gap-2 rounded-xl px-4 text-xs font-bold transition ${section === "materials" ? "bg-blue-600 text-white shadow-sm" : "text-slate-500 hover:bg-slate-50 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-200"}`}>
            <Warehouse className="h-4 w-4" /> Delivered Materials (GRN)
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${section === "materials" ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300"}`}>{matStats.completed + matStats.partial}</span>
          </button>
          <button onClick={() => setSection("equipment")} className={`inline-flex h-10 items-center gap-2 rounded-xl px-4 text-xs font-bold transition ${section === "equipment" ? "bg-blue-600 text-white shadow-sm" : "text-slate-500 hover:bg-slate-50 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-200"}`}>
            <Truck className="h-4 w-4" /> Received Equipment (EDIN)
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${section === "equipment" ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300"}`}>{eqStats.received}</span>
          </button>
        </div>
        <p className="hidden items-center gap-2 text-[11px] font-medium text-slate-400 xl:inline-flex">
          <Warehouse className="h-4 w-4" /> Accepted GRN quantities post to warehouse stock immediately.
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
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard label="Delivered & Received" value={matStats.completed + matStats.partial} hint="All received shipments" icon={PackageCheck} tone="blue" active={matQueue === "delivered"} onClick={() => setMatQueue("delivered")} />
            <KpiCard label="Fully Delivered" value={matStats.completed} hint="100% accepted to stock" icon={CheckCircle2} tone="emerald" active={matQueue === "completed"} onClick={() => setMatQueue(matQueue === "completed" ? "delivered" : "completed")} />
            <KpiCard label="Partly Received" value={matStats.partial} hint="Partial quantities" icon={Package} tone="teal" active={matQueue === "partial"} onClick={() => setMatQueue(matQueue === "partial" ? "delivered" : "partial")} />
            <KpiCard label="With Discrepancies" value={matStats.discrepancies} hint="Damaged / missing" icon={AlertTriangle} tone="rose" danger active={matQueue === "discrepancies"} onClick={() => setMatQueue(matQueue === "discrepancies" ? "delivered" : "discrepancies")} />
          </div>

          <div className={`flex flex-wrap items-center gap-2 rounded-3xl border p-3 shadow-sm ${isDark ? "border-slate-800 bg-[#0d1c33]" : "border-slate-200/80 bg-white"}`}>
            <div className={`flex h-11 min-w-[220px] flex-1 items-center gap-2.5 rounded-xl border px-3.5 transition focus-within:ring-2 focus-within:ring-blue-500/30 ${isDark ? "border-slate-700 bg-[#091426]" : "border-slate-300 bg-white"}`}>
              <Search className="h-4 w-4 shrink-0 text-slate-400" />
              <input value={matSearchInput} onChange={(e) => setMatSearchInput(e.target.value)} placeholder="Search delivery, material, supplier, or PO…" className="w-full bg-transparent text-xs font-medium outline-none placeholder:text-slate-400" />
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
            {(matQueue !== "delivered" || matSearch || matProjectId) && (
              <button onClick={() => { setMatQueue("delivered"); setMatSearchInput(""); setMatSearch(""); setMatProjectId(""); }} className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-blue-50 px-3.5 text-xs font-bold text-blue-700 transition hover:bg-blue-100 dark:bg-blue-950/50 dark:text-blue-300 dark:hover:bg-blue-950/80 cursor-pointer">
                <X className="h-3.5 w-3.5" /> Clear filters
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { key: "delivered", label: "All Delivered & Received" },
              { key: "completed", label: "Fully Delivered" },
              { key: "partial", label: "Partly Received" },
              { key: "discrepancies", label: "With Discrepancies" },
            ].map((pill) => (
              <button
                key={pill.key}
                type="button"
                onClick={() => setMatQueue(pill.key)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition cursor-pointer ${
                  matQueue === pill.key
                    ? "bg-[#2563eb] text-white shadow-sm"
                    : isDark
                      ? "bg-[#0d1c33] border border-slate-800 text-slate-300 hover:border-slate-700"
                      : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>

          <div className={cardClass}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-4 dark:border-slate-800 sm:px-5">
              <div>
                <h2 className="text-sm font-black tracking-tight">Delivered &amp; Received Materials (GRN)</h2>
                <p className="mt-0.5 text-[11px] font-medium text-slate-400">Confirmed supplier deliveries and GRN inspection records posted to site &amp; warehouse stock.</p>
              </div>
              <span className="hidden rounded-full bg-slate-100 px-3 py-1.5 text-[11px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-300 sm:inline-flex">{deliveries.length} shown</span>
            </div>
            {loading ? (
              <div className="flex items-center justify-center gap-2.5 p-12 text-xs font-bold text-slate-400">
                <Loader2 className="h-5 w-5 animate-spin text-blue-600" /> Loading deliveries…
              </div>
            ) : deliveries.length === 0 ? (
              <div className="p-10 text-center sm:p-12">
                <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-3xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-300">
                  <PackageCheck className="h-7 w-7" />
                </span>
                <p className="mt-4 text-sm font-black">No deliveries in this queue</p>
                <p className="mx-auto mt-1 max-w-md text-xs font-medium leading-relaxed text-slate-400">
                  {matQueue !== "all" || matSearch || matProjectId
                    ? "No deliveries match the current filters. Clear the filters to see the full gate queue."
                    : "Deliveries appear here when Procurement issues a purchase order to a supplier."}
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <Link to="/procurement/purchase-orders" className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-blue-600 px-4 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700">
                    <ShoppingCart className="h-4 w-4" /> Open Purchase Orders
                  </Link>
                  <Link to="/procurement/material-requests" className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-4 text-xs font-bold shadow-sm transition ${isDark ? "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}>
                    <FileText className="h-4 w-4" /> Open Material Requests
                  </Link>
                </div>
              </div>
            ) : (
              <div className="p-4 space-y-3">{pagedDeliveries.map(renderMaterialCard)}</div>
            )}

            {deliveries.length > GR_PAGE_SIZE && (
              <div className="px-6 py-3.5 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-400">
                  {(matPage - 1) * GR_PAGE_SIZE + 1}–{Math.min(matPage * GR_PAGE_SIZE, deliveries.length)} of {deliveries.length}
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
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard label="Received on Site" value={eqStats.received} hint="EDIN verified units" icon={CheckCircle2} tone="emerald" active={eqQueue === "received" && eqOwnership === "ALL"} onClick={() => { setEqQueue("received"); setEqOwnership("ALL"); }} />
            <KpiCard label="Rented Received" value={eqStats.rentedReceived || 0} hint="Verified rental units" icon={Truck} tone="amber" active={eqQueue === "received" && eqOwnership === "RENTED"} onClick={() => { setEqQueue("received"); setEqOwnership(eqOwnership === "RENTED" ? "ALL" : "RENTED"); }} />
            <KpiCard label="Company Units Received" value={eqStats.companyReceived || 0} hint="Verified fleet units" icon={Building2} tone="cyan" active={eqQueue === "received" && eqOwnership === "COMPANY_OWNED"} onClick={() => { setEqQueue("received"); setEqOwnership(eqOwnership === "COMPANY_OWNED" ? "ALL" : "COMPANY_OWNED"); }} />
            <KpiCard label="Awaiting Gate Check" value={eqStats.awaiting} hint="Pending EDIN verification" icon={Clock} tone="blue" active={eqQueue === "awaiting"} onClick={() => setEqQueue(eqQueue === "awaiting" ? "received" : "awaiting")} />
          </div>

          <div className={`flex flex-wrap items-center gap-2 rounded-3xl border p-3 shadow-sm ${isDark ? "border-slate-800 bg-[#0d1c33]" : "border-slate-200/80 bg-white"}`}>
            <div className={`flex h-11 min-w-[220px] flex-1 items-center gap-2.5 rounded-xl border px-3.5 transition focus-within:ring-2 focus-within:ring-blue-500/30 ${isDark ? "border-slate-700 bg-[#091426]" : "border-slate-300 bg-white"}`}>
              <Search className="h-4 w-4 shrink-0 text-slate-400" />
              <input value={eqSearchInput} onChange={(e) => setEqSearchInput(e.target.value)} placeholder="Search unit code, name, serial, or supplier…" className="w-full bg-transparent text-xs font-medium outline-none placeholder:text-slate-400" />
            </div>
            <div className={`inline-flex items-center gap-1 rounded-xl border p-1 ${isDark ? "border-slate-700 bg-[#091426]" : "border-slate-300 bg-slate-50"}`}>
              {[
                { key: "ALL", label: "All units" },
                { key: "RENTED", label: "Rented" },
                { key: "COMPANY_OWNED", label: "Company-owned" },
              ].map((item) => (
                <button key={item.key} onClick={() => setEqOwnership(item.key)} className={`h-8 rounded-lg px-3 text-[11px] font-bold transition ${eqOwnership === item.key ? "bg-blue-600 text-white shadow-sm" : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"}`}>
                  {item.label}
                </button>
              ))}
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
            {(eqQueue !== "received" || eqOwnership !== "ALL" || eqSearch || eqProjectId) && (
              <button onClick={() => { setEqQueue("received"); setEqOwnership("ALL"); setEqSearchInput(""); setEqSearch(""); setEqProjectId(""); }} className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-blue-50 px-3.5 text-xs font-bold text-blue-700 transition hover:bg-blue-100 dark:bg-blue-950/50 dark:text-blue-300 dark:hover:bg-blue-950/80 cursor-pointer">
                <X className="h-3.5 w-3.5" /> Clear filters
              </button>
            )}
          </div>

          <div className={cardClass}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-4 dark:border-slate-800 sm:px-5">
              <div>
                <h2 className="text-sm font-black tracking-tight">Received Equipment on Site (EDIN)</h2>
                <p className="mt-0.5 text-[11px] font-medium text-slate-400">Equipment physically delivered and verified on site with condition, hour meter, and operator details.</p>
              </div>
              <span className="hidden rounded-full bg-slate-100 px-3 py-1.5 text-[11px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-300 sm:inline-flex">{receipts.length} shown</span>
            </div>
            {loading ? (
              <div className="flex items-center justify-center gap-2.5 p-12 text-xs font-bold text-slate-400">
                <Loader2 className="h-5 w-5 animate-spin text-blue-600" /> Loading equipment receipts…
              </div>
            ) : receipts.length === 0 ? (
              <div className="p-10 text-center sm:p-12">
                <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-3xl bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-300">
                  <Truck className="h-7 w-7" />
                </span>
                <p className="mt-4 text-sm font-black">No equipment in this queue</p>
                <p className="mx-auto mt-1 max-w-md text-xs font-medium leading-relaxed text-slate-400">
                  {eqQueue !== "awaiting" || eqOwnership !== "ALL" || eqSearch || eqProjectId
                    ? "No equipment matches the current filters. Clear the filters to see the full gate queue."
                    : "Mobilized units awaiting gate verification will appear here after a PO is issued or a unit is allocated."}
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <Link to="/procurement/purchase-orders" className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-blue-600 px-4 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700">
                    <ShoppingCart className="h-4 w-4" /> Open Purchase Orders
                  </Link>
                  <Link to="/procurement/material-requests" className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-4 text-xs font-bold shadow-sm transition ${isDark ? "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}>
                    <FileText className="h-4 w-4" /> Open Equipment Requests
                  </Link>
                </div>
              </div>
            ) : (
              <div className="p-4 space-y-3">{pagedReceipts.map(renderEquipmentCard)}</div>
            )}

            {receipts.length > GR_PAGE_SIZE && (
              <div className="px-6 py-3.5 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-400">
                  {(eqPage - 1) * GR_PAGE_SIZE + 1}–{Math.min(eqPage * GR_PAGE_SIZE, receipts.length)} of {receipts.length}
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

      {detail?.kind === "material" && (
        <MaterialDetailModal isDark={isDark} delivery={detail.data} loading={detail.loading} onClose={() => setDetail(null)} actions={renderMaterialActions(detail.data)} />
      )}
      {detail?.kind === "equipment" && (
        <EquipmentDetailModal isDark={isDark} unit={detail.data} onClose={() => setDetail(null)} actions={renderEquipmentActions(detail.data)} />
      )}

      {modal?.kind === "transit" && (
        <InTransitModal isDark={isDark} delivery={modal.item} saving={saving} error={modalError} onClose={closeModal} onSubmit={(form) => submitInTransit(modal.item, form)} />
      )}
      {modal?.kind === "grn" && (
        <GrnModal isDark={isDark} delivery={modal.item} saving={saving} error={modalError} onClose={closeModal} onClearError={() => setModalError("")} onSubmit={(form) => submitGrn(modal.item, form)} />
      )}
      {modal?.kind === "edin" && (
        <EdinModal isDark={isDark} unit={modal.item} saving={saving} error={modalError} onClose={closeModal} onSubmit={(form) => submitEdin(modal.item, form)} />
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 z-[80] max-w-sm">
          <div className={`gr-pop flex items-start gap-2.5 rounded-2xl px-4 py-3.5 text-xs font-semibold text-white shadow-xl ring-1 ring-black/5 ${toast.tone === "error" ? "bg-rose-600" : "bg-emerald-600"}`}>
            {toast.tone === "error" ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />}
            <span className="leading-relaxed">{toast.message}</span>
          </div>
        </div>
      )}
    </div>
  );
}

function MaterialDetailModal({ isDark, delivery, loading, onClose, actions }) {
  const statusConfig = DELIVERY_STATUS_CONFIG[delivery.deliveryStatus] || DELIVERY_STATUS_CONFIG.ORDERED;
  const rows = [
    ["Ordered", formatQty(delivery.orderedQuantity, delivery.unit)],
    ["Confirmed (accepted + damaged + missing)", formatQty(delivery.confirmedQuantity, delivery.unit)],
    ["Accepted into stock", formatQty(delivery.acceptedQuantity, delivery.unit)],
    ["Damaged", formatQty(delivery.damagedQuantity, delivery.unit)],
    ["Missing / short", formatQty(delivery.missingQuantity, delivery.unit)],
    ["Rejected total", formatQty(delivery.rejectedQuantity, delivery.unit)],
    ["Remaining to confirm", formatQty(delivery.remainingQuantity, delivery.unit)],
  ];
  const poNumber = delivery.purchaseOrder?.orderNumber || delivery.purchaseOrderId;
  const infoItems = [
    { label: "Supplier", value: delivery.supplierName || "—" },
    {
      label: "Purchase order",
      value: poNumber ? `${poNumber}${delivery.purchaseOrder ? ` · ${humanize(delivery.purchaseOrder.status)} · ${formatMoney(delivery.purchaseOrder.totalETB)}` : ""}` : "—",
      href: poNumber ? `/procurement/purchase-orders?search=${encodeURIComponent(poNumber)}` : "",
    },
    {
      label: "Material request",
      value: delivery.materialRequest?.requestNumber || "—",
      href: delivery.materialRequest?.id ? `/procurement/material-requests?requestId=${encodeURIComponent(delivery.materialRequest.id)}` : "",
    },
    { label: "Catalogue", value: delivery.material ? `${delivery.material.code || ""} ${delivery.material.name} · stock ${formatQty(delivery.material.currentStock, delivery.material.unit)}` : delivery.materialName },
    { label: "Site Engineer", value: delivery.materialRequest?.requestedBy?.fullName || delivery.project?.siteEngineer?.fullName || "—" },
    { label: "Project Manager", value: delivery.materialRequest?.reviewedBy?.fullName || delivery.project?.projectManager?.fullName || "—" },
    { label: "Expected Delivery", value: formatDateTime(delivery.expectedDeliveryDate) },
    { label: "Arrived At", value: formatDateTime(delivery.actualDeliveryDate) },
    ...(delivery.inspectedAt ? [{ label: "Inspected At", value: formatDateTime(delivery.inspectedAt) }] : []),
    ...(delivery.carrier || delivery.trackingNumber
      ? [{ label: "Transport", value: `${delivery.carrier || ""}${delivery.trackingNumber ? ` · ${delivery.trackingNumber}` : ""}` }]
      : []),
    ...(delivery.receivedByName ? [{ label: "Received by", value: delivery.receivedByName }] : []),
    ...(delivery.receivedCondition ? [{ label: "Condition", value: delivery.receivedCondition }] : []),
  ];
  return (
    <ModalShell isDark={isDark} title={`Delivery ${delivery.deliveryNumber}`} subtitle={loading ? "Refreshing latest details…" : `${delivery.materialName} · ${delivery.project?.projectName || "Project"}`} onClose={onClose} wide>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill config={statusConfig} />
          {delivery.inspectionStatus && (
            <span className="inline-flex rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
              Inspection: {humanize(delivery.inspectionStatus)}
            </span>
          )}
          {delivery.hasDiscrepancy && (
            <span className="inline-flex rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[10px] font-bold text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300">Discrepancy flagged</span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {infoItems.map((item) => (
            <div key={item.label} className={`rounded-2xl border p-3 ${isDark ? "border-slate-800 bg-slate-900/40" : "border-slate-200/80 bg-slate-50/70"}`}>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{item.label}</p>
              {item.href ? (
                <Link to={item.href} className="mt-1 block text-[11px] font-semibold leading-relaxed text-blue-600 hover:underline dark:text-blue-300" title={item.value}>{item.value}</Link>
              ) : (
                <p className="mt-1 text-[11px] font-semibold leading-relaxed text-slate-700 dark:text-slate-200" title={item.value}>{item.value}</p>
              )}
            </div>
          ))}
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800">
          {rows.map(([label, value], idx) => (
            <div key={label} className={`flex justify-between px-4 py-2.5 text-xs font-semibold ${idx % 2 === 0 ? "bg-slate-50 dark:bg-slate-900/50" : ""}`}>
              <span className="text-slate-500 dark:text-slate-400">{label}</span>
              <span className="tabular-nums">{value}</span>
            </div>
          ))}
        </div>

        {delivery.hasDiscrepancy && delivery.discrepancyReason && (
          <p className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-[11px] font-bold text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">Discrepancy: {delivery.discrepancyReason}</p>
        )}
        {delivery.inspectionNotes && <p className="text-[11px] font-medium text-slate-400">Inspection note: {delivery.inspectionNotes}</p>}
        {delivery.notes && <p className="text-[11px] font-medium text-slate-400">{delivery.notes}</p>}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
          <p className="text-[11px] font-medium text-slate-400">GRN syncs warehouse stock, the linked PO, and the material request. SE can also confirm from site.</p>
          <div className="flex flex-wrap items-center gap-2">
            {actions}
            <button onClick={onClose} className="inline-flex h-9 items-center rounded-xl bg-blue-600 px-4 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700">Done</button>
          </div>
        </div>
      </div>
    </ModalShell>
  );
}

function EquipmentDetailModal({ isDark, unit, onClose, actions }) {
  const isRented = unit.ownership === "RENTED";
  const awaiting = unit.receiptStatus === "AWAITING_CHECK";
  const poNumber = unit.purchaseOrder?.orderNumber;
  const infoItems = [
    { label: "Model", value: unit.model || "—" },
    { label: "Serial / plate", value: unit.serialOrPlate || "—" },
    { label: "Supplier", value: isRented ? unit.supplierName || unit.supplier?.name || "—" : "Internal fleet" },
    { label: "Arrived At", value: formatDateTime(unit.arrivalDate) },
    ...(unit.equipmentRequest?.requestedBy?.fullName ? [{ label: "Site Engineer", value: unit.equipmentRequest.requestedBy.fullName }] : []),
    ...(unit.project?.projectManager?.fullName ? [{ label: "Project Manager", value: unit.project.projectManager.fullName }] : []),
    ...(isRented ? [{ label: "Daily rate", value: unit.rentalRateDailyETB > 0 ? formatMoney(unit.rentalRateDailyETB) : "—" }] : []),
    ...(!isRented ? [{ label: "Internal cost", value: unit.internalCostPerDayETB > 0 ? `${formatMoney(unit.internalCostPerDayETB)}/day` : "Not recorded" }] : []),
    {
      label: "Linked order",
      value: poNumber ? `${poNumber} · ${humanize(unit.purchaseOrder.kind)} · ${humanize(unit.purchaseOrder.status)}` : "—",
      href: poNumber ? `/procurement/purchase-orders?search=${encodeURIComponent(poNumber)}` : "",
    },
    {
      label: "Equipment request",
      value: unit.equipmentRequest?.requestNumber || "—",
      href: unit.equipmentRequest?.id ? `/procurement/material-requests?requestId=${encodeURIComponent(unit.equipmentRequest.id)}` : "",
    },
    ...(unit.purchaseOrder
      ? [{ label: "Order period", value: `${formatDate(unit.purchaseOrder.periodStartDate)} – ${formatDate(unit.purchaseOrder.periodEndDate)} · ${formatMoney(unit.purchaseOrder.totalETB)}` }]
      : []),
  ];
  return (
    <ModalShell isDark={isDark} title={`${unit.code} — ${unit.name}`} subtitle={`${isRented ? "Rented unit" : "Company-owned unit"} · ${unit.project?.projectName || unit.projectName || "Project"}`} onClose={onClose} wide>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold ${isRented ? "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-300" : "border-cyan-200 bg-cyan-50 text-cyan-700 dark:border-cyan-900 dark:bg-cyan-950/50 dark:text-cyan-300"}`}>
            {isRented ? <Truck className="h-3 w-3" /> : <Building2 className="h-3 w-3" />}
            {isRented ? "Rented" : "Company-owned"}
          </span>
          <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold ${awaiting ? "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-300" : "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300"}`}>
            {awaiting ? "Awaiting gate check (EDIN pending)" : "Received on site (EDIN verified)"}
          </span>
          <span className="inline-flex rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">{humanize(unit.status)}</span>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {infoItems.map((item) => (
            <div key={item.label} className={`rounded-2xl border p-3 ${isDark ? "border-slate-800 bg-slate-900/40" : "border-slate-200/80 bg-slate-50/70"}`}>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{item.label}</p>
              {item.href ? (
                <Link to={item.href} className="mt-1 block text-[11px] font-semibold leading-relaxed text-blue-600 hover:underline dark:text-blue-300" title={item.value}>{item.value}</Link>
              ) : (
                <p className="mt-1 text-[11px] font-semibold leading-relaxed text-slate-700 dark:text-slate-200" title={item.value}>{item.value}</p>
              )}
            </div>
          ))}
        </div>

        {!awaiting && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 dark:border-emerald-900 px-4 py-3.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 space-y-0.5">
            <p className="font-black">EDIN gate verification</p>
            <p>
              Condition {humanize(unit.initialCondition)}
              {unit.currentHourMeter !== null && unit.currentHourMeter !== undefined ? ` · starting hour meter ${unit.currentHourMeter}` : ""}
              {unit.operatorName ? ` · operator ${unit.operatorName}` : ""}
              {isRented ? " · rental record active from arrival" : ""}
            </p>
          </div>
        )}

        {unit.notes && <p className="text-[11px] whitespace-pre-line text-slate-400">{unit.notes}</p>}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
          <p className="text-[11px] font-medium text-slate-400">Site Engineer tracks this unit live on their Equipment page.</p>
          <div className="flex flex-wrap items-center gap-2">
            {actions}
            <button onClick={onClose} className="inline-flex h-9 items-center rounded-xl bg-blue-600 px-4 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700">Done</button>
          </div>
        </div>
      </div>
    </ModalShell>
  );
}

function InTransitModal({ isDark, delivery, saving, error, onClose, onSubmit }) {
  const inputClass = inputClassFor(isDark);
  const [form, setForm] = useState({
    carrier: delivery.carrier || "",
    trackingNumber: delivery.trackingNumber || "",
    notes: "",
  });
  return (
    <ModalShell isDark={isDark} title={`Mark in transit — ${delivery.deliveryNumber}`} subtitle={`${delivery.materialName} · ${formatQty(delivery.orderedQuantity, delivery.unit)} · PO ${delivery.purchaseOrderId || "—"}`} onClose={onClose} saving={saving}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(form);
        }}
        className="space-y-3"
      >
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className={labelClass}>Carrier / transporter</span>
            <input value={form.carrier} onChange={(e) => setForm((c) => ({ ...c, carrier: e.target.value }))} className={inputClass} placeholder="Transport company / driver" />
          </label>
          <label className="block">
            <span className={labelClass}>Tracking / bill of lading</span>
            <input value={form.trackingNumber} onChange={(e) => setForm((c) => ({ ...c, trackingNumber: e.target.value }))} className={inputClass} placeholder="BOL / waybill no." />
          </label>
        </div>
        <label className="block">
          <span className={labelClass}>Notes</span>
          <textarea rows={2} value={form.notes} onChange={(e) => setForm((c) => ({ ...c, notes: e.target.value }))} className={inputClass} placeholder="Dispatched from supplier warehouse, ETA…" />
        </label>
        {error && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">{error}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} disabled={saving} className="inline-flex h-10 items-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-600 shadow-sm transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800">Cancel</button>
          <button type="submit" disabled={saving} className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-amber-600 px-4 text-xs font-bold text-white shadow-sm transition hover:bg-amber-700 disabled:opacity-60">
            <Truck className="w-3.5 h-3.5" /> {saving ? "Saving…" : "Mark in transit"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

function GrnModal({ isDark, delivery, saving, error, onClose, onClearError, onSubmit }) {
  const inputClass = inputClassFor(isDark);
  const [form, setForm] = useState({
    receivedQuantity: String(delivery.remainingQuantity),
    damagedQuantity: "0",
    missingQuantity: "0",
    receivedCondition: "Good",
    waybillRef: "",
    binLocation: "",
    discrepancyReason: "",
    notes: "",
  });

  const received = Number(form.receivedQuantity) || 0;
  const damaged = Number(form.damagedQuantity) || 0;
  const missing = Number(form.missingQuantity) || 0;
  const usable = Math.max(0, received - damaged - missing);
  const overRemaining = received > delivery.remainingQuantity;
  const overUsable = damaged + missing > received;
  const hasDiscrepancy = damaged + missing > 0;

  const update = (field, value) => {
    onClearError();
    setForm((c) => ({ ...c, [field]: value }));
  };

  return (
    <ModalShell isDark={isDark} title={`Log GRN — ${delivery.deliveryNumber}`} subtitle="Gate inspection: accepted quantities post to warehouse stock immediately and sync the linked purchase order." onClose={onClose} saving={saving} wide>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(form);
        }}
        className="space-y-3"
      >
        <div className={`rounded-2xl border px-4 py-3.5 text-[11px] font-semibold space-y-0.5 ${isDark ? "border-slate-800 bg-slate-900/50 text-slate-300" : "border-slate-200 bg-slate-50 text-slate-600"}`}>
          <p><span className="font-black">{delivery.materialName}</span> · ordered {formatQty(delivery.orderedQuantity, delivery.unit)} · PO {delivery.purchaseOrderId || "—"}</p>
          <p>
            Already confirmed: accepted {formatQty(delivery.acceptedQuantity, delivery.unit)}
            {delivery.damagedQuantity > 0 ? ` · damaged ${formatQty(delivery.damagedQuantity, delivery.unit)}` : ""}
            {delivery.missingQuantity > 0 ? ` · missing ${formatQty(delivery.missingQuantity, delivery.unit)}` : ""}
            {" · "}remaining {formatQty(delivery.remainingQuantity, delivery.unit)}
            {delivery.material ? ` · warehouse stock now ${formatQty(delivery.material.currentStock, delivery.unit)}` : ""}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <label className="block">
            <span className={labelClass}>Received this batch *</span>
            <input required type="number" min="0" step="any" value={form.receivedQuantity} onChange={(e) => update("receivedQuantity", e.target.value)} className={`${inputClass} ${overRemaining ? "border-rose-400" : ""}`} />
            {overRemaining && <span className="text-[10px] font-bold text-rose-500">Exceeds remaining {delivery.remainingQuantity}</span>}
          </label>
          <label className="block">
            <span className={labelClass}>Damaged</span>
            <input type="number" min="0" step="any" value={form.damagedQuantity} onChange={(e) => update("damagedQuantity", e.target.value)} className={inputClass} />
          </label>
          <label className="block">
            <span className={labelClass}>Missing / short</span>
            <input type="number" min="0" step="any" value={form.missingQuantity} onChange={(e) => update("missingQuantity", e.target.value)} className={`${inputClass} ${overUsable ? "border-rose-400" : ""}`} />
          </label>
        </div>
        {overUsable && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">Damaged plus missing cannot exceed the received quantity.</p>}

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className={labelClass}>Condition on arrival</span>
            <select value={form.receivedCondition} onChange={(e) => update("receivedCondition", e.target.value)} className={inputClass}>
              {GRN_CONDITIONS.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className={labelClass}>Waybill / bill of lading ref</span>
            <input value={form.waybillRef} onChange={(e) => update("waybillRef", e.target.value)} className={inputClass} placeholder="Supplier waybill no." />
          </label>
          <label className="block">
            <span className={labelClass}>Warehouse bin location</span>
            <input value={form.binLocation} onChange={(e) => update("binLocation", e.target.value)} className={inputClass} placeholder="e.g. Bin A-12 / laydown zone 2" />
          </label>
          {hasDiscrepancy && (
            <label className="block">
              <span className={labelClass}>Discrepancy reason</span>
              <input value={form.discrepancyReason} onChange={(e) => update("discrepancyReason", e.target.value)} className={inputClass} placeholder="For supplier credit / replacement claim" />
            </label>
          )}
        </div>

        <label className="block">
          <span className={labelClass}>Inspection notes</span>
          <textarea rows={2} value={form.notes} onChange={(e) => update("notes", e.target.value)} className={inputClass} placeholder="Count verified, seals intact…" />
        </label>

        <div className={`rounded-xl border px-3 py-2.5 text-xs font-bold flex items-center justify-between ${hasDiscrepancy ? "border-amber-300 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300" : "border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300"}`}>
          <span>{hasDiscrepancy ? "Discrepancy will be flagged to SE, PM and the supplier claim trail." : "Usable quantity posts straight to warehouse stock."}</span>
          <span className="whitespace-nowrap">+{usable.toLocaleString()} {delivery.unit} accepted</span>
        </div>

        {error && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">{error}</p>}

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} disabled={saving} className="inline-flex h-10 items-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-600 shadow-sm transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800">Cancel</button>
          <button type="submit" disabled={saving} className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60">
            <Warehouse className="w-3.5 h-3.5" /> {saving ? "Posting GRN…" : "Record GRN & post stock"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

function EdinModal({ isDark, unit, saving, error, onClose, onSubmit }) {
  const inputClass = inputClassFor(isDark);
  const isRented = unit.ownership === "RENTED";
  const edinRef = `EDIN-${new Date().getFullYear()}-${unit.code}`;
  const [form, setForm] = useState({
    condition: unit.condition && EQUIPMENT_CONDITIONS.includes(unit.condition) ? unit.condition : "GOOD",
    hourMeter: unit.currentHourMeter !== null && unit.currentHourMeter !== undefined ? String(unit.currentHourMeter) : "",
    operatorName: unit.operatorName || "",
    serialOrPlate: unit.serialOrPlate || "",
    fuelLevel: "",
    notes: "",
  });

  return (
    <ModalShell isDark={isDark} title={`Accept equipment delivery — ${unit.code}`} subtitle={`${edinRef} · ${isRented ? "Rental clock starts from arrival." : "Company unit joins the site fleet."} Joint gate inspection with transporter.`} onClose={onClose} saving={saving} wide>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(form);
        }}
        className="space-y-3"
      >
        <div className={`rounded-2xl border px-4 py-3.5 text-[11px] font-semibold space-y-0.5 ${isDark ? "border-slate-800 bg-slate-900/50 text-slate-300" : "border-slate-200 bg-slate-50 text-slate-600"}`}>
          <p><span className="font-black">{unit.code} — {unit.name}</span>{unit.model ? ` · ${unit.model}` : ""} · {isRented ? "Rented" : "Company-owned"}</p>
          <p>
            {unit.project?.projectName || unit.projectName || "Project"}
            {unit.purchaseOrder ? ` · order ${unit.purchaseOrder.orderNumber} (${humanize(unit.purchaseOrder.kind)})` : ""}
            {isRented && unit.supplierName ? ` · supplier ${unit.supplierName}` : ""}
            {isRented && unit.rentalRateDailyETB > 0 ? ` · ${formatMoney(unit.rentalRateDailyETB)}/day` : ""}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className={labelClass}>Arrival condition *</span>
            <select value={form.condition} onChange={(e) => setForm((c) => ({ ...c, condition: e.target.value }))} className={inputClass}>
              {EQUIPMENT_CONDITIONS.map((c) => (
                <option key={c} value={c}>{humanize(c)}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className={labelClass}>Starting hour meter</span>
            <input type="number" min="0" step="any" value={form.hourMeter} onChange={(e) => setForm((c) => ({ ...c, hourMeter: e.target.value }))} className={inputClass} placeholder="e.g. 4210.5" />
          </label>
          <label className="block">
            <span className={labelClass}>Operator (if assigned)</span>
            <input value={form.operatorName} onChange={(e) => setForm((c) => ({ ...c, operatorName: e.target.value }))} className={inputClass} placeholder="Operator name" />
          </label>
          <label className="block">
            <span className={labelClass}>Serial / plate verification</span>
            <input value={form.serialOrPlate} onChange={(e) => setForm((c) => ({ ...c, serialOrPlate: e.target.value }))} className={inputClass} placeholder="Match against delivery note" />
          </label>
          <label className="block">
            <span className={labelClass}>Fuel level on arrival</span>
            <input value={form.fuelLevel} onChange={(e) => setForm((c) => ({ ...c, fuelLevel: e.target.value }))} className={inputClass} placeholder="e.g. 3/4 tank, full, empty" />
          </label>
        </div>

        <label className="block">
          <span className={labelClass}>Inspection notes</span>
          <textarea rows={2} value={form.notes} onChange={(e) => setForm((c) => ({ ...c, notes: e.target.value }))} className={inputClass} placeholder="Tires/tracks, attachments, documents handed over…" />
        </label>

        {(form.condition === "DAMAGED" || form.condition === "NEEDS_REPAIR") && (
          <p className="text-[11px] font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5" /> Flagging {humanize(form.condition)} will notify the Site Engineer &amp; PM as a warning for supplier follow-up.
          </p>
        )}

        {error && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">{error}</p>}

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} disabled={saving} className="inline-flex h-10 items-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-600 shadow-sm transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800">Cancel</button>
          <button type="submit" disabled={saving} className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60">
            <CheckCircle2 className="w-3.5 h-3.5" /> {saving ? "Recording…" : "Accept delivery (EDIN)"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
