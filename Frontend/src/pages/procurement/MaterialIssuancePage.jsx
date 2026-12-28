import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Layers,
  Package,
  PackageMinus,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  TrendingUp,
  Truck,
  User,
  UserCheck,
  Warehouse,
  X,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { issuanceService } from "../../services/procurement/issuanceService.js";
import { equipmentService } from "../../services/procurement/equipmentService.js";

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
};

const formatDateTime = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString(undefined, { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" });
};

const formatQty = (value, unit) => `${Number(value || 0).toLocaleString()}${unit ? ` ${unit}` : ""}`;
const formatMoney = (value) => `ETB ${Number(value || 0).toLocaleString()}`;

const humanize = (value) =>
  String(value || "").toLowerCase().replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

const escapeHtml = (value) =>
  String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const COVERAGE_CONFIG = {
  IN_STOCK: { label: "In stock", classes: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300" },
  PARTIAL: { label: "Partial stock", classes: "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300" },
  TO_ORDER: { label: "Out of stock", classes: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300" },
  UNLINKED: { label: "Not in catalogue", classes: "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300" },
};

const DISPATCH_STATE_CONFIG = {
  READY: { label: "Ready to issue", classes: "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-cyan-300" },
  PARTIAL: { label: "Partially issued", classes: "bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300" },
  BLOCKED: { label: "Blocked — stock", classes: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300" },
  COMPLETED: { label: "Fully issued", classes: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300" },
};

const PRIORITY_CONFIG = {
  EMERGENCY: { label: "Emergency", classes: "bg-rose-600 text-white" },
  CRITICAL: { label: "Critical", classes: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300" },
  HIGH: { label: "High", classes: "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300" },
  NORMAL: { label: "Normal", classes: "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300" },
  LOW: { label: "Low", classes: "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300" },
};

const OWNERSHIP_CONFIG = {
  RENTED: { label: "Rented", classes: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200" },
  COMPANY_OWNED: { label: "Company-owned", classes: "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300" },
};

const EQUIPMENT_STATUS_CONFIG = {
  ON_SITE: { label: "On site", classes: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300" },
  ASSIGNED: { label: "Assigned", classes: "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-cyan-300" },
  AVAILABLE: { label: "Available", classes: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300" },
  RETURNED: { label: "Returned", classes: "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300" },
};

const HISTORY_LABELS = {
  ISSUED_FROM_STOCK: "Issued from warehouse stock",
  RETURNED_TO_STORE: "Unused materials returned to store",
  ALLOCATED: "Company-owned unit dispatched",
  RENTED: "Rented unit dispatched",
  RETURNED_UNIT: "Unit received back",
  COMPLETED: "Request completed",
  PROCUREMENT_ORDERED: "Ordered from supplier",
  PROCUREMENT_IN_TRANSIT: "Marked in transit",
  PROCUREMENT_DELIVERED: "Marked delivered",
  PROCUREMENT_FULFILLED: "Marked fulfilled",
  PROCUREMENT_CANCELLED: "Cancelled by Procurement",
  GRN_RECORDED: "Goods received at gate (GRN)",
};

function Badge({ config }) {
  if (!config) return null;
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-black whitespace-nowrap ${config.classes}`}>
      {config.label}
    </span>
  );
}

const KPI_TONES = {
  blue: {
    icon: "bg-blue-500/12 text-[#2563eb] ring-1 ring-blue-500/20 dark:bg-blue-500/15 dark:text-blue-300",
    bar: "from-[#2563eb] to-cyan-400",
    glow: "bg-blue-500/10",
  },
  emerald: {
    icon: "bg-emerald-500/12 text-[#16a34a] ring-1 ring-emerald-500/20 dark:bg-emerald-500/15 dark:text-emerald-300",
    bar: "from-[#16a34a] to-emerald-400",
    glow: "bg-emerald-500/10",
  },
  amber: {
    icon: "bg-orange-500/12 text-[#ff5c00] ring-1 ring-orange-500/20 dark:bg-orange-500/15 dark:text-orange-300",
    bar: "from-[#ff5c00] to-amber-400",
    glow: "bg-orange-500/10",
  },
  rose: {
    icon: "bg-rose-500/12 text-rose-600 ring-1 ring-rose-500/20 dark:bg-rose-500/15 dark:text-rose-300",
    bar: "from-rose-500 to-pink-400",
    glow: "bg-rose-500/10",
  },
  teal: {
    icon: "bg-teal-500/12 text-teal-600 ring-1 ring-teal-500/20 dark:bg-teal-500/15 dark:text-teal-300",
    bar: "from-teal-500 to-cyan-400",
    glow: "bg-teal-500/10",
  },
};

function KpiCard({ label, value, hint, active, onClick, danger, icon: Icon = Package, tone = "blue" }) {
  const Tag = onClick ? "button" : "div";
  const palette = KPI_TONES[tone] || KPI_TONES.blue;
  return (
    <Tag
      onClick={onClick}
      className={`mi-fade-up group relative overflow-hidden text-left rounded-3xl border p-4.5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${onClick ? "focus:outline-none focus:ring-2 focus:ring-blue-500/40 cursor-pointer" : ""} ${
        active
          ? "ring-2 ring-[#2563eb]/30 border-[#2563eb] bg-blue-50/70 dark:bg-blue-950/35"
          : `bg-white/95 dark:bg-[#0d1c33]/95 backdrop-blur-sm ${danger && value > 0 ? "border-rose-300/80 dark:border-rose-800/80" : "border-slate-200/80 dark:border-slate-800"}`
      }`}
      title={onClick ? "Click to filter the list below" : undefined}
    >
      <div className={`pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r ${palette.bar} opacity-80`} />
      <div className={`pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full ${palette.glow} blur-xl transition-transform duration-500 group-hover:scale-150`} />
      <div className="relative flex items-start justify-between gap-3">
        <span className={`inline-flex h-10 w-10 items-center justify-center rounded-2xl transition-transform duration-300 group-hover:scale-105 ${palette.icon}`}>
          <Icon className="h-5 w-5" />
        </span>
        {active && <span className="rounded-full bg-[#2563eb] px-2.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-white shadow-xs">Active</span>}
      </div>
      <p className="relative mt-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
      <div className="relative mt-1 flex items-end justify-between gap-2">
        <p className="text-[28px] font-black tabular-nums leading-none tracking-tight text-slate-900 dark:text-white">{value}</p>
        <span className="pb-0.5 text-right text-[11px] font-semibold leading-tight text-slate-400">{active ? "Click to clear" : hint}</span>
      </div>
    </Tag>
  );
}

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
        <span className="max-w-[180px] truncate">{selectedLabel}</span>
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
          <div className="max-h-56 space-y-0.5 overflow-y-auto">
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

const inputClassFor = (isDark) =>
  `mt-1 w-full rounded-lg border px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500/30 ${
    isDark ? "bg-[#091426] border-slate-700 text-slate-100" : "bg-white border-slate-300 text-slate-800"
  }`;

const labelClass = "text-[10px] font-black uppercase tracking-wide text-slate-400";

function ModalShell({ isDark, title, subtitle, onClose, saving, children, wide }) {
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm" onClick={saving ? undefined : onClose} />
      <div className={`relative w-full ${wide ? "max-w-3xl" : "max-w-lg"} max-h-[92vh] overflow-y-auto rounded-2xl border shadow-2xl p-5 ${isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-900"}`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-black">{title}</h2>
            {subtitle && <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} disabled={saving} className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Close">
            <X className="w-4 h-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Timeline({ history, isDark }) {
  const entries = [...(history || [])].reverse();
  if (!entries.length) return <p className="text-[11px] font-semibold text-slate-400">No recorded movements yet.</p>;
  return (
    <div className="space-y-2">
      {entries.map((entry, index) => (
        <div key={`${entry.decision}-${index}`} className={`rounded-xl border px-3 py-2 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] font-black">{HISTORY_LABELS[entry.decision] || humanize(entry.decision)}</p>
            <span className="text-[10px] font-bold text-slate-400">{formatDateTime(entry.at)}</span>
          </div>
          {(entry.sivNumber || entry.dispatchRef || entry.returnRef || entry.equipmentCode) && (
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
              {[entry.sivNumber && `SIV ${entry.sivNumber}`, entry.returnRef && `Return ${entry.returnRef}`, entry.dispatchRef && `Dispatch ${entry.dispatchRef}`, entry.gatePassRef && `Gate pass ${entry.gatePassRef}`, entry.equipmentCode].filter(Boolean).join(" · ")}
            </p>
          )}
          {(entry.items || []).length > 0 && (
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
              {(entry.items || []).map((i) => `${formatQty(i.quantity, i.unit)} ${i.itemName}`).join(", ")}
            </p>
          )}
          {entry.recipientName && <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">Received by: {entry.recipientName}</p>}
          {entry.reason && <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">Reason: {entry.reason}</p>}
          {entry.notes && <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">{entry.notes}</p>}
        </div>
      ))}
    </div>
  );
}

function printGatePass(pass) {
  const rows = (pass.items || [])
    .map(
      (i, idx) =>
        `<tr><td>${idx + 1}</td><td>${escapeHtml(i.materialName || i.itemName || "")}${i.code ? ` (${escapeHtml(i.code)})` : ""}</td><td style="text-align:right">${escapeHtml(i.quantity)}</td><td>${escapeHtml(i.unit || "")}</td><td>${escapeHtml(pass.binLocation || "—")}</td></tr>`
    )
    .join("");
  const returns = (pass.returns || []).length
    ? `<h3>Returns against this request</h3>` +
      (pass.returns || [])
        .map((r) => `<p>${escapeHtml(r.returnRef || "")} — ${escapeHtml(r.materialName)} × ${escapeHtml(r.quantity)} ${escapeHtml(r.unit || "")} (${escapeHtml(formatDate(r.createdAt))})</p>`)
        .join("")
    : "";
  const html = `<!doctype html><html><head><title>Store Issue Voucher ${escapeHtml(pass.sivNumber || "")}</title><style>body{font-family:Arial,sans-serif;padding:24px;color:#111}h1{font-size:18px;margin:0}h2{font-size:13px;color:#555}table{width:100%;border-collapse:collapse;margin-top:12px}th,td{border:1px solid #999;padding:6px 8px;font-size:12px;text-align:left}th{background:#eee}.meta{font-size:12px;line-height:1.7}.sig{margin-top:36px;display:flex;gap:60px;font-size:12px}</style></head><body>
<h1>STORE ISSUE VOUCHER (SIV) — ${escapeHtml(pass.sivNumber || "")}</h1>
<h2>Warehouse gate pass ${escapeHtml(pass.gatePassRef || "—")}</h2>
<p class="meta">
Project: <b>${escapeHtml(pass.projectName || "—")}${pass.projectCode ? ` (${escapeHtml(pass.projectCode)})` : ""}</b><br/>
Material request: <b>${escapeHtml(pass.materialRequestNumber || pass.requestNumber || "—")}</b><br/>
Received by (site recipient): <b>${escapeHtml(pass.recipientName || "—")}</b><br/>
Cost code: <b>${escapeHtml(pass.costCode || "—")}</b> · Warehouse bin: <b>${escapeHtml(pass.binLocation || "—")}</b><br/>
Issued: ${escapeHtml(formatDateTime(pass.issuedAt || pass.createdAt))}${pass.issuedByName ? ` · Issued by: ${escapeHtml(pass.issuedByName)}` : ""}
</p>
<table><thead><tr><th>#</th><th>Material</th><th style="text-align:right">Quantity issued</th><th>Unit</th><th>Bin</th></tr></thead><tbody>${rows}</tbody></table>
${returns}
<div class="sig"><span>Storekeeper signature: ______________________</span><span>Recipient signature: ______________________</span></div>
<script>window.onload=function(){window.print()}</script>
</body></html>`;
  const win = window.open("", "_blank", "width=900,height=700");
  if (!win) return;
  win.document.write(html);
  win.document.close();
}

function GatePassView({ pass }) {
  return (
    <div className="mt-4 space-y-3">
      <div className="rounded-2xl border-2 border-dashed border-emerald-400/60 bg-emerald-50/50 dark:bg-emerald-950/20 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-[10px] font-black uppercase tracking-wide text-emerald-600 dark:text-emerald-400">Store Issue Voucher</p>
            <p className="text-lg font-black tabular-nums">{pass.sivNumber || "—"}</p>
            <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Gate pass: {pass.gatePassRef || "—"}</p>
          </div>
          <div className="text-right text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <p>{pass.projectName || "—"}{pass.projectCode ? ` (${pass.projectCode})` : ""}</p>
            <p>Request: {pass.materialRequestNumber || pass.requestNumber || "—"}</p>
            <p>{formatDateTime(pass.issuedAt || pass.createdAt)}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 mt-3 text-[11px] font-semibold">
          <p><span className="text-slate-400 font-black">RECEIVED BY</span><br />{pass.recipientName || "—"}</p>
          <p><span className="text-slate-400 font-black">BIN / COST CODE</span><br />{pass.binLocation || "—"} · {pass.costCode || "—"}</p>
        </div>
        <div className="mt-3 space-y-1">
          {(pass.items || []).map((item, idx) => (
            <div key={`${item.movementId || idx}`} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/70 dark:bg-slate-900/40 px-3 py-2">
              <p className="text-[11px] font-black">{item.materialName || item.itemName}{item.code ? <span className="text-slate-400 font-bold"> · {item.code}</span> : null}</p>
              <p className="text-[11px] font-bold tabular-nums">{formatQty(item.quantity, item.unit)}{item.stockAfter !== undefined && item.stockAfter !== null ? <span className="text-slate-400 font-semibold"> · stock after: {formatQty(item.stockAfter, item.unit)}</span> : null}</p>
            </div>
          ))}
        </div>
        <p className="text-[10px] font-semibold text-slate-400 mt-3">Show this voucher and gate pass at the warehouse gate. Unused materials must come back through “Return to store” so bin stock is restored.</p>
      </div>
      {(pass.returns || []).length > 0 && (
        <div>
          <p className="text-[10px] font-black uppercase tracking-wide text-slate-400 mb-1.5">Returns against this request</p>
          {(pass.returns || []).map((r) => (
            <p key={r.movementId} className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 py-0.5">
              {r.returnRef} — {formatQty(r.quantity, r.unit)} {r.materialName} ({formatDate(r.createdAt)})
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

export default function MaterialIssuancePage() {
  const { isDark } = useTheme();
  const [section, setSection] = useState("materials");
  const [matView, setMatView] = useState("usage");
  const [eqView, setEqView] = useState("active");
  const [usagePage, setUsagePage] = useState(1);
  const [sivPage, setSivPage] = useState(1);
  const [queuePage, setQueuePage] = useState(1);
  const MI_PAGE_SIZE = 8;

  const [matRequests, setMatRequests] = useState([]);
  const [matStats, setMatStats] = useState({ ready: 0, partial: 0, blocked: 0, urgentReady: 0, issuedTodayLines: 0, returnedToday: 0, lowStockCount: 0, total: 0 });
  const [matQueueFilter, setMatQueueFilter] = useState("ready");
  const [sivVouchers, setSivVouchers] = useState([]);
  const [sivStats, setSivStats] = useState({ totalVouchers: 0, issuedTodayVouchers: 0, issuedTodayLines: 0, returnedToday: 0 });
  const [usageRows, setUsageRows] = useState([]);
  const [lowStockMaterials, setLowStockMaterials] = useState([]);
  const [usageStats, setUsageStats] = useState({ rows: 0, lowStock: 0, activeProjects: 0, materialsInUse: 0 });

  const [eqRequests, setEqRequests] = useState([]);
  const [eqQueueStats, setEqQueueStats] = useState({ awaiting: 0, allocated: 0, completed: 0, urgentAwaiting: 0, rentedOnSite: 0, total: 0 });
  const [activeUnits, setActiveUnits] = useState([]);
  const [activeStats, setActiveStats] = useState({ activeRented: 0, activeCompany: 0, awaitingEdin: 0, expiringSoon: 0, dispatchesToday: 0, total: 0 });
  const [eqActiveQueue, setEqActiveQueue] = useState("all");
  const [eqOwnership, setEqOwnership] = useState("ALL");
  const [eqHistoryRows, setEqHistoryRows] = useState([]);
  const [eqHistoryStats, setEqHistoryStats] = useState({ returnedCount: 0, activeCount: 0, total: 0 });

  const [availableUnits, setAvailableUnits] = useState([]);
  const [projectLists, setProjectLists] = useState([]);
  const [matProjectId, setMatProjectId] = useState("");
  const [eqProjectId, setEqProjectId] = useState("");

  const [matSearchInput, setMatSearchInput] = useState("");
  const [matSearch, setMatSearch] = useState("");
  const [eqSearchInput, setEqSearchInput] = useState("");
  const [eqSearch, setEqSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(null);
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

  const rememberProjects = useCallback((list) => {
    if (!list?.length) return;
    setProjectLists((current) => {
      const byId = new Map(current.map((p) => [p.id, p]));
      list.forEach((p) => byId.set(p.id, p));
      return [...byId.values()].sort((a, b) => a.projectName.localeCompare(b.projectName));
    });
  }, []);

  const loadMatQueue = useCallback(async () => {
    const res = await issuanceService.listMaterialQueue({
      queue: matQueueFilter,
      search: matSearch || undefined,
      projectId: matProjectId || undefined,
      limit: 50,
    });
    if (res.success) {
      setMatRequests(res.data?.requests || []);
      setMatStats((c) => ({ ...c, ...(res.data?.stats || {}) }));
      rememberProjects(res.data?.projects || []);
    }
    return res;
  }, [matQueueFilter, matSearch, matProjectId, rememberProjects]);

  const loadSivs = useCallback(async () => {
    const res = await issuanceService.listSivs({
      search: matSearch || undefined,
      projectId: matProjectId || undefined,
      limit: 50,
    });
    if (res.success) {
      setSivVouchers(res.data?.vouchers || []);
      setSivStats((c) => ({ ...c, ...(res.data?.stats || {}) }));
      rememberProjects(res.data?.projects || []);
    }
    return res;
  }, [matSearch, matProjectId, rememberProjects]);

  const loadUsage = useCallback(async () => {
    const res = await issuanceService.listUsage({
      search: matSearch || undefined,
      projectId: matProjectId || undefined,
      limit: 50,
    });
    if (res.success) {
      setUsageRows(res.data?.usage || []);
      setLowStockMaterials(res.data?.lowStockMaterials || []);
      setUsageStats((c) => ({ ...c, ...(res.data?.stats || {}) }));
      rememberProjects(res.data?.projects || []);
    }
    return res;
  }, [matSearch, matProjectId, rememberProjects]);

  const loadEqQueue = useCallback(async () => {
    const res = await issuanceService.listEquipmentQueue({
      search: eqSearch || undefined,
      projectId: eqProjectId || undefined,
      limit: 50,
    });
    if (res.success) {
      setEqRequests(res.data?.requests || []);
      setEqQueueStats((c) => ({ ...c, ...(res.data?.stats || {}) }));
      rememberProjects(res.data?.projects || []);
    }
    return res;
  }, [eqSearch, eqProjectId, rememberProjects]);

  const loadEqActive = useCallback(async () => {
    const res = await issuanceService.listActiveEquipment({
      queue: eqActiveQueue,
      ownership: eqOwnership !== "ALL" ? eqOwnership : undefined,
      search: eqSearch || undefined,
      projectId: eqProjectId || undefined,
      limit: 50,
    });
    if (res.success) {
      setActiveUnits(res.data?.units || []);
      setActiveStats((c) => ({ ...c, ...(res.data?.stats || {}) }));
      rememberProjects(res.data?.projects || []);
    }
    return res;
  }, [eqActiveQueue, eqOwnership, eqSearch, eqProjectId, rememberProjects]);

  const loadEqHistory = useCallback(async () => {
    const res = await issuanceService.listEquipmentHistory({
      status: "RETURNED",
      search: eqSearch || undefined,
      projectId: eqProjectId || undefined,
      limit: 50,
    });
    if (res.success) {
      setEqHistoryRows(res.data?.history || []);
      setEqHistoryStats((c) => ({ ...c, ...(res.data?.stats || {}) }));
      rememberProjects(res.data?.projects || []);
    }
    return res;
  }, [eqSearch, eqProjectId, rememberProjects]);

  const loadAll = useCallback(
    async ({ keepLoading = false } = {}) => {
      if (!keepLoading) setRefreshing(true);
      const jobs = [loadMatQueue(), loadEqQueue()];
      if (matView === "sivs") jobs.push(loadSivs());
      if (matView === "usage") jobs.push(loadUsage());
      if (eqView === "active") jobs.push(loadEqActive());
      if (eqView === "history") jobs.push(loadEqHistory());
      const results = await Promise.all(jobs);
      if (!results[0]?.success && !results[1]?.success) {
        setError(results[0]?.error || results[1]?.error || "Failed to load issuance data.");
      } else {
        setError("");
      }
      setLoading(false);
      setRefreshing(false);
    },
    [loadMatQueue, loadEqQueue, loadSivs, loadUsage, loadEqActive, loadEqHistory, matView, eqView]
  );

  useEffect(() => {
    loadAll({ keepLoading: true });
  }, [loadAll]);

  const openModal = (kind, item) => {
    setModalError("");
    setModal({ kind, item });
  };

  const closeModal = () => {
    if (!saving) setModal(null);
  };

  const loadYardUnits = async () => {
    const [available, standby] = await Promise.all([
      equipmentService.getEquipment({ status: "AVAILABLE" }),
      equipmentService.getEquipment({ status: "STANDBY" }),
    ]);
    const byId = new Map();
    [...(available.data || []), ...(standby.data || [])].forEach((u) => byId.set(u.id, u));
    const units = [...byId.values()];
    setAvailableUnits(units);
    return units;
  };

  const openDispatch = async (request) => {
    setModalError("");
    setModal({ kind: "dispatch-equipment", item: request });
    await loadYardUnits();
  };

  const openReturnFromSiv = async (voucher) => {
    if (!voucher.materialRequest?.requestNumber) return;
    const [completed, active] = await Promise.all([
      issuanceService.listMaterialQueue({ queue: "completed", search: voucher.materialRequest.requestNumber, limit: 10 }),
      issuanceService.listMaterialQueue({ queue: "all", search: voucher.materialRequest.requestNumber, limit: 10 }),
    ]);
    const found =
      (completed.data?.requests || []).find((r) => r.requestNumber === voucher.materialRequest.requestNumber) ||
      (active.data?.requests || []).find((r) => r.requestNumber === voucher.materialRequest.requestNumber);
    if (found) {
      setDetail(null);
      openModal("return-material", found);
    } else {
      notify("error", "Could not reload that material request for a return. Refresh and try again.");
    }
  };

  const inputClass = inputClassFor(isDark);
  const cardClass = `rounded-2xl border overflow-hidden ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"}`;
  const btn = "inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap disabled:opacity-60";
  const ghostBtn = `${btn} border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800`;

  const submitIssue = async (request, form) => {
    const items = (form.items || [])
      .map(([itemId, quantity]) => ({ itemId, quantity: Number(quantity) }))
      .filter((line) => line.quantity > 0);
    if (!form.recipientName.trim()) {
      setModalError("Enter who receives the materials at site (foreman / storekeeper name).");
      return;
    }
    if (!items.length) {
      setModalError("Enter a quantity greater than zero for at least one in-stock item.");
      return;
    }
    for (const line of items) {
      const item = (request.items || []).find((i) => i.id === line.itemId);
      if (item && line.quantity > item.issuableQuantity) {
        setModalError(`"${item.itemName}" can issue at most ${item.issuableQuantity} ${item.unit} now (remaining ${item.remainingQuantity}, stock ${item.stock}).`);
        return;
      }
    }
    setSaving(true);
    setModalError("");
    const response = await issuanceService.issueMaterial(request.id, {
      items,
      recipientName: form.recipientName.trim(),
      binLocation: form.binLocation.trim() || undefined,
      gatePassRef: form.gatePassRef.trim() || undefined,
      costCode: form.costCode.trim() || undefined,
      notes: form.notes.trim() || undefined,
    });
    setSaving(false);
    if (response.success) {
      const iss = response.data?.lastIssuance || {};
      notify("success", `SIV ${iss.sivNumber} issued for ${request.requestNumber}. Site Engineer and PM notified.`);
      setModal({
        kind: "gate-pass",
        item: {
          sivNumber: iss.sivNumber,
          gatePassRef: iss.gatePassRef,
          recipientName: iss.recipientName,
          binLocation: iss.binLocation,
          costCode: iss.costCode,
          projectName: request.project?.projectName,
          projectCode: request.project?.projectCode,
          materialRequestNumber: request.requestNumber,
          issuedAt: new Date().toISOString(),
          items: (iss.items || []).map((i) => ({ ...i, materialName: i.itemName })),
        },
      });
      loadAll();
    } else {
      setModalError(response.error || "Unable to issue materials.");
      notify("error", response.error || "Unable to issue materials.");
    }
  };

  const submitReturn = async (request, form) => {
    const items = (form.items || [])
      .map(([itemId, quantity]) => ({ itemId, quantity: Number(quantity) }))
      .filter((line) => line.quantity > 0);
    if (!items.length) {
      setModalError("Enter a return quantity greater than zero for at least one issued item.");
      return;
    }
    if ((form.reason || "").trim().length < 3) {
      setModalError("Enter the return reason (at least 3 characters), e.g. surplus after pour.");
      return;
    }
    setSaving(true);
    setModalError("");
    const response = await issuanceService.returnMaterial(request.id, {
      items,
      condition: form.condition,
      reason: form.reason.trim(),
      binLocation: form.binLocation.trim() || undefined,
      gatePassRef: form.gatePassRef.trim() || undefined,
      receivedByName: form.receivedByName.trim() || undefined,
      notes: form.notes.trim() || undefined,
    });
    setSaving(false);
    if (response.success) {
      setModal(null);
      notify("success", `Return ${response.data?.lastReturn?.returnRef} recorded for ${request.requestNumber} — warehouse stock restored.`);
      loadAll();
    } else {
      setModalError(response.error || "Unable to record return to store.");
      notify("error", response.error || "Unable to record return to store.");
    }
  };

  const submitDispatch = async (request, payload) => {
    setSaving(true);
    setModalError("");
    const response = await issuanceService.dispatchEquipment(request.id, payload);
    setSaving(false);
    if (response.success) {
      const alloc = response.data?.allocation;
      setModal(null);
      notify(
        "success",
        alloc?.dispatchRef
          ? `Equipment dispatched (${alloc.dispatchRef}) for ${request.requestNumber}. Site Engineer and PM notified.`
          : `Equipment dispatched for ${request.requestNumber}. Site Engineer and PM notified.`
      );
      loadAll();
    } else {
      setModalError(response.error || "Unable to dispatch equipment.");
      notify("error", response.error || "Unable to dispatch equipment.");
    }
  };

  const submitReceiveBack = async (unit, form) => {
    setSaving(true);
    setModalError("");
    const response = await issuanceService.receiveBackEquipment(unit.id, {
      finalHourMeter: form.finalHourMeter === "" ? undefined : Number(form.finalHourMeter),
      returnCondition: form.condition,
      condition: form.condition,
      notes: form.notes.trim() || undefined,
    });
    setSaving(false);
    if (response.success) {
      setModal(null);
      setDetail((c) => (c?.kind === "unit" && c.data?.id === unit.id ? null : c));
      notify(
        "success",
        response.data?.offHireCertificateRef
          ? `${unit.code} off-hired (${response.data.offHireCertificateRef}). Site and PM notified.`
          : `${unit.code} returned to yard and is available again. Site and PM notified.`
      );
      loadAll();
    } else {
      setModalError(response.error || "Unable to receive equipment back.");
      notify("error", response.error || "Unable to receive equipment back.");
    }
  };

  useEffect(() => {
    setUsagePage(1);
    setSivPage(1);
    setQueuePage(1);
  }, [matView, matQueueFilter, matSearch, matProjectId]);

  const projectsForSelect = useMemo(() => projectLists, [projectLists]);
  const usageTotalPages = Math.max(1, Math.ceil(usageRows.length / MI_PAGE_SIZE));
  const pagedUsage = usageRows.slice((usagePage - 1) * MI_PAGE_SIZE, usagePage * MI_PAGE_SIZE);
  const sivTotalPages = Math.max(1, Math.ceil(sivVouchers.length / MI_PAGE_SIZE));
  const pagedSivs = sivVouchers.slice((sivPage - 1) * MI_PAGE_SIZE, sivPage * MI_PAGE_SIZE);
  const queueTotalPages = Math.max(1, Math.ceil(matRequests.length / MI_PAGE_SIZE));
  const pagedMatRequests = matRequests.slice((queuePage - 1) * MI_PAGE_SIZE, queuePage * MI_PAGE_SIZE);

  const renderFilterBar = (isEquipment) => {
    const searchValue = isEquipment ? eqSearchInput : matSearchInput;
    const setSearchValue = isEquipment ? setEqSearchInput : setMatSearchInput;
    const projectValue = isEquipment ? eqProjectId : matProjectId;
    const setProjectValue = isEquipment ? setEqProjectId : setMatProjectId;
    return (
      <div className={`flex flex-wrap items-center gap-2 rounded-3xl border p-3 shadow-sm ${isDark ? "border-slate-800 bg-[#0d1c33]" : "border-slate-200/80 bg-white"}`}>
        <div className={`flex h-11 min-w-[220px] flex-1 items-center gap-2.5 rounded-xl border px-3.5 transition focus-within:ring-2 focus-within:ring-blue-500/30 ${isDark ? "border-slate-700 bg-[#091426]" : "border-slate-300 bg-white"}`}>
          <Search className="h-4 w-4 shrink-0 text-slate-400" />
          <input
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            placeholder={isEquipment ? "Search request, unit code, supplier, dispatch ref…" : "Search material, project, request, SIV, or gate pass…"}
            className="w-full bg-transparent text-xs font-medium outline-none placeholder:text-slate-400"
          />
        </div>
        <ProjectFilterPopover
          label="All Projects"
          value={projectValue}
          isDark={isDark}
          onChange={setProjectValue}
          options={[
            { value: "", label: "All Projects" },
            ...projectsForSelect.map((p) => ({ value: p.id, label: p.projectName })),
          ]}
        />
        {(searchValue || projectValue) && (
          <button
            type="button"
            onClick={() => {
              setSearchValue("");
              setProjectValue("");
            }}
            className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-blue-50 px-3.5 text-xs font-bold text-blue-700 transition hover:bg-blue-100 dark:bg-blue-950/50 dark:text-blue-300 dark:hover:bg-blue-950/80 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" /> Clear filters
          </button>
        )}
      </div>
    );
  };

  const sectionTabs = (
    <div className={`inline-flex items-center gap-1 rounded-2xl border p-1.5 shadow-sm ${isDark ? "border-slate-800 bg-[#0d1c33]" : "border-slate-200/80 bg-slate-100/80"}`}>
      <button
        onClick={() => setSection("materials")}
        className={`inline-flex h-10 items-center gap-2 rounded-xl px-4 text-xs font-bold transition cursor-pointer ${
          section === "materials"
            ? "bg-slate-900 text-white shadow-sm dark:bg-white dark:text-slate-900"
            : "text-slate-500 hover:bg-white/70 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        }`}
      >
        <Warehouse className={`w-4 h-4 ${section === "materials" ? "text-cyan-400 dark:text-[#2563eb]" : ""}`} /> Materials — Issuance &amp; Usage
      </button>
      <button
        onClick={() => setSection("equipment")}
        className={`inline-flex h-10 items-center gap-2 rounded-xl px-4 text-xs font-bold transition cursor-pointer ${
          section === "equipment"
            ? "bg-slate-900 text-white shadow-sm dark:bg-white dark:text-slate-900"
            : "text-slate-500 hover:bg-white/70 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        }`}
      >
        <Truck className={`w-4 h-4 ${section === "equipment" ? "text-amber-400 dark:text-[#ff5c00]" : ""}`} /> Equipment — Dispatch &amp; Return
      </button>
    </div>
  );

  const subPill = (active, onClick, label) => (
    <button
      key={label}
      onClick={onClick}
      className={`px-3.5 py-1.5 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
        active
          ? "border-[#2563eb]/35 bg-[#2563eb]/10 text-[#2563eb] dark:border-blue-500/40 dark:bg-blue-500/15 dark:text-blue-300 shadow-xs"
          : isDark
            ? "bg-[#0d1c33] border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200"
            : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="space-y-5">
      <style>{`
        @keyframes miFadeUp { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes miPop { from { opacity: 0; transform: scale(.97) translateY(6px); } to { opacity: 1; transform: scale(1) translateY(0); } }
        .mi-fade-up { animation: miFadeUp .55s cubic-bezier(.22,1,.36,1) backwards; }
        .mi-pop { animation: miPop .35s cubic-bezier(.22,1,.36,1) backwards; }
      `}</style>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mi-fade-up">
        <div>
          <h1 className="text-2xl font-black tracking-tight">Material Issuance &amp; Usage</h1>
          <p className="text-xs font-medium text-slate-400 mt-1">
            Issue warehouse stock via SIVs, track project-level material consumption &amp; returns, and manage site equipment dispatch
          </p>
        </div>
      </div>

      {sectionTabs}

      {error && (
        <div className="rounded-2xl border border-rose-300 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs font-bold text-rose-700 dark:text-rose-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" /> {error}
        </div>
      )}

      {section === "materials" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {subPill(matView === "usage", () => setMatView("usage"), "Material Usage")}
            {subPill(matView === "sivs", () => setMatView("sivs"), "Issued Receipts")}
          </div>

          {renderFilterBar(false)}

          {matView === "queue" && (
            <>
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
                <KpiCard label="Ready to issue" value={matStats.ready} hint="requests" icon={Warehouse} tone="emerald" active={matQueueFilter === "ready"} onClick={() => setMatQueueFilter(matQueueFilter === "ready" ? "all" : "ready")} />
                <KpiCard label="Partially issued" value={matStats.partial} hint="open" icon={Layers} tone="teal" active={matQueueFilter === "partial"} onClick={() => setMatQueueFilter(matQueueFilter === "partial" ? "all" : "partial")} />
                <KpiCard label="Blocked — no stock" value={matStats.blocked} hint="order first" icon={ShieldAlert} tone="rose" danger active={matQueueFilter === "blocked"} onClick={() => setMatQueueFilter(matQueueFilter === "blocked" ? "all" : "blocked")} />
                <KpiCard label="Urgent & ready" value={matStats.urgentReady} hint="issue first" icon={AlertTriangle} tone="amber" danger />
                <KpiCard label="Issued today" value={matStats.issuedTodayLines} hint="SIV lines" icon={PackageMinus} tone="blue" onClick={() => setMatView("sivs")} />
                <KpiCard label="Low-stock alerts" value={matStats.lowStockCount} hint="materials" icon={AlertTriangle} tone="rose" danger onClick={() => setMatView("usage")} />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {["ready", "partial", "blocked", "completed", "all"].map((q) =>
                  subPill(matQueueFilter === q, () => setMatQueueFilter(q), q === "all" ? "All open" : humanize(q))
                )}
                <span className="text-[11px] font-bold text-slate-400 ml-1">{matStats.total} request(s) shown</span>
              </div>
            </>
          )}

          {matView === "sivs" && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <KpiCard label="Total SIVs" value={sivStats.totalVouchers} hint="vouchers" icon={Printer} tone="blue" />
              <KpiCard label="Issued today" value={sivStats.issuedTodayVouchers} hint="vouchers" icon={PackageMinus} tone="emerald" />
              <KpiCard label="Lines today" value={sivStats.issuedTodayLines} hint="items" icon={Layers} tone="teal" />
              <KpiCard label="Returns today" value={sivStats.returnedToday} hint="to store" icon={RotateCcw} tone="amber" />
            </div>
          )}

          {matView === "usage" && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <KpiCard label="Usage Records" value={usageStats.rows} hint="material × project" icon={Layers} tone="blue" />
                <KpiCard label="Materials in Use" value={usageStats.materialsInUse} hint="active materials" icon={Package} tone="emerald" />
                <KpiCard label="Active Projects" value={usageStats.activeProjects} hint="with material usage" icon={Building2} tone="teal" />
                <KpiCard label="Low-Stock Alerts" value={usageStats.lowStock} hint="at / below reorder" icon={AlertTriangle} tone="rose" danger />
              </div>
              {lowStockMaterials.length > 0 && (
                <div className="mi-fade-up rounded-2xl border border-amber-300 dark:border-amber-900 bg-amber-50/80 dark:bg-amber-950/30 px-4 py-3">
                  <p className="text-[11px] font-black text-amber-800 dark:text-amber-200 flex items-center gap-1.5"><AlertTriangle className="w-3.5 h-3.5" /> Reorder point reached — place replenishment orders before these block site issues:</p>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {lowStockMaterials.map((m) => (
                      <span key={m.id} className="px-2.5 py-1 rounded-full bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900 text-[10px] font-black text-amber-800 dark:text-amber-200">
                        {m.code} {m.name}: {formatQty(m.currentStock, m.unit)} / reorder {formatQty(m.reorderLevel, m.unit)}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {loading ? (
            <p className="text-xs font-bold text-slate-400 py-8 text-center">Loading issuance data…</p>
          ) : matView === "queue" ? (
            matRequests.length ? (
              <div className="space-y-3">
                {pagedMatRequests.map((request, index) => {
                  const totalApproved = (request.items || []).reduce((s, i) => s + (i.approvedQuantity ?? i.quantity ?? 0), 0);
                  const totalIssued = (request.items || []).reduce((s, i) => s + (i.issuedQuantity || 0), 0);
                  const pct = totalApproved > 0 ? Math.min(100, Math.round((totalIssued / totalApproved) * 100)) : 0;
                  const canReturn = (request.items || []).some((i) => (i.returnableQuantity || 0) > 0);
                  return (
                    <div key={request.id} style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }} className={`mi-fade-up rounded-3xl border border-l-4 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg ${request.hasIssuableLine ? "border-l-[#16a34a]" : "border-l-rose-500"} ${isDark ? "border-slate-800 bg-[#0d1c33]" : "border-slate-200/80 bg-white"}`}>
                      <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-black">{request.requestNumber}</p>
                            <Badge config={DISPATCH_STATE_CONFIG[request.dispatchState] || DISPATCH_STATE_CONFIG.READY} />
                            <Badge config={PRIORITY_CONFIG[request.urgency] || PRIORITY_CONFIG.NORMAL} />
                            {request.partiallyIssued && <span className="text-[10px] font-black text-teal-600 dark:text-teal-300">PARTIAL ISSUE OPEN</span>}
                          </div>
                          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                            <span className="inline-flex items-center gap-1"><Building2 className="w-3.5 h-3.5" /> {request.project?.projectName || "Project"}</span>
                            <span className="inline-flex items-center gap-1"><User className="w-3.5 h-3.5 text-[#2563eb]" /> SE: <strong className={isDark ? "text-slate-200" : "text-slate-700"}>{request.requestedBy?.fullName || request.project?.siteEngineer?.fullName || "Site Engineer"}</strong></span>
                            <span className="inline-flex items-center gap-1"><UserCheck className="w-3.5 h-3.5 text-[#16a34a]" /> PM: <strong className={isDark ? "text-slate-200" : "text-slate-700"}>{request.reviewedBy?.fullName || request.project?.projectManager?.fullName || "Project Manager"}</strong></span>
                            <span>Needed {formatDate(request.requiredDate)}</span>
                          </p>
                          <div className="mt-2 h-1.5 w-52 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                            <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${pct}%` }} />
                          </div>
                          <p className="text-[10px] font-bold text-slate-400 mt-1">{formatQty(totalIssued)} issued of {formatQty(totalApproved)} approved (mixed units)</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button onClick={() => setDetail({ kind: "material-request", data: request })} className={ghostBtn}><Eye className="w-3.5 h-3.5" /> View</button>
                          {request.hasIssuableLine && (
                            <button onClick={() => openModal("issue-material", request)} className={`${btn} bg-[#2563eb] text-white hover:bg-blue-500 cursor-pointer shadow-sm`} title="Pick from bin and issue under SIV + gate pass">
                              <PackageMinus className="w-3.5 h-3.5" /> Issue SIV
                            </button>
                          )}
                          {canReturn && (
                            <button onClick={() => openModal("return-material", request)} className={`${btn} bg-[#ff5c00] text-white hover:bg-orange-600 cursor-pointer shadow-sm`} title="Receive unused materials back into warehouse stock">
                              <RotateCcw className="w-3.5 h-3.5" /> Return to store
                            </button>
                          )}
                        </div>
                      </div>
                      <div className={`border-t px-4 py-2.5 space-y-1 ${isDark ? "border-slate-800" : "border-slate-100"}`}>
                        {(request.items || []).map((item) => (
                          <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            <span className="min-w-0">
                              <span className="font-black text-slate-700 dark:text-slate-200">{item.itemName}</span>
                              {" · "}approved {formatQty(item.approvedQuantity ?? item.quantity, item.unit)}
                              {" · "}issued {formatQty(item.issuedQuantity, item.unit)}
                              {item.returnedQuantity > 0 ? ` · returned ${formatQty(item.returnedQuantity, item.unit)}` : ""}
                              {" · "}remaining {formatQty(item.remainingQuantity, item.unit)}
                              {" · "}bin stock: {item.stock === null || item.stock === undefined ? "not in catalogue" : formatQty(item.stock, item.unit)}
                            </span>
                            <Badge config={COVERAGE_CONFIG[item.coverage] || COVERAGE_CONFIG.UNLINKED} />
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
                {matRequests.length > MI_PAGE_SIZE && (
                  <div className="px-2 py-2 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-400">
                      {(queuePage - 1) * MI_PAGE_SIZE + 1}–{Math.min(queuePage * MI_PAGE_SIZE, matRequests.length)} of {matRequests.length}
                    </span>
                    <div className="flex items-center gap-2">
                      <button type="button" disabled={queuePage <= 1} onClick={() => setQueuePage((p) => Math.max(1, p - 1))} className="flex items-center gap-1 px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer disabled:opacity-40">
                        <ChevronLeft className="w-4 h-4" /> Previous
                      </button>
                      <button type="button" disabled={queuePage >= queueTotalPages} onClick={() => setQueuePage((p) => Math.min(queueTotalPages, p + 1))} className="flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-[#2563eb] text-white text-xs font-bold cursor-pointer disabled:opacity-40">
                        Next <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className={`${cardClass} px-4 py-10 text-center`}>
                <PackageMinus className="w-8 h-8 mx-auto text-slate-300" />
                <p className="text-xs font-black mt-2">Nothing to issue here</p>
                <p className="text-[11px] font-semibold text-slate-400 mt-1">PM-approved requests with in-stock catalogue lines appear in “Ready”. Blocked requests need a supplier order first (Purchase Orders), then GRN into stock.</p>
              </div>
            )
          ) : matView === "sivs" ? (
            sivVouchers.length ? (
              <div className="space-y-3">
                {pagedSivs.map((voucher, index) => (
                  <div key={voucher.sivNumber} style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }} className={`mi-fade-up rounded-3xl border border-l-4 border-l-[#2563eb] shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg ${isDark ? "border-slate-800 bg-[#0d1c33]" : "border-slate-200/80 bg-white"}`}>
                    <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-black tabular-nums">{voucher.sivNumber}</p>
                          <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">GATE PASS {voucher.gatePassRef || "—"}</span>
                        </div>
                        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span className="inline-flex items-center gap-1"><Building2 className="w-3.5 h-3.5" /> {voucher.project?.projectName || "Project"}</span>
                          <span>Request {voucher.materialRequest?.requestNumber || "—"}</span>
                          <span className="inline-flex items-center gap-1"><User className="w-3.5 h-3.5 text-[#2563eb]" /> SE: <strong className={isDark ? "text-slate-200" : "text-slate-700"}>{voucher.materialRequest?.requestedBy?.fullName || voucher.project?.siteEngineer?.fullName || voucher.recipientName || "—"}</strong></span>
                          <span className="inline-flex items-center gap-1"><UserCheck className="w-3.5 h-3.5 text-[#16a34a]" /> PM: <strong className={isDark ? "text-slate-200" : "text-slate-700"}>{voucher.materialRequest?.reviewedBy?.fullName || voucher.project?.projectManager?.fullName || "—"}</strong></span>
                          <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {formatDateTime(voucher.createdAt)}</span>
                        </p>
                        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1">
                          {(voucher.items || []).map((i) => `${formatQty(i.quantity, i.unit)} ${i.materialName}`).join(", ")}
                          {voucher.binLocation ? ` · Bin ${voucher.binLocation}` : ""}
                          {voucher.costCode ? ` · Cost ${voucher.costCode}` : ""}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button onClick={() => setDetail({ kind: "siv", data: voucher })} className={ghostBtn}><Eye className="w-3.5 h-3.5" /> Pass</button>
                        <button onClick={() => printGatePass(voucher)} className={ghostBtn}><Printer className="w-3.5 h-3.5" /> Print</button>
                        {voucher.materialRequest?.id && (
                          <button onClick={() => openReturnFromSiv(voucher)} className={`${btn} bg-amber-600 text-white hover:bg-amber-700`} title="Receive unused materials from this request back to store">
                            <RotateCcw className="w-3.5 h-3.5" /> Return
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
                {sivVouchers.length > MI_PAGE_SIZE && (
                  <div className="px-2 py-2 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-400">
                      {(sivPage - 1) * MI_PAGE_SIZE + 1}–{Math.min(sivPage * MI_PAGE_SIZE, sivVouchers.length)} of {sivVouchers.length}
                    </span>
                    <div className="flex items-center gap-2">
                      <button type="button" disabled={sivPage <= 1} onClick={() => setSivPage((p) => Math.max(1, p - 1))} className="flex items-center gap-1 px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer disabled:opacity-40">
                        <ChevronLeft className="w-4 h-4" /> Previous
                      </button>
                      <button type="button" disabled={sivPage >= sivTotalPages} onClick={() => setSivPage((p) => Math.min(sivTotalPages, p + 1))} className="flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-[#2563eb] text-white text-xs font-bold cursor-pointer disabled:opacity-40">
                        Next <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className={`${cardClass} px-4 py-10 text-center`}>
                <Printer className="w-8 h-8 mx-auto text-slate-300" />
                <p className="text-xs font-black mt-2">No Store Issue Vouchers yet</p>
                <p className="text-[11px] font-semibold text-slate-400 mt-1">Every warehouse issue creates an SIV with gate pass, recipient and bin stock deduction.</p>
              </div>
            )
          ) : usageRows.length ? (
            <div className={`rounded-3xl border shadow-sm overflow-hidden ${isDark ? "border-slate-800 bg-[#0d1c33]" : "border-slate-200/80 bg-white"}`}>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
                <div>
                  <h2 className="text-sm font-black tracking-tight">Project Material Usage &amp; Stock Reconciliation</h2>
                  <p className="mt-0.5 text-[11px] font-medium text-slate-400">
                    Tracks warehouse SIV issues, Site Engineer consumption &amp; waste, store returns, and live warehouse stock per project.
                  </p>
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                  {usageRows.length} record(s)
                </span>
              </div>

              <div className="p-4 space-y-3">
                {pagedUsage.map((row, index) => {
                  const totalOut = Math.max(row.issued, row.used + row.wasted, 1);
                  const usedPct = Math.min(100, Math.round((row.used / totalOut) * 100));
                  const stockRatio =
                    row.warehouseStock !== null && row.reorderLevel > 0
                      ? Math.min(100, Math.round((row.warehouseStock / (row.reorderLevel * 2)) * 100))
                      : 100;
                  return (
                    <div
                      key={`${row.materialId}-${row.projectId || "none"}`}
                      style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}
                      className={`mi-fade-up rounded-3xl border border-l-4 p-4 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg ${
                        row.outOfStock
                          ? "border-l-rose-500"
                          : row.lowStock
                          ? "border-l-[#ff5c00]"
                          : "border-l-[#16a34a]"
                      } ${isDark ? "border-slate-800 bg-slate-950/50" : "border-slate-200/90 bg-slate-50/70"}`}
                    >
                      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#2563eb]/15 text-[#2563eb]">
                              <Package className="h-4 w-4" />
                            </span>
                            <p className="text-sm font-black tracking-tight text-slate-900 dark:text-white">{row.materialName}</p>
                            {row.materialCode && (
                              <span className="rounded-lg bg-slate-200/80 dark:bg-slate-800 px-2 py-0.5 font-mono text-[10px] font-black text-slate-600 dark:text-slate-300">
                                {row.materialCode}
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-900 px-2.5 py-0.5 text-[10px] font-black text-[#2563eb] dark:text-blue-300">
                              <Building2 className="h-3 w-3" /> {row.projectName}{row.projectCode ? ` (${row.projectCode})` : ""}
                            </span>
                            {row.outOfStock ? (
                              <span className="rounded-full bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 px-2.5 py-0.5 text-[10px] font-black">
                                OUT OF STOCK
                              </span>
                            ) : row.lowStock ? (
                              <span className="rounded-full bg-orange-100 text-[#ff5c00] dark:bg-orange-950/60 dark:text-orange-300 px-2.5 py-0.5 text-[10px] font-black">
                                LOW STOCK
                              </span>
                            ) : null}
                          </div>

                          <div className="mt-3 grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                            <div className={`rounded-2xl border px-3 py-2 ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-200/80 bg-white"}`}>
                              <span className="text-[10px] font-bold uppercase text-slate-400 block">Issued (SIV)</span>
                              <span className="text-xs font-black tabular-nums text-[#2563eb]">{formatQty(row.issued, row.unit)}</span>
                            </div>
                            <div className={`rounded-2xl border px-3 py-2 ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-200/80 bg-white"}`}>
                              <span className="text-[10px] font-bold uppercase text-slate-400 block">Used on Site</span>
                              <span className="text-xs font-black tabular-nums text-slate-900 dark:text-white">{formatQty(row.used, row.unit)}</span>
                            </div>
                            <div className={`rounded-2xl border px-3 py-2 ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-200/80 bg-white"}`}>
                              <span className="text-[10px] font-bold uppercase text-slate-400 block">Wasted</span>
                              <span className={`text-xs font-black tabular-nums ${row.wasted > 0 ? "text-rose-500" : "text-slate-500"}`}>{formatQty(row.wasted, row.unit)}</span>
                            </div>
                            <div className={`rounded-2xl border px-3 py-2 ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-200/80 bg-white"}`}>
                              <span className="text-[10px] font-bold uppercase text-slate-400 block">Returned</span>
                              <span className="text-xs font-black tabular-nums text-slate-600 dark:text-slate-300">{formatQty(row.returnedToStore, row.unit)}</span>
                            </div>
                            <div className={`rounded-2xl border px-3 py-2 ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-200/80 bg-white"}`}>
                              <span className="text-[10px] font-bold uppercase text-slate-400 block">Still at Site</span>
                              <span className="text-xs font-black tabular-nums text-[#16a34a]">{formatQty(row.atSite, row.unit)}</span>
                            </div>
                          </div>
                          {Number(row.unitPrice || 0) > 0 && (
                            <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                              <span>Unit Price: <strong className="font-mono text-slate-800 dark:text-slate-200">ETB {Number(row.unitPrice).toLocaleString()}</strong></span>
                              <span>Issued Value: <strong className="font-mono text-emerald-600 dark:text-emerald-400">ETB {Number(row.issuedValueETB || 0).toLocaleString()}</strong></span>
                              <span>Used Value: <strong className="font-mono text-blue-600 dark:text-cyan-400">ETB {Number(row.usedValueETB || 0).toLocaleString()}</strong></span>
                            </div>
                          )}
                        </div>

                        <div className="w-full shrink-0 lg:w-56 lg:border-l lg:border-slate-200/70 lg:pl-4 dark:lg:border-slate-800 space-y-2.5">
                          <div>
                            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
                              <span className="inline-flex items-center gap-1"><TrendingUp className="h-3 w-3" /> Site Utilization</span>
                              <span>{usedPct}%</span>
                            </div>
                            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                              <div className="h-full rounded-full bg-[#2563eb] transition-all duration-500" style={{ width: `${usedPct}%` }} />
                            </div>
                          </div>
                          <div>
                            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
                              <span>Warehouse Stock</span>
                              <span className={row.lowStock ? "text-[#ff5c00]" : "text-[#16a34a]"}>
                                {row.warehouseStock === null ? "—" : formatQty(row.warehouseStock, row.unit)}
                              </span>
                            </div>
                            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                              <div className={`h-full rounded-full transition-all duration-500 ${row.lowStock ? "bg-[#ff5c00]" : "bg-[#16a34a]"}`} style={{ width: `${stockRatio}%` }} />
                            </div>
                            <p className="mt-1 text-[10px] font-semibold text-slate-400">Reorder level: {formatQty(row.reorderLevel, row.unit)}</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {usageRows.length > MI_PAGE_SIZE && (
                <div className="px-6 py-3.5 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-400">
                    {(usagePage - 1) * MI_PAGE_SIZE + 1}–{Math.min(usagePage * MI_PAGE_SIZE, usageRows.length)} of {usageRows.length}
                  </span>
                  <div className="flex items-center gap-2">
                    <button type="button" disabled={usagePage <= 1} onClick={() => setUsagePage((p) => Math.max(1, p - 1))} className="flex items-center gap-1 px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer disabled:opacity-40">
                      <ChevronLeft className="w-4 h-4" /> Previous
                    </button>
                    <button type="button" disabled={usagePage >= usageTotalPages} onClick={() => setUsagePage((p) => Math.min(usageTotalPages, p + 1))} className="flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-[#2563eb] text-white text-xs font-bold cursor-pointer disabled:opacity-40">
                      Next <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className={`${cardClass} px-4 py-10 text-center`}>
              <Warehouse className="w-8 h-8 mx-auto text-slate-300" />
              <p className="text-xs font-black mt-2">No store usage recorded yet</p>
              <p className="text-[11px] font-semibold text-slate-400 mt-1">Issued quantities appear here per project and reconcile against Site Engineer consumption.</p>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {subPill(eqView === "active", () => setEqView("active"), "Active on Site")}
            {subPill(eqView === "history", () => setEqView("history"), "Return History")}
          </div>

          {renderFilterBar(true)}

          {eqView === "queue" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <KpiCard label="Awaiting Dispatch" value={eqQueueStats.awaiting} hint="approved requests" icon={Clock} tone="blue" onClick={() => setEqSearchInput("")} />
              <KpiCard label="Urgent Awaiting" value={eqQueueStats.urgentAwaiting} hint="dispatch first" icon={AlertTriangle} tone="rose" danger />
              <KpiCard label="Fulfilled / Partial" value={eqQueueStats.allocated} hint="units dispatched" icon={Truck} tone="emerald" onClick={() => setEqView("active")} />
              <KpiCard label="Rented on Site" value={eqQueueStats.rentedOnSite} hint="rental clock active" icon={Building2} tone="amber" onClick={() => setEqView("active")} />
            </div>
          )}

          {eqView === "active" && (
            <>
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
                <KpiCard label="Active Rented" value={activeStats.activeRented} hint="off-hire to stop" icon={Truck} tone="amber" active={eqOwnership === "RENTED"} onClick={() => setEqOwnership(eqOwnership === "RENTED" ? "ALL" : "RENTED")} />
                <KpiCard label="Company-Owned" value={activeStats.activeCompany} hint="yard fleet out" icon={Building2} tone="blue" active={eqOwnership === "COMPANY_OWNED"} onClick={() => setEqOwnership(eqOwnership === "COMPANY_OWNED" ? "ALL" : "COMPANY_OWNED")} />
                <KpiCard label="Awaiting EDIN" value={activeStats.awaitingEdin} hint="gate check due" icon={Clock} tone="rose" danger active={eqActiveQueue === "awaiting-receipt"} onClick={() => { setEqActiveQueue(eqActiveQueue === "awaiting-receipt" ? "all" : "awaiting-receipt"); }} />
                <KpiCard label="Rental Ending ≤7d" value={activeStats.expiringSoon} hint="extend or off-hire" icon={AlertTriangle} tone="amber" danger active={eqActiveQueue === "expiring"} onClick={() => setEqActiveQueue(eqActiveQueue === "expiring" ? "all" : "expiring")} />
                <KpiCard label="Dispatched Today" value={activeStats.dispatchesToday} hint="new deployments" icon={CheckCircle2} tone="emerald" />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {subPill(eqOwnership === "ALL", () => setEqOwnership("ALL"), "All Ownership")}
                {subPill(eqOwnership === "COMPANY_OWNED", () => setEqOwnership("COMPANY_OWNED"), "Company-Owned")}
                {subPill(eqOwnership === "RENTED", () => setEqOwnership("RENTED"), "Rented")}
                <span className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-1" />
                {subPill(eqActiveQueue === "all", () => setEqActiveQueue("all"), "All deployed")}
                {subPill(eqActiveQueue === "awaiting-receipt", () => setEqActiveQueue("awaiting-receipt"), "Awaiting EDIN")}
                {subPill(eqActiveQueue === "received", () => setEqActiveQueue("received"), "EDIN received")}
                {subPill(eqActiveQueue === "expiring", () => setEqActiveQueue("expiring"), "Rental ending ≤7d")}
              </div>
            </>
          )}

          {eqView === "history" && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <KpiCard label="Returned Units" value={eqHistoryStats.returnedCount} hint="receive-backs & off-hires" icon={RotateCcw} tone="emerald" />
              <KpiCard label="Active Allocations" value={eqHistoryStats.activeCount} hint="still on site" icon={Truck} tone="blue" onClick={() => setEqView("active")} />
              <KpiCard label="Records Shown" value={eqHistoryStats.total} hint="returns history" icon={Layers} tone="teal" />
            </div>
          )}

          {loading ? (
            <p className="text-xs font-bold text-slate-400 py-8 text-center">Loading equipment issuance…</p>
          ) : eqView === "queue" ? (
            eqRequests.length ? (
              <div className="space-y-3">
                {eqRequests.map((request, index) => {
                  const remaining = Math.max(0, (request.quantity || 1) - (request.allocatedCount || 0));
                  return (
                    <div key={request.id} style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }} className={`mi-fade-up rounded-3xl border border-l-4 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg ${["RENTED", "RENTAL"].includes(request.ownershipPreference) ? "border-l-[#ff5c00]" : "border-l-[#2563eb]"} ${isDark ? "border-slate-800 bg-[#0d1c33]" : "border-slate-200/80 bg-white"}`}>
                      <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-black">{request.requestNumber}</p>
                            <Badge config={PRIORITY_CONFIG[request.priority] || PRIORITY_CONFIG.NORMAL} />
                            <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${request.status === "PARTIALLY_ALLOCATED" ? "bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300" : "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-cyan-300"}`}>
                              {humanize(request.status)}
                            </span>
                            <Badge config={OWNERSHIP_CONFIG[request.ownershipPreference] || { label: `Pref: ${humanize(request.ownershipPreference)}`, classes: "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300" }} />
                          </div>
                          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                            <span className="font-black text-slate-700 dark:text-slate-200">{request.equipmentName}</span>
                            <span>{humanize(request.equipmentType)}</span>
                            <span className="inline-flex items-center gap-1"><Building2 className="w-3.5 h-3.5" /> {request.project?.projectName || "Project"}</span>
                            <span className="inline-flex items-center gap-1"><User className="w-3.5 h-3.5 text-[#2563eb]" /> SE: <strong className={isDark ? "text-slate-200" : "text-slate-700"}>{request.requestedBy?.fullName || request.project?.siteEngineer?.fullName || "Site Engineer"}</strong></span>
                            <span className="inline-flex items-center gap-1"><UserCheck className="w-3.5 h-3.5 text-[#16a34a]" /> PM: <strong className={isDark ? "text-slate-200" : "text-slate-700"}>{request.reviewedBy?.fullName || request.project?.projectManager?.fullName || "Project Manager"}</strong></span>
                            <span>Needed {formatDate(request.startDate)} → {formatDate(request.endDate)}</span>
                            {request.location && <span>{request.location}</span>}
                          </p>
                          <div className="mt-2 h-1.5 w-52 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                            <div className="h-full bg-blue-500 rounded-full" style={{ width: `${Math.min(100, ((request.allocatedCount || 0) / Math.max(1, request.quantity || 1)) * 100)}%` }} />
                          </div>
                          <p className="text-[10px] font-bold text-slate-400 mt-1">
                            {request.allocatedCount || 0} of {request.quantity} unit(s) dispatched · {remaining} remaining
                            {request.availability ? ` · yard matches: ${request.availability.companyOwned} company / ${request.availability.rented} rented` : ""}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button onClick={() => setDetail({ kind: "equipment-request", data: request })} className={ghostBtn}><Eye className="w-3.5 h-3.5" /> View</button>
                          <button onClick={() => openDispatch(request)} className={`${btn} bg-blue-600 text-white hover:bg-blue-700`} title="Dispatch a company-owned or rented unit to this project">
                            <Truck className="w-3.5 h-3.5" /> Dispatch unit
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className={`${cardClass} px-4 py-10 text-center`}>
                <Truck className="w-8 h-8 mx-auto text-slate-300" />
                <p className="text-xs font-black mt-2">No equipment awaiting dispatch</p>
                <p className="text-[11px] font-semibold text-slate-400 mt-1">PM-approved equipment requests from Site Engineers appear here until fulfilled. New requests flow: SE page → PM equipment review.</p>
              </div>
            )
          ) : eqView === "active" ? (
            activeUnits.length ? (
              <div className="space-y-3">
                {activeUnits.map((unit) => (
                  <div key={unit.id} className={cardClass}>
                    <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-black">{unit.name}</p>
                          <span className="text-[11px] font-bold text-slate-400 tabular-nums">{unit.code}</span>
                          <Badge config={OWNERSHIP_CONFIG[unit.ownership]} />
                          <Badge config={EQUIPMENT_STATUS_CONFIG[unit.status] || EQUIPMENT_STATUS_CONFIG.ON_SITE} />
                          <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${unit.receiptStatus === "RECEIVED" ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300" : "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"}`}>
                            {unit.receiptStatus === "RECEIVED" ? "EDIN received" : "Awaiting EDIN"}
                          </span>
                        </div>
                        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span className="inline-flex items-center gap-1"><Building2 className="w-3.5 h-3.5" /> {unit.project?.projectName || unit.projectName || "Project"}</span>
                          <span>On site {unit.daysOnSite}d (since {formatDate(unit.arrivalDate || unit.rentalStartDate)})</span>
                          {unit.operatorName && <span>Operator: {unit.operatorName}</span>}
                          {unit.currentHourMeter !== null && unit.currentHourMeter !== undefined && <span>Meter: {Number(unit.currentHourMeter).toLocaleString()}h</span>}
                        </p>
                        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1">
                          {unit.allocation?.dispatchRef ? `Dispatch ${unit.allocation.dispatchRef} · gate pass ${unit.allocation.gatePassRef || "—"} · received by ${unit.allocation.recipientName || "—"}` : "Dispatched before dispatch ledger — receive-back still available"}
                          {unit.equipmentRequest ? ` · Request ${unit.equipmentRequest.requestNumber}` : ""}
                          {unit.purchaseOrder ? ` · ${unit.purchaseOrder.orderNumber}` : ""}
                        </p>
                        <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mt-1">
                          {unit.ownership === "RENTED" ? (
                            <>Rental {formatMoney(unit.rentalRateDailyETB)}/day{unit.supplierName ? ` · ${unit.supplierName}` : ""}{unit.rentalEndDate ? ` · ends ${formatDate(unit.rentalEndDate)} (${unit.rentalDaysLeft ?? 0}d left)` : ""}{unit.rentalDaysLeft !== null && unit.rentalDaysLeft <= 7 ? <span className="text-rose-500"> · ending soon</span> : null}</>
                          ) : (
                            <>Internal cost {formatMoney(unit.internalCostPerDayETB)}/day · company yard fleet</>
                          )}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button onClick={() => setDetail({ kind: "unit", data: unit })} className={ghostBtn}><Eye className="w-3.5 h-3.5" /> View</button>
                        <button onClick={() => openModal("receive-back", unit)} className={`${btn} bg-amber-600 text-white hover:bg-amber-700`} title={unit.ownership === "RENTED" ? "Off-hire this rented unit and stop the rental clock" : "Receive this company unit back to the yard"}>
                          <RotateCcw className="w-3.5 h-3.5" /> {unit.ownership === "RENTED" ? "Off-hire / receive back" : "Receive back to yard"}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className={`${cardClass} px-4 py-10 text-center`}>
                <Truck className="w-8 h-8 mx-auto text-slate-300" />
                <p className="text-xs font-black mt-2">No units deployed</p>
                <p className="text-[11px] font-semibold text-slate-400 mt-1">Dispatched rented and company-owned units appear here until received back.</p>
              </div>
            )
          ) : eqHistoryRows.length ? (
            <div className="space-y-3">
              {eqHistoryRows.map((row) => (
                <div key={row.id} className={cardClass}>
                  <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-black">{row.equipment?.name || "Equipment"}</p>
                        <span className="text-[11px] font-bold text-slate-400 tabular-nums">{row.equipment?.code}</span>
                        <Badge config={OWNERSHIP_CONFIG[row.equipment?.ownership]} />
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300">RETURNED</span>
                      </div>
                      <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="inline-flex items-center gap-1"><Building2 className="w-3.5 h-3.5" /> {row.project?.projectName || "Project"}</span>
                        <span>Deployed {formatDate(row.startDate)} → returned {formatDate(row.returnedAt)} ({row.durationDays}d)</span>
                        {row.dispatchRef && <span>Dispatch {row.dispatchRef}</span>}
                        {row.finalHourMeter !== null && row.finalHourMeter !== undefined && <span>Final meter: {Number(row.finalHourMeter).toLocaleString()}h</span>}
                      </p>
                      {row.returnCondition && <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1">Return condition: {row.returnCondition}{row.returnNotes ? ` — ${row.returnNotes}` : ""}</p>}
                      {row.isRented && row.equipment?.supplierName && <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mt-1">Supplier: {row.equipment.supplierName} · {formatMoney(row.equipment.rentalRateDailyETB)}/day</p>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className={`${cardClass} px-4 py-10 text-center`}>
              <RotateCcw className="w-8 h-8 mx-auto text-slate-300" />
              <p className="text-xs font-black mt-2">No returned units yet</p>
              <p className="text-[11px] font-semibold text-slate-400 mt-1">Receive-backs and off-hires land here with condition and final hour meter.</p>
            </div>
          )}
        </div>
      )}

      {/* ------------------------------------------------------------- details */}
      {detail?.kind === "material-request" && (
        <ModalShell isDark={isDark} title={`Material request ${detail.data.requestNumber}`} subtitle={`${detail.data.project?.projectName || ""} · requested by ${detail.data.requestedBy?.fullName || ""}`} onClose={() => setDetail(null)} wide>
          <div className="mt-4 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge config={DISPATCH_STATE_CONFIG[detail.data.dispatchState] || DISPATCH_STATE_CONFIG.READY} />
              <Badge config={PRIORITY_CONFIG[detail.data.urgency] || PRIORITY_CONFIG.NORMAL} />
              <span className="text-[11px] font-bold text-slate-400">{humanize(detail.data.status)} · procurement: {humanize(detail.data.procurementStatus || "NOT_ORDERED")}</span>
            </div>
            <div className="space-y-1.5">
              {(detail.data.items || []).map((item) => (
                <div key={item.id} className={`rounded-xl border px-3 py-2 flex flex-wrap items-center justify-between gap-2 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                  <p className="text-[11px] font-black">{item.itemName}<span className="text-slate-400 font-bold"> · approved {formatQty(item.approvedQuantity ?? item.quantity, item.unit)} · issued {formatQty(item.issuedQuantity, item.unit)} · returned {formatQty(item.returnedQuantity, item.unit)} · remaining {formatQty(item.remainingQuantity, item.unit)} · bin {item.stock === null || item.stock === undefined ? "—" : formatQty(item.stock, item.unit)}</span></p>
                  <Badge config={COVERAGE_CONFIG[item.coverage] || COVERAGE_CONFIG.UNLINKED} />
                </div>
              ))}
            </div>
            <div>
              <p className="text-[10px] font-black uppercase tracking-wide text-slate-400 mb-2">Issuance timeline</p>
              <Timeline history={detail.data.approvalHistory} isDark={isDark} />
            </div>
            <div className="flex flex-wrap justify-end gap-2 pt-1">
              {(detail.data.items || []).some((i) => (i.returnableQuantity || 0) > 0) && (
                <button onClick={() => { const req = detail.data; setDetail(null); openModal("return-material", req); }} className={`${btn} bg-amber-600 text-white hover:bg-amber-700`}><RotateCcw className="w-3.5 h-3.5" /> Return unused to store</button>
              )}
              {detail.data.hasIssuableLine && (
                <button onClick={() => { const req = detail.data; setDetail(null); openModal("issue-material", req); }} className={`${btn} bg-emerald-600 text-white hover:bg-emerald-700`}><PackageMinus className="w-3.5 h-3.5" /> Issue SIV</button>
              )}
              <button onClick={() => setDetail(null)} className={ghostBtn}>Close</button>
            </div>
          </div>
        </ModalShell>
      )}

      {detail?.kind === "siv" && (
        <ModalShell isDark={isDark} title={`Store Issue Voucher ${detail.data.sivNumber}`} subtitle="Gate pass copy — keep with vehicle movement records." onClose={() => setDetail(null)} wide>
          <GatePassView
            pass={{
              ...detail.data,
              projectName: detail.data.project?.projectName,
              projectCode: detail.data.project?.projectCode,
              materialRequestNumber: detail.data.materialRequest?.requestNumber,
              issuedByName: detail.data.issuedBy?.fullName,
            }}
          />
          <div className="flex flex-wrap justify-end gap-2 pt-3">
            <button onClick={() => printGatePass(detail.data)} className={ghostBtn}><Printer className="w-3.5 h-3.5" /> Print gate pass</button>
            {detail.data.materialRequest?.id && (
              <button onClick={() => openReturnFromSiv(detail.data)} className={`${btn} bg-amber-600 text-white hover:bg-amber-700`}><RotateCcw className="w-3.5 h-3.5" /> Return unused</button>
            )}
            <button onClick={() => setDetail(null)} className={ghostBtn}>Close</button>
          </div>
        </ModalShell>
      )}

      {detail?.kind === "equipment-request" && (
        <ModalShell isDark={isDark} title={`Equipment request ${detail.data.requestNumber}`} subtitle={`${detail.data.project?.projectName || ""} · ${detail.data.equipmentName} × ${detail.data.quantity}`} onClose={() => setDetail(null)} wide>
          <div className="mt-4 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge config={PRIORITY_CONFIG[detail.data.priority] || PRIORITY_CONFIG.NORMAL} />
              <span className={`text-[10px] font-black px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-cyan-300`}>{humanize(detail.data.status)}</span>
              <span className="text-[11px] font-bold text-slate-400">Dispatched {detail.data.allocatedCount || 0} of {detail.data.quantity} · needed {formatDate(detail.data.startDate)} → {formatDate(detail.data.endDate)}</span>
            </div>
            {detail.data.allocatedEquipment && (
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Latest unit: <b className="text-slate-800 dark:text-slate-100">{detail.data.allocatedEquipment.code} — {detail.data.allocatedEquipment.name}</b> ({humanize(detail.data.allocatedEquipment.ownership)})
              </p>
            )}
            <div>
              <p className="text-[10px] font-black uppercase tracking-wide text-slate-400 mb-2">Dispatch &amp; return timeline</p>
              <Timeline history={detail.data.approvalHistory} isDark={isDark} />
            </div>
            <div className="flex flex-wrap justify-end gap-2 pt-1">
              {(detail.data.allocatedCount || 0) < (detail.data.quantity || 1) && (
                <button onClick={() => { const req = detail.data; setDetail(null); openDispatch(req); }} className={`${btn} bg-blue-600 text-white hover:bg-blue-700`}><Truck className="w-3.5 h-3.5" /> Dispatch unit</button>
              )}
              <button onClick={() => setDetail(null)} className={ghostBtn}>Close</button>
            </div>
          </div>
        </ModalShell>
      )}

      {detail?.kind === "unit" && (
        <ModalShell isDark={isDark} title={`${detail.data.name} (${detail.data.code})`} subtitle={`${detail.data.project?.projectName || detail.data.projectName || ""} · deployed unit`} onClose={() => setDetail(null)} saving={saving} wide>
          <div className="mt-4 space-y-3 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <div className="flex flex-wrap items-center gap-2">
              <Badge config={OWNERSHIP_CONFIG[detail.data.ownership]} />
              <Badge config={EQUIPMENT_STATUS_CONFIG[detail.data.status] || EQUIPMENT_STATUS_CONFIG.ON_SITE} />
              <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${detail.data.receiptStatus === "RECEIVED" ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300" : "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"}`}>
                {detail.data.receiptStatus === "RECEIVED" ? `EDIN received (${detail.data.initialCondition || ""})` : "Awaiting EDIN gate check"}
              </span>
            </div>
            <p>Category: {humanize(detail.data.category)} · Condition: {humanize(detail.data.condition)}{detail.data.model ? ` · Model: ${detail.data.model}` : ""}{detail.data.serialOrPlate ? ` · Serial/plate: ${detail.data.serialOrPlate}` : ""}</p>
            <p>On site: {detail.data.daysOnSite} day(s) since {formatDate(detail.data.arrivalDate || detail.data.rentalStartDate)}{detail.data.operatorName ? ` · Operator: ${detail.data.operatorName}` : ""}{detail.data.currentHourMeter !== null && detail.data.currentHourMeter !== undefined ? ` · Meter: ${Number(detail.data.currentHourMeter).toLocaleString()}h` : ""}</p>
            {detail.data.allocation && <p>Dispatch: {detail.data.allocation.dispatchRef || "—"} · Gate pass: {detail.data.allocation.gatePassRef || "—"} · Received by: {detail.data.allocation.recipientName || "—"} · {formatDate(detail.data.allocation.startDate)} → {formatDate(detail.data.allocation.endDate)}</p>}
            {detail.data.equipmentRequest && <p>Linked request: {detail.data.equipmentRequest.requestNumber} ({humanize(detail.data.equipmentRequest.status)})</p>}
            {detail.data.purchaseOrder && <p>Linked order: {detail.data.purchaseOrder.orderNumber} · {humanize(detail.data.purchaseOrder.kind)} · {humanize(detail.data.purchaseOrder.status)} · {formatMoney(detail.data.purchaseOrder.totalETB)}</p>}
            {detail.data.ownership === "RENTED" ? (
              <p>Rental: {formatMoney(detail.data.rentalRateDailyETB)}/day{detail.data.supplierName ? ` · supplier ${detail.data.supplierName}` : ""}{detail.data.rentalStartDate ? ` · ${formatDate(detail.data.rentalStartDate)} → ${formatDate(detail.data.rentalEndDate)}` : ""} · Accrued ≈ {formatMoney(Number(detail.data.rentalRateDailyETB || 0) * Math.max(1, detail.data.daysOnSite || 0))}</p>
            ) : (
              <p>Company-owned yard fleet · internal cost {formatMoney(detail.data.internalCostPerDayETB)}/day · accrued ≈ {formatMoney(Number(detail.data.internalCostPerDayETB || 0) * Math.max(1, detail.data.daysOnSite || 0))}</p>
            )}
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button onClick={() => openModal("receive-back", detail.data)} className={`${btn} bg-amber-600 text-white hover:bg-amber-700`}><RotateCcw className="w-3.5 h-3.5" /> {detail.data.ownership === "RENTED" ? "Off-hire / receive back" : "Receive back to yard"}</button>
              <button onClick={() => setDetail(null)} className={ghostBtn}>Close</button>
            </div>
          </div>
        </ModalShell>
      )}

      {/* --------------------------------------------------------------- modals */}
      {modal?.kind === "issue-material" && (
        <IssueMaterialModal
          isDark={isDark}
          request={modal.item}
          saving={saving}
          error={modalError}
          onClose={closeModal}
          onClearError={() => setModalError("")}
          onSubmit={(form) => submitIssue(modal.item, form)}
        />
      )}

      {modal?.kind === "return-material" && (
        <ReturnMaterialModal
          isDark={isDark}
          request={modal.item}
          saving={saving}
          error={modalError}
          onClose={closeModal}
          onClearError={() => setModalError("")}
          onSubmit={(form) => submitReturn(modal.item, form)}
        />
      )}

      {modal?.kind === "gate-pass" && (
        <ModalShell isDark={isDark} title="Gate pass issued" subtitle="Stock deducted — print or show this voucher at the warehouse gate." onClose={closeModal} saving={saving} wide>
          <GatePassView pass={modal.item} />
          <div className="flex flex-wrap justify-end gap-2 pt-3">
            <button onClick={() => printGatePass(modal.item)} className={ghostBtn}><Printer className="w-3.5 h-3.5" /> Print gate pass</button>
            <button onClick={() => setModal(null)} className={`${btn} bg-emerald-600 text-white hover:bg-emerald-700`}><CheckCircle2 className="w-3.5 h-3.5" /> Done</button>
          </div>
        </ModalShell>
      )}

      {modal?.kind === "dispatch-equipment" && (
        <DispatchEquipmentModal
          isDark={isDark}
          request={modal.item}
          companyUnits={(availableUnits || []).filter((u) => u.ownership === "COMPANY_OWNED")}
          rentedUnits={(availableUnits || []).filter((u) => u.ownership === "RENTED")}
          saving={saving}
          error={modalError}
          onClose={closeModal}
          onClearError={() => setModalError("")}
          onSubmit={(payload) => submitDispatch(modal.item, payload)}
        />
      )}

      {modal?.kind === "receive-back" && (
        <ReceiveBackModal
          isDark={isDark}
          unit={modal.item}
          saving={saving}
          error={modalError}
          onClose={closeModal}
          onClearError={() => setModalError("")}
          onSubmit={(form) => submitReceiveBack(modal.item, form)}
        />
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 z-[80]">
          <div className={`px-4 py-3 rounded-xl shadow-lg text-xs font-bold text-white max-w-sm ${toast.tone === "error" ? "bg-rose-600" : "bg-emerald-600"}`}>{toast.message}</div>
        </div>
      )}
    </div>
  );
}

function IssueMaterialModal({ isDark, request, saving, error, onClose, onClearError, onSubmit }) {
  const [quantities, setQuantities] = useState(() => {
    const initial = {};
    (request.items || []).forEach((item) => {
      if (item.issuableQuantity > 0) initial[item.id] = String(item.issuableQuantity);
    });
    return initial;
  });
  const [recipientName, setRecipientName] = useState(request.requestedBy?.fullName || "");
  const [binLocation, setBinLocation] = useState("");
  const [gatePassRef, setGatePassRef] = useState("");
  const [costCode, setCostCode] = useState("");
  const [notes, setNotes] = useState("");
  const inputClass = inputClassFor(isDark);

  return (
    <ModalShell isDark={isDark} title={`Issue SIV — ${request.requestNumber}`} subtitle={`Pick from warehouse bins for ${request.project?.projectName || "project"}. Stock deducts immediately; SIV + gate pass are generated.`} onClose={onClose} saving={saving} wide>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit({ items: Object.entries(quantities), recipientName, binLocation, gatePassRef, costCode, notes });
        }}
        className="mt-4 space-y-3"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block">
            <span className={labelClass}>Received by at site *</span>
            <input required value={recipientName} onChange={(e) => { onClearError(); setRecipientName(e.target.value); }} className={inputClass} placeholder="Foreman / storekeeper name" />
          </label>
          <label className="block">
            <span className={labelClass}>Gate pass ref (blank = auto)</span>
            <input value={gatePassRef} onChange={(e) => setGatePassRef(e.target.value)} className={inputClass} placeholder="GP-2026-…" />
          </label>
          <label className="block">
            <span className={labelClass}>Warehouse bin</span>
            <input value={binLocation} onChange={(e) => setBinLocation(e.target.value)} className={inputClass} placeholder="e.g. Rack B-04" />
          </label>
          <label className="block">
            <span className={labelClass}>Cost code / BOQ ref</span>
            <input value={costCode} onChange={(e) => setCostCode(e.target.value)} className={inputClass} placeholder="e.g. FND-01 excavation" />
          </label>
        </div>

        {(request.items || []).map((item) => {
          const issuable = item.issuableQuantity > 0;
          return (
            <div key={item.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-black">{item.itemName}{item.stockCode ? <span className="text-slate-400 font-bold"> · {item.stockCode}</span> : null}</p>
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Approved {formatQty(item.approvedQuantity ?? item.quantity, item.unit)} · issued {formatQty(item.issuedQuantity, item.unit)} · remaining {formatQty(item.remainingQuantity, item.unit)} · bin stock {item.stock === null || item.stock === undefined ? "not in catalogue" : formatQty(item.stock, item.unit)}
                </p>
                {!item.materialId && <p className="text-[11px] font-bold text-slate-400 mt-0.5">Not linked to the material catalogue — this line must be ordered from a supplier (PO → GRN), not issued from store.</p>}
                {item.materialId && (item.stock || 0) <= 0 && <p className="text-[11px] font-bold text-rose-500 mt-0.5">Bin is empty — receive via GRN or order replenishment first.</p>}
              </div>
              <Badge config={COVERAGE_CONFIG[item.coverage] || COVERAGE_CONFIG.UNLINKED} />
              <input
                type="number"
                min="0"
                step="any"
                disabled={!issuable || saving}
                value={quantities[item.id] || ""}
                onChange={(e) => { onClearError(); setQuantities((c) => ({ ...c, [item.id]: e.target.value })); }}
                className={`${inputClass} w-28 mt-0 disabled:opacity-50`}
                placeholder="Qty now"
                title={issuable ? `Up to ${item.issuableQuantity} ${item.unit} can go out now` : "Nothing issuable right now"}
              />
            </div>
          );
        })}

        <label className="block">
          <span className={labelClass}>Notes (vehicle, driver, gate instructions)</span>
          <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} placeholder="e.g. Pickup truck plate 3-AB-123, driver Alemu" />
        </label>
        {error && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">{error}</p>}
        <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-400">
          <Clock className="w-3.5 h-3.5" /> Partial issues stay open. The SIV records recipient, bin, gate pass and cost code for audit; Site Engineer &amp; PM are notified.
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} disabled={saving} className="px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800">Cancel</button>
          <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60">
            <PackageMinus className="w-3.5 h-3.5" /> {saving ? "Issuing…" : "Issue under SIV + gate pass"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

function ReturnMaterialModal({ isDark, request, saving, error, onClose, onClearError, onSubmit }) {
  const [quantities, setQuantities] = useState({});
  const [condition, setCondition] = useState("Good");
  const [reason, setReason] = useState("");
  const [binLocation, setBinLocation] = useState("");
  const [gatePassRef, setGatePassRef] = useState("");
  const [receivedByName, setReceivedByName] = useState("");
  const [notes, setNotes] = useState("");
  const inputClass = inputClassFor(isDark);
  const returnableItems = (request.items || []).filter((i) => (i.returnableQuantity || 0) > 0);

  return (
    <ModalShell isDark={isDark} title={`Return to store — ${request.requestNumber}`} subtitle="Unused materials go back into bin stock. Quantities are capped at issued minus already returned." onClose={onClose} saving={saving} wide>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit({ items: Object.entries(quantities), condition, reason, binLocation, gatePassRef, receivedByName, notes });
        }}
        className="mt-4 space-y-3"
      >
        {returnableItems.map((item) => (
          <div key={item.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-black">{item.itemName}</p>
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Issued {formatQty(item.issuedQuantity, item.unit)} · already returned {formatQty(item.returnedQuantity, item.unit)} · returnable {formatQty(item.returnableQuantity, item.unit)} · bin stock {item.stock === null || item.stock === undefined ? "—" : formatQty(item.stock, item.unit)}
              </p>
            </div>
            <input
              type="number"
              min="0"
              step="any"
              disabled={saving}
              value={quantities[item.id] || ""}
              onChange={(e) => { onClearError(); setQuantities((c) => ({ ...c, [item.id]: e.target.value })); }}
              className={`${inputClass} w-28 mt-0`}
              placeholder="Return qty"
            />
          </div>
        ))}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block">
            <span className={labelClass}>Condition on return</span>
            <select value={condition} onChange={(e) => setCondition(e.target.value)} className={inputClass}>
              {["Good", "Fair", "Poor", "Damaged"].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className={labelClass}>Back into bin</span>
            <input value={binLocation} onChange={(e) => setBinLocation(e.target.value)} className={inputClass} placeholder="e.g. Rack B-04" />
          </label>
          <label className="block">
            <span className={labelClass}>Gate pass / return chit ref</span>
            <input value={gatePassRef} onChange={(e) => setGatePassRef(e.target.value)} className={inputClass} placeholder="Optional" />
          </label>
          <label className="block">
            <span className={labelClass}>Received into store by</span>
            <input value={receivedByName} onChange={(e) => setReceivedByName(e.target.value)} className={inputClass} placeholder="Storekeeper name (optional)" />
          </label>
        </div>
        <label className="block">
          <span className={labelClass}>Return reason *</span>
          <input required value={reason} onChange={(e) => { onClearError(); setReason(e.target.value); }} className={inputClass} placeholder="e.g. Surplus after pour completed, scope reduced" />
        </label>
        <label className="block">
          <span className={labelClass}>Notes</span>
          <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} />
        </label>
        {error && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">{error}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} disabled={saving} className="px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800">Cancel</button>
          <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-60">
            <RotateCcw className="w-3.5 h-3.5" /> {saving ? "Recording…" : "Receive into store"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

function DispatchEquipmentModal({ isDark, request, companyUnits, rentedUnits, saving, error, onClose, onClearError, onSubmit }) {
  const [mode, setMode] = useState("COMPANY");
  const [form, setForm] = useState({
    equipmentId: "",
    existingEquipmentId: "",
    supplierName: "",
    dailyRateETB: "",
    agreementRef: "",
    equipmentName: request.equipmentName || "",
    model: "",
    serialOrPlate: "",
    startDate: request.startDate ? String(request.startDate).slice(0, 10) : "",
    endDate: request.endDate ? String(request.endDate).slice(0, 10) : "",
    recipientName: request.requestedBy?.fullName || "",
    gatePassRef: "",
    notes: "",
  });
  const inputClass = inputClassFor(isDark);
  const set = (patch) => {
    onClearError();
    setForm((c) => ({ ...c, ...patch }));
  };

  const pref = request.ownershipPreference;
  const mismatch =
    (pref === "COMPANY_OWNED" && mode !== "COMPANY") || (pref === "RENTED" && mode === "COMPANY");

  const days = useMemo(() => {
    if (!form.startDate || !form.endDate) return 0;
    const ms = new Date(form.endDate).getTime() - new Date(form.startDate).getTime();
    return Number.isNaN(ms) ? 0 : Math.max(0, Math.floor(ms / 86400000) + 1);
  }, [form.startDate, form.endDate]);

  const selectedRented = (rentedUnits || []).find((u) => u.id === form.existingEquipmentId);
  const effectiveRate =
    mode === "RENTED_NEW"
      ? Number(form.dailyRateETB) || 0
      : mode === "RENTED_EXISTING"
        ? Number(form.dailyRateETB || selectedRented?.rentalRateDailyETB) || 0
        : 0;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.recipientName.trim()) return;
    const shared = {
      startDate: form.startDate || undefined,
      endDate: form.endDate || undefined,
      recipientName: form.recipientName.trim(),
      gatePassRef: form.gatePassRef.trim() || undefined,
      notes: form.notes.trim() || undefined,
    };
    if (mode === "COMPANY") onSubmit({ mode, equipmentId: form.equipmentId, ...shared });
    else if (mode === "RENTED_EXISTING")
      onSubmit({
        mode,
        existingEquipmentId: form.existingEquipmentId,
        dailyRateETB: form.dailyRateETB ? Number(form.dailyRateETB) : undefined,
        supplierName: form.supplierName.trim() || undefined,
        agreementRef: form.agreementRef.trim() || undefined,
        ...shared,
      });
    else
      onSubmit({
        mode,
        supplierName: form.supplierName.trim(),
        dailyRateETB: Number(form.dailyRateETB),
        agreementRef: form.agreementRef.trim() || undefined,
        equipmentName: form.equipmentName.trim() || undefined,
        model: form.model.trim() || undefined,
        serialOrPlate: form.serialOrPlate.trim() || undefined,
        ...shared,
      });
  };

  const modeBtn = (key, label) => (
    <button
      type="button"
      key={key}
      onClick={() => setMode(key)}
      className={`px-3 py-2 rounded-lg text-[11px] font-black border ${mode === key ? "bg-blue-600 text-white border-blue-600" : "border-slate-200 dark:border-slate-700 text-slate-500"}`}
    >
      {label}
    </button>
  );

  return (
    <ModalShell isDark={isDark} title={`Dispatch equipment — ${request.requestNumber}`} subtitle={`Need ${request.quantity - (request.allocatedCount || 0)} more × ${request.equipmentName} for ${request.project?.projectName || "project"}. A dispatch reference + allocation record is created; the unit then needs its EDIN gate check.`} onClose={onClose} saving={saving} wide>
      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        <div className="grid grid-cols-3 gap-2">
          {modeBtn("COMPANY", "Company yard unit")}
          {modeBtn("RENTED_EXISTING", "Yard rental unit")}
          {modeBtn("RENTED_NEW", "New rental hire")}
        </div>

        {mismatch && (
          <p className="text-[11px] font-bold text-amber-700 dark:text-amber-300 rounded-xl border border-amber-300 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 px-3 py-2">
            Requester preferred {pref === "RENTED" ? "rented" : "company-owned"} equipment. You can override based on availability/cost — the dispatch record will show the actual ownership.
          </p>
        )}

        {mode === "COMPANY" && (
          <label className="block">
            <span className={labelClass}>Available company-owned unit *</span>
            <select required value={form.equipmentId} onChange={(e) => set({ equipmentId: e.target.value })} className={inputClass}>
              <option value="">Select a yard unit…</option>
              {(companyUnits || []).map((unit) => (
                <option key={unit.id} value={unit.id}>
                  {unit.code} — {unit.name}{unit.model ? ` · ${unit.model}` : ""} ({humanize(unit.status)}){unit.internalCostPerDayETB ? ` · internal ${formatMoney(unit.internalCostPerDayETB)}/day` : ""}
                </option>
              ))}
            </select>
            {(companyUnits || []).length === 0 && <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 mt-1 block">No company-owned units are available/standby right now — use a rental option or wait for a return.</span>}
          </label>
        )}

        {mode === "RENTED_EXISTING" && (
          <>
            <label className="block">
              <span className={labelClass}>Available rented unit in yard *</span>
              <select
                required
                value={form.existingEquipmentId}
                onChange={(e) => {
                  const unit = (rentedUnits || []).find((u) => u.id === e.target.value);
                  set({
                    existingEquipmentId: e.target.value,
                    dailyRateETB: unit?.rentalRateDailyETB ? String(Number(unit.rentalRateDailyETB)) : "",
                    supplierName: unit?.supplierName || "",
                    agreementRef: unit?.agreementRef || "",
                  });
                }}
                className={inputClass}
              >
                <option value="">Select a rented unit…</option>
                {(rentedUnits || []).map((unit) => (
                  <option key={unit.id} value={unit.id}>
                    {unit.code} — {unit.name}{unit.model ? ` · ${unit.model}` : ""}{unit.supplierName ? ` · ${unit.supplierName}` : ""}{unit.rentalRateDailyETB ? ` · ${formatMoney(unit.rentalRateDailyETB)}/day` : ""}
                  </option>
                ))}
              </select>
              {(rentedUnits || []).length === 0 && <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 mt-1 block">No rented units are sitting available — hire a new rental instead.</span>}
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className={labelClass}>Daily rate ETB (override)</span>
                <input type="number" min="0" step="any" value={form.dailyRateETB} onChange={(e) => set({ dailyRateETB: e.target.value })} className={inputClass} placeholder="From agreement" />
              </label>
              <label className="block">
                <span className={labelClass}>Agreement ref</span>
                <input value={form.agreementRef} onChange={(e) => set({ agreementRef: e.target.value })} className={inputClass} placeholder="RENT agreement / PO" />
              </label>
            </div>
          </>
        )}

        {mode === "RENTED_NEW" && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block">
                <span className={labelClass}>Rental supplier *</span>
                <input required value={form.supplierName} onChange={(e) => set({ supplierName: e.target.value })} className={inputClass} placeholder="Supplier company" />
              </label>
              <label className="block">
                <span className={labelClass}>Daily rate ETB *</span>
                <input required type="number" min="0" step="any" value={form.dailyRateETB} onChange={(e) => set({ dailyRateETB: e.target.value })} className={inputClass} placeholder="e.g. 8500" />
              </label>
              <label className="block">
                <span className={labelClass}>Equipment name</span>
                <input value={form.equipmentName} onChange={(e) => set({ equipmentName: e.target.value })} className={inputClass} />
              </label>
              <label className="block">
                <span className={labelClass}>Model / serial-plate</span>
                <input value={form.model} onChange={(e) => set({ model: e.target.value })} className={inputClass} placeholder="Model" />
              </label>
              <label className="block">
                <span className={labelClass}>Serial / plate no.</span>
                <input value={form.serialOrPlate} onChange={(e) => set({ serialOrPlate: e.target.value })} className={inputClass} />
              </label>
              <label className="block">
                <span className={labelClass}>Agreement ref</span>
                <input value={form.agreementRef} onChange={(e) => set({ agreementRef: e.target.value })} className={inputClass} placeholder="RENT-2026-… / PO" />
              </label>
            </div>
          </>
        )}

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className={labelClass}>From</span>
            <input type="date" value={form.startDate} onChange={(e) => set({ startDate: e.target.value })} className={inputClass} />
          </label>
          <label className="block">
            <span className={labelClass}>Until</span>
            <input type="date" value={form.endDate} min={form.startDate} onChange={(e) => set({ endDate: e.target.value })} className={inputClass} />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block">
            <span className={labelClass}>Received by at site *</span>
            <input required value={form.recipientName} onChange={(e) => set({ recipientName: e.target.value })} className={inputClass} placeholder="Operator / foreman name" />
          </label>
          <label className="block">
            <span className={labelClass}>Gate pass ref (blank = auto)</span>
            <input value={form.gatePassRef} onChange={(e) => set({ gatePassRef: e.target.value })} className={inputClass} placeholder="GP-2026-…" />
          </label>
        </div>

        <label className="block">
          <span className={labelClass}>Dispatch notes</span>
          <textarea rows={2} value={form.notes} onChange={(e) => set({ notes: e.target.value })} className={inputClass} placeholder="Transport, fuel arrangement, delivery instructions…" />
        </label>

        {mode !== "COMPANY" && effectiveRate > 0 && days > 0 && (
          <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
            Estimated rental: {formatMoney(effectiveRate)}/day × {days} day(s) ≈ <span className="text-slate-800 dark:text-slate-100">{formatMoney(effectiveRate * days)}</span> per unit (excl. mobilization terms on the agreement).
          </p>
        )}
        {mode === "COMPANY" && days > 0 && (
          <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Company-owned deployment — no supplier cost; internal costing follows the unit rate on the fleet record.</p>
        )}

        {!form.recipientName.trim() && <p className="text-[11px] font-bold text-amber-600 dark:text-amber-400">Name the site recipient/operator — the dispatch record and notifications carry it.</p>}
        {error && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">{error}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} disabled={saving} className="px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800">Cancel</button>
          <button
            type="submit"
            disabled={saving || (mode === "COMPANY" && !form.equipmentId) || (mode === "RENTED_EXISTING" && !form.existingEquipmentId)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60"
          >
            <Truck className="w-3.5 h-3.5" /> {saving ? "Dispatching…" : "Dispatch unit"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

function ReceiveBackModal({ isDark, unit, saving, error, onClose, onClearError, onSubmit }) {
  const [finalHourMeter, setFinalHourMeter] = useState(unit.currentHourMeter !== null && unit.currentHourMeter !== undefined ? String(Number(unit.currentHourMeter)) : "");
  const [condition, setCondition] = useState("Good");
  const [notes, setNotes] = useState("");
  const inputClass = inputClassFor(isDark);
  const isRented = unit.ownership === "RENTED";

  return (
    <ModalShell isDark={isDark} title={isRented ? `Off-hire — ${unit.code}` : `Receive back to yard — ${unit.code}`} subtitle={`${unit.name} · currently deployed at ${unit.project?.projectName || unit.projectName || "site"}${unit.allocation?.dispatchRef ? ` · dispatch ${unit.allocation.dispatchRef}` : ""}`} onClose={onClose} saving={saving}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit({ finalHourMeter, condition, notes });
        }}
        className="mt-4 space-y-3"
      >
        <div className={`rounded-xl border px-3 py-2.5 text-[11px] font-bold ${isRented ? "border-amber-300 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200" : "border-blue-300 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/30 text-blue-800 dark:text-blue-200"}`}>
          {isRented
            ? `Off-hiring stops the rental clock today and generates an off-hire certificate for the supplier${unit.supplierName ? ` (${unit.supplierName})` : ""}. The unit leaves the project fleet record.`
            : "The unit returns to yard availability for redeployment. Its allocation closes with today’s meter and condition."}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className={labelClass}>Final hour meter</span>
            <input type="number" min="0" step="any" value={finalHourMeter} onChange={(e) => { onClearError(); setFinalHourMeter(e.target.value); }} className={inputClass} placeholder={unit.currentHourMeter !== null && unit.currentHourMeter !== undefined ? `Current ${Number(unit.currentHourMeter).toLocaleString()}h` : "e.g. 5120"} />
          </label>
          <label className="block">
            <span className={labelClass}>Return condition</span>
            <select value={condition} onChange={(e) => setCondition(e.target.value)} className={inputClass}>
              {["Good", "Fair", "Poor", "Needs repair", "Damaged"].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>
        </div>
        <label className="block">
          <span className={labelClass}>Handover notes</span>
          <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} placeholder="Joint inspection outcome, fuel level, accessories returned, damage remarks…" />
        </label>
        {error && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">{error}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} disabled={saving} className="px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800">Cancel</button>
          <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-60">
            <RotateCcw className="w-3.5 h-3.5" /> {saving ? "Recording…" : isRented ? "Off-hire & receive back" : "Receive back to yard"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
