import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Award,
  BarChart3,
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Flame,
  Gauge,
  Layers,
  MapPin,
  Package,
  Printer,
  RefreshCw,
  Search,
  TrendingUp,
  Truck,
  Wallet,
  Warehouse,
  Wrench,
  X,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { reportsService } from "../../services/procurement/reportsService.js";

const formatMoney = (value) => `ETB ${Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
const formatCompact = (value) => {
  const n = Number(value || 0);
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (Math.abs(n) >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, "")}K`;
  return `${Math.round(n)}`;
};
const formatQty = (value, unit) => `${Number(value || 0).toLocaleString()}${unit ? ` ${unit}` : ""}`;
const formatDate = (value) => {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
};
const escapeHtml = (value) =>
  String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const PALETTE = {
  emerald: "#16a34a",
  blue: "#2563eb",
  amber: "#ff5c00",
  rose: "#f43f5e",
  indigo: "#6366f1",
  teal: "#14b8a6",
  slate: "#94a3b8",
  cyan: "#06b6d4",
};

const KPI_TONES = {
  blue: {
    icon: "bg-blue-500/12 text-[#2563eb] ring-1 ring-blue-500/20 dark:bg-blue-500/15 dark:text-blue-300",
    bar: "from-[#2563eb] to-cyan-400",
    glow: "bg-blue-500/15",
  },
  emerald: {
    icon: "bg-emerald-500/12 text-[#16a34a] ring-1 ring-emerald-500/20 dark:bg-emerald-500/15 dark:text-emerald-300",
    bar: "from-[#16a34a] to-emerald-400",
    glow: "bg-emerald-500/15",
  },
  amber: {
    icon: "bg-orange-500/12 text-[#ff5c00] ring-1 ring-orange-500/20 dark:bg-orange-500/15 dark:text-orange-300",
    bar: "from-[#ff5c00] to-amber-400",
    glow: "bg-orange-500/15",
  },
  rose: {
    icon: "bg-rose-500/12 text-rose-600 ring-1 ring-rose-500/20 dark:bg-rose-500/15 dark:text-rose-300",
    bar: "from-rose-500 to-pink-400",
    glow: "bg-rose-500/15",
  },
  teal: {
    icon: "bg-teal-500/12 text-teal-600 ring-1 ring-teal-500/20 dark:bg-teal-500/15 dark:text-teal-300",
    bar: "from-teal-500 to-cyan-400",
    glow: "bg-teal-500/15",
  },
  indigo: {
    icon: "bg-indigo-500/12 text-indigo-600 ring-1 ring-indigo-500/20 dark:bg-indigo-500/15 dark:text-indigo-300",
    bar: "from-indigo-500 to-violet-400",
    glow: "bg-indigo-500/15",
  },
};

function KpiCard({ label, value, hint, danger, icon: Icon = Activity, tone = "blue", delay = 0 }) {
  const palette = KPI_TONES[tone] || KPI_TONES.blue;
  return (
    <div
      style={{ animationDelay: `${delay}ms` }}
      className={`rpt-fade-up group relative overflow-hidden rounded-3xl border p-4 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl bg-white/95 dark:bg-[#0d1c33]/95 backdrop-blur-sm ${
        danger ? "border-rose-300/80 dark:border-rose-800/80" : "border-slate-200/80 dark:border-slate-800"
      }`}
    >
      <div className={`pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r ${palette.bar}`} />
      <div className={`pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full ${palette.glow} blur-xl transition-transform duration-500 group-hover:scale-150`} />
      <div className="relative flex items-center justify-between gap-2">
        <span className={`inline-flex h-9 w-9 items-center justify-center rounded-2xl transition-transform duration-300 group-hover:scale-110 ${palette.icon}`}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="relative mt-3 text-[10px] font-black uppercase tracking-wider text-slate-400">{label}</p>
      <p className="relative mt-1 text-xl font-black tabular-nums leading-tight truncate text-slate-900 dark:text-white" title={String(value)}>
        {value}
      </p>
      {hint && <p className="relative mt-1 text-[10px] font-semibold text-slate-400 truncate">{hint}</p>}
    </div>
  );
}


function FilterPopover({ icon: Icon = Building2, label, value, options, onChange, isDark, searchPlaceholder = "Search…" }) {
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
  const isFiltered = value && value !== "ALL";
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
        className={`flex h-11 w-full items-center justify-between gap-2 rounded-2xl border px-3.5 text-xs font-bold shadow-xs transition cursor-pointer ${
          isFiltered
            ? "border-[#2563eb] bg-[#2563eb]/10 text-[#2563eb] dark:text-blue-300"
            : isDark
              ? "border-slate-700 bg-[#091426] text-slate-200 hover:border-slate-600"
              : "border-slate-200 bg-slate-50/80 text-slate-700 hover:border-slate-300"
        }`}
      >
        <span className="inline-flex items-center gap-2 min-w-0">
          <Icon className="h-3.5 w-3.5 shrink-0 opacity-75" />
          <span className="truncate">{selectedLabel}</span>
        </span>
        <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className={`rpt-pop absolute left-0 z-40 mt-1.5 w-72 rounded-2xl border p-2 shadow-2xl ${isDark ? "border-slate-700 bg-slate-900" : "border-slate-200 bg-white"}`}>
          <div className="relative mb-1.5">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={searchPlaceholder}
              className={`w-full rounded-xl border py-1.5 pl-8 pr-2.5 text-xs outline-none ${isDark ? "border-slate-700 bg-slate-950 text-white" : "border-slate-200 bg-slate-50 text-slate-800"}`}
            />
          </div>
          <div className="max-h-56 space-y-0.5 overflow-y-auto">
            {filtered.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                  setQ("");
                }}
                className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs transition cursor-pointer ${
                  value === opt.value
                    ? "bg-[#2563eb]/10 font-bold text-[#2563eb] dark:text-blue-300"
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


const PRESET_OPTIONS = [
  { key: "30d", label: "Last 30 days", hint: "Short-term" },
  { key: "90d", label: "Last 90 days", hint: "Quarterly" },
  { key: "12m", label: "Last 12 months", hint: "Annual" },
  { key: "all", label: "All time", hint: "Full history" },
];

function DateRangePopover({ preset, fromStr, toStr, onPreset, onFromChange, onToChange, isDark }) {
  const [open, setOpen] = useState(false);
  const boxRef = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const presetLabel = PRESET_OPTIONS.find((p) => p.key === preset)?.label || "Custom range";

  return (
    <div ref={boxRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`flex h-11 items-center justify-between gap-2.5 rounded-2xl border px-3.5 text-xs font-bold shadow-xs transition cursor-pointer ${
          open || preset === "custom"
            ? "border-[#2563eb] bg-[#2563eb]/10 text-[#2563eb] dark:text-blue-300"
            : isDark
              ? "border-slate-700 bg-[#091426] text-slate-200 hover:border-slate-600"
              : "border-slate-200 bg-slate-50/80 text-slate-700 hover:border-slate-300"
        }`}
      >
        <span className="inline-flex items-center gap-2 min-w-0">
          <CalendarDays className="h-3.5 w-3.5 shrink-0 text-[#2563eb]" />
          <span className="truncate">{presetLabel}</span>
          <span className="hidden sm:inline text-[10px] font-semibold opacity-70">
            · {formatDate(fromStr)} – {formatDate(toStr)}
          </span>
        </span>
        <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className={`rpt-pop absolute right-0 z-40 mt-2 w-80 rounded-3xl border p-3.5 shadow-2xl space-y-3 ${isDark ? "border-slate-700 bg-slate-900" : "border-slate-200 bg-white"}`}>
          <div>
            <p className="text-[10px] font-black uppercase tracking-wider text-slate-400 mb-2">Quick Period</p>
            <div className="grid grid-cols-2 gap-1.5">
              {PRESET_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => {
                    onPreset(opt.key);
                    setOpen(false);
                  }}
                  className={`rounded-xl border px-3 py-2 text-left transition cursor-pointer ${
                    preset === opt.key
                      ? "border-[#2563eb] bg-[#2563eb]/10 text-[#2563eb] dark:text-blue-300"
                      : isDark
                        ? "border-slate-800 bg-slate-950/50 text-slate-300 hover:border-slate-700"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <span className="block text-xs font-black">{opt.label}</span>
                  <span className="block text-[10px] font-medium opacity-70">{opt.hint}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800">
            <p className="text-[10px] font-black uppercase tracking-wider text-slate-400 mb-2">Custom Date Range</p>
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-[10px] font-bold text-slate-400">From</span>
                <input
                  type="date"
                  value={fromStr}
                  max={toStr}
                  onChange={(e) => onFromChange(e.target.value)}
                  className={`mt-1 h-9 w-full rounded-xl border px-2.5 text-[11px] font-bold outline-none focus:ring-2 focus:ring-blue-500/30 ${isDark ? "border-slate-700 bg-slate-950 text-white" : "border-slate-200 bg-slate-50 text-slate-800"}`}
                />
              </label>
              <label className="block">
                <span className="text-[10px] font-bold text-slate-400">To</span>
                <input
                  type="date"
                  value={toStr}
                  min={fromStr}
                  onChange={(e) => onToChange(e.target.value)}
                  className={`mt-1 h-9 w-full rounded-xl border px-2.5 text-[11px] font-bold outline-none focus:ring-2 focus:ring-blue-500/30 ${isDark ? "border-slate-700 bg-slate-950 text-white" : "border-slate-200 bg-slate-50 text-slate-800"}`}
                />
              </label>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function RadialGauge({ label, value, color, isDark, size = 84 }) {
  const pct = Math.min(100, Math.max(0, Number(value) || 0));
  const stroke = 8;
  const r = (size - stroke) / 2;
  const C = 2 * Math.PI * r;
  const offset = C - (pct / 100) * C;
  return (
    <div className={`flex flex-col items-center rounded-2xl border p-3 transition duration-300 hover:-translate-y-0.5 ${isDark ? "border-slate-800 bg-slate-950/50" : "border-slate-200/80 bg-slate-50/70"}`}>
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size}>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={isDark ? "#1e293b" : "#e2e8f0"} strokeWidth={stroke} />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={offset}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
            className="transition-all duration-700"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-sm font-black tabular-nums">{Math.round(pct)}%</span>
        </div>
      </div>
      <span className="mt-2 text-[10px] font-bold text-center text-slate-500 dark:text-slate-300 leading-tight">{label}</span>
    </div>
  );
}


function Donut({ data, centerValue, centerLabel, isDark }) {
  const [hovered, setHovered] = useState(null);
  const size = 180;
  const stroke = 24;
  const r = (size - stroke) / 2;
  const C = 2 * Math.PI * r;
  const total = data.reduce((s, d) => s + Math.max(0, Number(d.value) || 0), 0);
  let acc = 0;
  return (
    <div className="flex flex-wrap items-center gap-5">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size}>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={isDark ? "#1e293b" : "#e2e8f0"} strokeWidth={stroke} />
          {total > 0 &&
            data.map((d) => {
              const len = (Math.max(0, Number(d.value) || 0) / total) * C;
              const offset = -acc;
              acc += len;
              const isHov = hovered === d.label;
              return (
                <circle
                  key={d.label}
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  fill="none"
                  stroke={d.color}
                  strokeWidth={isHov ? stroke + 4 : stroke}
                  strokeDasharray={`${Math.max(0, len - 2)} ${C - Math.max(0, len - 2)}`}
                  strokeDashoffset={offset}
                  transform={`rotate(-90 ${size / 2} ${size / 2})`}
                  className="transition-all duration-300 cursor-pointer"
                  onMouseEnter={() => setHovered(d.label)}
                  onMouseLeave={() => setHovered(null)}
                />
              );
            })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <p className="text-2xl font-black tabular-nums leading-none">{centerValue}</p>
          <p className="text-[9px] font-black uppercase tracking-wide text-slate-400 mt-1 px-4 text-center">{centerLabel}</p>
        </div>
      </div>
      <div className="flex-1 min-w-[170px] space-y-2">
        {data.map((d) => (
          <div
            key={d.label}
            onMouseEnter={() => setHovered(d.label)}
            onMouseLeave={() => setHovered(null)}
            className={`flex items-center justify-between gap-3 rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition cursor-pointer ${
              hovered === d.label ? (isDark ? "bg-slate-800/80" : "bg-slate-100") : ""
            }`}
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: d.color }} />
              <span className="truncate">{d.label}</span>
            </span>
            <span className="tabular-nums shrink-0">
              {d.display ?? Number(d.value || 0).toLocaleString()}
              <span className="text-slate-400 font-semibold"> · {total > 0 ? Math.round((Number(d.value) / total) * 100) : 0}%</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}


function buildSmoothPath(points) {
  if (!points.length) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

function SmoothTrendChart({ idPrefix, labels, series, isDark, formatValue }) {
  const [hover, setHover] = useState(null);
  const w = 640;
  const h = 235;
  const pad = { top: 18, right: 16, bottom: 28, left: 54 };
  const plotW = w - pad.left - pad.right;
  const plotH = h - pad.top - pad.bottom;
  const n = labels.length || 0;
  let maxVal = 0;
  series.forEach((s) => s.values.forEach((v) => { maxVal = Math.max(maxVal, Number(v) || 0); }));
  const niceMax = maxVal > 0 ? maxVal * 1.15 : 1;
  const x = (i) => pad.left + (n <= 1 ? plotW / 2 : (i * plotW) / (n - 1));
  const y = (v) => pad.top + plotH - ((Number(v) || 0) / niceMax) * plotH;

  const handleMove = (e) => {
    if (!n) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * w;
    const ratio = plotW === 0 ? 0 : (px - pad.left) / plotW;
    setHover(Math.max(0, Math.min(n - 1, Math.round(ratio * (n - 1)))));
  };

  if (!n) return <p className="text-[11px] font-semibold text-slate-400 py-10 text-center">No trend data in this period.</p>;
  const step = Math.max(1, Math.ceil(n / 8));

  return (
    <div>
      <div className={`px-3.5 py-2 rounded-2xl border text-xs flex items-center justify-between gap-2 min-h-[38px] mb-2 ${isDark ? "bg-slate-950/60 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
        {hover !== null ? (
          <>
            <span className="font-black truncate">{labels[hover]}</span>
            <div className="flex flex-wrap items-center gap-x-3 shrink-0 tabular-nums font-bold">
              {series.map((s) => (
                <span key={s.label} style={{ color: s.color }}>{s.label}: {formatValue ? formatValue(s.values[hover]) : Number(s.values[hover] || 0).toLocaleString()}</span>
              ))}
            </div>
          </>
        ) : (
          <span className="text-[11px] text-slate-400 font-medium">Hover chart to inspect period breakdown</span>
        )}
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-56 overflow-visible" onMouseMove={handleMove} onMouseLeave={() => setHover(null)}>
        <defs>
          {series.map((s, si) => (
            <linearGradient key={s.label} id={`${idPrefix}-grad-${si}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.color} stopOpacity="0.28" />
              <stop offset="100%" stopColor={s.color} stopOpacity="0.01" />
            </linearGradient>
          ))}
        </defs>
        {[0, 0.25, 0.5, 0.75, 1].map((f) => {
          const gy = pad.top + plotH - f * plotH;
          return (
            <g key={f}>
              <line x1={pad.left} y1={gy} x2={w - pad.right} y2={gy} stroke={isDark ? "#1e293b" : "#e2e8f0"} strokeDasharray="3 3" />
              <text x={pad.left - 8} y={gy + 3} textAnchor="end" className="fill-slate-400 text-[9px] font-bold">
                {formatCompact(f * niceMax)}
              </text>
            </g>
          );
        })}
        {hover !== null && (
          <line x1={x(hover)} y1={pad.top} x2={x(hover)} y2={pad.top + plotH} stroke={isDark ? "#475569" : "#94a3b8"} strokeDasharray="3 3" />
        )}
        {series.map((s, si) => {
          const pts = s.values.map((v, i) => ({ x: x(i), y: y(v) }));
          const linePath = buildSmoothPath(pts);
          const areaPath = pts.length ? `${linePath} L ${pts[pts.length - 1].x} ${pad.top + plotH} L ${pts[0].x} ${pad.top + plotH} Z` : "";
          return (
            <g key={s.label}>
              {areaPath && <path d={areaPath} fill={`url(#${idPrefix}-grad-${si})`} />}
              <path d={linePath} fill="none" stroke={s.color} strokeWidth={si === 0 ? 2.75 : 2.25} strokeLinecap="round" />
            </g>
          );
        })}
        {hover !== null &&
          series.map((s) => (
            <circle key={`h-${s.label}`} cx={x(hover)} cy={y(s.values[hover])} r="5" fill="#fff" stroke={s.color} strokeWidth="2.5" />
          ))}
        {labels.map((label, i) =>
          i % step === 0 || i === n - 1 ? (
            <text key={label} x={x(i)} y={h - 6} textAnchor="middle" className="fill-slate-400 text-[9px] font-bold">
              {label}
            </text>
          ) : null
        )}
      </svg>
      <div className="flex flex-wrap gap-4 mt-1">
        {series.map((s) => (
          <span key={s.label} className="inline-flex items-center gap-1.5 text-[10px] font-black text-slate-500">
            <span className="w-2.5 h-2.5 rounded-full" style={{ background: s.color }} /> {s.label}
          </span>
        ))}
      </div>
    </div>
  );
}


function GroupedColumnChart({ items, seriesA, seriesB, isDark, formatValue }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  if (!items.length) return <p className="text-[11px] font-semibold text-slate-400 py-10 text-center">No project comparison data in this period.</p>;
  const slice = items.slice(0, 6);
  const maxVal = Math.max(1, ...slice.flatMap((r) => [Number(seriesA.get(r)) || 0, Number(seriesB.get(r)) || 0]));

  return (
    <div className="space-y-3">
      <div className={`px-3.5 py-2 rounded-2xl border text-xs flex items-center justify-between gap-2 min-h-[38px] ${isDark ? "bg-slate-950/60 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
        {hoverIdx !== null && slice[hoverIdx] ? (
          <>
            <span className="font-black truncate">{slice[hoverIdx].projectName}</span>
            <div className="flex items-center gap-3 tabular-nums font-bold shrink-0">
              <span style={{ color: seriesA.color }}>{seriesA.label}: {formatValue(seriesA.get(slice[hoverIdx]))}</span>
              <span style={{ color: seriesB.color }}>{seriesB.label}: {formatValue(seriesB.get(slice[hoverIdx]))}</span>
            </div>
          </>
        ) : (
          <span className="text-[11px] text-slate-400 font-medium">Hover any project bar pair to compare values</span>
        )}
      </div>
      <div className="grid grid-cols-6 gap-2 sm:gap-3 items-end h-44 pt-4 px-1">
        {slice.map((row, idx) => {
          const valA = Number(seriesA.get(row)) || 0;
          const valB = Number(seriesB.get(row)) || 0;
          const hA = Math.max(4, Math.round((valA / maxVal) * 100));
          const hB = Math.max(4, Math.round((valB / maxVal) * 100));
          return (
            <div
              key={row.projectId || idx}
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
              className="flex flex-col items-center h-full justify-end group cursor-pointer"
            >
              <div className="w-full flex items-end justify-center gap-1.5 flex-1">
                <div
                  className="w-3.5 sm:w-5 rounded-t-lg transition-all duration-500 group-hover:opacity-90"
                  style={{ height: `${hA}%`, background: seriesA.color }}
                />
                <div
                  className="w-3.5 sm:w-5 rounded-t-lg transition-all duration-500 group-hover:opacity-90"
                  style={{ height: `${hB}%`, background: seriesB.color }}
                />
              </div>
              <p className="mt-2 text-[9px] font-bold text-slate-400 truncate w-full text-center" title={row.projectName}>
                {row.projectCode || row.projectName}
              </p>
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-4">
        {[seriesA, seriesB].map((s) => (
          <span key={s.label} className="inline-flex items-center gap-1.5 text-[10px] font-black text-slate-500">
            <span className="w-2.5 h-2.5 rounded-full" style={{ background: s.color }} /> {s.label}
          </span>
        ))}
      </div>
    </div>
  );
}


function HBars({ rows, color = PALETTE.blue, format }) {
  const max = Math.max(1, ...rows.map((r) => Number(r.value) || 0));
  if (!rows.length) return <p className="text-[11px] font-semibold text-slate-400 py-4 text-center">No data in this period.</p>;
  return (
    <div className="space-y-2.5">
      {rows.map((row, idx) => (
        <div key={row.label} className="flex items-center gap-3">
          <span className="w-5 text-[10px] font-black text-slate-400 tabular-nums">#{idx + 1}</span>
          <p className="w-32 sm:w-36 shrink-0 text-[11px] font-bold truncate" title={row.label}>{row.label}</p>
          <div className="flex-1 h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div className="h-full rounded-full transition-all duration-500" style={{ width: `${Math.max(3, (Number(row.value) / max) * 100)}%`, background: color }} />
          </div>
          <p className="w-24 shrink-0 text-right text-[11px] font-black tabular-nums">{row.display ?? (format ? format(row.value) : Number(row.value).toLocaleString())}</p>
        </div>
      ))}
    </div>
  );
}


function UtilizationStack({ rows, isDark }) {
  if (!rows.length) return <p className="text-[11px] font-semibold text-slate-400 py-4 text-center">No deployed fleet in scope.</p>;
  return (
    <div className="space-y-3">
      {rows.map((row) => {
        const total = Math.max(1, row.total);
        const deployedW = (row.deployed / total) * 100;
        const yardW = (row.yard / total) * 100;
        const maintW = (row.maintenance / total) * 100;
        return (
          <div key={row.projectId}>
            <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
              <span className="truncate">{row.projectName}</span>
              <span className="tabular-nums shrink-0">{row.utilizationPct}% <span className="text-slate-400 font-semibold">({row.deployed}/{row.total})</span></span>
            </div>
            <div className={`flex h-2.5 rounded-full overflow-hidden mt-1 ${isDark ? "bg-slate-800" : "bg-slate-200"}`}>
              {deployedW > 0 && <div style={{ width: `${deployedW}%`, background: PALETTE.emerald }} title={`Deployed ${row.deployed}`} />}
              {yardW > 0 && <div style={{ width: `${yardW}%`, background: PALETTE.slate }} title={`Yard ${row.yard}`} />}
              {maintW > 0 && <div style={{ width: `${maintW}%`, background: PALETTE.amber }} title={`Maintenance ${row.maintenance}`} />}
            </div>
          </div>
        );
      })}
      <div className="flex flex-wrap gap-4 pt-1">
        {[
          [PALETTE.emerald, "Deployed"],
          [PALETTE.slate, "Yard"],
          [PALETTE.amber, "Maintenance"],
        ].map(([color, label]) => (
          <span key={label} className="inline-flex items-center gap-1.5 text-[10px] font-black text-slate-500">
            <span className="w-2.5 h-2.5 rounded-full" style={{ background: color }} /> {label}
          </span>
        ))}
      </div>
    </div>
  );
}


function todayString() {
  return new Date().toISOString().slice(0, 10);
}

function presetRange(preset) {
  const today = new Date();
  const to = todayString();
  const fromDate = new Date(today);
  if (preset === "30d") fromDate.setDate(fromDate.getDate() - 30);
  else if (preset === "90d") fromDate.setDate(fromDate.getDate() - 90);
  else if (preset === "all") return { from: "2020-01-01", to };
  else fromDate.setMonth(fromDate.getMonth() - 12);
  return { from: fromDate.toISOString().slice(0, 10), to };
}

export default function ReportsPage() {
  const { isDark } = useTheme();
  const [section, setSection] = useState("materials");
  const [projects, setProjects] = useState([]);
  const [sites, setSites] = useState([]);
  const [projectId, setProjectId] = useState("ALL");
  const [site, setSite] = useState("ALL");
  const [preset, setPreset] = useState("12m");
  const [fromStr, setFromStr] = useState(() => presetRange("12m").from);
  const [toStr, setToStr] = useState(() => todayString());
  const [matReport, setMatReport] = useState(null);
  const [eqReport, setEqReport] = useState(null);
  const [supReport, setSupReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(null);
  const [exporting, setExporting] = useState("");
  const [matProjPage, setMatProjPage] = useState(1);
  const [eqProjPage, setEqProjPage] = useState(1);
  const [supPage, setSupPage] = useState(1);
  const [supSearch, setSupSearch] = useState("");
  const PAGE_SIZE = 6;

  const params = useMemo(
    () => ({
      from: `${fromStr}T00:00:00`,
      to: `${toStr}T23:59:59`,
      projectId: projectId !== "ALL" ? projectId : undefined,
      location: site !== "ALL" ? site : undefined,
    }),
    [fromStr, toStr, projectId, site]
  );

  const filterLabel = useMemo(() => {
    const project = projects.find((p) => p.id === projectId);
    const scope = project ? `${project.projectName} (${project.projectCode})` : site !== "ALL" ? `Site: ${site}` : "All projects / sites";
    return `${scope} · ${formatDate(fromStr)} → ${formatDate(toStr)}`;
  }, [projects, projectId, site, fromStr, toStr]);

  const notify = (tone, message) => {
    setToast({ tone, message });
    window.setTimeout(() => setToast(null), 4500);
  };

  const loadMeta = useCallback(async () => {
    const res = await reportsService.getMeta();
    if (res.success) {
      setProjects(res.data?.projects || []);
      setSites(res.data?.sites || []);
    }
  }, []);

  const loadReports = useCallback(async ({ keepLoading = false } = {}) => {
    if (!keepLoading) setRefreshing(true);
    const [matRes, eqRes, supRes] = await Promise.all([
      reportsService.getMaterialReport(params),
      reportsService.getEquipmentReport(params),
      reportsService.getSupplierScorecard(params),
    ]);
    if (matRes.success) setMatReport(matRes.data);
    if (eqRes.success) setEqReport(eqRes.data);
    if (supRes.success) setSupReport(supRes.data);
    if (!matRes.success && !eqRes.success && !supRes.success) {
      setError(matRes.error || eqRes.error || "Failed to load reports.");
    } else {
      setError("");
    }
    setLoading(false);
    setRefreshing(false);
  }, [params]);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  useEffect(() => {
    loadReports({ keepLoading: true });
  }, [loadReports]);

  useEffect(() => {
    setMatProjPage(1);
    setEqProjPage(1);
    setSupPage(1);
  }, [projectId, site, fromStr, toStr, supSearch]);

  const applyPreset = (next) => {
    setPreset(next);
    if (next === "custom") return;
    const range = presetRange(next);
    setFromStr(range.from);
    setToStr(range.to);
  };

  const downloadCsv = async (csvSection) => {
    setExporting(csvSection);
    const res = await reportsService.exportCsv(csvSection, params);
    setExporting("");
    if (!res.success) {
      notify("error", res.error || "Export failed.");
      return;
    }
    const url = URL.createObjectURL(new Blob([res.data], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `procurement-${csvSection}-report-${toStr}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    notify("success", `${csvSection[0].toUpperCase()}${csvSection.slice(1)} report exported as CSV.`);
  };

  const printAuditReport = () => {
    const suppliers = supReport?.suppliers || [];
    const table = (title, headers, rows) => `
      <h3>${escapeHtml(title)}</h3>
      <table><thead><tr>${headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("")}</tr></thead>
      <tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join("")}</tr>`).join("") || '<tr><td colspan="99">No data</td></tr>'}</tbody></table>`;
    const html = `<!doctype html><html><head><title>Procurement Audit Report</title><style>
      body{font-family:Arial,sans-serif;padding:24px;color:#111}h1{font-size:19px;margin:0}h2{font-size:14px;margin:22px 0 4px}h3{font-size:12px;margin:14px 0 6px}
      table{width:100%;border-collapse:collapse}th,td{border:1px solid #999;padding:5px 7px;font-size:11px;text-align:left}th{background:#eee}
      .meta{font-size:12px;color:#444}.kpis{display:flex;gap:16px;flex-wrap:wrap;margin-top:10px}.kpi{border:1px solid #bbb;border-radius:8px;padding:8px 12px;font-size:12px}
      </style></head><body>
      <h1>PROCUREMENT AUDIT REPORT</h1>
      <p class="meta">Scope: ${escapeHtml(filterLabel)} · Generated ${escapeHtml(new Date().toLocaleString())}</p>
      <h2>Materials</h2>
      <div class="kpis">
        <span class="kpi">Warehouse valuation<br/><b>${escapeHtml(formatMoney(matReport?.kpis?.valuationETB))}</b></span>
        <span class="kpi">Issued (period)<br/><b>${escapeHtml(formatMoney(matReport?.kpis?.issuedValueETB))}</b></span>
        <span class="kpi">Received (period)<br/><b>${escapeHtml(formatMoney(matReport?.kpis?.receivedValueETB))}</b></span>
        <span class="kpi">Waste<br/><b>${escapeHtml(matReport?.kpis?.wastePct ?? 0)}%</b></span>
        <span class="kpi">Fulfilment rate<br/><b>${escapeHtml(matReport?.funnel?.fulfilmentRatePct ?? 0)}%</b></span>
      </div>
      ${table("Materials by project", ["Project", "Requests", "Received ETB", "Issued ETB", "Waste %", "At site ETB"], (matReport?.byProject || []).slice(0, 15).map((r) => [r.projectName, r.requests, r.receivedETB, r.issuedETB, r.wastePct, r.atSiteETB]))}
      <h2>Equipment fleet</h2>
      <div class="kpis">
        <span class="kpi">Utilisation<br/><b>${escapeHtml(eqReport?.kpis?.utilizationPct ?? 0)}%</b></span>
        <span class="kpi">Daily rental burn<br/><b>${escapeHtml(formatMoney(eqReport?.kpis?.dailyRentalBurnETB))}</b></span>
        <span class="kpi">Rental accrual (period)<br/><b>${escapeHtml(formatMoney(eqReport?.kpis?.accrualRentedETB))}</b></span>
        <span class="kpi">Operating hours<br/><b>${escapeHtml(eqReport?.kpis?.operatingHours ?? 0)}h</b></span>
      </div>
      ${table("Equipment by project", ["Project", "Deployed now", "Dispatches", "Rental ETB", "Company ETB", "Hours", "Maintenance"], (eqReport?.byProject || []).slice(0, 15).map((r) => [r.projectName, r.deployedNow, r.dispatches, r.rentedAccrualETB, r.companyAccrualETB, r.operatingHours, r.maintenanceReports]))}
      <h2>Supplier scorecard</h2>
      ${table("Suppliers ranked by score", ["Supplier", "Orders", "Value ETB", "Delivered %", "On-time %", "Rejection %", "Score"], suppliers.slice(0, 20).map((s) => [s.supplierName, s.orders, s.orderValueETB, s.deliveredRatePct, s.onTimePct, s.rejectionPct, s.score]))}
      <script>window.onload=function(){window.print()}</script>
      </body></html>`;
    const win = window.open("", "_blank", "width=1000,height=800");
    if (!win) return;
    win.document.write(html);
    win.document.close();
  };

  const inputClass = `mt-1 h-10 w-full rounded-xl border px-3 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500/30 ${isDark ? "bg-[#091426] border-slate-700 text-slate-100" : "bg-white border-slate-300 text-slate-800"}`;
  const cardClass = `rpt-fade-up rounded-3xl border p-5 shadow-sm transition-all duration-300 hover:shadow-md ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"}`;
  const cardTitle = "text-[11px] font-black uppercase tracking-wider text-slate-400";
  const btn = "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer disabled:opacity-60";

  const mat = matReport;
  const eq = eqReport;
  const suppliers = supReport?.suppliers || [];
  const filteredSuppliers = useMemo(() => {
    const q = supSearch.trim().toLowerCase();
    if (!q) return suppliers;
    return suppliers.filter((s) => s.supplierName.toLowerCase().includes(q));
  }, [suppliers, supSearch]);

  const matProjRows = mat?.byProject || [];
  const matProjPages = Math.max(1, Math.ceil(matProjRows.length / PAGE_SIZE));
  const pagedMatProj = matProjRows.slice((matProjPage - 1) * PAGE_SIZE, matProjPage * PAGE_SIZE);

  const eqProjRows = eq?.byProject || [];
  const eqProjPages = Math.max(1, Math.ceil(eqProjRows.length / PAGE_SIZE));
  const pagedEqProj = eqProjRows.slice((eqProjPage - 1) * PAGE_SIZE, eqProjPage * PAGE_SIZE);

  const supPages = Math.max(1, Math.ceil(filteredSuppliers.length / PAGE_SIZE));
  const pagedSuppliers = filteredSuppliers.slice((supPage - 1) * PAGE_SIZE, supPage * PAGE_SIZE);

  const avgSupplierScore = useMemo(() => {
    if (!suppliers.length) return 0;
    return Math.round(suppliers.reduce((s, r) => s + (Number(r.score) || 0), 0) / suppliers.length);
  }, [suppliers]);

  const fleetMatrix = eq?.fleet?.matrix || {};
  const fleetSum = (statuses) =>
    Object.entries(fleetMatrix).reduce((sum, [key, count]) => {
      const status = key.split("|")[1];
      return statuses.includes(status) ? sum + count : sum;
    }, 0);
  const fleetDonutData = [
    { label: "Deployed", value: fleetSum(["ON_SITE", "ASSIGNED"]), color: PALETTE.emerald },
    { label: "Yard / Standby", value: fleetSum(["AVAILABLE", "STANDBY"]), color: PALETTE.slate },
    { label: "Maintenance", value: fleetSum(["MAINTENANCE", "UNDER_MAINTENANCE"]), color: PALETTE.amber },
    { label: "Off-hired", value: fleetSum(["RETURNED"]), color: PALETTE.rose },
  ];

  const presetPill = (key, label) => (
    <button
      key={key}
      onClick={() => applyPreset(key)}
      className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
        preset === key
          ? "border-[#2563eb]/35 bg-[#2563eb]/10 text-[#2563eb] dark:border-blue-500/40 dark:bg-blue-500/15 dark:text-blue-300"
          : isDark
            ? "border-slate-800 bg-slate-900/50 text-slate-400 hover:border-slate-700 hover:text-slate-200"
            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
      }`}
    >
      {label}
    </button>
  );

  const avgReviewDisplay =
    mat?.funnel?.avgReviewDays !== null && mat?.funnel?.avgReviewDays !== undefined
      ? `PM review avg ${Math.max(0, Number(mat.funnel.avgReviewDays)).toFixed(1)}d`
      : "No reviews in period";

  const cleanDeliveryPct = Math.max(0, 100 - (Number(mat?.deliveryPerf?.rejectionPct) || 0));

  return (
    <div className="space-y-5">
      <style>{`
        @keyframes rptFadeUp { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes rptPop { from { opacity: 0; transform: scale(.97) translateY(6px); } to { opacity: 1; transform: scale(1) translateY(0); } }
        .rpt-fade-up { animation: rptFadeUp .55s cubic-bezier(.22,1,.36,1) backwards; }
        .rpt-pop { animation: rptPop .3s cubic-bezier(.22,1,.36,1) backwards; }
      `}</style>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rpt-fade-up">
        <div>
          <h1 className="text-2xl font-black tracking-tight">Reports &amp; Analytics</h1>
          <p className="text-xs font-medium text-slate-400 mt-1">
            Visual procurement intelligence across inventory, project spend, fleet utilization, and suppliers
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={printAuditReport}
            disabled={loading || !matReport}
            className={`${btn} border ${isDark ? "border-slate-800 bg-slate-900 text-slate-200 hover:border-[#2563eb]" : "border-slate-200 bg-white text-slate-700 shadow-sm hover:border-[#2563eb]"}`}
          >
            <Printer className="w-3.5 h-3.5" /> Print Audit Pack
          </button>
        </div>
      </div>

      {/* Executive Filter Command Bar */}
      <div className={`rpt-fade-up relative z-20 flex flex-wrap items-center justify-between gap-3 rounded-3xl border p-3 shadow-sm ${isDark ? "bg-[#0d1c33]/95 border-slate-800" : "bg-white/95 border-slate-200/80"} backdrop-blur-sm`}>
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[260px]">
          <div className="min-w-[210px] flex-1 sm:flex-initial">
            <FilterPopover
              icon={Building2}
              label="All Projects"
              value={projectId}
              isDark={isDark}
              onChange={setProjectId}
              searchPlaceholder="Search project…"
              options={[
                { value: "ALL", label: "All Projects" },
                ...projects.map((p) => ({ value: p.id, label: `${p.projectName} (${p.projectCode})` })),
              ]}
            />
          </div>
          <div className="min-w-[175px] flex-1 sm:flex-initial">
            <FilterPopover
              icon={MapPin}
              label="All Sites"
              value={site}
              isDark={isDark}
              onChange={setSite}
              searchPlaceholder="Search site…"
              options={[
                { value: "ALL", label: "All Sites" },
                ...sites.map((s) => ({ value: s, label: s })),
              ]}
            />
          </div>
          {(projectId !== "ALL" || site !== "ALL" || preset !== "12m") && (
            <button
              type="button"
              onClick={() => {
                setProjectId("ALL");
                setSite("ALL");
                applyPreset("12m");
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-blue-50 px-3 text-xs font-bold text-[#2563eb] transition hover:bg-blue-100 dark:bg-blue-950/50 dark:text-blue-300 dark:hover:bg-blue-950/80 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" /> Reset filters
            </button>
          )}
        </div>

        <DateRangePopover
          preset={preset}
          fromStr={fromStr}
          toStr={toStr}
          onPreset={applyPreset}
          onFromChange={(val) => { setFromStr(val); setPreset("custom"); }}
          onToChange={(val) => { setToStr(val); setPreset("custom"); }}
          isDark={isDark}
        />
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-300 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs font-bold text-rose-700 dark:text-rose-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" /> {error}
        </div>
      )}

      {/* Executive Segmented Switcher */}
      <div className={`inline-flex flex-wrap items-center gap-1 rounded-2xl border p-1.5 shadow-sm ${isDark ? "border-slate-800 bg-[#0d1c33]" : "border-slate-200/80 bg-slate-100/80"}`}>
        <button
          onClick={() => setSection("materials")}
          className={`inline-flex h-10 items-center gap-2 rounded-xl px-4 text-xs font-bold transition cursor-pointer ${
            section === "materials"
              ? "bg-slate-900 text-white shadow-sm dark:bg-white dark:text-slate-900"
              : "text-slate-500 hover:bg-white/70 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          }`}
        >
          <Warehouse className={`w-4 h-4 ${section === "materials" ? "text-cyan-400 dark:text-[#2563eb]" : ""}`} /> Materials &amp; Inventory
        </button>
        <button
          onClick={() => setSection("equipment")}
          className={`inline-flex h-10 items-center gap-2 rounded-xl px-4 text-xs font-bold transition cursor-pointer ${
            section === "equipment"
              ? "bg-slate-900 text-white shadow-sm dark:bg-white dark:text-slate-900"
              : "text-slate-500 hover:bg-white/70 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          }`}
        >
          <Truck className={`w-4 h-4 ${section === "equipment" ? "text-amber-400 dark:text-[#ff5c00]" : ""}`} /> Equipment Fleet
        </button>
        <button
          onClick={() => setSection("suppliers")}
          className={`inline-flex h-10 items-center gap-2 rounded-xl px-4 text-xs font-bold transition cursor-pointer ${
            section === "suppliers"
              ? "bg-slate-900 text-white shadow-sm dark:bg-white dark:text-slate-900"
              : "text-slate-500 hover:bg-white/70 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          }`}
        >
          <Award className={`w-4 h-4 ${section === "suppliers" ? "text-emerald-400 dark:text-[#16a34a]" : ""}`} /> Supplier Scorecards
          <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-black">{suppliers.length}</span>
        </button>
      </div>

      {loading ? (
        <div className="py-16 text-center text-xs font-bold text-slate-400">Loading visual analytics…</div>
      ) : section === "materials" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
            <KpiCard label="Stock Valuation" value={formatMoney(mat?.kpis?.valuationETB)} hint={`${mat?.kpis?.valuedMaterials ?? 0} valued · ${mat?.kpis?.unvaluedMaterials ?? 0} unvalued`} icon={Wallet} tone="blue" delay={0} />
            <KpiCard label="Issued Value" value={formatMoney(mat?.kpis?.issuedValueETB)} hint={`${formatMoney(mat?.kpis?.returnedValueETB)} returned`} icon={Package} tone="teal" delay={40} />
            <KpiCard label="Received Value" value={formatMoney(mat?.kpis?.receivedValueETB)} hint={`POs ${formatMoney(mat?.kpis?.poValueETB)}`} icon={TrendingUp} tone="emerald" delay={80} />
            <KpiCard label="Site Waste" value={`${mat?.kpis?.wastePct ?? 0}%`} hint={`${formatMoney(mat?.kpis?.wastedValueETB)} wasted`} icon={AlertTriangle} tone="rose" danger={(mat?.kpis?.wastePct || 0) > 10} delay={120} />
            <KpiCard label="Fulfilment Rate" value={`${mat?.funnel?.fulfilmentRatePct ?? 0}%`} hint={avgReviewDisplay} icon={Layers} tone="indigo" delay={160} />
            <KpiCard label="Dead Stock Value" value={formatMoney(mat?.kpis?.deadStockValueETB)} hint={`${mat?.kpis?.deadStockCount ?? 0} idle 180d+`} icon={Clock} tone="amber" danger={(mat?.kpis?.deadStockCount || 0) > 0} delay={200} />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            <div className={`${cardClass} xl:col-span-2`}>
              <div className="flex items-center justify-between gap-2 mb-3">
                <p className={cardTitle}>Value Flow — Received vs Issued vs Returned (ETB)</p>
                <TrendingUp className="w-4 h-4 text-[#2563eb]" />
              </div>
              <SmoothTrendChart
                idPrefix="mat-flow"
                isDark={isDark}
                labels={(mat?.trend || []).map((t) => t.label)}
                formatValue={(v) => formatMoney(v)}
                series={[
                  { label: "Received", color: PALETTE.emerald, values: (mat?.trend || []).map((t) => t.receiptsETB) },
                  { label: "Issued (SIV)", color: PALETTE.blue, values: (mat?.trend || []).map((t) => t.issuedETB) },
                  { label: "Returned", color: PALETTE.amber, values: (mat?.trend || []).map((t) => t.returnsETB) },
                ]}
              />
            </div>

            <div className={cardClass}>
              <p className={cardTitle}>Warehouse Stock Health</p>
              <div className="mt-3">
                <Donut
                  isDark={isDark}
                  centerValue={mat?.stockHealth ? mat.stockHealth.inStock + mat.stockHealth.lowStock + mat.stockHealth.outOfStock : 0}
                  centerLabel="catalogue items"
                  data={[
                    { label: "In stock", value: mat?.stockHealth?.inStock || 0, color: PALETTE.emerald },
                    { label: "Low stock", value: mat?.stockHealth?.lowStock || 0, color: PALETTE.amber },
                    { label: "Out of stock", value: mat?.stockHealth?.outOfStock || 0, color: PALETTE.rose },
                  ]}
                />
              </div>
              <p className={`${cardTitle} mt-5 mb-2.5`}>Category Valuation (ETB)</p>
              <HBars rows={(mat?.categories || []).slice(0, 5).map((c) => ({ label: c.category, value: c.valueETB, display: formatMoney(c.valueETB) }))} color={PALETTE.teal} />
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            <div className={cardClass}>
              <p className={cardTitle}>Procurement Performance Gauges</p>
              <div className="grid grid-cols-2 gap-3 mt-3">
                <RadialGauge label="PM Approval" value={mat?.funnel?.approvalRatePct} color={PALETTE.blue} isDark={isDark} />
                <RadialGauge label="Fulfilment" value={mat?.funnel?.fulfilmentRatePct} color={PALETTE.emerald} isDark={isDark} />
                <RadialGauge label="On-Time" value={mat?.deliveryPerf?.onTimeRatePct} color={PALETTE.teal} isDark={isDark} />
                <RadialGauge label="Clean Quality" value={cleanDeliveryPct} color={PALETTE.indigo} isDark={isDark} />
              </div>
            </div>

            <div className={cardClass}>
              <div className="flex items-center justify-between gap-2 mb-3">
                <p className={cardTitle}>Project Spend Comparison (Received vs Issued)</p>
                <BarChart3 className="w-4 h-4 text-[#2563eb]" />
              </div>
              <GroupedColumnChart
                items={mat?.byProject || []}
                isDark={isDark}
                formatValue={(v) => formatMoney(v)}
                seriesA={{ label: "Received", color: PALETTE.blue, get: (r) => r.receivedETB }}
                seriesB={{ label: "Issued", color: PALETTE.emerald, get: (r) => r.issuedETB }}
              />
            </div>

            <div className={cardClass}>
              <div className="flex items-center justify-between gap-2 mb-3">
                <p className={cardTitle}>Top Issued Materials</p>
                <Flame className="w-4 h-4 text-[#ff5c00]" />
              </div>
              <HBars
                rows={(mat?.velocity?.topIssued || []).slice(0, 6).map((r) => ({
                  label: r.name,
                  value: r.issuedQtyPeriod,
                  display: `${formatQty(r.issuedQtyPeriod, r.unit)}${r.issuedValueETB > 0 ? ` · ${formatCompact(r.issuedValueETB)}` : ""}`,
                }))}
                color={PALETTE.blue}
              />
            </div>
          </div>

          <div className={cardClass}>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <p className={cardTitle}>Project Material Breakdown</p>
                <p className="text-[11px] font-medium text-slate-400 mt-0.5">{matProjRows.length} project(s) with material activity</p>
              </div>
              <button onClick={() => downloadCsv("materials")} disabled={exporting === "materials"} className={`${btn} bg-[#2563eb] text-white hover:bg-blue-500 shadow-sm`}>
                <Download className="w-3.5 h-3.5" /> {exporting === "materials" ? "Exporting…" : "Export CSV"}
              </button>
            </div>

            {pagedMatProj.length === 0 ? (
              <p className="py-8 text-center text-xs font-semibold text-slate-400">No project material activity in this period.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {pagedMatProj.map((r, idx) => (
                  <div
                    key={r.projectId}
                    style={{ animationDelay: `${idx * 45}ms` }}
                    className={`rpt-fade-up rounded-2xl border border-l-4 border-l-[#2563eb] p-4 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md ${
                      isDark ? "border-slate-800 bg-slate-950/50" : "border-slate-200/80 bg-slate-50/70"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-black truncate text-slate-900 dark:text-white">{r.projectName}</p>
                        <p className="text-[10px] font-semibold text-slate-400 truncate">
                          {r.location || "Site"}{r.projectManagerName ? ` · PM ${r.projectManagerName}` : ""} · {r.requests} request(s)
                        </p>
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 ${r.wastePct > 10 ? "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300" : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"}`}>
                        {r.wastePct}% waste
                      </span>
                    </div>
                    <div className="mt-3 grid grid-cols-4 gap-2 text-center">
                      <div className={`rounded-xl p-2 ${isDark ? "bg-slate-900/60" : "bg-white border border-slate-200/60"}`}>
                        <span className="text-[9px] font-bold uppercase text-slate-400 block">Received</span>
                        <span className="text-[11px] font-black tabular-nums">{formatCompact(r.receivedETB)}</span>
                      </div>
                      <div className={`rounded-xl p-2 ${isDark ? "bg-slate-900/60" : "bg-white border border-slate-200/60"}`}>
                        <span className="text-[9px] font-bold uppercase text-slate-400 block">Issued</span>
                        <span className="text-[11px] font-black tabular-nums text-[#2563eb]">{formatCompact(r.issuedETB)}</span>
                      </div>
                      <div className={`rounded-xl p-2 ${isDark ? "bg-slate-900/60" : "bg-white border border-slate-200/60"}`}>
                        <span className="text-[9px] font-bold uppercase text-slate-400 block">Used</span>
                        <span className="text-[11px] font-black tabular-nums">{formatCompact(r.usedETB)}</span>
                      </div>
                      <div className={`rounded-xl p-2 ${isDark ? "bg-slate-900/60" : "bg-white border border-slate-200/60"}`}>
                        <span className="text-[9px] font-bold uppercase text-slate-400 block">At Site</span>
                        <span className="text-[11px] font-black tabular-nums text-[#16a34a]">{formatCompact(r.atSiteETB)}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {matProjRows.length > PAGE_SIZE && (
              <div className="pt-4 mt-4 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-400">
                  {(matProjPage - 1) * PAGE_SIZE + 1}–{Math.min(matProjPage * PAGE_SIZE, matProjRows.length)} of {matProjRows.length}
                </span>
                <div className="flex items-center gap-2">
                  <button type="button" disabled={matProjPage <= 1} onClick={() => setMatProjPage((p) => Math.max(1, p - 1))} className="flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer disabled:opacity-40">
                    <ChevronLeft className="w-4 h-4" /> Previous
                  </button>
                  <button type="button" disabled={matProjPage >= matProjPages} onClick={() => setMatProjPage((p) => Math.min(matProjPages, p + 1))} className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#2563eb] text-white text-xs font-bold cursor-pointer disabled:opacity-40">
                    Next <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : section === "equipment" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
            <KpiCard label="Fleet Utilisation" value={`${eq?.kpis?.utilizationPct ?? 0}%`} hint="of deployable fleet" icon={Gauge} tone="blue" delay={0} />
            <KpiCard label="Daily Rental Burn" value={formatMoney(eq?.kpis?.dailyRentalBurnETB)} hint="rented units on site" icon={Truck} tone="amber" delay={40} />
            <KpiCard label="Rental Accrual" value={formatMoney(eq?.kpis?.accrualRentedETB)} hint={`${eq?.kpis?.dispatchesRented ?? 0} rented dispatches`} icon={Wallet} tone="amber" delay={80} />
            <KpiCard label="Company Internal" value={formatMoney(eq?.kpis?.accrualCompanyETB)} hint={`${eq?.kpis?.dispatchesCompany ?? 0} company dispatches`} icon={Building2} tone="indigo" delay={120} />
            <KpiCard label="Operating Hours" value={`${Number(eq?.kpis?.operatingHours || 0).toLocaleString()}h`} hint={`${formatCompact(eq?.kpis?.fuelLiters)}L fuel`} icon={Activity} tone="emerald" delay={160} />
            <KpiCard label="Maintenance" value={`${Number(eq?.kpis?.downtimeHours || 0).toLocaleString()}h`} hint={`${eq?.kpis?.maintenanceReports ?? 0} reports · ${formatMoney(eq?.kpis?.maintenanceCostETB)}`} icon={Wrench} tone="rose" danger={(eq?.kpis?.downtimeHours || 0) > 0} delay={200} />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            <div className={cardClass}>
              <p className={cardTitle}>Fleet Composition (Rented + Company)</p>
              <div className="mt-3">
                <Donut
                  isDark={isDark}
                  centerValue={eq?.kpis?.fleetTotal ?? 0}
                  centerLabel="registered units"
                  data={fleetDonutData}
                />
              </div>
            </div>

            <div className={cardClass}>
              <p className={cardTitle}>Project Fleet Utilisation</p>
              <div className="mt-3">
                <UtilizationStack rows={(eq?.fleet?.byProjectUtil || []).slice(0, 6)} isDark={isDark} />
              </div>
            </div>

            <div className={cardClass}>
              <p className={cardTitle}>Rental Accrual by Supplier</p>
              <div className="mt-3">
                <HBars rows={(eq?.accrual?.bySupplier || []).slice(0, 5).map((r) => ({ label: r.supplierName, value: r.accruedETB, display: formatMoney(r.accruedETB) }))} color={PALETTE.amber} />
              </div>
              <p className={`${cardTitle} mt-5 mb-2.5`}>Accrual by Category</p>
              <HBars rows={(eq?.accrual?.byCategory || []).slice(0, 4).map((r) => ({ label: r.category.replace(/_/g, " "), value: r.rentedETB + r.companyETB, display: formatMoney(r.rentedETB + r.companyETB) }))} color={PALETTE.indigo} />
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <div className={cardClass}>
              <p className={cardTitle}>Cost Accrual Trend — Rented vs Company (ETB)</p>
              <div className="mt-3">
                <SmoothTrendChart
                  idPrefix="eq-accrual"
                  isDark={isDark}
                  labels={(eq?.accrual?.monthly || []).map((t) => t.label)}
                  formatValue={(v) => formatMoney(v)}
                  series={[
                    { label: "Rented accrual", color: PALETTE.amber, values: (eq?.accrual?.monthly || []).map((t) => t.rentedETB) },
                    { label: "Company internal", color: PALETTE.indigo, values: (eq?.accrual?.monthly || []).map((t) => t.companyETB) },
                  ]}
                />
              </div>
            </div>

            <div className={cardClass}>
              <div className="flex items-center justify-between gap-2 mb-3">
                <p className={cardTitle}>Most-Worked Units (Operating Hours)</p>
                <Activity className="w-4 h-4 text-[#16a34a]" />
              </div>
              <HBars
                rows={(eq?.hours?.topUnits || []).slice(0, 6).map((u) => ({
                  label: `${u.code} · ${u.name}`,
                  value: u.hours,
                  display: `${Number(u.hours).toLocaleString()}h`,
                }))}
                color={PALETTE.emerald}
              />
            </div>
          </div>

          <div className={cardClass}>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <p className={cardTitle}>Equipment Activity by Project</p>
                <p className="text-[11px] font-medium text-slate-400 mt-0.5">{eqProjRows.length} project(s) with fleet activity</p>
              </div>
              <button onClick={() => downloadCsv("equipment")} disabled={exporting === "equipment"} className={`${btn} bg-[#2563eb] text-white hover:bg-blue-500 shadow-sm`}>
                <Download className="w-3.5 h-3.5" /> {exporting === "equipment" ? "Exporting…" : "Export CSV"}
              </button>
            </div>

            {pagedEqProj.length === 0 ? (
              <p className="py-8 text-center text-xs font-semibold text-slate-400">No equipment activity in this period.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {pagedEqProj.map((r, idx) => (
                  <div
                    key={r.projectId}
                    style={{ animationDelay: `${idx * 45}ms` }}
                    className={`rpt-fade-up rounded-2xl border border-l-4 border-l-[#ff5c00] p-4 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md ${
                      isDark ? "border-slate-800 bg-slate-950/50" : "border-slate-200/80 bg-slate-50/70"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-black truncate text-slate-900 dark:text-white">{r.projectName}</p>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-blue-50 text-[#2563eb] dark:bg-blue-950/50 dark:text-blue-300 shrink-0">
                        {r.deployedNow} deployed
                      </span>
                    </div>
                    <div className="mt-3 grid grid-cols-4 gap-2 text-center">
                      <div className={`rounded-xl p-2 ${isDark ? "bg-slate-900/60" : "bg-white border border-slate-200/60"}`}>
                        <span className="text-[9px] font-bold uppercase text-slate-400 block">Rental</span>
                        <span className="text-[11px] font-black tabular-nums text-[#ff5c00]">{formatCompact(r.rentedAccrualETB)}</span>
                      </div>
                      <div className={`rounded-xl p-2 ${isDark ? "bg-slate-900/60" : "bg-white border border-slate-200/60"}`}>
                        <span className="text-[9px] font-bold uppercase text-slate-400 block">Company</span>
                        <span className="text-[11px] font-black tabular-nums text-indigo-600 dark:text-indigo-400">{formatCompact(r.companyAccrualETB)}</span>
                      </div>
                      <div className={`rounded-xl p-2 ${isDark ? "bg-slate-900/60" : "bg-white border border-slate-200/60"}`}>
                        <span className="text-[9px] font-bold uppercase text-slate-400 block">Hours</span>
                        <span className="text-[11px] font-black tabular-nums">{Number(r.operatingHours).toLocaleString()}h</span>
                      </div>
                      <div className={`rounded-xl p-2 ${isDark ? "bg-slate-900/60" : "bg-white border border-slate-200/60"}`}>
                        <span className="text-[9px] font-bold uppercase text-slate-400 block">Maint.</span>
                        <span className="text-[11px] font-black tabular-nums">{r.maintenanceReports}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {eqProjRows.length > PAGE_SIZE && (
              <div className="pt-4 mt-4 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-400">
                  {(eqProjPage - 1) * PAGE_SIZE + 1}–{Math.min(eqProjPage * PAGE_SIZE, eqProjRows.length)} of {eqProjRows.length}
                </span>
                <div className="flex items-center gap-2">
                  <button type="button" disabled={eqProjPage <= 1} onClick={() => setEqProjPage((p) => Math.max(1, p - 1))} className="flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer disabled:opacity-40">
                    <ChevronLeft className="w-4 h-4" /> Previous
                  </button>
                  <button type="button" disabled={eqProjPage >= eqProjPages} onClick={() => setEqProjPage((p) => Math.min(eqProjPages, p + 1))} className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#2563eb] text-white text-xs font-bold cursor-pointer disabled:opacity-40">
                    Next <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <KpiCard label="Active Suppliers" value={suppliers.length} hint="material & rental vendors" icon={Building2} tone="blue" delay={0} />
            <KpiCard label="Average Score" value={`${avgSupplierScore} / 100`} hint="delivery & quality index" icon={Award} tone="emerald" delay={40} />
            <KpiCard label="Material Vendors" value={suppliers.filter((s) => s.hasMaterial).length} hint="material POs & deliveries" icon={Package} tone="teal" delay={80} />
            <KpiCard label="Rental Vendors" value={suppliers.filter((s) => s.hasRental).length} hint="equipment hire partners" icon={Truck} tone="amber" delay={120} />
          </div>

          <div className={cardClass}>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <p className={`${cardTitle} flex items-center gap-1.5`}><Award className="w-3.5 h-3.5 text-[#2563eb]" /> Supplier Performance Scorecards</p>
                <p className="text-[11px] font-medium text-slate-400 mt-0.5">Ranked by on-time delivery, defect/rejection rate, and order fulfilment.</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className={`flex h-9 items-center gap-2 rounded-xl border px-3 ${isDark ? "border-slate-700 bg-[#091426]" : "border-slate-200 bg-slate-50"}`}>
                  <Search className="h-3.5 w-3.5 text-slate-400" />
                  <input
                    value={supSearch}
                    onChange={(e) => setSupSearch(e.target.value)}
                    placeholder="Filter supplier…"
                    className="bg-transparent text-xs font-medium outline-none w-40 placeholder:text-slate-400"
                  />
                </div>
                <button onClick={() => downloadCsv("suppliers")} disabled={exporting === "suppliers"} className={`${btn} bg-[#2563eb] text-white hover:bg-blue-500 shadow-sm`}>
                  <Download className="w-3.5 h-3.5" /> {exporting === "suppliers" ? "Exporting…" : "Export CSV"}
                </button>
              </div>
            </div>

            {pagedSuppliers.length === 0 ? (
              <p className="py-8 text-center text-xs font-semibold text-slate-400">No suppliers match the current filter.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {pagedSuppliers.map((s, idx) => {
                  const scoreColor = s.score >= 75 ? PALETTE.emerald : s.score >= 50 ? PALETTE.amber : PALETTE.rose;
                  return (
                    <div
                      key={s.supplierName}
                      style={{ animationDelay: `${idx * 45}ms` }}
                      className={`rpt-fade-up rounded-2xl border p-4 flex items-center gap-4 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md ${
                        isDark ? "border-slate-800 bg-slate-950/50" : "border-slate-200/80 bg-slate-50/70"
                      }`}
                    >
                      <RadialGauge label="Score" value={s.score} color={scoreColor} isDark={isDark} size={74} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-sm font-black truncate text-slate-900 dark:text-white">{s.supplierName}</p>
                          {s.hasMaterial && <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-blue-50 text-[#2563eb] dark:bg-blue-950/60 dark:text-blue-300">Material</span>}
                          {s.hasRental && <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-orange-50 text-[#ff5c00] dark:bg-orange-950/60 dark:text-orange-300">Rental</span>}
                        </div>
                        <div className="mt-2.5 grid grid-cols-4 gap-2 text-center">
                          <div className={`rounded-xl p-1.5 ${isDark ? "bg-slate-900/60" : "bg-white border border-slate-200/60"}`}>
                            <span className="text-[9px] font-bold uppercase text-slate-400 block">Orders</span>
                            <span className="text-[11px] font-black tabular-nums">{s.orders}</span>
                          </div>
                          <div className={`rounded-xl p-1.5 ${isDark ? "bg-slate-900/60" : "bg-white border border-slate-200/60"}`}>
                            <span className="text-[9px] font-bold uppercase text-slate-400 block">Value</span>
                            <span className="text-[11px] font-black tabular-nums">{formatCompact(s.orderValueETB)}</span>
                          </div>
                          <div className={`rounded-xl p-1.5 ${isDark ? "bg-slate-900/60" : "bg-white border border-slate-200/60"}`}>
                            <span className="text-[9px] font-bold uppercase text-slate-400 block">On-Time</span>
                            <span className="text-[11px] font-black tabular-nums text-[#16a34a]">{s.onTimePct}%</span>
                          </div>
                          <div className={`rounded-xl p-1.5 ${isDark ? "bg-slate-900/60" : "bg-white border border-slate-200/60"}`}>
                            <span className="text-[9px] font-bold uppercase text-slate-400 block">Reject</span>
                            <span className={`text-[11px] font-black tabular-nums ${s.rejectionPct > 5 ? "text-rose-500" : ""}`}>{s.rejectionPct}%</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {filteredSuppliers.length > PAGE_SIZE && (
              <div className="pt-4 mt-4 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-400">
                  {(supPage - 1) * PAGE_SIZE + 1}–{Math.min(supPage * PAGE_SIZE, filteredSuppliers.length)} of {filteredSuppliers.length}
                </span>
                <div className="flex items-center gap-2">
                  <button type="button" disabled={supPage <= 1} onClick={() => setSupPage((p) => Math.max(1, p - 1))} className="flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer disabled:opacity-40">
                    <ChevronLeft className="w-4 h-4" /> Previous
                  </button>
                  <button type="button" disabled={supPage >= supPages} onClick={() => setSupPage((p) => Math.min(supPages, p + 1))} className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#2563eb] text-white text-xs font-bold cursor-pointer disabled:opacity-40">
                    Next <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 z-[80]">
          <div className={`rpt-pop px-4 py-3 rounded-2xl shadow-xl text-xs font-bold text-white max-w-sm ${toast.tone === "error" ? "bg-rose-600" : "bg-[#16a34a]"}`}>{toast.message}</div>
        </div>
      )}
    </div>
  );
}

