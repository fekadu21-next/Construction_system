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
  ClipboardList,
  Clock,
  Eye,
  FileText,
  Loader2,
  MapPin,
  Package,
  PackageCheck,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingCart,
  Truck,
  User,
  UserCheck,
  Wallet,
  X,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { procurementPurchaseOrderService } from "../../services/procurement/purchaseOrderService.js";
import { procurementRequestService } from "../../services/procurement/requestService.js";
import { equipmentService } from "../../services/procurement/equipmentService.js";

const GM_THRESHOLD = 500000;

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
};

const formatMoney = (value) => `ETB ${Number(value || 0).toLocaleString()}`;

const humanize = (value) =>
  String(value || "").toLowerCase().replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

const inclusiveDays = (start, end) => {
  if (!start || !end) return 1;
  const diff = Math.floor((new Date(end).getTime() - new Date(start).getTime()) / 86400000);
  return Math.max(1, diff + 1);
};

const toDateInput = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

const SYSTEM_PO_REF = /^(PO|RENT|MOB)-\d{4}-\d{6,}$/i;

const getLinkedPurchaseOrder = (request) => {
  const orders = Array.isArray(request?.purchaseOrders) ? request.purchaseOrders : [];
  const linked = orders.find((po) => po?.orderNumber && !["CANCELLED", "CLOSED"].includes(po.status)) || orders[0];
  if (linked?.orderNumber) return linked;
  const ref = String(request?.purchaseOrderRef || "").trim();
  return SYSTEM_PO_REF.test(ref) ? { orderNumber: ref, status: null } : null;
};

const hasOpenPurchaseOrder = (request) => {
  const po = getLinkedPurchaseOrder(request);
  return Boolean(po?.orderNumber && !["CANCELLED", "CLOSED"].includes(po.status));
};

function currentRole() {
  try {
    const token = localStorage.getItem("accessToken") || "";
    const payload = token.split(".")[1];
    if (!payload) return "";
    const json = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
    return json.role || json.userRole || json.roleName || "";
  } catch {
    return "";
  }
}

const STATUS_CONFIG = {
  DRAFT: { label: "Draft", dot: "bg-slate-400", classes: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700" },
  PENDING_GM_APPROVAL: { label: "Pending GM approval", dot: "bg-amber-500", classes: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900" },
  ISSUED: { label: "Ordered (Sent)", dot: "bg-blue-500", classes: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-900" },
  PARTIALLY_DELIVERED: { label: "Partially delivered", dot: "bg-teal-500", classes: "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-900" },
  DELIVERED: { label: "Delivered", dot: "bg-emerald-500", classes: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900" },
  CLOSED: { label: "Closed", dot: "bg-emerald-600", classes: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900" },
  CANCELLED: { label: "Cancelled", dot: "bg-rose-500", classes: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-900" },
};

const KIND_CONFIG = {
  MATERIAL_PO: { label: "Material PO", classes: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-900", icon: Package },
  EQUIPMENT_RENTAL: { label: "Rental agreement", classes: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900", icon: Truck },
  EQUIPMENT_COMPANY: { label: "Company mobilization", classes: "bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/50 dark:text-cyan-300 dark:border-cyan-900", icon: Building2 },
};

const HISTORY_LABELS = {
  CREATED: "Draft created by Procurement",
  SUBMITTED_FOR_GM_APPROVAL: "Submitted for GM approval (over ETB 500,000)",
  GM_APPROVED: "Approved by General Manager",
  GM_REJECTED: "Rejected by General Manager",
  ISSUED: "Issued — commitment sent / unit mobilized",
  PARTIALLY_RECEIVED: "Partial delivery received",
  GRN_RECORDED: "Goods received at gate (GRN)",
  DELIVERED: "Fully delivered",
  CLOSED: "Closed by Procurement",
  CANCELLED: "Cancelled by Procurement",
};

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
        className={`flex h-11 items-center gap-2 px-3.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
          value !== ""
            ? "bg-[#2563eb]/10 border-[#2563eb]/40 text-[#2563eb]"
            : isDark
            ? "bg-slate-900/90 border-slate-700 text-slate-200 hover:border-slate-600"
            : "bg-white border-slate-300 text-slate-700 hover:border-slate-400"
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

function Badge({ config, fallback }) {
  const c = config || fallback;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold whitespace-nowrap ${c.classes}`}>
      {c.dot && <span className={`h-1.5 w-1.5 rounded-full ${c.dot}`} />}
      {c.label}
    </span>
  );
}

function StatusBadge({ status }) {
  return <Badge config={STATUS_CONFIG[status]} fallback={STATUS_CONFIG.DRAFT} />;
}

function KindBadge({ kind }) {
  const config = KIND_CONFIG[kind] || KIND_CONFIG.MATERIAL_PO;
  const Icon = config.icon;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-bold whitespace-nowrap ${config.classes}`}>
      <Icon className="w-3 h-3" /> {config.label}
    </span>
  );
}

const KPI_TONES = {
  blue: "bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-300",
  amber: "bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-300",
  emerald: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300",
  cyan: "bg-cyan-50 text-cyan-600 dark:bg-cyan-950/60 dark:text-cyan-300",
  slate: "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300",
};

function KpiCard({ label, value, hint, active, onClick, danger, icon: Icon, tone = "blue" }) {
  return (
    <button
      onClick={onClick}
      className={`po-fade-up group relative overflow-hidden rounded-2xl border p-4 text-left shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-blue-500/40 ${
        active
          ? "border-blue-500 bg-blue-50/70 ring-2 ring-blue-500/20 dark:bg-blue-950/30"
          : `bg-white dark:bg-[#0d1c33] ${danger && value > 0 ? "border-amber-300 dark:border-amber-800/80" : "border-slate-200/80 dark:border-slate-800"}`
      }`}
      title="Click to filter the list below"
    >
      <div className="flex items-start justify-between gap-3">
        <span className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${KPI_TONES[tone] || KPI_TONES.blue}`}>
          {Icon ? <Icon className="h-5 w-5" /> : <Package className="h-5 w-5" />}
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

const labelClass = "text-[10px] font-bold uppercase tracking-wider text-slate-400";

function ModalShell({ isDark, title, subtitle, onClose, saving, children, wide }) {
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4">
      <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm" onClick={saving ? undefined : onClose} />
      <div className={`po-pop relative max-h-[92vh] w-full overflow-y-auto rounded-3xl border shadow-2xl ${wide ? "max-w-3xl" : "max-w-lg"} ${isDark ? "border-slate-700 bg-[#0b172d] text-slate-100" : "border-slate-200 bg-white text-slate-900"}`}>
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
        <li key={index} className="relative flex gap-3 pl-0">
          <span className="z-10 mt-1 h-[11px] w-[11px] shrink-0 rounded-full border-2 border-white bg-blue-600 shadow dark:border-slate-900" />
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-900 dark:text-white">{HISTORY_LABELS[entry.decision] || humanize(entry.decision || "Update")}</p>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {formatDate(entry.at)}
              {entry.totalETB ? ` · ${formatMoney(entry.totalETB)}` : ""}
              {entry.orderNumber ? ` · ${entry.orderNumber}` : ""}
            </p>
            {(entry.notes || entry.reason || entry.items?.length > 0) && (
              <p className="mt-0.5 text-[11px] leading-relaxed text-slate-400">
                {entry.notes || entry.reason}
                {entry.items?.length > 0 ? ` Received: ${entry.items.map((i) => `${i.quantity} ${i.unit} ${i.itemName}`).join(", ")}` : ""}
              </p>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

export default function PurchaseOrdersPage() {
  const { isDark } = useTheme();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCreateFrom = searchParams.get("createFrom") || "";
  const initialCreateEqFrom = searchParams.get("createEquipmentFrom") || "";
  const initialSection = searchParams.get("section") === "equipment" || initialCreateEqFrom ? "equipment" : "materials";
  const initialSearch = searchParams.get("search") || "";
  const isGm = currentRole() === "GENERAL_MANAGER";
  const [section, setSection] = useState(initialSection);

  const [matOrders, setMatOrders] = useState([]);
  const [matStats, setMatStats] = useState({ draft: 0, pendingGm: 0, awaiting: 0, issued: 0, partiallyDelivered: 0, delivered: 0, closed: 0, cancelled: 0, total: 0 });
  const [matProjects, setMatProjects] = useState([]);

  const [eqOrders, setEqOrders] = useState([]);
  const [eqStats, setEqStats] = useState({ draft: 0, pendingGm: 0, awaiting: 0, issued: 0, partiallyDelivered: 0, delivered: 0, closed: 0, cancelled: 0, rentedActive: 0, companyActive: 0, total: 0 });
  const [eqProjects, setEqProjects] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(null);

  const [matQueue, setMatQueue] = useState("all");
  const [matSearchInput, setMatSearchInput] = useState(initialSearch);
  const [matSearch, setMatSearch] = useState(initialSearch);
  const [matProjectId, setMatProjectId] = useState("");
  const [matPage, setMatPage] = useState(1);

  const [eqQueue, setEqQueue] = useState("all");
  const [eqKind, setEqKind] = useState("ALL");
  const [eqSearchInput, setEqSearchInput] = useState("");
  const [eqSearch, setEqSearch] = useState("");
  const [eqProjectId, setEqProjectId] = useState("");
  const [eqPage, setEqPage] = useState(1);

  const [detail, setDetail] = useState(null);
  const [modal, setModal] = useState(() =>
    initialCreateFrom
      ? { kind: "create-material", order: null, presetRequestId: initialCreateFrom }
      : initialCreateEqFrom
      ? { kind: "create-equipment", order: null, presetRequestId: initialCreateEqFrom }
      : null
  );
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
    if (searchParams.get("createFrom") || searchParams.get("createEquipmentFrom") || searchParams.get("section") || searchParams.get("search")) {
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  useEffect(() => { setMatPage(1); }, [matQueue, matSearch, matProjectId]);
  useEffect(() => { setEqPage(1); }, [eqQueue, eqKind, eqSearch, eqProjectId]);

  const PO_PAGE_SIZE = 8;
  const matTotalPages = Math.max(1, Math.ceil(matOrders.length / PO_PAGE_SIZE));
  const pagedMatOrders = matOrders.slice((matPage - 1) * PO_PAGE_SIZE, matPage * PO_PAGE_SIZE);
  const eqTotalPages = Math.max(1, Math.ceil(eqOrders.length / PO_PAGE_SIZE));
  const pagedEqOrders = eqOrders.slice((eqPage - 1) * PO_PAGE_SIZE, eqPage * PO_PAGE_SIZE);

  const loadAll = useCallback(async ({ keepLoading = false } = {}) => {
    if (!keepLoading) setRefreshing(true);
    const [matRes, eqRes] = await Promise.all([
      procurementPurchaseOrderService.listPurchaseOrders({
        section: "materials",
        queue: matQueue,
        search: matSearch || undefined,
        projectId: matProjectId || undefined,
        limit: 50,
      }),
      procurementPurchaseOrderService.listPurchaseOrders({
        section: "equipment",
        queue: eqQueue,
        kind: eqKind !== "ALL" ? eqKind : undefined,
        search: eqSearch || undefined,
        projectId: eqProjectId || undefined,
        limit: 50,
      }),
    ]);

    if (matRes.success) {
      setMatOrders(matRes.data?.orders || []);
      setMatStats((c) => ({ ...c, ...(matRes.data?.stats || {}) }));
      setMatProjects(matRes.data?.projects || []);
    }
    if (eqRes.success) {
      setEqOrders(eqRes.data?.orders || []);
      setEqStats((c) => ({ ...c, ...(eqRes.data?.stats || {}) }));
      setEqProjects(eqRes.data?.projects || []);
    }
    if (!matRes.success && !eqRes.success) {
      setError(matRes.error || eqRes.error || "Failed to load purchase orders.");
    } else {
      setError("");
    }
    setLoading(false);
    setRefreshing(false);
  }, [matQueue, matSearch, matProjectId, eqQueue, eqKind, eqSearch, eqProjectId]);

  useEffect(() => {
    loadAll({ keepLoading: true });
  }, [loadAll]);

  const projects = useMemo(() => {
    const byId = new Map();
    [...matProjects, ...eqProjects].forEach((p) => byId.set(p.id, p));
    return [...byId.values()];
  }, [matProjects, eqProjects]);

  const patchOrder = (updated) => {
    setMatOrders((c) => c.map((o) => (o.id === updated.id ? updated : o)));
    setEqOrders((c) => c.map((o) => (o.id === updated.id ? updated : o)));
    setDetail((c) => (c?.data?.id === updated.id ? { ...c, data: updated, loading: false } : c));
  };

  const openDetail = async (order) => {
    setDetail({ data: order, loading: true });
    const response = await procurementPurchaseOrderService.getPurchaseOrder(order.id);
    if (response.success && response.data) {
      patchOrder(response.data);
      setDetail({ data: response.data, loading: false });
    } else {
      setDetail({ data: order, loading: false });
    }
  };

  const openModal = (kind, order) => {
    setModalError("");
    setModal({ kind, order });
  };

  const closeModal = () => {
    if (!saving) setModal(null);
  };

  const runAction = async (order, action, successMessage, payload) => {
    setSaving(true);
    const response = await action(order.id, payload);
    setSaving(false);
    if (response.success) {
      notify("success", successMessage);
      if (response.data) patchOrder(response.data);
      setModal(null);
      loadAll();
    } else {
      notify("error", response.error || "Action failed.");
      if (modal) setModalError(response.error || "Action failed.");
      return response;
    }
    return response;
  };

  const submitOrder = (order) =>
    runAction(order, (id) => procurementPurchaseOrderService.submitPurchaseOrder(id), order.requiresGmApproval ? `${order.orderNumber} submitted to the General Manager for approval.` : `${order.orderNumber} issued to supplier.`);

  const issueOrder = async (order) => {
    const confirmed = window.confirm(`Issue ${order.orderNumber} now? ${order.kind === "MATERIAL_PO" ? "Deliveries will be created and site will be notified." : "The unit will be mobilized to the project."}`);
    if (!confirmed) return;
    runAction(order, (id) => procurementPurchaseOrderService.issuePurchaseOrder(id), `${order.orderNumber} issued successfully.`);
  };

  const closeOrder = async (order) => {
    const confirmed = window.confirm(`Close ${order.orderNumber}? This confirms the 3-way match (PO, delivery, invoice) is complete.`);
    if (!confirmed) return;
    runAction(order, (id) => procurementPurchaseOrderService.closePurchaseOrder(id, {}), `${order.orderNumber} closed.`);
  };

  const submitGmDecision = (order, form) =>
    runAction(order, (id) => procurementPurchaseOrderService.gmDecision(id, form), form.decision === "APPROVED" ? `${order.orderNumber} approved by GM and issued.` : `${order.orderNumber} rejected and returned to draft.`);

  const submitReceive = (order, form) => {
    const items = (form.items || [])
      .map(([lineId, receivedQuantity]) => ({ lineId, receivedQuantity: Number(receivedQuantity) }))
      .filter((i) => i.receivedQuantity > 0);
    if (!items.length) {
      setModalError("Enter a received quantity greater than zero for at least one line.");
      return Promise.resolve({ success: false });
    }
    setModalError("");
    return runAction(order, (id) => procurementPurchaseOrderService.receivePurchaseOrder(id, { items, notes: form.notes }), "Goods receipt recorded.");
  };

  const submitCancel = (order, form) => {
    if ((form.reason || "").trim().length < 3) {
      setModalError("Enter a cancellation reason of at least 3 characters.");
      return Promise.resolve({ success: false });
    }
    setModalError("");
    return runAction(order, (id) => procurementPurchaseOrderService.cancelPurchaseOrder(id, form), `${order.orderNumber} cancelled.`);
  };

  const cardClass = `overflow-hidden rounded-3xl border shadow-sm ${isDark ? "border-slate-800 bg-[#0d1c33]" : "border-slate-200/80 bg-white"}`;

  const renderOrderActions = (order, { compact = false } = {}) => {
    const isMaterial = order.kind === "MATERIAL_PO";
    const needsGm = order.status === "PENDING_GM_APPROVAL";
    const canSubmit = order.status === "DRAFT";
    const canIssueDirect = order.status === "DRAFT" && (!order.requiresGmApproval || order.gmDecision === "APPROVED");
    const canReceive = isMaterial && ["ISSUED", "PARTIALLY_DELIVERED"].includes(order.status);
    const canClose = ["DELIVERED", "ISSUED", "PARTIALLY_DELIVERED"].includes(order.status);
    const canCancel = ["DRAFT", "PENDING_GM_APPROVAL"].includes(order.status) || (order.status === "ISSUED" && isMaterial);
    const btn = "inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-60";
    const secondaryBtn = `${btn} border border-slate-200 bg-white text-slate-600 shadow-sm hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800`;
    return (
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button onClick={() => openDetail(order)} className={secondaryBtn} title="View details">
          <Eye className="w-4 h-4" /> View
        </button>
        {canSubmit && !canIssueDirect && (
          <button onClick={() => submitOrder(order)} disabled={saving} className={`${btn} bg-amber-600 text-white shadow-sm hover:bg-amber-700`} title="Above ETB 500,000 — needs GM sign-off">
            <ShieldCheck className="w-4 h-4" /> Submit for GM approval
          </button>
        )}
        {canSubmit && canIssueDirect && (
          <button onClick={() => submitOrder(order)} disabled={saving} className={`${btn} bg-[#2563eb] text-white shadow-sm hover:bg-blue-500 cursor-pointer`} title={order.requiresGmApproval ? "GM approved — send order to supplier" : "Place order and send to supplier"}>
            <ShoppingCart className="w-4 h-4" /> Send to Supplier
          </button>
        )}
        {needsGm && isGm && (
          <button onClick={() => openModal("gm", order)} className={`${btn} bg-[#16a34a] text-white shadow-sm hover:bg-emerald-600 cursor-pointer`} title="GM review">
            <ShieldCheck className="w-4 h-4" /> GM review
          </button>
        )}
        {needsGm && !isGm && (
          <span className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-amber-50 px-3 text-[11px] font-bold text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
            <Clock className="w-3.5 h-3.5" /> Waiting for GM
          </span>
        )}
        {canReceive && (
          <button onClick={() => openModal("receive", order)} className={`${btn} bg-[#16a34a] text-white shadow-sm hover:bg-emerald-600 cursor-pointer`} title="Track & record delivered quantities">
            <PackageCheck className="w-4 h-4" /> Receive Delivery
          </button>
        )}
        {canClose && !compact && (
          <button onClick={() => closeOrder(order)} className={`${btn} border border-emerald-200 bg-emerald-50/60 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300 cursor-pointer`} title="Close after delivery & 3-way match">
            <Check className="w-4 h-4" /> Close Order
          </button>
        )}
        {canCancel && (
          <button onClick={() => openModal("cancel", order)} className={`${btn} text-rose-600 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/40 cursor-pointer`} title="Cancel draft/pending order">
            Cancel
          </button>
        )}
        {!canIssueDirect && order.status === "DRAFT" && order.requiresGmApproval && order.gmDecision === "APPROVED" && (
          <button onClick={() => issueOrder(order)} disabled={saving} className={`${btn} bg-[#2563eb] text-white shadow-sm hover:bg-blue-500 cursor-pointer`}>
            Send to Supplier
          </button>
        )}
      </div>
    );
  };

  const statusAccent = (status) => {
    if (["DELIVERED", "CLOSED"].includes(status)) return "border-l-[#16a34a]";
    if (status === "PENDING_GM_APPROVAL") return "border-l-[#ff5c00]";
    if (["ISSUED", "PARTIALLY_DELIVERED"].includes(status)) return "border-l-[#2563eb]";
    if (status === "CANCELLED") return "border-l-rose-500";
    return "border-l-slate-400";
  };

  const renderMaterialCard = (order, index = 0) => {
    const receivedPercent = Math.min(100, Math.max(0, Number(order.receivedPercent || 0)));
    const seName = order.materialRequest?.requestedBy?.fullName || order.project?.siteEngineer?.fullName;
    const pmName = order.materialRequest?.reviewedBy?.fullName || order.project?.projectManager?.fullName;
    const metaItems = [
      { label: "Supplier", value: order.supplierName || "Supplier TBD", icon: Building2 },
      { label: "Project", value: order.project?.projectName || "Project", icon: MapPin },
      { label: "Linked request", value: order.materialRequest?.requestNumber || "Standalone order", icon: FileText, href: order.materialRequest?.id ? `/procurement/material-requests?requestId=${encodeURIComponent(order.materialRequest.id)}` : "" },
      { label: "Delivery", value: order.deliveryDate ? formatDate(order.deliveryDate) : "Not scheduled", icon: CalendarDays },
    ];
    return (
      <div key={order.id} style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }} className={`po-fade-up rounded-3xl border border-l-4 p-4 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg sm:p-5 ${statusAccent(order.status)} ${isDark ? "border-slate-800 bg-slate-950/50" : "border-slate-200/90 bg-slate-50/70"}`}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
          <div className="flex min-w-0 flex-1 gap-3.5">
            <span className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-300 sm:inline-flex">
              <Package className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-mono text-sm font-black tracking-tight text-slate-900 dark:text-white">{order.orderNumber}</p>
                <StatusBadge status={order.status} />
                {order.requiresGmApproval && ["DRAFT", "PENDING_GM_APPROVAL"].includes(order.status) && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-700 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-300">
                    <ShieldCheck className="h-3 w-3" /> GM approval · over ETB 500k
                  </span>
                )}
                {order.gmDecision === "REJECTED" && order.status === "DRAFT" && (
                  <span className="inline-flex rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[10px] font-bold text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300">
                    GM rejected — revise &amp; resubmit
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

              <div className="mt-3 flex flex-wrap gap-1.5">
                {(order.lines || []).slice(0, 3).map((line) => (
                  <span key={line.id} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                    {line.itemName} × {line.quantity} {line.unit} @ {formatMoney(line.unitRateETB)}
                  </span>
                ))}
                {(order.lines || []).length > 3 && (
                  <span className="inline-flex items-center rounded-lg bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                    +{(order.lines || []).length - 3} more lines
                  </span>
                )}
              </div>

              {["ISSUED", "PARTIALLY_DELIVERED", "DELIVERED", "CLOSED"].includes(order.status) && (
                <div className="mt-3 max-w-sm">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <span>Received</span><span>{receivedPercent}%</span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-emerald-600 transition-all" style={{ width: `${receivedPercent}%` }} />
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="w-full shrink-0 lg:w-60 lg:border-l lg:border-slate-100 lg:pl-5 dark:lg:border-slate-800">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total amount</p>
            <p className="mt-1 text-lg font-black tabular-nums tracking-tight text-slate-900 dark:text-white">{formatMoney(order.totalETB)}</p>
            <p className="mt-1 text-[11px] font-medium leading-relaxed text-slate-400">
              {order.lines?.length || 0} item(s) ordered
            </p>
            <div className="mt-3">{renderOrderActions(order)}</div>
          </div>
        </div>
      </div>
    );
  };

  const renderEquipmentCard = (order, index = 0) => {
    const terms = Array.isArray(order.terms) ? order.terms[0] || {} : {};
    const mainLine = (order.lines || [])[0];
    const isRental = order.kind === "EQUIPMENT_RENTAL";
    const equipmentLabel = mainLine ? `${mainLine.quantity} × ${mainLine.itemName}` : order.equipmentRequest?.equipmentName || "Equipment";
    const periodLabel = `${formatDate(order.periodStartDate)} – ${formatDate(order.periodEndDate)}${terms.days ? ` (${terms.days}d)` : ""}`;
    const seName = order.equipmentRequest?.requestedBy?.fullName || order.project?.siteEngineer?.fullName;
    const pmName = order.equipmentRequest?.reviewedBy?.fullName || order.project?.projectManager?.fullName;
    const metaItems = [
      { label: "Equipment", value: equipmentLabel, icon: isRental ? Truck : Building2 },
      { label: "Project", value: order.project?.projectName || "Project", icon: MapPin },
      { label: isRental ? "Supplier" : "Fleet source", value: isRental ? order.supplierName || "Supplier TBD" : "Internal fleet", icon: Building2 },
      { label: "Period", value: periodLabel, icon: CalendarDays },
    ];
    return (
      <div key={order.id} style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }} className={`po-fade-up rounded-3xl border border-l-4 p-4 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg sm:p-5 ${statusAccent(order.status)} ${isDark ? "border-slate-800 bg-slate-950/50" : "border-slate-200/90 bg-slate-50/70"}`}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
          <div className="flex min-w-0 flex-1 gap-3.5">
            <span className={`hidden h-11 w-11 shrink-0 items-center justify-center rounded-2xl sm:inline-flex ${isRental ? "bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-300" : "bg-cyan-50 text-cyan-600 dark:bg-cyan-950/60 dark:text-cyan-300"}`}>
              {isRental ? <Truck className="h-5 w-5" /> : <Building2 className="h-5 w-5" />}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-mono text-sm font-black tracking-tight text-slate-900 dark:text-white">{order.orderNumber}</p>
                <KindBadge kind={order.kind} />
                <StatusBadge status={order.status} />
                {order.requiresGmApproval && ["DRAFT", "PENDING_GM_APPROVAL"].includes(order.status) && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-700 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-300">
                    <ShieldCheck className="h-3 w-3" /> GM approval · over ETB 500k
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

              <div className="mt-3 flex flex-wrap gap-1.5">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                  <FileText className="h-3 w-3 text-slate-400" />
                  {order.equipmentRequest?.requestNumber ? `Request ${order.equipmentRequest.requestNumber}` : "Standalone order"}
                </span>
                {isRental && terms.dailyRateETB ? (
                  <span className="inline-flex items-center rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                    {formatMoney(terms.dailyRateETB)}/day
                  </span>
                ) : null}
                {!isRental && terms.internalCostPerDayETB ? (
                  <span className="inline-flex items-center rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                    Internal {formatMoney(terms.internalCostPerDayETB)}/day
                  </span>
                ) : null}
                {order.equipment && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
                    <Truck className="h-3 w-3" /> {order.equipment.code} · {order.equipment.ownership === "RENTED" ? "Rented" : "Company-owned"}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="w-full shrink-0 lg:w-60 lg:border-l lg:border-slate-100 lg:pl-5 dark:lg:border-slate-800">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{isRental ? "Total amount" : "Internal estimate"}</p>
            <p className="mt-1 text-lg font-black tabular-nums tracking-tight text-slate-900 dark:text-white">{formatMoney(order.totalETB)}</p>
            <p className="mt-1 text-[11px] font-medium leading-relaxed text-slate-400">
              {isRental ? "Supplier rental commitment" : "Internal mobilization"}
            </p>
            <div className="mt-3">{renderOrderActions(order)}</div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <style>{`
        @keyframes poFadeUp { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes poPop { from { opacity: 0; transform: scale(.97) translateY(6px); } to { opacity: 1; transform: scale(1) translateY(0); } }
        .po-fade-up { animation: poFadeUp .55s cubic-bezier(.22,1,.36,1) backwards; }
        .po-pop { animation: poPop .35s cubic-bezier(.22,1,.36,1) backwards; }
      `}</style>
      {/* Compact Executive Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 po-fade-up">
        <div>
          <h1 className="text-2xl font-black tracking-tight">Purchase Orders</h1>
          <p className="text-xs font-medium text-slate-400 mt-1">
            Supplier material POs, equipment rentals, and GM approval (&gt; ETB 500,000)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {section === "materials" ? (
            <button
              type="button"
              onClick={() => openModal("create-material", null)}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#2563eb] hover:bg-blue-500 px-4 text-xs font-bold text-white shadow-md shadow-blue-600/20 transition cursor-pointer"
            >
              <Plus className="h-4 w-4" /> New Material PO
            </button>
          ) : (
            <button
              type="button"
              onClick={() => openModal("create-equipment", null)}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#2563eb] hover:bg-blue-500 px-4 text-xs font-bold text-white shadow-md shadow-blue-600/20 transition cursor-pointer"
            >
              <Plus className="h-4 w-4" /> New Equipment Order
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className={`inline-flex items-center gap-1 rounded-2xl border p-1.5 shadow-sm ${isDark ? "border-slate-800 bg-[#0d1c33]" : "border-slate-200/80 bg-white"}`}>
          <button onClick={() => setSection("materials")} className={`inline-flex h-10 items-center gap-2 rounded-xl px-4 text-xs font-bold transition ${section === "materials" ? "bg-blue-600 text-white shadow-sm" : "text-slate-500 hover:bg-slate-50 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-200"}`}>
            <Package className="h-4 w-4" /> Material POs
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${section === "materials" ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300"}`}>{matStats.total}</span>
          </button>
          <button onClick={() => setSection("equipment")} className={`inline-flex h-10 items-center gap-2 rounded-xl px-4 text-xs font-bold transition ${section === "equipment" ? "bg-blue-600 text-white shadow-sm" : "text-slate-500 hover:bg-slate-50 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-200"}`}>
            <Truck className="h-4 w-4" /> Equipment orders
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${section === "equipment" ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300"}`}>{eqStats.total}</span>
          </button>
        </div>
        <p className="hidden items-center gap-2 text-[11px] font-medium text-slate-400 xl:inline-flex">
          <Wallet className="h-4 w-4" /> Orders above ETB 500,000 require GM approval before issue.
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
            <KpiCard label="Total Material POs" value={matStats.total} hint={`${matStats.cancelled || 0} cancelled · All statuses`} icon={Package} tone="blue" active={matQueue === "all"} onClick={() => setMatQueue("all")} />
            <KpiCard label="Drafts & GM Queue" value={matStats.draft + matStats.pendingGm} hint={`${matStats.draft} draft · ${matStats.pendingGm} pending GM`} icon={Clock} tone="amber" danger={matStats.pendingGm > 0} active={matQueue === "awaiting"} onClick={() => setMatQueue(matQueue === "awaiting" ? "all" : "awaiting")} />
            <KpiCard label="Ordered (Sent)" value={matStats.issued + matStats.partiallyDelivered} hint={`${matStats.partiallyDelivered} partly delivered`} icon={Truck} tone="cyan" active={matQueue === "issued"} onClick={() => setMatQueue(matQueue === "issued" ? "all" : "issued")} />
            <KpiCard label="Delivered / Closed" value={matStats.closed} hint="Completed orders" icon={PackageCheck} tone="emerald" active={matQueue === "closed"} onClick={() => setMatQueue(matQueue === "closed" ? "all" : "closed")} />
          </div>

          <div className={`flex flex-wrap items-center gap-2 rounded-3xl border p-3 shadow-sm ${isDark ? "border-slate-800 bg-[#0d1c33]" : "border-slate-200/80 bg-white"}`}>
            <div className={`flex h-11 min-w-[240px] flex-1 items-center gap-2.5 rounded-xl border px-3.5 transition focus-within:ring-2 focus-within:ring-blue-500/30 ${isDark ? "border-slate-700 bg-[#091426]" : "border-slate-300 bg-white"}`}>
              <Search className="h-4 w-4 shrink-0 text-slate-400" />
              <input value={matSearchInput} onChange={(e) => setMatSearchInput(e.target.value)} placeholder="Search PO number, supplier, or project…" className="w-full bg-transparent text-xs font-medium outline-none placeholder:text-slate-400" />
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

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { key: "all", label: "All Statuses" },
              { key: "draft", label: "Draft" },
              { key: "pending-gm", label: "Pending GM" },
              { key: "issued", label: "Issued" },
              { key: "partially-delivered", label: "Partly Delivered" },
              { key: "closed", label: "Delivered / Closed" },
              { key: "cancelled", label: "Cancelled" },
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
                <h2 className="text-sm font-black tracking-tight">Material purchase orders</h2>
                <p className="mt-0.5 text-[11px] font-medium text-slate-400">Supplier commitments. Issuing creates deliveries and notifies site.</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="hidden rounded-full bg-slate-100 px-3 py-1.5 text-[11px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-300 sm:inline-flex">{matOrders.length} shown</span>
                <button onClick={() => openModal("create-material", null)} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700">
                  <Plus className="h-4 w-4" /> New PO
                </button>
              </div>
            </div>
            {loading ? (
              <div className="flex items-center justify-center gap-2.5 p-12 text-xs font-bold text-slate-400">
                <Loader2 className="h-5 w-5 animate-spin text-blue-600" /> Loading purchase orders…
              </div>
            ) : matOrders.length === 0 ? (
              <div className="p-10 text-center sm:p-12">
                <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-3xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-300">
                  <Package className="h-7 w-7" />
                </span>
                <p className="mt-4 text-sm font-black">No material purchase orders found</p>
                <p className="mx-auto mt-1 max-w-md text-xs font-medium leading-relaxed text-slate-400">
                  {matQueue !== "all" || matSearch || matProjectId
                    ? "No POs match the current filters. Clear the filters or create a new PO."
                    : "Create one from a PM-approved material request that warehouse stock cannot cover."}
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <button onClick={() => openModal("create-material", null)} className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-blue-600 px-4 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700">
                    <Plus className="h-4 w-4" /> New material PO
                  </button>
                  <Link to="/procurement/material-requests" className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-4 text-xs font-bold shadow-sm transition ${isDark ? "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}>
                    <ClipboardList className="h-4 w-4" /> Open Material Requests
                  </Link>
                </div>
              </div>
            ) : (
              <div className="p-4 space-y-3">{pagedMatOrders.map(renderMaterialCard)}</div>
            )}

            {matOrders.length > PO_PAGE_SIZE && (
              <div className="px-6 py-3.5 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-400">
                  {(matPage - 1) * PO_PAGE_SIZE + 1}–{Math.min(matPage * PO_PAGE_SIZE, matOrders.length)} of {matOrders.length}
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
            <KpiCard label="Total Equipment Orders" value={eqStats.total} hint={`${eqStats.cancelled || 0} cancelled · All statuses`} icon={Truck} tone="blue" active={eqQueue === "all" && eqKind === "ALL"} onClick={() => { setEqQueue("all"); setEqKind("ALL"); }} />
            <KpiCard label="Drafts & GM Queue" value={eqStats.draft + eqStats.pendingGm} hint={`${eqStats.draft} draft · ${eqStats.pendingGm} pending GM`} icon={Clock} tone="amber" danger={eqStats.pendingGm > 0} active={eqQueue === "awaiting"} onClick={() => { setEqQueue(eqQueue === "awaiting" ? "all" : "awaiting"); }} />
            <KpiCard label="Active Rentals" value={eqStats.rentedActive} hint="Sent / on-site rentals" icon={Truck} tone="amber" active={eqQueue === "issued" && eqKind === "EQUIPMENT_RENTAL"} onClick={() => { setEqQueue(eqQueue === "issued" && eqKind === "EQUIPMENT_RENTAL" ? "all" : "issued"); setEqKind(eqQueue === "issued" && eqKind === "EQUIPMENT_RENTAL" ? "ALL" : "EQUIPMENT_RENTAL"); }} />
            <KpiCard label="Mobilized / Closed" value={eqStats.companyActive + eqStats.closed} hint={`${eqStats.companyActive} active · ${eqStats.closed} closed`} icon={Building2} tone="emerald" active={eqQueue === "closed"} onClick={() => setEqQueue(eqQueue === "closed" ? "all" : "closed")} />
          </div>

          <div className={`flex flex-wrap items-center gap-2 rounded-3xl border p-3 shadow-sm ${isDark ? "border-slate-800 bg-[#0d1c33]" : "border-slate-200/80 bg-white"}`}>
            <div className={`flex h-11 min-w-[220px] flex-1 items-center gap-2.5 rounded-xl border px-3.5 transition focus-within:ring-2 focus-within:ring-blue-500/30 ${isDark ? "border-slate-700 bg-[#091426]" : "border-slate-300 bg-white"}`}>
              <Search className="h-4 w-4 shrink-0 text-slate-400" />
              <input value={eqSearchInput} onChange={(e) => setEqSearchInput(e.target.value)} placeholder="Search agreement number, supplier, or project…" className="w-full bg-transparent text-xs font-medium outline-none placeholder:text-slate-400" />
            </div>
            <div className={`inline-flex items-center gap-1 rounded-xl border p-1 ${isDark ? "border-slate-700 bg-[#091426]" : "border-slate-300 bg-slate-50"}`}>
              {[
                { key: "ALL", label: "All" },
                { key: "EQUIPMENT_RENTAL", label: "Rentals" },
                { key: "EQUIPMENT_COMPANY", label: "Company-owned" },
              ].map((item) => (
                <button key={item.key} onClick={() => setEqKind(item.key)} className={`h-8 rounded-lg px-3 text-[11px] font-bold transition ${eqKind === item.key ? "bg-blue-600 text-white shadow-sm" : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"}`}>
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
            {(eqQueue !== "all" || eqKind !== "ALL" || eqSearch || eqProjectId) && (
              <button onClick={() => { setEqQueue("all"); setEqKind("ALL"); setEqSearchInput(""); setEqSearch(""); setEqProjectId(""); }} className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-blue-50 px-3.5 text-xs font-bold text-blue-700 transition hover:bg-blue-100 dark:bg-blue-950/50 dark:text-blue-300 dark:hover:bg-blue-950/80">
                <X className="h-3.5 w-3.5" /> Clear filters
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { key: "all", label: "All Statuses" },
              { key: "draft", label: "Draft" },
              { key: "pending-gm", label: "Pending GM" },
              { key: "issued", label: "Issued / Active" },
              { key: "closed", label: "Delivered / Closed" },
              { key: "cancelled", label: "Cancelled" },
            ].map((pill) => (
              <button
                key={pill.key}
                type="button"
                onClick={() => setEqQueue(pill.key)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition cursor-pointer ${
                  eqQueue === pill.key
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
                <h2 className="text-sm font-black tracking-tight">Equipment orders &amp; rentals</h2>
                <p className="mt-0.5 text-[11px] font-medium text-slate-400">Supplier rentals and company-owned fleet mobilizations.</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="hidden rounded-full bg-slate-100 px-3 py-1.5 text-[11px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-300 sm:inline-flex">{eqOrders.length} shown</span>
                <button onClick={() => openModal("create-equipment", null)} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700">
                  <Plus className="h-4 w-4" /> New order
                </button>
              </div>
            </div>
            {loading ? (
              <div className="flex items-center justify-center gap-2.5 p-12 text-xs font-bold text-slate-400">
                <Loader2 className="h-5 w-5 animate-spin text-blue-600" /> Loading equipment orders…
              </div>
            ) : eqOrders.length === 0 ? (
              <div className="p-10 text-center sm:p-12">
                <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-3xl bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-300">
                  <Truck className="h-7 w-7" />
                </span>
                <p className="mt-4 text-sm font-black">No equipment orders found</p>
                <p className="mx-auto mt-1 max-w-md text-xs font-medium leading-relaxed text-slate-400">
                  {eqQueue !== "all" || eqKind !== "ALL" || eqSearch || eqProjectId
                    ? "No equipment orders match the current filters. Clear the filters or create a new order."
                    : "Draft a rental agreement or company mobilization from a PM-approved equipment request."}
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <button onClick={() => openModal("create-equipment", null)} className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-blue-600 px-4 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700">
                    <Plus className="h-4 w-4" /> New equipment order
                  </button>
                  <Link to="/procurement/material-requests" className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-4 text-xs font-bold shadow-sm transition ${isDark ? "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}>
                    <ClipboardList className="h-4 w-4" /> Open Equipment Requests
                  </Link>
                </div>
              </div>
            ) : (
              <div className="p-4 space-y-3">{pagedEqOrders.map(renderEquipmentCard)}</div>
            )}

            {eqOrders.length > PO_PAGE_SIZE && (
              <div className="px-6 py-3.5 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-400">
                  {(eqPage - 1) * PO_PAGE_SIZE + 1}–{Math.min(eqPage * PO_PAGE_SIZE, eqOrders.length)} of {eqOrders.length}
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
        <OrderDetailModal
          isDark={isDark}
          order={detail.data}
          loading={detail.loading}
          isGm={isGm}
          saving={saving}
          onClose={() => setDetail(null)}
          actions={renderOrderActions(detail.data, { compact: true })}
        />
      )}

      {modal?.kind === "create-material" && (
        <CreateMaterialPOModal isDark={isDark} saving={saving} error={modalError} presetRequestId={modal.presetRequestId || ""} onClose={closeModal} onClearError={() => setModalError("")} onCreated={(created) => {
          if (created) patchOrder(created);
          setModal(null);
          notify("success", `${created?.orderNumber || "Purchase order"} drafted.`);
          loadAll();
        }} />
      )}
      {modal?.kind === "create-equipment" && (
        <CreateEquipmentOrderModal isDark={isDark} presetRequestId={modal.presetRequestId} saving={saving} error={modalError} onClose={closeModal} onClearError={() => setModalError("")} onCreated={(created) => {
          if (created) patchOrder(created);
          setModal(null);
          notify("success", `${created?.orderNumber || "Equipment order"} drafted.`);
          loadAll();
        }} />
      )}
      {modal?.kind === "receive" && (
        <ReceiveModal isDark={isDark} order={modal.order} saving={saving} error={modalError} onClose={closeModal} onSubmit={(form) => submitReceive(modal.order, form)} />
      )}
      {modal?.kind === "gm" && (
        <GmDecisionModal isDark={isDark} order={modal.order} saving={saving} error={modalError} onClose={closeModal} onSubmit={(form) => submitGmDecision(modal.order, form)} />
      )}
      {modal?.kind === "cancel" && (
        <CancelModal isDark={isDark} order={modal.order} saving={saving} error={modalError} onClose={closeModal} onSubmit={(form) => submitCancel(modal.order, form)} />
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 z-[80] max-w-sm">
          <div className={`po-pop flex items-start gap-2.5 rounded-2xl px-4 py-3.5 text-xs font-semibold shadow-xl ring-1 ring-black/5 ${toast.tone === "error" ? "bg-rose-600 text-white" : "bg-emerald-600 text-white"}`}>
            {toast.tone === "error" ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />}
            <span className="leading-relaxed">{toast.message}</span>
          </div>
        </div>
      )}
    </div>
  );
}

function OrderDetailModal({ isDark, order, loading, isGm, saving, onClose, actions }) {
  const terms = Array.isArray(order.terms) ? order.terms[0] || {} : {};
  const isMaterial = order.kind === "MATERIAL_PO";
  const isRental = order.kind === "EQUIPMENT_RENTAL";
  const linkedRequestId = (isMaterial ? order.materialRequest?.id : order.equipmentRequest?.id) || "";
  const seName = (isMaterial ? order.materialRequest?.requestedBy?.fullName : order.equipmentRequest?.requestedBy?.fullName) || order.project?.siteEngineer?.fullName;
  const pmName = (isMaterial ? order.materialRequest?.reviewedBy?.fullName : order.equipmentRequest?.reviewedBy?.fullName) || order.project?.projectManager?.fullName;
  const detailItems = [
    { label: "Project", value: `${order.project?.projectName || "—"} (${order.project?.projectCode || "—"})` },
    { label: "Site Engineer", value: seName || "—" },
    { label: "Project Manager", value: pmName || "—" },
    { label: "Supplier", value: order.supplierName || (order.kind === "EQUIPMENT_COMPANY" ? "Internal fleet" : "TBD") },
    {
      label: "Linked request",
      value: isMaterial ? order.materialRequest?.requestNumber || "Standalone order" : order.equipmentRequest?.requestNumber || "—",
      href: linkedRequestId ? `/procurement/material-requests?requestId=${encodeURIComponent(linkedRequestId)}` : "",
    },
    { label: "Created by", value: order.createdBy?.fullName || "Procurement" },
  ];
  if (isMaterial) {
    detailItems.push({ label: "Expected delivery", value: formatDate(order.deliveryDate) });
  } else {
    detailItems.push({
      label: "Hire / mobilization period",
      value: `${formatDate(order.periodStartDate)} – ${formatDate(order.periodEndDate)}${terms.days ? ` (${terms.days} day${terms.days > 1 ? "s" : ""})` : ""}`,
    });
  }
  if (order.issuedAt) {
    detailItems.push({ label: "Issued", value: formatDate(order.issuedAt) });
  }
  return (
    <ModalShell isDark={isDark} title={`${order.orderNumber}`} subtitle={loading ? "Refreshing latest details…" : `${humanize(order.kind)} · ${order.project?.projectName || "Project"}`} onClose={onClose} saving={saving} wide>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <KindBadge kind={order.kind} />
          <StatusBadge status={order.status} />
          {order.requiresGmApproval && <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-700 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-300"><ShieldCheck className="h-3 w-3" /> Over ETB 500,000 — GM approval applies</span>}
          {order.gmDecision && (
            <span className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-bold ${order.gmDecision === "APPROVED" ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300" : "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300"}`}>
              GM {order.gmDecision.toLowerCase()}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {detailItems.map((item) => (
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

        {isRental && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-900 px-4 py-3.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300 space-y-1">
            <p className="font-black">Rental terms</p>
            <p>Daily rate {formatMoney(terms.dailyRateETB)} · × {terms.days} day(s) · Fuel: {humanize(terms.fuelRateType || "DRY_RATE")} · Operator {terms.operatorIncluded ? "included by supplier" : "excluded (dry hire)"}</p>
            {terms.mobDemobFeeETB > 0 && <p>Mobilization / demobilization fee: {formatMoney(terms.mobDemobFeeETB)}</p>}
            {terms.model && <p>Model: {terms.model}</p>}
          </div>
        )}
        {order.kind === "EQUIPMENT_COMPANY" && (
          <div className="rounded-2xl border border-cyan-200 bg-cyan-50 dark:bg-cyan-950/30 dark:border-cyan-900 px-4 py-3.5 text-[11px] font-semibold leading-relaxed text-cyan-700 dark:text-cyan-300">
            Internal mobilization of company-owned fleet — internal estimate uses the recorded daily cost rate.
          </div>
        )}
        {order.equipment && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 dark:border-emerald-900 px-4 py-3.5 text-[11px] font-bold leading-relaxed text-emerald-700 dark:text-emerald-300">
            Allocated unit: {order.equipment.code} — {order.equipment.name}
            {order.equipment.model ? ` · ${order.equipment.model}` : ""}
            {" · "}{order.equipment.ownership === "RENTED" ? "Rented" : "Company-owned"}
            {order.equipment.supplierName ? ` · ${order.equipment.supplierName}` : ""}
          </div>
        )}
        {order.gmDecisionNotes && (
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">GM note: {order.gmDecisionNotes}</p>
        )}
        {order.notes && <p className="text-xs text-slate-500 dark:text-slate-400">{order.notes}</p>}

        <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-900/60 text-[10px] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-2.5 font-bold">Item</th>
                <th className="px-4 py-2.5 font-bold">Qty</th>
                <th className="px-4 py-2.5 font-bold">Rate</th>
                <th className="px-4 py-2.5 font-bold">Total</th>
                {isMaterial && <th className="px-4 py-2.5 font-bold">Received</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {(order.lines || []).map((line) => (
                <tr key={line.id} className="transition hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                  <td className="px-4 py-2.5">
                    <p className="font-bold text-slate-800 dark:text-slate-100">{line.itemName}</p>
                    {line.description && <p className="mt-0.5 text-[10px] text-slate-400">{line.description}</p>}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 font-semibold">{line.quantity} {line.unit}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 font-semibold tabular-nums">{formatMoney(line.unitRateETB)}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 font-semibold tabular-nums">{formatMoney(line.lineTotalETB)}</td>
                  {isMaterial && <td className="whitespace-nowrap px-4 py-2.5 font-semibold tabular-nums">{line.receivedQuantity} {line.unit}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className={`rounded-2xl border px-4 py-3.5 text-xs font-semibold space-y-1.5 ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-200/80 bg-slate-50/80"}`}>
          <div className="flex justify-between text-sm font-black"><span>Total amount</span><span className="tabular-nums">{formatMoney(order.totalETB)}</span></div>
          {order.requiresGmApproval && !["CANCELLED", "CLOSED"].includes(order.status) && (
            <p className="flex items-start gap-1.5 pt-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400"><ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Exceeds ETB 500,000 — General Manager approval is required before issue.</p>
          )}
        </div>

        <div>
          <h3 className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">Timeline</h3>
          <Timeline history={order.history} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
          <p className="text-[11px] font-medium text-slate-400">{isGm ? "You are viewing as General Manager." : "Site Engineer & PM are notified at every step."}</p>
          <div className="flex flex-wrap items-center gap-2">
            {actions}
            <button onClick={onClose} className="inline-flex h-9 items-center rounded-xl bg-blue-600 px-4 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700">Done</button>
          </div>
        </div>
      </div>
    </ModalShell>
  );
}

function SupplierFields({ isDark, suppliers, supplierId, setSupplierId, supplierName, setSupplierName, required }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const ref = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const filtered = suppliers.filter((s) =>
    `${s.name} ${s.code || ""} ${s.city || ""}`.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <div className="relative" ref={ref}>
      <span className={labelClass}>Supplier (Active Directory) {required ? "*" : ""}</span>
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className={`mt-1 w-full flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-bold text-left cursor-pointer ${
          isDark ? "bg-[#091426] border-slate-700 text-slate-100" : "bg-white border-slate-300 text-slate-800"
        }`}
      >
        <span className="truncate">{supplierName || "Select registered supplier…"}</span>
        <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-60" />
      </button>

      {open && (
        <div
          className={`absolute left-0 right-0 mt-1.5 rounded-2xl border shadow-2xl z-50 overflow-hidden ${
            isDark ? "bg-slate-950 border-slate-800" : "bg-white border-slate-200"
          }`}
        >
          <div className="p-2 border-b border-slate-200/70 dark:border-slate-800">
            <input
              type="text"
              autoFocus
              placeholder="Search registered supplier or type custom..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className={`w-full px-3 py-1.5 rounded-lg text-xs focus:outline-none ${
                isDark ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-900"
              }`}
            />
          </div>
          <div className="max-h-52 overflow-y-auto p-1.5 space-y-0.5">
            {filtered.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setSupplierId(s.id);
                  setSupplierName(s.name);
                  setOpen(false);
                  setQuery("");
                }}
                className={`w-full text-left px-3 py-2 rounded-xl text-xs transition-colors cursor-pointer ${
                  supplierId === s.id
                    ? "bg-[#2563eb] text-white"
                    : isDark
                    ? "hover:bg-slate-800 text-slate-200"
                    : "hover:bg-slate-100 text-slate-700"
                }`}
              >
                <div className="font-bold truncate">{s.name}</div>
                <div className="text-[10px] opacity-75 truncate">
                  {[s.code, s.city, s.paymentTerms].filter(Boolean).join(" · ") || "Active Supplier"}
                </div>
              </button>
            ))}
            {query.trim() && (
              <button
                type="button"
                onClick={() => {
                  setSupplierId("");
                  setSupplierName(query.trim());
                  setOpen(false);
                  setQuery("");
                }}
                className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold text-[#2563eb] hover:bg-[#2563eb]/10 cursor-pointer"
              >
                Use custom supplier: &ldquo;{query.trim()}&rdquo;
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function TotalsPreview({ isDark, lines }) {
  const total = lines.reduce((sum, l) => sum + (Number(l.quantity) || 0) * (Number(l.unitRateETB) || 0), 0);
  const overThreshold = total > GM_THRESHOLD;
  return (
    <div className={`rounded-2xl border px-4 py-3.5 text-xs font-semibold space-y-1.5 ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-200/80 bg-slate-50/80"} ${overThreshold ? "border-amber-300 dark:border-amber-800" : ""}`}>
      <div className="flex justify-between text-sm font-black"><span>Total amount</span><span className="tabular-nums">{formatMoney(total)}</span></div>
      {overThreshold && (
        <p className="flex items-start gap-1.5 pt-1 text-[11px] font-bold leading-relaxed text-amber-600 dark:text-amber-400">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Over ETB 500,000 — will be routed to the General Manager for approval before issue.
        </p>
      )}
    </div>
  );
}

function CreateMaterialPOModal({ isDark, saving: savingProp, error, presetRequestId = "", onClose, onClearError, onCreated }) {
  const inputClass = inputClassFor(isDark);
  const [saving, setSaving] = useState(false);
  const [localError, setLocalError] = useState("");
  const [presetError, setPresetError] = useState("");
  const [requests, setRequests] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [sharedProjects, setSharedProjects] = useState([]);
  const [form, setForm] = useState({
    materialRequestId: "",
    projectId: "",
    supplierId: "",
    supplierName: "",
    deliveryDate: "",
    notes: "",
    lines: [{ itemName: "", quantity: "", unit: "PCS", unitRateETB: "", description: "", materialRequestItemId: null }],
  });

  useEffect(() => {
    (async () => {
      const [awaiting, processing, sup, proj] = await Promise.all([
        procurementRequestService.listMaterialRequests({ queue: "awaiting", limit: 50 }),
        procurementRequestService.listMaterialRequests({ queue: "processing", limit: 50 }),
        equipmentService.getActiveSuppliers(),
        equipmentService.getActiveProjects(),
      ]);
      const merged = new Map();
      [...(awaiting.data?.requests || []), ...(processing.data?.requests || [])].forEach((r) => merged.set(r.id, r));
      let presetLoadError = "";

      if (presetRequestId && !merged.has(presetRequestId)) {
        const single = await procurementRequestService.getMaterialRequest(presetRequestId);
        if (single.success && single.data) {
          merged.set(single.data.id, single.data);
        } else {
          presetLoadError = single.error || "Could not load the linked material request from Material Requests.";
          setPresetError(presetLoadError);
        }
      }

      if (presetRequestId && !presetLoadError) {
        const preset = merged.get(presetRequestId);
        if (!preset) {
          presetLoadError = "The linked material request could not be found. Select a source request below or continue as a standalone order.";
          setPresetError(presetLoadError);
        } else if (hasOpenPurchaseOrder(preset)) {
          presetLoadError = `Request ${preset.requestNumber} already has purchase order ${getLinkedPurchaseOrder(preset).orderNumber}. Open that PO from Material Requests instead of creating another.`;
          setPresetError(presetLoadError);
        } else {
          const presetLines = (preset.items || [])
            .filter((item) => item.remainingQuantity > 0)
            .map((item) => ({
              itemName: item.itemName,
              quantity: String(item.remainingQuantity),
              unit: item.unit || "PCS",
              unitRateETB: (item.catalogueUnitPrice || item.effectiveUnitPrice || item.estimatedUnitCost)
                ? String(item.catalogueUnitPrice || item.effectiveUnitPrice || item.estimatedUnitCost)
                : "",
              description: "",
              materialRequestItemId: item.id,
            }));
          setForm((c) => ({
            ...c,
            materialRequestId: preset.id,
            projectId: preset.projectId || c.projectId,
            supplierName: preset.supplierName || c.supplierName,
            deliveryDate: toDateInput(preset.expectedDeliveryDate || preset.requiredDate),
            lines: presetLines.length ? presetLines : c.lines,
          }));
        }
      }

      setRequests([...merged.values()].filter((r) => !hasOpenPurchaseOrder(r)));
      setSuppliers(sup.data || []);
      setSharedProjects(proj.data || []);
    })();
  }, [presetRequestId]);

  const selectedRequest = requests.find((r) => r.id === form.materialRequestId) || null;

  const applyRequest = (requestId) => {
    onClearError();
    setPresetError("");
    const request = requests.find((r) => r.id === requestId) || null;
    const mappedLines = request
      ? (request.items || [])
          .filter((item) => item.remainingQuantity > 0)
          .map((item) => ({
            itemName: item.itemName,
            quantity: String(item.remainingQuantity),
            unit: item.unit || "PCS",
            unitRateETB: (item.catalogueUnitPrice || item.effectiveUnitPrice || item.estimatedUnitCost)
              ? String(item.catalogueUnitPrice || item.effectiveUnitPrice || item.estimatedUnitCost)
              : "",
            description: "",
            materialRequestItemId: item.id,
          }))
      : [];
    setForm((c) => ({
      ...c,
      materialRequestId: requestId,
      projectId: request?.projectId || c.projectId,
      supplierName: request?.supplierName || c.supplierName,
      deliveryDate: request ? toDateInput(request.expectedDeliveryDate || request.requiredDate) : c.deliveryDate,
      lines: mappedLines.length ? mappedLines : c.lines,
    }));
  };

  const updateLine = (index, field, value) => {
    onClearError();
    setForm((c) => ({ ...c, lines: c.lines.map((line, i) => (i === index ? { ...line, [field]: value } : line)) }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLocalError("");
    const validLines = form.lines.filter((l) => l.itemName.trim() && Number(l.quantity) > 0);
    if (!validLines.length) {
      setLocalError("Add at least one line with an item name and quantity.");
      return;
    }
    if (!form.materialRequestId && !form.projectId) {
      setLocalError("Select a destination project for this standalone order.");
      return;
    }
    setSaving(true);
    const response = await procurementPurchaseOrderService.createPurchaseOrder({
      kind: "MATERIAL_PO",
      materialRequestId: form.materialRequestId || undefined,
      projectId: form.projectId || undefined,
      supplierId: form.supplierId || undefined,
      supplierName: form.supplierName || undefined,
      vatRatePercent: Number(form.vatRatePercent),
      deliveryDate: form.deliveryDate || undefined,
      notes: form.notes || undefined,
      lines: validLines.map((l) => ({
        itemName: l.itemName,
        quantity: Number(l.quantity),
        unit: l.unit || "PCS",
        unitRateETB: Number(l.unitRateETB) || 0,
        description: l.description || undefined,
        materialRequestItemId: l.materialRequestItemId || undefined,
      })),
    });
    setSaving(false);
    if (response.success) {
      onCreated(response.data);
    } else {
      setLocalError(response.error || "Unable to create purchase order.");
      onClearError();
    }
  };

  const busy = saving || savingProp;
  const shownError = localError || error;

  return (
    <ModalShell isDark={isDark} title="New material purchase order" subtitle="Create the commercial PO from a PM-approved request that stock cannot cover — or standalone for planned procurement." onClose={onClose} saving={busy} wide>
      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        {presetError && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-900 px-3.5 py-3 text-[11px] font-bold text-amber-700 dark:text-amber-300">
            {presetError}
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <label className="block col-span-2">
            <span className={labelClass}>Source material request (optional)</span>
            <select value={form.materialRequestId} onChange={(e) => applyRequest(e.target.value)} className={inputClass}>
              <option value="">Standalone order — select project below</option>
              {requests.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.requestNumber} · {r.project?.projectName || "Project"} · {humanize(r.urgency)}
                </option>
              ))}
            </select>
          </label>
          {!form.materialRequestId && (
            <label className="block col-span-2">
              <span className={labelClass}>Destination project *</span>
              <select required value={form.projectId} onChange={(e) => setForm((c) => ({ ...c, projectId: e.target.value }))} className={inputClass}>
                <option value="">Select project…</option>
                {sharedProjects.map((p) => (
                  <option key={p.id} value={p.id}>{p.projectName}</option>
                ))}
              </select>
            </label>
          )}
        </div>

        {selectedRequest && (
          <div className={`rounded-2xl border px-4 py-3 text-[11px] font-semibold space-y-1 ${isDark ? "border-blue-900 bg-blue-950/30 text-blue-200" : "border-blue-200 bg-blue-50 text-blue-800"}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                Linked to <strong>{selectedRequest.requestNumber}</strong> · {selectedRequest.project?.projectName || "Project"}
                {selectedRequest.siteZone ? ` (${selectedRequest.siteZone})` : ""}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-white/70 dark:bg-slate-900/60">
                {humanize(selectedRequest.urgency)}
              </span>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-0.5 opacity-90">
              <span>Site Engineer: <strong>{selectedRequest.requestedBy?.fullName || "—"}</strong></span>
              {selectedRequest.reviewedBy?.fullName && <span>Approved by PM: <strong>{selectedRequest.reviewedBy.fullName}</strong></span>}
            </div>
            <p className="opacity-80">Quantities are prefilled with remaining approved amounts. Issuing this PO syncs back to Material Requests and Goods Receiving.</p>
          </div>
        )}

        <SupplierFields
          isDark={isDark}
          suppliers={suppliers}
          supplierId={form.supplierId}
          setSupplierId={(v) => setForm((c) => ({ ...c, supplierId: v }))}
          supplierName={form.supplierName}
          setSupplierName={(v) => setForm((c) => ({ ...c, supplierName: v }))}
          required
        />

        <label className="block">
          <span className={labelClass}>Expected delivery</span>
          <input type="date" value={form.deliveryDate} onChange={(e) => setForm((c) => ({ ...c, deliveryDate: e.target.value }))} className={inputClass} />
        </label>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className={labelClass}>Order lines</span>
            <button type="button" onClick={() => setForm((c) => ({ ...c, lines: [...c.lines, { itemName: "", quantity: "", unit: "PCS", unitRateETB: "", description: "", materialRequestItemId: null }] }))} className="text-[11px] font-bold text-blue-600">
              + Add line
            </button>
          </div>
          {form.lines.map((line, index) => {
            const lineTotal = (Number(line.quantity) || 0) * (Number(line.unitRateETB) || 0);
            return (
              <div key={index} className="grid grid-cols-12 gap-2 items-end rounded-2xl border border-slate-200 dark:border-slate-800 px-3 py-2.5">
                <label className="block col-span-4">
                  <span className={labelClass}>Item</span>
                  <input required value={line.itemName} onChange={(e) => updateLine(index, "itemName", e.target.value)} className={`${inputClass} mt-0.5`} placeholder="Cement 42.5R" />
                </label>
                <label className="block col-span-2">
                  <span className={labelClass}>Qty</span>
                  <input required type="number" min="0" step="any" value={line.quantity} onChange={(e) => updateLine(index, "quantity", e.target.value)} className={`${inputClass} mt-0.5`} />
                </label>
                <label className="block col-span-2">
                  <span className={labelClass}>Unit</span>
                  <input value={line.unit} onChange={(e) => updateLine(index, "unit", e.target.value)} className={`${inputClass} mt-0.5`} placeholder="PCS" />
                </label>
                <label className="block col-span-3">
                  <span className={labelClass}>Rate · {formatMoney(lineTotal)}</span>
                  <input type="number" min="0" step="any" value={line.unitRateETB} onChange={(e) => updateLine(index, "unitRateETB", e.target.value)} className={`${inputClass} mt-0.5`} placeholder="0" />
                </label>
                <button type="button" onClick={() => setForm((c) => ({ ...c, lines: c.lines.filter((_, i) => i !== index) }))} disabled={form.lines.length === 1} className="col-span-1 p-2 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-40 cursor-pointer" title="Remove line">
                  <X className="w-3.5 h-3.5 mx-auto" />
                </button>
              </div>
            );
          })}
          {selectedRequest && (
            <p className="text-[11px] font-semibold text-slate-400">
              Quantities prefilled with remaining approved quantities for {selectedRequest.requestNumber}. Enter supplier rates to value the commitment.
            </p>
          )}
        </div>

        <TotalsPreview isDark={isDark} lines={form.lines} />

        <label className="block">
          <span className={labelClass}>Notes</span>
          <textarea rows={2} value={form.notes} onChange={(e) => setForm((c) => ({ ...c, notes: e.target.value }))} className={inputClass} placeholder="Delivery terms, quotations received…" />
        </label>

        {shownError && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">{shownError}</p>}

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} disabled={busy} className="px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800">Cancel</button>
          <button type="submit" disabled={busy} className="px-4 py-2 rounded-lg text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60">
            {busy ? "Creating…" : "Draft purchase order"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

function CreateEquipmentOrderModal({ isDark, presetRequestId, saving: savingProp, error, onClose, onClearError, onCreated }) {
  const inputClass = inputClassFor(isDark);
  const [saving, setSaving] = useState(false);
  const [localError, setLocalError] = useState("");
  const [requests, setRequests] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [units, setUnits] = useState([]);
  const [form, setForm] = useState({
    equipmentRequestId: "",
    orderKind: "EQUIPMENT_RENTAL",
    supplierId: "",
    supplierName: "",
    dailyRateETB: "",
    equipmentName: "",
    model: "",
    serialOrPlate: "",
    quantity: 1,
    periodStartDate: "",
    periodEndDate: "",
    fuelRateType: "DRY_RATE",
    operatorIncluded: false,
    mobDemobFeeETB: "",
    useYardUnit: false,
    existingEquipmentId: "",
    equipmentId: "",
    notes: "",
  });

  useEffect(() => {
    (async () => {
      const [awaiting, allocated, sup, available, standby] = await Promise.all([
        procurementRequestService.listEquipmentRequests({ queue: "awaiting", limit: 50 }),
        procurementRequestService.listEquipmentRequests({ queue: "allocated", limit: 50 }),
        equipmentService.getActiveSuppliers(),
        equipmentService.getEquipment({ status: "AVAILABLE" }),
        equipmentService.getEquipment({ status: "STANDBY" }),
      ]);
      const merged = new Map();
      [...(awaiting.data?.requests || []), ...(allocated.data?.requests || [])].forEach((r) => merged.set(r.id, r));
      const validList = [...merged.values()].filter((r) => ["APPROVED", "PM_APPROVED", "PENDING", "PARTIALLY_ALLOCATED"].includes(r.status));
      setRequests(validList);
      setSuppliers(sup.data || []);
      setUnits([...(available.data || []), ...(standby.data || [])]);
      if (presetRequestId) {
        const preset = validList.find((r) => r.id === presetRequestId);
        if (preset) {
          setForm((c) => ({
            ...c,
            equipmentRequestId: preset.id,
            orderKind: preset.ownershipPreference === "COMPANY_OWNED" ? "EQUIPMENT_COMPANY" : "EQUIPMENT_RENTAL",
            equipmentName: preset.equipmentName || c.equipmentName,
            quantity: preset.quantity || c.quantity,
            periodStartDate: toDateInput(preset.startDate) || c.periodStartDate,
            periodEndDate: toDateInput(preset.endDate) || c.periodEndDate,
          }));
        }
      }
    })();
  }, [presetRequestId]);

  const selectedRequest = requests.find((r) => r.id === form.equipmentRequestId) || null;
  const companyUnits = selectedRequest?.availability?.companyUnits ?? units.filter((u) => u.ownership === "COMPANY_OWNED");
  const rentedUnits = selectedRequest?.availability?.rentedUnits ?? units.filter((u) => u.ownership === "RENTED");
  const selectedUnit = companyUnits.find((u) => u.id === form.equipmentId) || null;
  const days = inclusiveDays(form.periodStartDate, form.periodEndDate);
  const isRental = form.orderKind === "EQUIPMENT_RENTAL";

  const previewLines = (() => {
    if (isRental) {
      const periodRate = (Number(form.dailyRateETB) || 0) * days;
      const lines = [{ quantity: Number(form.quantity) || 1, unitRateETB: periodRate }];
      if (Number(form.mobDemobFeeETB) > 0) lines.push({ quantity: 1, unitRateETB: Number(form.mobDemobFeeETB) });
      return lines;
    }
    const perDay = Number(selectedUnit?.internalCostPerDayETB) || 0;
    return [{ quantity: Number(form.quantity) || 1, unitRateETB: perDay * days }];
  })();

  const applyRequest = (requestId) => {
    onClearError();
    const request = requests.find((r) => r.id === requestId) || null;
    setForm((c) => ({
      ...c,
      equipmentRequestId: requestId,
      equipmentName: request?.equipmentName || c.equipmentName,
      quantity: request?.quantity || c.quantity,
      periodStartDate: request ? toDateInput(request.startDate) : c.periodStartDate,
      periodEndDate: request ? toDateInput(request.endDate) : c.periodEndDate,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLocalError("");
    if (!form.equipmentRequestId) {
      setLocalError("Select the PM-approved equipment request this order fulfils.");
      return;
    }
    if (isRental && !form.useYardUnit && !form.supplierName.trim()) {
      setLocalError("Select a rental supplier or enter the supplier name.");
      return;
    }
    if (isRental && !form.useYardUnit && !(Number(form.dailyRateETB) > 0)) {
      setLocalError("Enter the daily rental rate (ETB).");
      return;
    }
    if (isRental && form.useYardUnit && !form.existingEquipmentId) {
      setLocalError("Select the rented unit from the yard.");
      return;
    }
    if (!isRental && !form.equipmentId) {
      setLocalError("Select the company-owned unit to mobilize.");
      return;
    }
    setSaving(true);
    const payload = isRental
      ? {
          kind: "EQUIPMENT_RENTAL",
          equipmentRequestId: form.equipmentRequestId,
          supplierId: form.useYardUnit ? undefined : form.supplierId || undefined,
          supplierName: form.useYardUnit ? undefined : form.supplierName || undefined,
          dailyRateETB: form.useYardUnit ? undefined : Number(form.dailyRateETB),
          equipmentName: form.equipmentName || undefined,
          model: form.model || undefined,
          serialOrPlate: form.serialOrPlate || undefined,
          quantity: Number(form.quantity),
          periodStartDate: form.periodStartDate || undefined,
          periodEndDate: form.periodEndDate || undefined,
          fuelRateType: form.fuelRateType,
          operatorIncluded: form.operatorIncluded,
          mobDemobFeeETB: Number(form.mobDemobFeeETB) || 0,
          existingEquipmentId: form.useYardUnit ? form.existingEquipmentId : undefined,
          notes: form.notes || undefined,
        }
      : {
          kind: "EQUIPMENT_COMPANY",
          equipmentRequestId: form.equipmentRequestId,
          equipmentId: form.equipmentId,
          quantity: Number(form.quantity),
          periodStartDate: form.periodStartDate || undefined,
          periodEndDate: form.periodEndDate || undefined,
          notes: form.notes || undefined,
        };
    const response = await procurementPurchaseOrderService.createPurchaseOrder(payload);
    setSaving(false);
    if (response.success) {
      onCreated(response.data);
    } else {
      setLocalError(response.error || "Unable to create equipment order.");
    }
  };

  const busy = saving || savingProp;
  const shownError = localError || error;

  return (
    <ModalShell isDark={isDark} title="New equipment order" subtitle="Rent from a supplier, or mobilize a company-owned unit — both fulfil the same PM-approved request." onClose={onClose} saving={busy} wide>
      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        <label className="block">
          <span className={labelClass}>Approved equipment request *</span>
          <select required value={form.equipmentRequestId} onChange={(e) => applyRequest(e.target.value)} className={inputClass}>
            <option value="">Select request…</option>
            {requests.map((r) => (
              <option key={r.id} value={r.id}>
                {r.requestNumber} · {r.quantity} × {r.equipmentName} · {r.project?.projectName || "Project"} · {humanize(r.priority)}
              </option>
            ))}
          </select>
          {requests.length === 0 && <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 mt-1 block">No PM-approved equipment requests are awaiting fulfilment.</span>}
        </label>

        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => setForm((c) => ({ ...c, orderKind: "EQUIPMENT_RENTAL" }))} className={`inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-black border cursor-pointer transition ${isRental ? "bg-[#ff5c00] text-white border-[#ff5c00] shadow-sm" : "border-slate-200 dark:border-slate-700 text-slate-500"}`}>
            <Truck className="w-3.5 h-3.5" /> Rental agreement
          </button>
          <button type="button" onClick={() => setForm((c) => ({ ...c, orderKind: "EQUIPMENT_COMPANY" }))} className={`inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-black border cursor-pointer transition ${!isRental ? "bg-[#2563eb] text-white border-[#2563eb] shadow-sm" : "border-slate-200 dark:border-slate-700 text-slate-500"}`}>
            <Building2 className="w-3.5 h-3.5" /> Company-owned unit
          </button>
        </div>

        {selectedRequest && (
          <div className={`rounded-2xl border px-4 py-3 text-[11px] font-semibold space-y-1 ${isDark ? "border-slate-800 bg-slate-950/60 text-slate-200" : "border-slate-200 bg-slate-50 text-slate-700"}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-black">
                {selectedRequest.requestNumber} · {selectedRequest.quantity} × {selectedRequest.equipmentName}
              </span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${companyUnits.length > 0 ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300" : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"}`}>
                {companyUnits.length > 0 ? `${companyUnits.length} company unit(s) in yard` : "No company unit in yard — Rental required"}
              </span>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-slate-500 dark:text-slate-400">
              <span>Project: <strong className={isDark ? "text-slate-200" : "text-slate-700"}>{selectedRequest.project?.projectName || "—"}</strong>{selectedRequest.location ? ` (${selectedRequest.location})` : ""}</span>
              <span>Site Engineer: <strong className={isDark ? "text-slate-200" : "text-slate-700"}>{selectedRequest.requestedBy?.fullName || "—"}</strong></span>
              {(selectedRequest.reviewedBy?.fullName || selectedRequest.project?.projectManager?.fullName) && (
                <span>Approved by PM: <strong className={isDark ? "text-slate-200" : "text-slate-700"}>{selectedRequest.reviewedBy?.fullName || selectedRequest.project?.projectManager?.fullName}</strong></span>
              )}
            </div>
          </div>
        )}

        {isRental ? (
          <>
            {rentedUnits.length > 0 && (
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setForm((c) => ({ ...c, useYardUnit: false }))} className={`px-3 py-2 rounded-xl text-xs font-black border cursor-pointer ${!form.useYardUnit ? "bg-[#2563eb] text-white border-[#2563eb]" : "border-slate-200 dark:border-slate-700 text-slate-500"}`}>New rental from supplier</button>
                <button type="button" onClick={() => setForm((c) => ({ ...c, useYardUnit: true }))} className={`px-3 py-2 rounded-xl text-xs font-black border cursor-pointer ${form.useYardUnit ? "bg-[#2563eb] text-white border-[#2563eb]" : "border-slate-200 dark:border-slate-700 text-slate-500"}`}>Use rented unit in yard ({rentedUnits.length})</button>
              </div>
            )}

            {form.useYardUnit ? (
              <label className="block">
                <span className={labelClass}>Available rented unit *</span>
                <select required value={form.existingEquipmentId} onChange={(e) => setForm((c) => ({ ...c, existingEquipmentId: e.target.value }))} className={inputClass}>
                  <option value="">Select rented unit…</option>
                  {rentedUnits.map((u) => (
                    <option key={u.id} value={u.id}>{u.code} — {u.name}{u.model ? ` · ${u.model}` : ""}{u.supplierName ? ` · ${u.supplierName}` : ""}{u.rentalRateDailyETB ? ` · ${formatMoney(u.rentalRateDailyETB)}/day` : ""}</option>
                  ))}
                </select>
                {rentedUnits.length === 0 && <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 mt-1 block">No rented units are currently available in the yard.</span>}
              </label>
            ) : (
              <>
                <SupplierFields
                  isDark={isDark}
                  suppliers={suppliers}
                  supplierId={form.supplierId}
                  setSupplierId={(v) => setForm((c) => ({ ...c, supplierId: v }))}
                  supplierName={form.supplierName}
                  setSupplierName={(v) => setForm((c) => ({ ...c, supplierName: v }))}
                  required
                />
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className={labelClass}>Daily rental rate (ETB) *</span>
                    <input required type="number" min="0" step="any" value={form.dailyRateETB} onChange={(e) => setForm((c) => ({ ...c, dailyRateETB: e.target.value }))} className={inputClass} placeholder="e.g. 8500" />
                  </label>
                  <label className="block">
                    <span className={labelClass}>Mob / demob fee (ETB)</span>
                    <input type="number" min="0" step="any" value={form.mobDemobFeeETB} onChange={(e) => setForm((c) => ({ ...c, mobDemobFeeETB: e.target.value }))} className={inputClass} placeholder="Transport to/from site" />
                  </label>
                  <label className="block col-span-2">
                    <span className={labelClass}>Equipment name</span>
                    <input value={form.equipmentName} onChange={(e) => setForm((c) => ({ ...c, equipmentName: e.target.value }))} className={inputClass} />
                  </label>
                  <label className="block">
                    <span className={labelClass}>Model</span>
                    <input value={form.model} onChange={(e) => setForm((c) => ({ ...c, model: e.target.value }))} className={inputClass} />
                  </label>
                  <label className="block">
                    <span className={labelClass}>Plate / serial</span>
                    <input value={form.serialOrPlate} onChange={(e) => setForm((c) => ({ ...c, serialOrPlate: e.target.value }))} className={inputClass} />
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className={labelClass}>Fuel terms</span>
                    <select value={form.fuelRateType} onChange={(e) => setForm((c) => ({ ...c, fuelRateType: e.target.value }))} className={inputClass}>
                      <option value="DRY_RATE">Dry hire (no fuel)</option>
                      <option value="WET_RATE">Wet hire (fuel included)</option>
                    </select>
                  </label>
                  <label className="flex items-center gap-2 mt-4 text-xs font-bold text-slate-600 dark:text-slate-300">
                    <input type="checkbox" checked={form.operatorIncluded} onChange={(e) => setForm((c) => ({ ...c, operatorIncluded: e.target.checked }))} className="h-4 w-4 accent-blue-600" />
                    Operator included by supplier
                  </label>
                </div>
              </>
            )}
          </>
        ) : (
          <label className="block">
            <span className={labelClass}>Company-owned unit *</span>
            <select required value={form.equipmentId} onChange={(e) => setForm((c) => ({ ...c, equipmentId: e.target.value }))} className={inputClass}>
              <option value="">Select company unit…</option>
              {companyUnits.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.code} — {u.name}{u.model ? ` · ${u.model}` : ""} ({humanize(u.status)}){u.internalCostPerDayETB ? ` · internal ${formatMoney(u.internalCostPerDayETB)}/day` : " · no internal rate"}
                </option>
              ))}
            </select>
            {companyUnits.length === 0 && <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 mt-1 block">No company-owned units are currently available/standby. Arrange a rental instead.</span>}
            {selectedUnit && (
              <span className="text-[11px] font-semibold text-slate-400 mt-1 block">
                Internal estimate only. {selectedUnit.internalCostPerDayETB ? `Recorded internal rate ${formatMoney(selectedUnit.internalCostPerDayETB)}/day.` : "No internal daily rate is recorded for this unit, so the estimate is ETB 0."}
              </span>
            )}
          </label>
        )}

        <div className="grid grid-cols-3 gap-3">
          <label className="block">
            <span className={labelClass}>Units</span>
            <input type="number" min="1" step="1" value={form.quantity} onChange={(e) => setForm((c) => ({ ...c, quantity: e.target.value }))} className={inputClass} />
          </label>
          <label className="block">
            <span className={labelClass}>Period from</span>
            <input type="date" value={form.periodStartDate} onChange={(e) => setForm((c) => ({ ...c, periodStartDate: e.target.value }))} className={inputClass} />
          </label>
          <label className="block">
            <span className={labelClass}>Period until</span>
            <input type="date" value={form.periodEndDate} min={form.periodStartDate} onChange={(e) => setForm((c) => ({ ...c, periodEndDate: e.target.value }))} className={inputClass} />
          </label>
        </div>

        <TotalsPreview isDark={isDark} lines={previewLines} />

        <label className="block">
          <span className={labelClass}>Notes</span>
          <textarea rows={2} value={form.notes} onChange={(e) => setForm((c) => ({ ...c, notes: e.target.value }))} className={inputClass} placeholder="Return terms, delivery instructions…" />
        </label>

        {shownError && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">{shownError}</p>}

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
          <button type="button" onClick={onClose} disabled={busy} className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">Cancel</button>
          <button type="submit" disabled={busy || (!isRental && companyUnits.length === 0)} className={`px-5 py-2 rounded-xl text-xs font-bold text-white disabled:opacity-60 cursor-pointer ${isRental ? "bg-[#ff5c00] hover:bg-orange-600" : "bg-[#2563eb] hover:bg-blue-500"}`}>
            {busy ? "Creating…" : isRental ? "Draft rental agreement" : "Draft mobilization order"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

function ReceiveModal({ isDark, order, saving, error, onClose, onSubmit }) {
  const inputClass = inputClassFor(isDark);
  const [quantities, setQuantities] = useState(() => {
    const initial = {};
    (order.lines || []).forEach((line) => {
      const remaining = Math.max(0, (Number(line.quantity) || 0) - (Number(line.receivedQuantity) || 0));
      if (remaining > 0) initial[line.id] = String(remaining);
    });
    return initial;
  });
  const [notes, setNotes] = useState("");

  return (
    <ModalShell isDark={isDark} title={`Receive goods — ${order.orderNumber}`} subtitle="Record quantities arrived on site. Partial receipts keep the order open." onClose={onClose} saving={saving} wide>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit({ items: Object.entries(quantities), notes });
        }}
        className="mt-4 space-y-3"
      >
        {(order.lines || []).map((line) => {
          const remaining = Math.max(0, (Number(line.quantity) || 0) - (Number(line.receivedQuantity) || 0));
          return (
            <div key={line.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-black">{line.itemName}</p>
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Ordered {line.quantity} {line.unit} · received {line.receivedQuantity} · remaining {remaining}
                </p>
              </div>
              <input
                type="number"
                min="0"
                step="any"
                disabled={remaining === 0 || saving}
                value={quantities[line.id] || ""}
                onChange={(e) => setQuantities((c) => ({ ...c, [line.id]: e.target.value }))}
                className={`${inputClass} w-28 mt-0 disabled:opacity-50`}
                placeholder="Qty received"
              />
            </div>
          );
        })}
        <label className="block">
          <span className={labelClass}>Notes (waybill / GRN reference)</span>
          <input value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} placeholder="e.g. Waybill WB-1042, full load checked" />
        </label>
        {error && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">{error}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} disabled={saving} className="px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800">Cancel</button>
          <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60">
            <PackageCheck className="w-3.5 h-3.5" /> {saving ? "Recording…" : "Record receipt"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

function GmDecisionModal({ isDark, order, saving, error, onClose, onSubmit }) {
  const inputClass = inputClassFor(isDark);
  const [notes, setNotes] = useState("");
  const [localError, setLocalError] = useState("");
  return (
    <ModalShell isDark={isDark} title={`GM review — ${order.orderNumber}`} subtitle={`${formatMoney(order.totalETB)} commitment for ${order.project?.projectName || "the project"} (over ETB 500,000). Approval issues the order immediately.`} onClose={onClose} saving={saving}>
      <div className="mt-4 space-y-3">
        <label className="block">
          <span className={labelClass}>Decision note (required when rejecting)</span>
          <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} placeholder="Reason, conditions, or approval remark…" />
        </label>
        {(localError || error) && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">{localError || error}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} disabled={saving} className="px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800">Cancel</button>
          <button
            type="button"
            disabled={saving}
            onClick={() => {
              if (notes.trim().length < 3) {
                setLocalError("Enter a reason of at least 3 characters to reject.");
                return;
              }
              onSubmit({ decision: "REJECTED", notes });
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-60"
          >
            <X className="w-3.5 h-3.5" /> Reject
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => onSubmit({ decision: "APPROVED", notes })}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            <Check className="w-3.5 h-3.5" /> {saving ? "Processing…" : "Approve & issue"}
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

function CombineCancelNote({ order }) {
  return (
    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
      {order.orderNumber} — {formatMoney(order.totalETB)} for {order.project?.projectName || "the project"}. Site Engineer and PM will be notified.
    </p>
  );
}

function CancelModal({ isDark, order, saving, error, onClose, onSubmit }) {
  const inputClass = inputClassFor(isDark);
  const [reason, setReason] = useState("");
  return (
    <ModalShell isDark={isDark} title={`Cancel — ${order.orderNumber}`} subtitle="Cancellation is recorded in the order timeline and audit log." onClose={onClose} saving={saving}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit({ reason });
        }}
        className="mt-4 space-y-3"
      >
        <CombineCancelNote order={order} />
        <label className="block">
          <span className={labelClass}>Reason *</span>
          <textarea required rows={3} value={reason} onChange={(e) => setReason(e.target.value)} className={inputClass} placeholder="e.g. Supplier cannot meet delivery date — re-sourcing" />
        </label>
        {error && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">{error}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} disabled={saving} className="px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800">Back</button>
          <button type="submit" disabled={saving} className="px-4 py-2 rounded-lg text-xs font-bold bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-60">
            {saving ? "Cancelling…" : "Cancel order"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
