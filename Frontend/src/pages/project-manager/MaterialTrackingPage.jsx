import { useState, useEffect, useMemo, useRef } from "react";
import {
  Boxes,
  Truck,
  CheckCircle2,
  AlertTriangle,
  AlertOctagon,
  Search,
  Filter,
  Calendar,
  ChevronRight,
  ChevronLeft,
  X,
  ExternalLink,
  Layers,
  ArrowUpDown,
  TrendingUp,
  RefreshCw,
  Loader2,
  HardHat,
  Clock,
  FileText,
  ShieldAlert,
  Info,
  CheckCircle,
  Building,
  PackageCheck,
  PackageX,
  ArrowRight,
  ClipboardList,
  SlidersHorizontal,
} from "lucide-react";
import { projectManagerService } from "../../services/project-manager/projectManagerService.js";
import { useTheme } from "../../contexts/ThemeContext.jsx";

export default function MaterialTrackingPage() {
  const { isDark } = useTheme();

  // --- Main State ---
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  // Data from API
  const [dashboardData, setDashboardData] = useState({
    summary: {
      totalMaterials: 12,
      totalDelivered: 8500,
      totalDeliveredFormatted: "8,500 kg",
      totalConsumed: 6200,
      totalConsumedFormatted: "6,200 kg",
      lowStockItems: 2,
      deliveredBreakdown: {},
      consumedBreakdown: {},
    },
    usageOverview: {
      months: ["Aug", "Sep", "Oct", "Nov"],
      delivered: [4000, 5800, 6800, 7200],
      consumed: [3000, 4600, 5900, 6200],
      unit: "kg",
      availableUnits: ["ALL", "Bag", "Ton", "m³", "Pcs", "Roll", "Sheet", "Bucket"],
    },
    alerts: [],
    inventory: [],
    pagination: { total: 0, page: 1, limit: 10, totalPages: 1 },
    projects: [],
  });

  // Filter & Search Controls
  const [selectedProject, setSelectedProject] = useState("ALL");
  const [dateRange, setDateRange] = useState("3months"); // "3months" | "6months" | "year" | "all"
  const [searchQuery, setSearchQuery] = useState("");
  const [stockStatusFilter, setStockStatusFilter] = useState("ALL"); // "ALL" | "IN_STOCK" | "LOW_STOCK" | "CRITICAL"
  const [unitFilter, setUnitFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState("materialName");
  const [sortOrder, setSortOrder] = useState("asc");
  const [currentPage, setCurrentPage] = useState(1);

  // Views / Tabs
  const [activeView, setActiveView] = useState("inventory"); // "inventory" | "deliveries"

  // Deliveries Table State (Procurement Read-Only)
  const [deliveriesData, setDeliveriesData] = useState({
    deliveries: [],
    pagination: { total: 0, page: 1, limit: 10, totalPages: 1 },
  });
  const [deliveriesLoading, setDeliveriesLoading] = useState(false);
  const [deliveryStatusFilter, setDeliveryStatusFilter] = useState("ALL");
  const [deliveriesPage, setDeliveriesPage] = useState(1);

  // Material Details Drawer State
  const [selectedMaterialItem, setSelectedMaterialItem] = useState(null);
  const [detailsDrawerOpen, setDetailsDrawerOpen] = useState(false);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [materialDetails, setMaterialDetails] = useState(null);
  const [drawerActiveTab, setDrawerActiveTab] = useState("deliveries"); // "deliveries" | "consumptions" | "requests" | "adjustments"

  // Alerts Modal State
  const [alertsModalOpen, setAlertsModalOpen] = useState(false);
  const [alertsSeverityFilter, setAlertsSeverityFilter] = useState("ALL");

  // Chart hover state
  const [hoveredMonthIndex, setHoveredMonthIndex] = useState(null);

  // --- Fetch Main Dashboard Data ---
  const fetchDashboard = async (isManualRefresh = false) => {
    try {
      if (isManualRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);

      const params = {
        projectId: selectedProject !== "ALL" ? selectedProject : undefined,
        dateRange,
        search: searchQuery,
        status: stockStatusFilter,
        unitFilter,
        page: currentPage,
        limit: 10,
        sortBy,
        sortOrder,
      };

      const res = await projectManagerService.getMaterialTracking(params);

      if (res?.success && res.data) {
        setDashboardData(res.data);
      } else {
        setError(res?.message || "Failed to load material tracking data.");
      }
    } catch (err) {
      console.error("Error fetching material tracking:", err);
      setError("Unable to connect to material tracking service.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, [selectedProject, dateRange, stockStatusFilter, unitFilter, sortBy, sortOrder, currentPage]);

  // Debounced Search
  useEffect(() => {
    const handler = setTimeout(() => {
      fetchDashboard();
    }, 350);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  // --- Fetch Deliveries Data ---
  const fetchDeliveries = async () => {
    try {
      setDeliveriesLoading(true);
      const params = {
        projectId: selectedProject !== "ALL" ? selectedProject : undefined,
        status: deliveryStatusFilter,
        search: searchQuery,
        page: deliveriesPage,
        limit: 10,
      };
      const res = await projectManagerService.getMaterialTrackingDeliveries(params);
      if (res?.success && res.data) {
        setDeliveriesData(res.data);
      }
    } catch (err) {
      console.error("Failed to load deliveries:", err);
    } finally {
      setDeliveriesLoading(false);
    }
  };

  useEffect(() => {
    if (activeView === "deliveries") {
      fetchDeliveries();
    }
  }, [activeView, selectedProject, deliveryStatusFilter, deliveriesPage]);

  // --- Open Material Details Drawer ---
  const handleOpenDetails = async (item) => {
    setSelectedMaterialItem(item);
    setDetailsDrawerOpen(true);
    setDrawerActiveTab("deliveries");
    try {
      setDetailsLoading(true);
      const res = await projectManagerService.getMaterialTrackingDetails(item.materialId, item.projectId);
      if (res?.success && res.data) {
        setMaterialDetails(res.data);
      }
    } catch (err) {
      console.error("Failed to load material details:", err);
    } finally {
      setDetailsLoading(false);
    }
  };

  // Helper: Material Icon / Badge
  const getMaterialIcon = (name = "") => {
    const lower = name.toLowerCase();
    if (lower.includes("cement")) {
      return (
        <div className="w-9 h-9 rounded-lg bg-amber-100/80 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300 flex items-center justify-center font-bold text-xs shadow-sm">
          🧱
        </div>
      );
    }
    if (lower.includes("steel") || lower.includes("rebar") || lower.includes("mesh")) {
      return (
        <div className="w-9 h-9 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 flex items-center justify-center font-bold text-xs shadow-sm">
          🔩
        </div>
      );
    }
    if (lower.includes("sand")) {
      return (
        <div className="w-9 h-9 rounded-lg bg-yellow-100 dark:bg-yellow-900/40 text-yellow-800 dark:text-yellow-300 flex items-center justify-center font-bold text-xs shadow-sm">
          🏖️
        </div>
      );
    }
    if (lower.includes("gravel")) {
      return (
        <div className="w-9 h-9 rounded-lg bg-stone-200 dark:bg-stone-700 text-stone-800 dark:text-stone-300 flex items-center justify-center font-bold text-xs shadow-sm">
          🪨
        </div>
      );
    }
    if (lower.includes("pipe")) {
      return (
        <div className="w-9 h-9 rounded-lg bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 flex items-center justify-center font-bold text-xs shadow-sm">
          🚰
        </div>
      );
    }
    if (lower.includes("cable") || lower.includes("wire")) {
      return (
        <div className="w-9 h-9 rounded-lg bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-300 flex items-center justify-center font-bold text-xs shadow-sm">
          ⚡
        </div>
      );
    }
    if (lower.includes("block")) {
      return (
        <div className="w-9 h-9 rounded-lg bg-neutral-200 dark:bg-neutral-700 text-neutral-800 dark:text-neutral-300 flex items-center justify-center font-bold text-xs shadow-sm">
          🧱
        </div>
      );
    }
    if (lower.includes("paint")) {
      return (
        <div className="w-9 h-9 rounded-lg bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 flex items-center justify-center font-bold text-xs shadow-sm">
          🎨
        </div>
      );
    }
    return (
      <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold text-xs shadow-sm">
        <Boxes className="w-5 h-5" />
      </div>
    );
  };

  // Helper: Status Badges
  const renderStockStatusBadge = (status) => {
    switch (status) {
      case "IN_STOCK":
        return (
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
            In Stock
          </span>
        );
      case "LOW_STOCK":
        return (
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
            Low Stock
          </span>
        );
      case "CRITICAL":
        return (
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300">
            Critical
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300">
            {status || "Unknown"}
          </span>
        );
    }
  };

  // Helper: Delivery Status Badges
  const renderDeliveryStatusBadge = (status) => {
    switch (status) {
      case "DELIVERED":
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300">
            Delivered
          </span>
        );
      case "PARTIALLY_DELIVERED":
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300">
            Partially Delivered
          </span>
        );
      case "IN_TRANSIT":
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-sky-100 text-sky-800 dark:bg-sky-900/30 dark:text-sky-300">
            In Transit
          </span>
        );
      case "DELAYED":
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-rose-100 text-rose-800 dark:bg-rose-900/30 dark:text-rose-300">
            Delayed
          </span>
        );
      case "PENDING":
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
            Pending
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300">
            {status}
          </span>
        );
    }
  };

  // SVG Chart Calculation
  const usage = dashboardData.usageOverview || {
    months: ["Aug", "Sep", "Oct", "Nov"],
    delivered: [4000, 5800, 6800, 7200],
    consumed: [3000, 4600, 5900, 6200],
    unit: "kg",
  };

  const chartMax = useMemo(() => {
    const maxVal = Math.max(
      ...(usage.delivered || [8000]),
      ...(usage.consumed || [6000]),
      1000
    );
    // Round up to nice number (e.g. 8k, 10k)
    return Math.ceil(maxVal / 2000) * 2000 || 8000;
  }, [usage]);

  // Chart coordinates
  const svgWidth = 620;
  const svgHeight = 220;
  const paddingX = 45;
  const paddingY = 25;
  const innerWidth = svgWidth - paddingX * 2;
  const innerHeight = svgHeight - paddingY * 2;

  const getPoints = (dataArr = []) => {
    if (!dataArr || dataArr.length === 0) return "";
    const step = innerWidth / Math.max(1, dataArr.length - 1);
    return dataArr
      .map((val, idx) => {
        const x = paddingX + idx * step;
        const normalizedY = Math.min(1, Math.max(0, val / chartMax));
        const y = paddingY + innerHeight - normalizedY * innerHeight;
        return `${x},${y}`;
      })
      .join(" ");
  };

  const deliveredPoints = getPoints(usage.delivered);
  const consumedPoints = getPoints(usage.consumed);

  return (
    <div className="space-y-6 pb-12 transition-colors duration-200">
      {/* =========================================================================
          1. PAGE HEADER & CONTROLS
          ========================================================================= */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            Material Tracking
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Monitor material availability, usage and deliveries across your projects.
          </p>
        </div>

        {/* Top Controls: Project Filter, Date Range, Refresh */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Project Dropdown */}
          <div className="relative">
            <select
              value={selectedProject}
              onChange={(e) => {
                setSelectedProject(e.target.value);
                setCurrentPage(1);
              }}
              className="appearance-none bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium rounded-xl px-3.5 py-2 pr-8 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="ALL">All Projects</option>
              {(dashboardData.projects || []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.projectName}
                </option>
              ))}
            </select>
            <ChevronRight className="w-4 h-4 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 rotate-90 pointer-events-none" />
          </div>

          {/* Date Range Selector */}
          <div className="relative">
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              className="appearance-none bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium rounded-xl pl-9 pr-8 py-2 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="3months">Last 3 Months</option>
              <option value="6months">Last 6 Months</option>
              <option value="year">This Year</option>
              <option value="all">All Dates</option>
            </select>
            <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <ChevronRight className="w-4 h-4 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 rotate-90 pointer-events-none" />
          </div>

          {/* Refresh Button */}
          <button
            onClick={() => fetchDashboard(true)}
            disabled={refreshing}
            className="p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700 shadow-sm transition-colors"
            title="Refresh Data"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin text-blue-600" : ""}`} />
          </button>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="p-4 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 rounded-2xl flex items-center justify-between text-rose-800 dark:text-rose-300 text-sm">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-500 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            onClick={() => fetchDashboard()}
            className="text-xs font-semibold underline hover:no-underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* =========================================================================
          2. DASHBOARD SUMMARY CARDS (4 Cards matching Mockup)
          ========================================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Materials */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-700/80 shadow-sm flex items-center gap-4 hover:shadow-md transition-shadow">
          <div className="p-3.5 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-2xl flex items-center justify-center shrink-0">
            <Boxes className="w-7 h-7" />
          </div>
          <div>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Materials</span>
            <div className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
              {loading ? (
                <div className="h-7 w-12 bg-slate-200 dark:bg-slate-700 animate-pulse rounded" />
              ) : (
                dashboardData.summary?.totalMaterials ?? 12
              )}
            </div>
          </div>
        </div>

        {/* Card 2: Inventory Value */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-700/80 shadow-sm flex items-center gap-4 hover:shadow-md transition-shadow">
          <div className="p-3.5 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-2xl flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <div>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Inventory Value</span>
            <div className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
              {loading ? (
                <div className="h-7 w-24 bg-slate-200 dark:bg-slate-700 animate-pulse rounded" />
              ) : (
                dashboardData.summary?.inventoryValueFormatted || "ETB 2,450,000"
              )}
            </div>
          </div>
        </div>

        {/* Card 3: Pending Deliveries */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-700/80 shadow-sm flex items-center gap-4 hover:shadow-md transition-shadow">
          <div className="p-3.5 bg-purple-50 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 rounded-2xl flex items-center justify-center shrink-0">
            <Truck className="w-7 h-7" />
          </div>
          <div>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Pending Deliveries</span>
            <div className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
              {loading ? (
                <div className="h-7 w-16 bg-slate-200 dark:bg-slate-700 animate-pulse rounded" />
              ) : (
                dashboardData.summary?.pendingDeliveries ?? 3
              )}
            </div>
          </div>
        </div>

        {/* Card 4: Low Stock Items */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-700/80 shadow-sm flex items-center gap-4 hover:shadow-md transition-shadow">
          <div className="p-3.5 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 rounded-2xl flex items-center justify-center shrink-0">
            <AlertTriangle className="w-7 h-7" />
          </div>
          <div>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Low Stock Items</span>
            <div className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
              {loading ? (
                <div className="h-7 w-10 bg-slate-200 dark:bg-slate-700 animate-pulse rounded" />
              ) : (
                dashboardData.summary?.lowStockItems ?? 2
              )}
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================================
          3. MIDDLE SECTION: MATERIAL USAGE OVERVIEW (CHART) & MATERIAL ALERTS
          ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Material Usage Overview Line Chart (7 cols) */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-200/80 dark:border-slate-700/80 shadow-sm flex flex-col justify-between">
          <div>
            {/* Header with Title and Legend */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-xl">
                  <TrendingUp className="w-5 h-5" />
                </div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Material Usage Overview
                </h2>
              </div>

              {/* Legend & Unit Selector */}
              <div className="flex items-center gap-4 text-xs font-medium">
                <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block" />
                  <span>Delivered</span>
                </div>
                <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
                  <span>Consumed</span>
                </div>

                {/* Unit filter toggle */}
                <select
                  value={unitFilter}
                  onChange={(e) => setUnitFilter(e.target.value)}
                  className="text-xs bg-slate-100 dark:bg-slate-700 border-none rounded-lg px-2 py-1 text-slate-700 dark:text-slate-200 font-medium focus:ring-1 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="ALL">All (kg eq)</option>
                  <option value="Bag">Bags</option>
                  <option value="Ton">Tons</option>
                  <option value="m³">m³</option>
                  <option value="Pcs">Pcs</option>
                </select>
              </div>
            </div>

            {/* SVG Line Chart */}
            <div className="relative mt-2 w-full overflow-hidden">
              <svg
                viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                className="w-full h-52 overflow-visible"
              >
                {/* Horizontal Grid lines */}
                {[0, 0.25, 0.5, 0.75, 1].map((ratio, i) => {
                  const y = paddingY + innerHeight - ratio * innerHeight;
                  const labelValue = Math.round((ratio * chartMax) / 1000) + "k";
                  return (
                    <g key={i}>
                      <text
                        x={paddingX - 10}
                        y={y + 4}
                        textAnchor="end"
                        className="text-[10px] fill-slate-400 dark:fill-slate-500 font-mono"
                      >
                        {labelValue}
                      </text>
                      <line
                        x1={paddingX}
                        y1={y}
                        x2={svgWidth - paddingX}
                        y2={y}
                        stroke="currentColor"
                        className="text-slate-100 dark:text-slate-700/60"
                        strokeDasharray={ratio === 0 ? "0" : "3 3"}
                        strokeWidth="1"
                      />
                    </g>
                  );
                })}

                {/* Delivered Line (Blue) */}
                <polyline
                  fill="none"
                  stroke="#2563eb"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={deliveredPoints}
                />

                {/* Consumed Line (Amber/Orange) */}
                <polyline
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={consumedPoints}
                />

                {/* Interactive Points on lines */}
                {usage.months.map((m, idx) => {
                  const step = innerWidth / Math.max(1, usage.months.length - 1);
                  const x = paddingX + idx * step;
                  const delVal = usage.delivered[idx] || 0;
                  const conVal = usage.consumed[idx] || 0;
                  const delY = paddingY + innerHeight - Math.min(1, Math.max(0, delVal / chartMax)) * innerHeight;
                  const conY = paddingY + innerHeight - Math.min(1, Math.max(0, conVal / chartMax)) * innerHeight;

                  const isHovered = hoveredMonthIndex === idx;

                  return (
                    <g key={m}>
                      {/* Vertical highlight on hover */}
                      {isHovered && (
                        <line
                          x1={x}
                          y1={paddingY}
                          x2={x}
                          y2={paddingY + innerHeight}
                          stroke="#94a3b8"
                          strokeDasharray="2 2"
                          strokeWidth="1"
                        />
                      )}

                      {/* Delivered point */}
                      <circle
                        cx={x}
                        cy={delY}
                        r={isHovered ? 6 : 4}
                        fill="#2563eb"
                        stroke="#ffffff"
                        strokeWidth="2"
                        className="cursor-pointer transition-all duration-150"
                        onMouseEnter={() => setHoveredMonthIndex(idx)}
                        onMouseLeave={() => setHoveredMonthIndex(null)}
                      />

                      {/* Consumed point */}
                      <circle
                        cx={x}
                        cy={conY}
                        r={isHovered ? 6 : 4}
                        fill="#f59e0b"
                        stroke="#ffffff"
                        strokeWidth="2"
                        className="cursor-pointer transition-all duration-150"
                        onMouseEnter={() => setHoveredMonthIndex(idx)}
                        onMouseLeave={() => setHoveredMonthIndex(null)}
                      />

                      {/* X-axis Month Label */}
                      <text
                        x={x}
                        y={svgHeight - 4}
                        textAnchor="middle"
                        className={`text-xs ${
                          isHovered
                            ? "font-bold fill-blue-600 dark:fill-blue-400"
                            : "fill-slate-500 dark:fill-slate-400 font-medium"
                        }`}
                      >
                        {m}
                      </text>
                    </g>
                  );
                })}
              </svg>

              {/* Tooltip on hover */}
              {hoveredMonthIndex !== null && (
                <div className="absolute top-2 right-4 bg-slate-900/90 text-white text-xs rounded-xl p-2.5 shadow-lg backdrop-blur-sm pointer-events-none space-y-1">
                  <div className="font-semibold text-slate-300 border-b border-slate-700 pb-1">
                    {usage.months[hoveredMonthIndex]} Usage
                  </div>
                  <div className="flex items-center gap-2 text-blue-400">
                    <span className="w-2 h-2 rounded-full bg-blue-500" />
                    <span>Delivered: {(usage.delivered[hoveredMonthIndex] || 0).toLocaleString()} {usage.unit}</span>
                  </div>
                  <div className="flex items-center gap-2 text-amber-400">
                    <span className="w-2 h-2 rounded-full bg-amber-500" />
                    <span>Consumed: {(usage.consumed[hoveredMonthIndex] || 0).toLocaleString()} {usage.unit}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Material Alerts Panel (5 cols matching Mockup) */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-200/80 dark:border-slate-700/80 shadow-sm flex flex-col justify-between">
          <div>
            {/* Header with Title and "View All ->" link */}
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 rounded-xl">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Material Alerts
                </h2>
              </div>
              <button
                onClick={() => setAlertsModalOpen(true)}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 flex items-center gap-1 transition-colors"
              >
                View All <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Alerts List matching mockup */}
            <div className="space-y-4">
              {(dashboardData.alerts || []).length === 0 ? (
                <div className="p-6 text-center text-slate-400 text-xs">
                  No active stock alerts for selected project.
                </div>
              ) : (
                dashboardData.alerts.slice(0, 3).map((alert) => {
                  // Indicator dot color
                  let dotColor = "bg-rose-500";
                  if (alert.severity === "WARNING") dotColor = "bg-amber-500";
                  if (alert.severity === "INFO") dotColor = "bg-blue-500";

                  return (
                    <div
                      key={alert.id}
                      onClick={() => setAlertsModalOpen(true)}
                      className="flex items-start gap-3 p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700/50 cursor-pointer transition-colors"
                    >
                      <span className={`w-2.5 h-2.5 rounded-full ${dotColor} shrink-0 mt-1.5`} />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold text-slate-900 dark:text-white leading-tight truncate">
                          {alert.title}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                          {alert.description}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Quick Notice footer */}
          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between text-xs text-slate-400">
            <span>Automated real-time safety threshold triggers</span>
            <span className="font-semibold text-slate-600 dark:text-slate-300">
              {dashboardData.alerts?.length || 0} Total Alerts
            </span>
          </div>
        </div>
      </div>

      {/* =========================================================================
          4. BOTTOM SECTION: PROJECT MATERIAL INVENTORY & DELIVERY TRACKING
          ========================================================================= */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 shadow-sm overflow-hidden">
        {/* Table Header & View Switcher */}
        <div className="p-5 border-b border-slate-200/80 dark:border-slate-700/80 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-xl">
              <Boxes className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setActiveView("inventory")}
                  className={`text-base font-bold transition-colors ${
                    activeView === "inventory"
                      ? "text-slate-900 dark:text-white border-b-2 border-blue-600 pb-0.5"
                      : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  }`}
                >
                  Project Material Inventory
                </button>
                <span className="text-slate-300 dark:text-slate-600">|</span>
                <button
                  onClick={() => setActiveView("deliveries")}
                  className={`text-base font-bold transition-colors flex items-center gap-1.5 ${
                    activeView === "deliveries"
                      ? "text-slate-900 dark:text-white border-b-2 border-blue-600 pb-0.5"
                      : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  }`}
                >
                  Procurement Deliveries
                  <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-semibold">
                    Read-Only
                  </span>
                </button>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                {activeView === "inventory"
                  ? "Available Quantity = Total Received - Confirmed Consumed + Valid Adjustments"
                  : "Incoming and received shipments managed by Procurement and Storekeepers"}
              </p>
            </div>
          </div>

          {/* Quick Filters for Search & Status */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Search Input */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder={activeView === "inventory" ? "Search material..." : "Search delivery # or material..."}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 pr-4 py-1.5 text-xs bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 w-44 md:w-56"
              />
            </div>

            {/* Status Filter for Inventory */}
            {activeView === "inventory" ? (
              <div className="relative">
                <select
                  value={stockStatusFilter}
                  onChange={(e) => {
                    setStockStatusFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="appearance-none bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-200 text-xs font-medium rounded-xl px-3 py-1.5 pr-7 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="IN_STOCK">In Stock</option>
                  <option value="LOW_STOCK">Low Stock</option>
                  <option value="CRITICAL">Critical</option>
                </select>
                <ChevronRight className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 rotate-90 pointer-events-none" />
              </div>
            ) : (
              <div className="relative">
                <select
                  value={deliveryStatusFilter}
                  onChange={(e) => {
                    setDeliveryStatusFilter(e.target.value);
                    setDeliveriesPage(1);
                  }}
                  className="appearance-none bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-200 text-xs font-medium rounded-xl px-3 py-1.5 pr-7 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="ALL">All Deliveries</option>
                  <option value="DELIVERED">Delivered</option>
                  <option value="PARTIALLY_DELIVERED">Partially Delivered</option>
                  <option value="IN_TRANSIT">In Transit</option>
                  <option value="DELAYED">Delayed</option>
                  <option value="PENDING">Pending</option>
                </select>
                <ChevronRight className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 rotate-90 pointer-events-none" />
              </div>
            )}
          </div>
        </div>

        {/* --- VIEW 1: INVENTORY TABLE (Matching Mockup) --- */}
        {activeView === "inventory" && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 dark:border-slate-700 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider bg-slate-50/50 dark:bg-slate-800/50">
                  <th className="py-3.5 px-4">Material</th>
                  <th className="py-3.5 px-3">Project</th>
                  <th className="py-3.5 px-3 text-right">Approved</th>
                  <th className="py-3.5 px-3 text-right">Ordered</th>
                  <th className="py-3.5 px-3 text-right">Received</th>
                  <th className="py-3.5 px-3 text-right">Used</th>
                  <th className="py-3.5 px-3 text-right">Available</th>
                  <th className="py-3.5 px-3 text-right">Cost (Est / Act)</th>
                  <th className="py-3.5 px-3 text-center">Status</th>
                  <th className="py-3.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60 text-sm">
                {loading ? (
                  [...Array(4)].map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td className="py-4 px-6"><div className="h-4 w-32 bg-slate-200 dark:bg-slate-700 rounded" /></td>
                      <td className="py-4 px-6"><div className="h-4 w-28 bg-slate-200 dark:bg-slate-700 rounded" /></td>
                      <td className="py-4 px-6"><div className="h-4 w-16 bg-slate-200 dark:bg-slate-700 rounded ml-auto" /></td>
                      <td className="py-4 px-6"><div className="h-4 w-16 bg-slate-200 dark:bg-slate-700 rounded ml-auto" /></td>
                      <td className="py-4 px-6"><div className="h-4 w-16 bg-slate-200 dark:bg-slate-700 rounded ml-auto" /></td>
                      <td className="py-4 px-6 text-center"><div className="h-6 w-20 bg-slate-200 dark:bg-slate-700 rounded-full mx-auto" /></td>
                      <td className="py-4 px-6 text-right"><div className="h-4 w-16 bg-slate-200 dark:bg-slate-700 rounded ml-auto" /></td>
                    </tr>
                  ))
                ) : (dashboardData.inventory || []).length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400 text-sm">
                      No materials found matching your filters.
                    </td>
                  </tr>
                ) : (
                  (dashboardData.inventory || []).map((item) => (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-750/50 transition-colors"
                    >
                      {/* Material Name with Icon */}
                      <td className="py-4 px-6 font-medium text-slate-900 dark:text-white">
                        <div className="flex items-center gap-3">
                          {getMaterialIcon(item.materialName)}
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {item.materialName}
                            </div>
                            <div className="text-xs text-slate-400 font-mono">
                              {item.materialCode}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Project */}
                      <td className="py-4 px-6 text-slate-600 dark:text-slate-300 font-medium">
                        {item.projectName}
                      </td>

                      {/* Approved Qty */}
                      <td className="py-4 px-3 text-right font-medium text-slate-700 dark:text-slate-300">
                        {(item.approvedQty || Math.round(item.deliveredQty * 1.2)).toLocaleString()} {item.unit}
                      </td>

                      {/* Ordered Qty */}
                      <td className="py-4 px-3 text-right font-medium text-blue-600 dark:text-blue-400">
                        {(item.orderedQty || item.deliveredQty).toLocaleString()} {item.unit}
                      </td>

                      {/* Received Qty */}
                      <td className="py-4 px-3 text-right font-bold text-emerald-600 dark:text-emerald-400">
                        {item.deliveredQty.toLocaleString()} {item.unit}
                      </td>

                      {/* Used / Consumed */}
                      <td className="py-4 px-3 text-right font-medium text-amber-600 dark:text-amber-400">
                        {item.consumedQty.toLocaleString()} {item.unit}
                      </td>

                      {/* Available */}
                      <td className="py-4 px-3 text-right font-black text-slate-900 dark:text-white">
                        {item.availableQty.toLocaleString()} {item.unit}
                      </td>

                      {/* Est vs Actual Cost */}
                      <td className="py-4 px-3 text-right text-xs">
                        <div className="font-bold text-slate-800 dark:text-slate-200">
                          ETB {(item.actualCost || (item.deliveredQty * (item.estimatedUnitCost || 500))).toLocaleString()}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          Est: ETB {(item.estimatedCost || (item.deliveredQty * 1.2 * (item.estimatedUnitCost || 500))).toLocaleString()}
                        </div>
                      </td>

                      {/* Stock Status Badge */}
                      <td className="py-4 px-3 text-center">
                        {renderStockStatusBadge(item.stockStatus)}
                      </td>

                      {/* Action -> View Details */}
                      <td className="py-4 px-3 text-right">
                        <button
                          onClick={() => handleOpenDetails(item)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 transition-colors"
                        >
                          View Details <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>

            {/* Inventory Pagination */}
            {dashboardData.pagination && dashboardData.pagination.totalPages > 1 && (
              <div className="p-4 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between text-xs text-slate-500">
                <span>
                  Showing {((currentPage - 1) * 10) + 1} to {Math.min(currentPage * 10, dashboardData.pagination.total)} of {dashboardData.pagination.total} materials
                </span>
                <div className="flex items-center gap-2">
                  <button
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    Page {currentPage} of {dashboardData.pagination.totalPages}
                  </span>
                  <button
                    disabled={currentPage >= dashboardData.pagination.totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(dashboardData.pagination.totalPages, p + 1))}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* --- VIEW 2: PROCUREMENT DELIVERIES TABLE (Read-Only) --- */}
        {activeView === "deliveries" && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 dark:border-slate-700 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider bg-slate-50/50 dark:bg-slate-800/50">
                  <th className="py-3.5 px-6">Delivery #</th>
                  <th className="py-3.5 px-6">Material</th>
                  <th className="py-3.5 px-6">Project</th>
                  <th className="py-3.5 px-6">Supplier</th>
                  <th className="py-3.5 px-6">Expected Date</th>
                  <th className="py-3.5 px-6 text-right">Ordered</th>
                  <th className="py-3.5 px-6 text-right">Received</th>
                  <th className="py-3.5 px-6 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60 text-sm">
                {deliveriesLoading ? (
                  [...Array(4)].map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td colSpan={8} className="py-4 px-6">
                        <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded w-full" />
                      </td>
                    </tr>
                  ))
                ) : (deliveriesData.deliveries || []).length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-400 text-sm">
                      No procurement delivery records found.
                    </td>
                  </tr>
                ) : (
                  (deliveriesData.deliveries || []).map((del) => (
                    <tr key={del.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-750/50 transition-colors">
                      <td className="py-4 px-6 font-mono font-semibold text-blue-600 dark:text-blue-400">
                        {del.deliveryNumber}
                      </td>
                      <td className="py-4 px-6 font-medium text-slate-900 dark:text-white">
                        {del.materialName}
                      </td>
                      <td className="py-4 px-6 text-slate-600 dark:text-slate-300">
                        {del.projectName}
                      </td>
                      <td className="py-4 px-6 text-slate-600 dark:text-slate-300">
                        {del.supplierName}
                      </td>
                      <td className="py-4 px-6 text-slate-500 dark:text-slate-400 text-xs">
                        {del.expectedDeliveryDate ? new Date(del.expectedDeliveryDate).toLocaleDateString() : "-"}
                      </td>
                      <td className="py-4 px-6 text-right font-medium text-slate-900 dark:text-white">
                        {del.orderedQuantity} {del.unit}
                      </td>
                      <td className="py-4 px-6 text-right font-bold text-slate-900 dark:text-white">
                        {del.receivedQuantity} {del.unit}
                      </td>
                      <td className="py-4 px-6 text-center">
                        {renderDeliveryStatusBadge(del.deliveryStatus)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>

            {/* Deliveries Pagination */}
            {deliveriesData.pagination && deliveriesData.pagination.totalPages > 1 && (
              <div className="p-4 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between text-xs text-slate-500">
                <span>
                  Showing Page {deliveriesPage} of {deliveriesData.pagination.totalPages} ({deliveriesData.pagination.total} deliveries)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    disabled={deliveriesPage <= 1}
                    onClick={() => setDeliveriesPage((p) => Math.max(1, p - 1))}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    disabled={deliveriesPage >= deliveriesData.pagination.totalPages}
                    onClick={() => setDeliveriesPage((p) => Math.min(deliveriesData.pagination.totalPages, p + 1))}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* =========================================================================
          5. SLIDE-OVER MATERIAL DETAILS DRAWER
          ========================================================================= */}
      {detailsDrawerOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          {/* Backdrop */}
          <div
            onClick={() => setDetailsDrawerOpen(false)}
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
          />

          <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
            <div className="w-screen max-w-2xl bg-white dark:bg-slate-800 shadow-2xl flex flex-col border-l border-slate-200 dark:border-slate-700">
              {/* Drawer Header */}
              <div className="p-6 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/80">
                <div className="flex items-center gap-3">
                  {getMaterialIcon(selectedMaterialItem?.materialName)}
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                      {selectedMaterialItem?.materialName}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Project: {selectedMaterialItem?.projectName} • {selectedMaterialItem?.materialCode}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setDetailsDrawerOpen(false)}
                  className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Drawer Content */}
              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {detailsLoading ? (
                  <div className="py-20 flex flex-col items-center justify-center text-slate-400 gap-3">
                    <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
                    <span>Loading material history & audit records...</span>
                  </div>
                ) : !materialDetails ? (
                  <div className="text-center py-12 text-slate-400">No details available.</div>
                ) : (
                  <>
                    {/* Key Stats Cards in Drawer */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="p-3.5 bg-slate-50 dark:bg-slate-700/50 rounded-xl border border-slate-200/60 dark:border-slate-600">
                        <span className="text-[11px] text-slate-400 font-medium">Delivered</span>
                        <div className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                          {materialDetails.quantities?.deliveredQty} {materialDetails.quantities?.unit}
                        </div>
                      </div>
                      <div className="p-3.5 bg-slate-50 dark:bg-slate-700/50 rounded-xl border border-slate-200/60 dark:border-slate-600">
                        <span className="text-[11px] text-slate-400 font-medium">Consumed</span>
                        <div className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                          {materialDetails.quantities?.consumedQty} {materialDetails.quantities?.unit}
                        </div>
                      </div>
                      <div className="p-3.5 bg-blue-50 dark:bg-blue-900/30 rounded-xl border border-blue-200/60 dark:border-blue-800">
                        <span className="text-[11px] text-blue-600 dark:text-blue-300 font-medium">Available</span>
                        <div className="text-base font-bold text-blue-700 dark:text-blue-200 mt-0.5">
                          {materialDetails.quantities?.availableQty} {materialDetails.quantities?.unit}
                        </div>
                      </div>
                      <div className="p-3.5 bg-slate-50 dark:bg-slate-700/50 rounded-xl border border-slate-200/60 dark:border-slate-600">
                        <span className="text-[11px] text-slate-400 font-medium">Reorder Level</span>
                        <div className="text-base font-bold text-slate-700 dark:text-slate-300 mt-0.5">
                          {materialDetails.material?.reorderLevel} {materialDetails.quantities?.unit}
                        </div>
                      </div>
                    </div>

                    {/* Stock Status Pill */}
                    <div className="flex items-center justify-between p-3.5 bg-slate-50 dark:bg-slate-700/40 rounded-xl text-xs">
                      <span className="text-slate-500 dark:text-slate-400">Current Health Status:</span>
                      {renderStockStatusBadge(materialDetails.quantities?.stockStatus)}
                    </div>

                    {/* Navigation Tabs inside Drawer */}
                    <div className="border-b border-slate-200 dark:border-slate-700 flex gap-4 text-xs font-semibold">
                      <button
                        onClick={() => setDrawerActiveTab("deliveries")}
                        className={`pb-2.5 transition-colors ${
                          drawerActiveTab === "deliveries"
                            ? "border-b-2 border-blue-600 text-blue-600 dark:text-blue-400 font-bold"
                            : "text-slate-400 hover:text-slate-600"
                        }`}
                      >
                        Delivery History ({materialDetails.deliveryHistory?.length || 0})
                      </button>
                      <button
                        onClick={() => setDrawerActiveTab("consumptions")}
                        className={`pb-2.5 transition-colors ${
                          drawerActiveTab === "consumptions"
                            ? "border-b-2 border-blue-600 text-blue-600 dark:text-blue-400 font-bold"
                            : "text-slate-400 hover:text-slate-600"
                        }`}
                      >
                        Consumption Logs ({materialDetails.consumptionHistory?.length || 0})
                      </button>
                      <button
                        onClick={() => setDrawerActiveTab("requests")}
                        className={`pb-2.5 transition-colors ${
                          drawerActiveTab === "requests"
                            ? "border-b-2 border-blue-600 text-blue-600 dark:text-blue-400 font-bold"
                            : "text-slate-400 hover:text-slate-600"
                        }`}
                      >
                        Requests ({materialDetails.relatedMaterialRequests?.length || 0})
                      </button>
                      <button
                        onClick={() => setDrawerActiveTab("adjustments")}
                        className={`pb-2.5 transition-colors ${
                          drawerActiveTab === "adjustments"
                            ? "border-b-2 border-blue-600 text-blue-600 dark:text-blue-400 font-bold"
                            : "text-slate-400 hover:text-slate-600"
                        }`}
                      >
                        Adjustments ({materialDetails.stockAdjustments?.length || 0})
                      </button>
                    </div>

                    {/* Tab 1: Delivery History */}
                    {drawerActiveTab === "deliveries" && (
                      <div className="space-y-3">
                        {(materialDetails.deliveryHistory || []).length === 0 ? (
                          <div className="text-center py-8 text-slate-400 text-xs">No delivery records.</div>
                        ) : (
                          materialDetails.deliveryHistory.map((d) => (
                            <div
                              key={d.id}
                              className="p-3.5 bg-slate-50 dark:bg-slate-700/40 rounded-xl border border-slate-200/60 dark:border-slate-600 space-y-2 text-xs"
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">
                                  {d.deliveryNumber}
                                </span>
                                {renderDeliveryStatusBadge(d.deliveryStatus)}
                              </div>
                              <div className="grid grid-cols-2 gap-2 text-slate-600 dark:text-slate-300">
                                <div>
                                  <span className="text-slate-400">Supplier: </span>
                                  <span className="font-medium">{d.supplierName}</span>
                                </div>
                                <div>
                                  <span className="text-slate-400">Date: </span>
                                  <span>{d.actualDeliveryDate ? new Date(d.actualDeliveryDate).toLocaleDateString() : new Date(d.expectedDeliveryDate).toLocaleDateString()}</span>
                                </div>
                                <div>
                                  <span className="text-slate-400">Ordered: </span>
                                  <span>{d.orderedQuantity} {d.unit}</span>
                                </div>
                                <div>
                                  <span className="text-slate-400">Received: </span>
                                  <span className="font-bold text-slate-900 dark:text-white">{d.receivedQuantity} {d.unit}</span>
                                </div>
                              </div>
                              {d.notes && (
                                <p className="text-slate-500 dark:text-slate-400 italic bg-white dark:bg-slate-800 p-2 rounded-lg border border-slate-200/40 dark:border-slate-600">
                                  "{d.notes}"
                                </p>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    )}

                    {/* Tab 2: Consumption Logs */}
                    {drawerActiveTab === "consumptions" && (
                      <div className="space-y-3">
                        {(materialDetails.consumptionHistory || []).length === 0 ? (
                          <div className="text-center py-8 text-slate-400 text-xs">No consumption logs.</div>
                        ) : (
                          materialDetails.consumptionHistory.map((c) => (
                            <div
                              key={c.id}
                              className="p-3.5 bg-slate-50 dark:bg-slate-700/40 rounded-xl border border-slate-200/60 dark:border-slate-600 space-y-2 text-xs"
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-slate-900 dark:text-white">
                                  {c.quantity} {c.unit}
                                </span>
                                <span className="text-slate-400">
                                  {new Date(c.consumptionDate).toLocaleDateString()}
                                </span>
                              </div>
                              <div className="text-slate-600 dark:text-slate-300">
                                <span className="text-slate-400">Task: </span>
                                <span className="font-medium">{c.taskName || "General Site Operations"}</span>
                              </div>
                              {c.purpose && (
                                <p className="text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-800 p-2 rounded-lg border border-slate-200/40 dark:border-slate-600">
                                  Purpose: {c.purpose}
                                </p>
                              )}
                              <div className="text-[11px] text-slate-400">
                                Recorded by: {c.recordedByName || "Site Engineer"}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    )}

                    {/* Tab 3: Related Material Requests */}
                    {drawerActiveTab === "requests" && (
                      <div className="space-y-3">
                        {(materialDetails.relatedMaterialRequests || []).length === 0 ? (
                          <div className="text-center py-8 text-slate-400 text-xs">No related material requests.</div>
                        ) : (
                          materialDetails.relatedMaterialRequests.map((r) => (
                            <div
                              key={r.id}
                              className="p-3.5 bg-slate-50 dark:bg-slate-700/40 rounded-xl border border-slate-200/60 dark:border-slate-600 space-y-2 text-xs"
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">
                                  {r.requestNumber}
                                </span>
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 dark:bg-slate-600 text-slate-700 dark:text-slate-200">
                                  {r.status}
                                </span>
                              </div>
                              <div className="text-slate-500 dark:text-slate-400">
                                Requested By: {r.requestedBy} • {new Date(r.createdAt).toLocaleDateString()}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    )}

                    {/* Tab 4: Stock Adjustments */}
                    {drawerActiveTab === "adjustments" && (
                      <div className="space-y-3">
                        {(materialDetails.stockAdjustments || []).length === 0 ? (
                          <div className="text-center py-8 text-slate-400 text-xs">No stock adjustments recorded.</div>
                        ) : (
                          materialDetails.stockAdjustments.map((a) => (
                            <div
                              key={a.id}
                              className="p-3.5 bg-slate-50 dark:bg-slate-700/40 rounded-xl border border-slate-200/60 dark:border-slate-600 space-y-1 text-xs"
                            >
                              <div className="flex items-center justify-between">
                                <span className={`font-bold ${a.quantity >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                                  {a.quantity >= 0 ? `+${a.quantity}` : a.quantity} {a.unit}
                                </span>
                                <span className="text-slate-400">
                                  {new Date(a.adjustmentDate).toLocaleDateString()}
                                </span>
                              </div>
                              <p className="text-slate-600 dark:text-slate-300">
                                Reason: {a.reason}
                              </p>
                              <div className="text-[11px] text-slate-400">
                                Auditor: {a.adjustedByName || "Store Auditor"}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Drawer Footer */}
              <div className="p-4 border-t border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 flex justify-end">
                <button
                  onClick={() => setDetailsDrawerOpen(false)}
                  className="px-4 py-2 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-xl transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          6. ALL ALERTS MODAL
          ========================================================================= */}
      {alertsModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop */}
          <div
            onClick={() => setAlertsModalOpen(false)}
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-xs"
          />

          {/* Dialog */}
          <div className="relative w-full max-w-xl bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col max-h-[85vh]">
            <div className="p-5 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 rounded-xl">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    All Active Material Alerts
                  </h3>
                  <p className="text-xs text-slate-400">
                    High-priority stock shortages, delayed deliveries, and consumption spikes
                  </p>
                </div>
              </div>
              <button
                onClick={() => setAlertsModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Severity Tabs */}
            <div className="px-5 pt-3 border-b border-slate-100 dark:border-slate-700/60 flex gap-2">
              {["ALL", "CRITICAL", "WARNING", "INFO"].map((sev) => (
                <button
                  key={sev}
                  onClick={() => setAlertsSeverityFilter(sev)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                    alertsSeverityFilter === sev
                      ? "bg-blue-600 text-white"
                      : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
                  }`}
                >
                  {sev === "ALL" ? "All" : sev === "CRITICAL" ? "Critical" : sev === "WARNING" ? "Warning" : "Info"}
                </button>
              ))}
            </div>

            {/* Alerts List */}
            <div className="p-5 overflow-y-auto space-y-3 flex-1">
              {(dashboardData.alerts || [])
                .filter((a) => alertsSeverityFilter === "ALL" || a.severity === alertsSeverityFilter)
                .map((alert) => {
                  let badge = "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300";
                  if (alert.severity === "WARNING") badge = "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300";
                  if (alert.severity === "INFO") badge = "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300";

                  return (
                    <div
                      key={alert.id}
                      className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-700 space-y-2 bg-slate-50/50 dark:bg-slate-750"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-slate-900 dark:text-white">
                          {alert.title}
                        </span>
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${badge}`}>
                          {alert.severity}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        {alert.details}
                      </p>
                      <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-700/60">
                        <span>Project: {alert.project}</span>
                        <span>{new Date(alert.date).toLocaleDateString()}</span>
                      </div>
                    </div>
                  );
                })}
            </div>

            <div className="p-4 border-t border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 flex justify-end">
              <button
                onClick={() => setAlertsModalOpen(false)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
