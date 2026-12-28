import { useState, useEffect, useMemo, useRef } from "react";
import {
  BrainCircuit,
  AlertTriangle,
  CheckCircle2,
  ShieldCheck,
  Search,
  Layers,
  ChevronDown,
  Check,
  Clock,
  Activity,
  MapPin,
  Info,
  Play,
  Loader2,
  Package,
  Wrench,
  Users,
  Receipt,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { aiApi } from "../../services/aiApi.js";

const formatETB = (val = 0) => {
  const num = Number(val || 0);
  if (Math.abs(num) >= 1_000_000) return `ETB ${(num / 1_000_000).toFixed(2)}M`;
  return `ETB ${num.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
};

const getCostOutcome = (ca) => {
  if (!ca || ca.status !== "PREDICTED") return "PENDING";
  const pct = Number(ca.projectedVariancePercent || 0);
  if (pct > 5) return "OVERRUN";
  if (pct < 0) return "UNDERRUN";
  return "NORMAL";
};

const getOutcomeBadge = (outcome) => {
  switch (outcome) {
    case "OVERRUN":
      return { cls: "bg-[#ff5c00]/15 text-[#ff5c00] border-[#ff5c00]/30", label: "OVERRUN" };
    case "UNDERRUN":
      return { cls: "bg-[#16a34a]/15 text-[#16a34a] border-[#16a34a]/30", label: "UNDERRUN" };
    case "NORMAL":
      return { cls: "bg-[#2daebf]/15 text-[#2daebf] border-[#2daebf]/30", label: "NORMAL (ON BUDGET)" };
    default:
      return { cls: "bg-slate-500/15 text-slate-400 border-slate-500/30", label: "AWAITING DATA" };
  }
};

function FilterPopover({ label, value, options, onChange, icon: Icon, isDark }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const close = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const selected = options.find((o) => o.value === value);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
          value !== "ALL"
            ? "bg-[#2563eb]/10 border-[#2563eb]/40 text-[#2563eb]"
            : isDark
            ? "bg-slate-900/90 border-slate-800 text-slate-200 hover:border-slate-700"
            : "bg-white border-slate-200 text-slate-700 hover:border-slate-300 shadow-sm"
        }`}
      >
        {Icon && <Icon className="w-3.5 h-3.5 shrink-0 opacity-80" />}
        <span className="max-w-[170px] truncate">{selected ? selected.label : label}</span>
        <ChevronDown className={`w-3.5 h-3.5 opacity-60 transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div
          className={`absolute right-0 mt-2 w-60 rounded-2xl border backdrop-blur-xl shadow-2xl z-40 overflow-hidden p-1.5 space-y-0.5 ${
            isDark ? "bg-slate-950/95 border-slate-800" : "bg-white/95 border-slate-200"
          }`}
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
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
      )}
    </div>
  );
}

let _cachedAiInsights = null;

export default function GMAiInsightsPage() {
  const { isDark } = useTheme();

  const [insights, setInsights] = useState(_cachedAiInsights || []);
  const [loading, setLoading] = useState(!_cachedAiInsights);
  const [error, setError] = useState("");
  const [outcomeFilter, setOutcomeFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [runningIds, setRunningIds] = useState({});
  const [runningAll, setRunningAll] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    let active = true;
    (async () => {
      if (!_cachedAiInsights) setLoading(true);
      setError("");
      const res = await aiApi.getAllInsights();
      if (!active) return;
      if (res.success && Array.isArray(res.data)) {
        _cachedAiInsights = res.data;
        setInsights(res.data);
      } else if (!_cachedAiInsights) {
        setError(res.error || "Failed to load AI cost predictions.");
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  const runProjectPrediction = async (projectId) => {
    setRunningIds((prev) => ({ ...prev, [projectId]: true }));
    try {
      const costRes = await aiApi.getCostPrediction(projectId);
      if (costRes.success) {
        setInsights((prev) =>
          prev.map((item) => (item.projectId === projectId ? { ...item, costAnalysis: costRes.data } : item))
        );
        showToast("success", "Cost prediction updated from latest snapshot data.");
      } else {
        showToast("error", costRes.error || "Unable to run cost prediction.");
      }
    } finally {
      setRunningIds((prev) => ({ ...prev, [projectId]: false }));
    }
  };

  const runAllPredictions = async () => {
    if (!insights.length || runningAll) return;
    setRunningAll(true);
    try {
      const updated = await Promise.all(
        insights.map(async (item) => {
          const costRes = await aiApi.getCostPrediction(item.projectId);
          return {
            ...item,
            costAnalysis: costRes.success ? costRes.data : item.costAnalysis,
          };
        })
      );
      setInsights(updated);
      showToast("success", `Re-evaluated ML cost predictions for ${updated.length} projects.`);
    } finally {
      setRunningAll(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return insights.filter((p) => {
      const ca = p.costAnalysis;
      const outcome = getCostOutcome(ca);
      if (outcomeFilter !== "ALL" && outcome !== outcomeFilter) return false;
      if (q) {
        const hay = `${p.projectName || ""} ${p.projectCode || ""} ${p.location || ""} ${ca?.inferredProjectType || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [insights, outcomeFilter, search]);

  const cardSurface = isDark
    ? "bg-slate-900/75 border-slate-800/90 text-slate-100"
    : "bg-white border-slate-200/90 text-slate-900 shadow-sm";

  if (loading) {
    return (
      <div className="space-y-5 animate-pulse">
        <div className="h-12 rounded-2xl bg-slate-200/60 dark:bg-slate-800/60 w-80" />
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-56 rounded-3xl bg-slate-200/60 dark:bg-slate-800/60" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      <style>{`
        @keyframes gmFadeUp {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .gm-fade-up { animation: gmFadeUp 0.42s cubic-bezier(0.16, 1, 0.3, 1) both; }
      `}</style>

      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-5 py-3.5 rounded-2xl shadow-2xl border text-xs font-bold ${
            toast.type === "success"
              ? "bg-[#16a34a] text-white border-emerald-400/30"
              : "bg-rose-600 text-white border-rose-400/30"
          }`}
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>{toast.message}</span>
        </div>
      )}

      {/* Header + Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl font-black tracking-tight flex items-center gap-2.5">
              <BrainCircuit className="w-6 h-6 text-[#2563eb]" />
              <span>AI Cost Prediction</span>
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-[#2563eb]/15 text-[#2563eb] border border-[#2563eb]/30">
              HistGradientBoostingRegressor
            </span>
          </div>
          <p className="text-xs font-medium text-slate-400 mt-1">
            Auto-syncs when new expenses or progress arrive · Shows category actuals, AI predicted final cost, overrun/underrun status, and ML analysis per project
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <FilterPopover
            label="All Outcomes"
            value={outcomeFilter}
            icon={Layers}
            isDark={isDark}
            onChange={setOutcomeFilter}
            options={[
              { value: "ALL", label: "All Outcomes" },
              { value: "OVERRUN", label: "Overrun (>+5%)" },
              { value: "NORMAL", label: "Normal (0% to +5%)" },
              { value: "UNDERRUN", label: "Underrun (<0%)" },
              { value: "PENDING", label: "Awaiting Data" },
            ]}
          />

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search project or city..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={`pl-9 pr-3 py-2 rounded-xl border text-xs focus:outline-none focus:border-[#2563eb] ${
                isDark ? "bg-slate-950 border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900 shadow-sm"
              }`}
            />
          </div>

          <button
            type="button"
            disabled={runningAll || insights.length === 0}
            onClick={runAllPredictions}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#2563eb] hover:bg-blue-500 text-white text-xs font-bold shadow-md shadow-blue-600/20 transition-all cursor-pointer disabled:opacity-60"
          >
            {runningAll ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
            <span>{runningAll ? "Predicting All..." : "Re-run All"}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl border border-rose-500/30 bg-rose-500/10 text-rose-500 text-xs font-bold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Per-Project AI Cost Prediction Cards */}
      {filtered.length === 0 ? (
        <div className={`rounded-3xl border p-12 text-center text-xs text-slate-400 ${cardSurface}`}>
          No projects match your current filter.
        </div>
      ) : (
        <div className="space-y-5 gm-fade-up">
          {filtered.map((p) => {
            const ca = p.costAnalysis || {};
            const outcome = getCostOutcome(ca);
            const badge = getOutcomeBadge(outcome);
            const predicted = outcome !== "PENDING";
            const breakdown = ca.categoryBreakdown || {};
            const variance = Number(ca.projectedVariance || 0);
            const variancePct = Number(ca.projectedVariancePercent || 0);

            return (
              <div
                key={p.projectId}
                className={`relative overflow-hidden rounded-3xl border border-l-4 p-6 space-y-5 ${cardSurface} ${
                  outcome === "OVERRUN"
                    ? "border-l-[#ff5c00]"
                    : outcome === "UNDERRUN"
                    ? "border-l-[#16a34a]"
                    : outcome === "NORMAL"
                    ? "border-l-[#2daebf]"
                    : "border-l-slate-400"
                }`}
              >
                {/* Project Header Row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-black bg-[#2563eb]/12 text-[#2563eb]">
                        {p.projectCode}
                      </span>
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${badge.cls}`}>
                        {badge.label}
                      </span>
                      {ca.inferredCity && (
                        <span className="text-[11px] font-bold text-slate-400 inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3" /> {ca.inferredCity}
                        </span>
                      )}
                      {ca.inferredProjectType && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-500/10 text-slate-400">
                          {ca.inferredProjectType}
                        </span>
                      )}
                      {ca.snapshotStage && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#2daebf]/10 text-[#2daebf]">
                          Stage {ca.snapshotStage}/8 ({ca.progressPercent ?? 0}% progress)
                        </span>
                      )}
                    </div>
                    <h2 className="text-lg font-black tracking-tight">{p.projectName}</h2>
                  </div>

                  <div className="flex items-center gap-3 self-start sm:self-center">
                    {ca.lastPredictedAt && (
                      <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(ca.lastPredictedAt).toLocaleString()}
                      </span>
                    )}
                    <button
                      type="button"
                      disabled={Boolean(runningIds[p.projectId])}
                      onClick={() => runProjectPrediction(p.projectId)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2563eb]/10 text-[#2563eb] hover:bg-[#2563eb] hover:text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {runningIds[p.projectId] ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Play className="w-3.5 h-3.5" />
                      )}
                      <span>{runningIds[p.projectId] ? "Predicting..." : predicted ? "Re-run" : "Predict"}</span>
                    </button>
                  </div>
                </div>

                {predicted ? (
                  <>
                    {/* Row 1: Approved Budget | Actual Spent | AI Predicted Final Cost | Difference & Outcome */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                      <div className={`p-4 rounded-2xl border ${isDark ? "bg-slate-950/60 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                        <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Approved Budget</p>
                        <p className="text-lg font-black tabular-nums mt-1">{formatETB(ca.approvedBudget)}</p>
                      </div>

                      <div className={`p-4 rounded-2xl border ${isDark ? "bg-slate-950/60 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                        <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Actual Cost Used</p>
                        <p className="text-lg font-black tabular-nums mt-1">{formatETB(ca.currentSpending)}</p>
                      </div>

                      <div className={`p-4 rounded-2xl border ${isDark ? "bg-[#2563eb]/10 border-[#2563eb]/30" : "bg-[#2563eb]/[0.05] border-[#2563eb]/25"}`}>
                        <p className="text-[10px] font-black uppercase tracking-wider text-[#2563eb]">AI Predicted Cost</p>
                        <p className="text-lg font-black tabular-nums text-[#2563eb] mt-1">{formatETB(ca.projectedFinalCost)}</p>
                      </div>

                      <div className={`p-4 rounded-2xl border ${isDark ? "bg-slate-950/60 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                        <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Variance &amp; Outcome</p>
                        <p
                          className={`text-base font-black tabular-nums mt-1 ${
                            outcome === "OVERRUN"
                              ? "text-[#ff5c00]"
                              : outcome === "UNDERRUN"
                              ? "text-[#16a34a]"
                              : "text-[#2daebf]"
                          }`}
                        >
                          {variance >= 0 ? "+" : ""}{formatETB(variance)} ({variancePct >= 0 ? "+" : ""}{variancePct}%)
                        </p>
                      </div>
                    </div>

                    {/* Row 2: Actual Cost Breakdown (Material, Equipment, Workforce, Other) */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                      <div className={`px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-2 ${isDark ? "bg-slate-950/40 border-slate-800" : "bg-slate-50/80 border-slate-200"}`}>
                        <span className="inline-flex items-center gap-1.5 text-slate-400 font-bold">
                          <Package className="w-3.5 h-3.5 text-[#2563eb]" /> Material
                        </span>
                        <span className="font-black tabular-nums">{formatETB(breakdown.materials || 0)}</span>
                      </div>

                      <div className={`px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-2 ${isDark ? "bg-slate-950/40 border-slate-800" : "bg-slate-50/80 border-slate-200"}`}>
                        <span className="inline-flex items-center gap-1.5 text-slate-400 font-bold">
                          <Wrench className="w-3.5 h-3.5 text-[#ff5c00]" /> Equipment
                        </span>
                        <span className="font-black tabular-nums">{formatETB(breakdown.equipment || 0)}</span>
                      </div>

                      <div className={`px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-2 ${isDark ? "bg-slate-950/40 border-slate-800" : "bg-slate-50/80 border-slate-200"}`}>
                        <span className="inline-flex items-center gap-1.5 text-slate-400 font-bold">
                          <Users className="w-3.5 h-3.5 text-[#16a34a]" /> Workforce
                        </span>
                        <span className="font-black tabular-nums">{formatETB(breakdown.labor || 0)}</span>
                      </div>

                      <div className={`px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-2 ${isDark ? "bg-slate-950/40 border-slate-800" : "bg-slate-50/80 border-slate-200"}`}>
                        <span className="inline-flex items-center gap-1.5 text-slate-400 font-bold">
                          <Receipt className="w-3.5 h-3.5 text-[#2daebf]" /> Other
                        </span>
                        <span className="font-black tabular-nums">{formatETB(breakdown.other || 0)}</span>
                      </div>
                    </div>

                    {/* Row 3: AI Analysis (Drivers + Recommended Actions) */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
                      <div className={`p-4 rounded-2xl border space-y-2 ${isDark ? "bg-slate-950/50 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                        <p className="text-[11px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                          <Activity className="w-3.5 h-3.5 text-[#2563eb]" />
                          AI Cost Analysis (CPI: {ca.cpi ?? "—"} · Confidence: {Math.round((ca.confidenceScore || 0) * 100)}%)
                        </p>
                        <ul className="space-y-1 list-disc list-inside text-slate-500 dark:text-slate-300">
                          {(ca.contributingFactors || []).map((f, i) => (
                            <li key={i}>{f}</li>
                          ))}
                        </ul>
                      </div>

                      <div className={`p-4 rounded-2xl border space-y-2 ${isDark ? "bg-slate-950/50 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                        <p className="text-[11px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                          <ShieldCheck className="w-3.5 h-3.5 text-[#16a34a]" />
                          Recommended Executive Action
                        </p>
                        <ul className="space-y-1 list-disc list-inside text-slate-500 dark:text-slate-300">
                          {(ca.recommendedActions || []).map((a, i) => (
                            <li key={i}>{a}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="p-4 rounded-2xl border border-[#ff5c00]/30 bg-[#ff5c00]/10 text-[#ff5c00] text-xs font-bold flex items-start gap-2.5">
                    <Info className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      Approved Budget: {formatETB(ca.approvedBudget || p.budget)} · Actual Spent: {formatETB(ca.currentSpending || 0)} —{" "}
                      {ca.message || "Minimum 3 approved expense records required for ML cost prediction."}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
