import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  ClipboardCheck,
  Wallet,
  Package,
  ShieldAlert,
  Wrench,
  Truck,
  Plus,
  RefreshCw,
  ArrowUpRight,
  ArrowRight,
  Clock,
  Activity,
  PieChart,
  BarChart3,
  AlertTriangle,
  X,
  PackageMinus,
  Building2,
  TrendingUp,
} from "lucide-react";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { notificationsApi } from "../../services/notificationsApi.js";
import { procurementService } from "../../services/procurement/procurementService.js";
import { procurementRequestService } from "../../services/procurement/requestService.js";
import { procurementPurchaseOrderService } from "../../services/procurement/purchaseOrderService.js";
import { goodsReceivingService } from "../../services/procurement/goodsReceivingService.js";
import { issuanceService } from "../../services/procurement/issuanceService.js";
import { reportsService } from "../../services/procurement/reportsService.js";

const formatETB = (val = 0) => {
  const num = Number(val || 0);
  if (Math.abs(num) >= 1_000_000) return `ETB ${(num / 1_000_000).toFixed(2)}M`;
  return `ETB ${num.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
};

function ProgressRing({ percent = 0, size = 54, stroke = 5, color = "#2563eb", isDark }) {
  const pct = Math.max(0, Math.min(100, Math.round(percent)));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (pct / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={isDark ? "#1e293b" : "#e2e8f0"}
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <span className="absolute text-[11px] font-black tabular-nums">{pct}%</span>
    </div>
  );
}

function OrderStatusDonut({ poStats, totalOrders, isDark }) {
  const [activeIdx, setActiveIdx] = useState(null);

  const segments = [
    { key: "ISSUED", label: "Issued", value: poStats?.issued || 0, color: "#2daebf" },
    { key: "PENDING_GM", label: "Pending GM", value: poStats?.pendingGm || 0, color: "#2563eb" },
    { key: "DELIVERED", label: "Delivered", value: (poStats?.delivered || 0) + (poStats?.closed || 0), color: "#16a34a" },
    { key: "PARTIAL", label: "Partly Delivered", value: poStats?.partiallyDelivered || 0, color: "#ff5c00" },
    { key: "DRAFT", label: "Draft", value: poStats?.draft || 0, color: "#64748b" },
  ].filter((s) => s.value > 0);

  const size = 196;
  const stroke = 26;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  const activeSeg = activeIdx !== null ? segments[activeIdx] : null;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={isDark ? "#1e293b" : "#f1f5f9"}
            strokeWidth={stroke}
          />
          {segments.map((seg, idx) => {
            const pct = totalOrders > 0 ? seg.value / totalOrders : 0;
            const dashLen = pct * circumference;
            const dashOffset = -cumulative * circumference;
            cumulative += pct;
            const isActive = activeIdx === idx;
            return (
              <circle
                key={seg.key}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={isActive ? stroke + 5 : stroke}
                strokeDasharray={`${dashLen} ${circumference}`}
                strokeDashoffset={dashOffset}
                className="transition-all duration-300 cursor-pointer"
                style={{ opacity: activeIdx === null || isActive ? 1 : 0.4 }}
                onMouseEnter={() => setActiveIdx(idx)}
                onMouseLeave={() => setActiveIdx(null)}
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
            {activeSeg ? activeSeg.label : "Total Orders"}
          </span>
          <span className="text-2xl font-black mt-0.5 tabular-nums">
            {activeSeg ? activeSeg.value : totalOrders}
          </span>
        </div>
      </div>

      <div className="flex-1 w-full divide-y divide-slate-200/60 dark:divide-slate-800/70">
        {segments.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-6">No purchase orders found.</p>
        ) : (
          segments.map((seg, idx) => {
            const pct = totalOrders > 0 ? Math.round((seg.value / totalOrders) * 100) : 0;
            return (
              <div
                key={seg.key}
                onMouseEnter={() => setActiveIdx(idx)}
                onMouseLeave={() => setActiveIdx(null)}
                className={`flex items-center justify-between gap-3 py-2 px-2.5 rounded-lg transition-colors cursor-pointer ${
                  activeIdx === idx ? (isDark ? "bg-slate-800/80" : "bg-slate-100") : ""
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: seg.color }} />
                  <span className="text-xs font-bold">{seg.label}</span>
                </div>
                <div className="flex items-center gap-3 tabular-nums">
                  <span className="text-[11px] font-bold text-slate-400">{pct}%</span>
                  <span className="text-xs font-black w-6 text-right">{seg.value}</span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

let _cachedProcDash = null;

export default function ProcurementDashboardPage() {
  const { user } = useAuth();
  const { isDark } = useTheme();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(!_cachedProcDash);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [showActionModal, setShowActionModal] = useState(false);

  const [projects, setProjects] = useState(_cachedProcDash?.projects || []);
  const [matAwaiting, setMatAwaiting] = useState(_cachedProcDash?.matAwaiting || []);
  const [matAwaitStats, setMatAwaitStats] = useState(_cachedProcDash?.matAwaitStats || {});
  const [eqAwaiting, setEqAwaiting] = useState(_cachedProcDash?.eqAwaiting || []);
  const [eqAwaitStats, setEqAwaitStats] = useState(_cachedProcDash?.eqAwaitStats || {});
  const [matOrders, setMatOrders] = useState(_cachedProcDash?.matOrders || []);
  const [eqOrders, setEqOrders] = useState(_cachedProcDash?.eqOrders || []);
  const [poStats, setPoStats] = useState(_cachedProcDash?.poStats || {});
  const [deliveries, setDeliveries] = useState(_cachedProcDash?.deliveries || []);
  const [grnStats, setGrnStats] = useState(_cachedProcDash?.grnStats || {});
  const [edinStats, setEdinStats] = useState(_cachedProcDash?.edinStats || {});
  const [readyToIssue, setReadyToIssue] = useState(_cachedProcDash?.readyToIssue || []);
  const [issuanceStats, setIssuanceStats] = useState(_cachedProcDash?.issuanceStats || {});
  const [activeUnits, setActiveUnits] = useState(_cachedProcDash?.activeUnits || []);
  const [activeStats, setActiveStats] = useState(_cachedProcDash?.activeStats || {});
  const [dashStats, setDashStats] = useState(_cachedProcDash?.dashStats || null);
  const [repMat, setRepMat] = useState(_cachedProcDash?.repMat || null);
  const [repEq, setRepEq] = useState(_cachedProcDash?.repEq || null);
  const [supplierReport, setSupplierReport] = useState(_cachedProcDash?.supplierReport || null);
  const [suppliersList, setSuppliersList] = useState(_cachedProcDash?.suppliersList || []);
  const [unreadTotal, setUnreadTotal] = useState(_cachedProcDash?.unreadTotal || 0);

  const fetchMetrics = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else if (!_cachedProcDash) setLoading(true);
    setError("");

    try {
      // Phase 1: Fast core operational data (small page limits for instant first paint)
      const phase1 = await Promise.allSettled([
        reportsService.getMeta(),
        procurementRequestService.listMaterialRequests({ queue: "awaiting", limit: 10 }),
        procurementRequestService.listEquipmentRequests({ queue: "awaiting", limit: 10 }),
        procurementPurchaseOrderService.listPurchaseOrders({ section: "materials", queue: "all", limit: 20 }),
        procurementPurchaseOrderService.listPurchaseOrders({ section: "equipment", queue: "all", limit: 20 }),
        goodsReceivingService.listMaterialDeliveries({ queue: "all", limit: 15 }),
        goodsReceivingService.listEquipmentReceipts({ queue: "awaiting", limit: 1 }),
        issuanceService.listMaterialQueue({ queue: "ready", limit: 10 }),
        issuanceService.listActiveEquipment({ limit: 15 }),
        procurementService.getDashboardStats(),
        notificationsApi.getNotifications({ section: "materials", limit: 1 }),
        notificationsApi.getNotifications({ section: "equipment", limit: 1 }),
      ]);

      const pick = (arr, idx) => {
        const s = arr[idx];
        return s?.status === "fulfilled" && s.value?.success ? s.value.data : null;
      };

      const nextCache = { ...(_cachedProcDash || {}) };

      const meta = pick(phase1, 0);
      if (meta) { setProjects(meta.projects || []); nextCache.projects = meta.projects || []; }
      const matReq = pick(phase1, 1);
      if (matReq) {
        setMatAwaiting(matReq.requests || []);
        setMatAwaitStats(matReq.stats || {});
        nextCache.matAwaiting = matReq.requests || [];
        nextCache.matAwaitStats = matReq.stats || {};
      }
      const eqReq = pick(phase1, 2);
      if (eqReq) {
        setEqAwaiting(eqReq.requests || []);
        setEqAwaitStats(eqReq.stats || {});
        nextCache.eqAwaiting = eqReq.requests || [];
        nextCache.eqAwaitStats = eqReq.stats || {};
      }
      const poMat = pick(phase1, 3);
      const poEq = pick(phase1, 4);
      if (poMat) { setMatOrders(poMat.orders || []); nextCache.matOrders = poMat.orders || []; }
      if (poEq) { setEqOrders(poEq.orders || []); nextCache.eqOrders = poEq.orders || []; }
      if (poMat || poEq) {
        const a = poMat?.stats || {};
        const b = poEq?.stats || {};
        const merged = {};
        for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
          merged[k] = (Number(a[k]) || 0) + (Number(b[k]) || 0);
        }
        setPoStats(merged);
        nextCache.poStats = merged;
      }
      const grn = pick(phase1, 5);
      if (grn) {
        setDeliveries(grn.deliveries || []);
        setGrnStats(grn.stats || {});
        nextCache.deliveries = grn.deliveries || [];
        nextCache.grnStats = grn.stats || {};
      }
      const edin = pick(phase1, 6);
      if (edin) { setEdinStats(edin.stats || {}); nextCache.edinStats = edin.stats || {}; }
      const iss = pick(phase1, 7);
      if (iss) {
        setReadyToIssue(iss.requests || []);
        setIssuanceStats(iss.stats || {});
        nextCache.readyToIssue = iss.requests || [];
        nextCache.issuanceStats = iss.stats || {};
      }
      const active = pick(phase1, 8);
      if (active) {
        setActiveUnits(active.units || []);
        setActiveStats(active.stats || {});
        nextCache.activeUnits = active.units || [];
        nextCache.activeStats = active.stats || {};
      }
      const dash = pick(phase1, 9);
      if (dash) { setDashStats(dash); nextCache.dashStats = dash; }

      const unreadMat = pick(phase1, 10);
      const unreadEq = pick(phase1, 11);
      const unreadSum = (unreadMat?.unreadCount || 0) + (unreadEq?.unreadCount || 0);
      setUnreadTotal(unreadSum);
      nextCache.unreadTotal = unreadSum;

      if (phase1.every((s) => s.status !== "fulfilled" || !s.value?.success) && !_cachedProcDash) {
        setError("Failed to load procurement overview.");
      }

      // Render dashboard immediately after Phase 1!
      setLoading(false);
      setRefreshing(false);
      _cachedProcDash = nextCache;

      // Phase 2: Background secondary analytics (does not block initial dashboard paint)
      const phase2 = await Promise.allSettled([
        reportsService.getMaterialReport({}),
        reportsService.getEquipmentReport({}),
        reportsService.getSupplierScorecard({}),
        procurementService.getSuppliers({ limit: 50 }),
      ]);
      const rm = pick(phase2, 0);
      if (rm) { setRepMat(rm); nextCache.repMat = rm; }
      const re = pick(phase2, 1);
      if (re) { setRepEq(re); nextCache.repEq = re; }
      const supRep = pick(phase2, 2);
      if (supRep) { setSupplierReport(supRep); nextCache.supplierReport = supRep; }
      const supList = pick(phase2, 3);
      if (supList) {
        const list = Array.isArray(supList) ? supList : supList.suppliers || supList.items || [];
        setSuppliersList(list);
        nextCache.suppliersList = list;
      }
      _cachedProcDash = nextCache;
    } catch {
      if (!_cachedProcDash) setError("Failed to load procurement overview.");
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchMetrics(false);
  }, []);

  const matAwaitingCount = matAwaitStats.awaiting ?? matAwaiting.length;
  const eqAwaitingCount = eqAwaitStats.awaiting ?? eqAwaiting.length;
  const totalAwaiting = (matAwaitingCount || 0) + (eqAwaitingCount || 0);
  const urgentAwaiting = (matAwaitStats.urgentAwaiting || 0) + (eqAwaitStats.urgentAwaiting || 0);

  const allOrders = useMemo(() => [...matOrders, ...eqOrders], [matOrders, eqOrders]);
  const totalOrdersCount =
    (poStats.draft || 0) +
    (poStats.pendingGm || 0) +
    (poStats.issued || 0) +
    (poStats.partiallyDelivered || 0) +
    (poStats.delivered || 0) +
    (poStats.closed || 0);
  const deliveredOrdersCount = (poStats.delivered || 0) + (poStats.closed || 0);
  const fulfillmentPct = totalOrdersCount > 0 ? Math.round((deliveredOrdersCount / totalOrdersCount) * 100) : 0;
  const totalCommitmentETB = useMemo(
    () =>
      allOrders
        .filter((o) => !["CANCELLED", "CLOSED"].includes(String(o.status || "").toUpperCase()))
        .reduce((sum, o) => sum + (Number(o.totalETB) || 0), 0),
    [allOrders]
  );

  const valuation = repMat?.kpis?.valuationETB || 0;
  const totalMaterials = dashStats?.materials?.total || 0;
  const lowStock = dashStats?.materials?.lowStock || 0;
  const outOfStock = dashStats?.materials?.outOfStock || 0;
  const healthyMaterials = Math.max(0, totalMaterials - lowStock - outOfStock);

  const fleetTotal = repEq?.kpis?.fleetTotal || dashStats?.equipment?.total || 0;
  const utilization = repEq?.kpis?.utilizationPct ?? 0;
  const dailyBurn = repEq?.kpis?.dailyRentalBurnETB || dashStats?.equipment?.dailyRentalBurnETB || 0;
  const expiringCount =
    activeStats.expiringSoon ??
    activeUnits.filter(
      (u) => u.rentalDaysLeft !== null && u.rentalDaysLeft !== undefined && Number(u.rentalDaysLeft) <= 7 && u.ownership === "RENTED"
    ).length;

  const supplierCount = supplierReport?.kpis?.activeSuppliers ?? suppliersList.length;
  const onTimePct = supplierReport?.kpis?.onTimePct ?? 100;

  const readyCount = issuanceStats.ready ?? readyToIssue.length;
  const pendingGmCount = poStats.pendingGm || 0;
  const grnDiscrepancies = grnStats.discrepancies || 0;
  const totalActions = urgentAwaiting + pendingGmCount + grnDiscrepancies + expiringCount + unreadTotal;

  const topSites = useMemo(() => {
    const map = new Map();
    const ensure = (id, name) => {
      if (!map.has(id)) map.set(id, { id, projectName: name || "Project", requests: 0, fleet: 0 });
      return map.get(id);
    };
    projects.forEach((p) => ensure(p.id, p.projectName));
    matAwaiting.forEach((r) => {
      const p = projects.find((x) => x.id === r.projectId);
      ensure(r.projectId, r.project?.projectName || p?.projectName).requests += 1;
    });
    eqAwaiting.forEach((r) => {
      const p = projects.find((x) => x.id === r.projectId);
      ensure(r.projectId, r.project?.projectName || p?.projectName).requests += 1;
    });
    activeUnits.forEach((u) => {
      const p = projects.find((x) => x.id === u.projectId);
      ensure(u.projectId, u.projectName || p?.projectName).fleet += 1;
    });
    return [...map.values()]
      .filter((r) => r.requests > 0 || r.fleet > 0)
      .sort((a, b) => b.requests + b.fleet - (a.requests + a.fleet))
      .slice(0, 5);
  }, [projects, matAwaiting, eqAwaiting, activeUnits]);

  const maxReq = Math.max(1, ...topSites.map((s) => s.requests));
  const maxFleet = Math.max(1, ...topSites.map((s) => s.fleet));

  const recentActivity = useMemo(() => {
    const items = [
      ...matAwaiting.slice(0, 3).map((r) => ({
        id: `mr-${r.id}`,
        title: `${r.requestNumber} · Material Request`,
        tag: r.urgency || "NORMAL",
        sub: `${r.project?.projectName || "Project"} · ${formatETB(r.totalEstimatedCost)}`,
        createdAt: r.createdAt,
        path: "/procurement/material-requests",
      })),
      ...eqAwaiting.slice(0, 2).map((r) => ({
        id: `eq-${r.id}`,
        title: `${r.requestNumber} · Equipment Request`,
        tag: r.ownershipPreference === "RENTED" ? "RENTAL" : "FLEET",
        sub: `${r.project?.projectName || "Project"} · ${r.equipmentName || "Equipment"}`,
        createdAt: r.createdAt,
        path: "/procurement/material-requests",
      })),
      ...allOrders.slice(0, 3).map((o) => ({
        id: `po-${o.id}`,
        title: `${o.orderNumber} · Purchase Order`,
        tag: String(o.status || "DRAFT").replace(/_/g, " "),
        sub: `${o.project?.projectName || "Project"} · ${formatETB(o.totalETB)}`,
        createdAt: o.createdAt,
        path: "/procurement/purchase-orders",
      })),
      ...deliveries.slice(0, 2).map((d) => ({
        id: `grn-${d.id}`,
        title: `${d.deliveryNumber} · Goods Receiving`,
        tag: String(d.status || "IN_TRANSIT").replace(/_/g, " "),
        sub: `${d.project?.projectName || "Project"} · ${d.materialName || "Delivery"}`,
        createdAt: d.createdAt || d.updatedAt,
        path: "/procurement/goods-receiving",
      })),
    ];
    return items
      .filter((x) => x.createdAt)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 6);
  }, [matAwaiting, eqAwaiting, allOrders, deliveries]);

  const cardSurface = isDark
    ? "bg-slate-900/75 border-slate-800/90 text-slate-100"
    : "bg-white border-slate-200/90 text-slate-900 shadow-sm";

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-12 rounded-2xl bg-slate-200/60 dark:bg-slate-800/60 w-72" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-36 rounded-3xl bg-slate-200/60 dark:bg-slate-800/60" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-72 rounded-3xl bg-slate-200/60 dark:bg-slate-800/60" />
          <div className="h-72 rounded-3xl bg-slate-200/60 dark:bg-slate-800/60" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-7 pb-12">
      <style>{`
        @keyframes gmFadeUp {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .gm-fade-up { animation: gmFadeUp 0.42s cubic-bezier(0.16, 1, 0.3, 1) both; }
      `}</style>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight">
            Welcome back, {user?.fullName?.split(" ")[0] || "Procurement"}
          </h1>
          <p className="text-xs font-medium text-slate-400 mt-1">
            Requests, purchase orders, warehouse inventory, deliveries, store issuance, suppliers, and equipment fleet
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => navigate("/procurement/reports")}
            className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
              isDark
                ? "bg-slate-900/90 border-slate-800 text-slate-200 hover:border-[#2563eb]"
                : "bg-white border-slate-200 text-slate-700 hover:border-[#2563eb] shadow-sm"
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5 text-[#2daebf]" />
            <span>Reports</span>
          </button>
          <button
            type="button"
            onClick={() => navigate("/procurement/purchase-orders")}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#16a34a] hover:bg-emerald-600 text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Order</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl border border-rose-500/30 bg-rose-500/10 text-rose-500 text-xs font-bold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Section 1: 4 Executive Pulse KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 gm-fade-up">
        <button
          type="button"
          onClick={() => navigate("/procurement/material-requests")}
          className={`group text-left relative overflow-hidden rounded-3xl border p-6 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl cursor-pointer ${cardSurface}`}
        >
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#2563eb] via-[#2daebf] to-transparent" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">Open Requests</span>
            <span className="p-2.5 rounded-2xl bg-[#2563eb]/15 text-[#2563eb] group-hover:scale-110 transition-transform">
              <ClipboardCheck className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-black mt-3 tabular-nums">{totalAwaiting} Requests</div>
          <p className="text-xs text-slate-400 mt-1 font-medium flex items-center justify-between">
            <span>
              {matAwaitingCount} Materials · {eqAwaitingCount} Equipment
            </span>
            <ArrowUpRight className="w-3.5 h-3.5 text-[#2563eb] opacity-0 group-hover:opacity-100 transition-opacity" />
          </p>
        </button>

        <button
          type="button"
          onClick={() => navigate("/procurement/purchase-orders")}
          className={`group text-left relative overflow-hidden rounded-3xl border p-6 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl cursor-pointer ${cardSurface}`}
        >
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#2daebf] via-[#2563eb] to-transparent" />
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">PO Commitment</span>
              <div className="text-xl font-black mt-3 tabular-nums truncate">{formatETB(totalCommitmentETB)}</div>
              <p className="text-xs text-slate-400 mt-1 font-medium truncate">
                {deliveredOrdersCount}/{totalOrdersCount} orders delivered
              </p>
            </div>
            <ProgressRing
              percent={fulfillmentPct}
              size={54}
              stroke={5}
              color={fulfillmentPct >= 75 ? "#16a34a" : "#2daebf"}
              isDark={isDark}
            />
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigate("/procurement/inventory")}
          className={`group text-left relative overflow-hidden rounded-3xl border p-6 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl cursor-pointer ${cardSurface}`}
        >
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#16a34a] via-[#22c55e] to-transparent" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">Store Valuation</span>
            <span className="p-2.5 rounded-2xl bg-[#16a34a]/15 text-[#16a34a] group-hover:scale-110 transition-transform">
              <Wallet className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-black mt-3 tabular-nums">{formatETB(valuation)}</div>
          <p className="text-xs text-slate-400 mt-1 font-medium flex items-center justify-between">
            <span>
              {healthyMaterials}/{totalMaterials} Healthy · {lowStock + outOfStock} At Risk
            </span>
            <ArrowUpRight className="w-3.5 h-3.5 text-[#16a34a] opacity-0 group-hover:opacity-100 transition-opacity" />
          </p>
        </button>

        <button
          type="button"
          onClick={() => setShowActionModal(true)}
          className={`group text-left relative overflow-hidden rounded-3xl border p-6 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl cursor-pointer ${
            totalActions > 0
              ? "border-[#ff5c00]/45 bg-gradient-to-br from-[#ff5c00]/15 via-[#ff5c00]/5 to-transparent"
              : cardSurface
          }`}
        >
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#ff5c00] via-amber-500 to-transparent" />
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-black uppercase tracking-wider text-[#ff5c00]">Action Queue</span>
              {totalActions > 0 && <span className="w-2 h-2 rounded-full bg-[#ff5c00] animate-ping" />}
            </div>
            <span className="p-2.5 rounded-2xl bg-[#ff5c00]/15 text-[#ff5c00] group-hover:scale-110 transition-transform">
              <ShieldAlert className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline justify-between mt-3">
            <span className="text-2xl font-black tabular-nums">{totalActions}</span>
            <span className="text-xs font-bold text-[#ff5c00] flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
              Review <ArrowUpRight className="w-3.5 h-3.5" />
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1 font-medium truncate">
            {urgentAwaiting} Urgent · {grnDiscrepancies} GRN · {expiringCount} Rental ≤7d
          </p>
        </button>
      </div>

      {/* Section 2: Visual Command Center */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 gm-fade-up" style={{ animationDelay: "60ms" }}>
        <div className={`relative overflow-hidden rounded-3xl border p-6 ${cardSurface}`}>
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#2563eb] via-[#2daebf] to-transparent" />
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-3">
              <span className="p-2.5 rounded-2xl bg-[#2563eb]/15 text-[#2563eb]">
                <PieChart className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-base font-black">Order Status Breakdown</h2>
                <p className="text-xs text-slate-400">Material &amp; equipment orders across pipeline stages</p>
              </div>
            </div>
          </div>
          <OrderStatusDonut poStats={poStats} totalOrders={totalOrdersCount} isDark={isDark} />
        </div>

        <div className={`relative overflow-hidden rounded-3xl border p-6 ${cardSurface}`}>
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#2daebf] via-[#16a34a] to-transparent" />
          <div className="flex items-center justify-between gap-2 mb-5">
            <div className="flex items-center gap-3">
              <span className="p-2.5 rounded-2xl bg-[#2daebf]/15 text-[#2daebf]">
                <BarChart3 className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-base font-black">Top Sites: Requests vs. Fleet</h2>
                <p className="text-xs text-slate-400">Pending site requests compared to deployed equipment</p>
              </div>
            </div>
            <div className="flex items-center gap-3 text-[10px] font-bold shrink-0">
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#16a34a]" /> Requests
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#2563eb]" /> Fleet
              </span>
            </div>
          </div>

          <div className="space-y-3.5">
            {topSites.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-8">No active site demand or deployed fleet.</p>
            ) : (
              topSites.map((s) => (
                <div
                  key={s.id}
                  onClick={() => navigate("/procurement/material-requests")}
                  className={`p-3 rounded-2xl border cursor-pointer transition-colors ${
                    isDark ? "bg-slate-950/50 border-slate-800 hover:border-[#2563eb]" : "bg-slate-50 border-slate-200 hover:border-[#2563eb]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-black mb-2">
                    <span className="truncate">{s.projectName}</span>
                    <span className="text-[10px] text-slate-400 tabular-nums shrink-0">
                      Req {s.requests} · Fleet {s.fleet}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    <div className={`h-1.5 w-full rounded-full overflow-hidden ${isDark ? "bg-slate-800" : "bg-slate-200"}`}>
                      <div className="h-full rounded-full bg-[#16a34a]" style={{ width: `${Math.round((s.requests / maxReq) * 100)}%` }} />
                    </div>
                    <div className={`h-1.5 w-full rounded-full overflow-hidden ${isDark ? "bg-slate-800" : "bg-slate-200"}`}>
                      <div className="h-full rounded-full bg-[#2563eb]" style={{ width: `${Math.round((s.fleet / maxFleet) * 100)}%` }} />
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Section 3: 6 Core Procurement Module Summaries (3x2 Grid) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 gm-fade-up" style={{ animationDelay: "100ms" }}>
        {[
          {
            title: "Inventory & Materials",
            metric: `${totalMaterials} Materials`,
            sub: `${lowStock} Low Stock · ${outOfStock} Out-of-Stock`,
            Icon: Package,
            color: "#ff5c00",
            path: "/procurement/inventory",
          },
          {
            title: "Equipment & Machinery",
            metric: `${fleetTotal} Units (${utilization}% Active)`,
            sub: `${formatETB(dailyBurn)}/day Burn · ${expiringCount} Ending ≤7d`,
            Icon: Wrench,
            color: "#16a34a",
            path: "/procurement/equipment",
          },
          {
            title: "Suppliers",
            metric: `${supplierCount} Active Suppliers`,
            sub: `${onTimePct}% On-Time Delivery Performance`,
            Icon: Building2,
            color: "#2563eb",
            path: "/procurement/suppliers",
          },
          {
            title: "Material Requests",
            metric: `${totalAwaiting} Awaiting Action`,
            sub: `${matAwaitingCount} Materials · ${eqAwaitingCount} Equipment`,
            Icon: ClipboardCheck,
            color: "#2daebf",
            path: "/procurement/material-requests",
          },
          {
            title: "Deliveries & Receiving",
            metric: `${deliveries.length} Deliveries`,
            sub: `${grnStats.inTransit || 0} In Transit · ${edinStats.awaiting || 0} EDIN · ${grnDiscrepancies} Issues`,
            Icon: Truck,
            color: "#ff5c00",
            path: "/procurement/goods-receiving",
          },
          {
            title: "Material Issuance (SIV)",
            metric: `${readyCount} Ready to Issue`,
            sub: `${formatETB(repMat?.kpis?.issuedValueETB || 0)} Issued · ${repMat?.kpis?.wastePct ?? 0}% Waste`,
            Icon: PackageMinus,
            color: "#16a34a",
            path: "/procurement/material-issuance",
          },
        ].map(({ title, metric, sub, Icon, color, path }) => (
          <button
            key={title}
            type="button"
            onClick={() => navigate(path)}
            className={`group text-left p-5 rounded-2xl border transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md cursor-pointer flex items-center justify-between gap-3 ${cardSurface}`}
          >
            <div className="min-w-0">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">{title}</span>
              <p className="text-base font-black mt-1 truncate">{metric}</p>
              <p className="text-xs text-slate-400 mt-0.5 truncate">{sub}</p>
            </div>
            <span
              className="p-3 rounded-2xl shrink-0 group-hover:scale-110 transition-transform"
              style={{ backgroundColor: `${color}20`, color }}
            >
              <Icon className="w-5 h-5" />
            </span>
          </button>
        ))}
      </div>

      {/* Section 4: Recent Procurement Activity */}
      <div className={`rounded-3xl border overflow-hidden ${cardSurface}`}>
        <div className="px-6 py-5 border-b border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="p-2.5 rounded-2xl bg-[#2563eb]/15 text-[#2563eb]">
              <Activity className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-base font-black">Recent Procurement Activity</h2>
              <p className="text-xs text-slate-400">Latest material requests, equipment needs, POs, and deliveries</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate("/procurement/notifications")}
            className="flex items-center gap-1.5 text-xs font-bold text-[#2563eb] hover:underline cursor-pointer"
          >
            <span>Open Notifications</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-3">
          {recentActivity.length === 0 ? (
            <p className="col-span-full py-8 text-center text-xs text-slate-400">No recent procurement activity.</p>
          ) : (
            recentActivity.map((act) => (
              <div
                key={act.id}
                onClick={() => navigate(act.path)}
                className={`p-4 rounded-2xl border border-l-4 border-l-[#2563eb] flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                  isDark ? "bg-slate-950/60 border-slate-800 hover:border-[#2563eb]" : "bg-slate-50 border-slate-200 hover:border-[#2563eb]"
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black truncate">{act.title}</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-500/10 text-slate-400 shrink-0">
                      {act.tag}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1 truncate">{act.sub}</p>
                </div>
                <span className="text-[10px] text-slate-400 flex items-center gap-1 shrink-0">
                  <Clock className="w-3 h-3" />
                  {new Date(act.createdAt).toLocaleDateString()}
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Procurement Action Queue Modal */}
      {showActionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm">
          <div
            className={`w-full max-w-xl rounded-3xl border shadow-2xl overflow-hidden gm-fade-up ${
              isDark ? "bg-slate-900 border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <div className="px-6 py-5 border-b border-slate-200/70 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-base font-black">Procurement Action Queue ({totalActions})</h3>
                <p className="text-xs text-slate-400 mt-0.5">Priority items requiring Procurement Officer attention</p>
              </div>
              <button
                type="button"
                onClick={() => setShowActionModal(false)}
                className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-3 text-xs">
              {[
                { label: "Urgent Material & Equipment Requests", count: urgentAwaiting, path: "/procurement/material-requests", color: "#ff5c00" },
                { label: "Orders Pending GM Approval", count: pendingGmCount, path: "/procurement/purchase-orders", color: "#2563eb" },
                { label: "GRN Receiving Discrepancies", count: grnDiscrepancies, path: "/procurement/goods-receiving", color: "#ff5c00" },
                { label: "Rented Equipment Ending ≤7 Days", count: expiringCount, path: "/procurement/equipment", color: "#16a34a" },
                { label: "Unread Procurement Notifications", count: unreadTotal, path: "/procurement/notifications", color: "#2daebf" },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => {
                    setShowActionModal(false);
                    navigate(item.path);
                  }}
                  className={`w-full p-4 rounded-2xl border flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                    isDark ? "bg-slate-950/60 border-slate-800 hover:border-[#2563eb]" : "bg-slate-50 border-slate-200 hover:border-[#2563eb]"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                    <span className="font-black">{item.label}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-slate-500/15 font-black tabular-nums">{item.count}</span>
                    <ArrowRight className="w-3.5 h-3.5 opacity-60" />
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
