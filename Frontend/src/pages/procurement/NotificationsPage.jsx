import { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bell,
  BellRing,
  CheckCheck,
  CheckCircle2,
  AlertTriangle,
  Info,
  RefreshCw,
  Search,
  Settings,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Check,
  X,
  ExternalLink,
  Layers,
  Clock,
  SlidersHorizontal,
  Boxes,
  Wrench,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { notificationsApi } from "../../services/notificationsApi.js";
import { preferencesApi } from "../../services/preferencesApi.js";

const PAGE_SIZE = 10;

const MATERIAL_CHECKPOINTS = [
  "lowStockMaterials",
  "outOfStockMaterials",
  "newApprovedMaterialRequests",
  "materialRequestUpdates",
  "purchaseOrderApprovalsRejections",
  "upcomingOrOverdueDeliveries",
  "damagedOrMissingDeliveryItems",
  "deliveryReceivedOrPartiallyReceived",
  "storeIssuanceReturns",
];

const EQUIPMENT_CHECKPOINTS = [
  "equipmentRequests",
  "equipmentDispatch",
  "equipmentReturns",
  "rentalExpiryReminders",
  "equipmentMaintenance",
];

const CHANNEL_GROUPS = [
  ["newApprovedMaterialRequests", "materialRequestUpdates"],
  ["purchaseOrderApprovalsRejections"],
  ["upcomingOrOverdueDeliveries", "deliveryReceivedOrPartiallyReceived", "damagedOrMissingDeliveryItems"],
  ["lowStockMaterials", "outOfStockMaterials", "storeIssuanceReturns"],
  ["equipmentRequests", "equipmentDispatch", "equipmentReturns", "rentalExpiryReminders", "equipmentMaintenance"],
];

const DEFAULT_PREFS = {
  email: true,
  inAppAlerts: true,
  lowStockMaterials: true,
  outOfStockMaterials: true,
  newApprovedMaterialRequests: true,
  materialRequestUpdates: true,
  purchaseOrderApprovalsRejections: true,
  upcomingOrOverdueDeliveries: true,
  damagedOrMissingDeliveryItems: true,
  deliveryReceivedOrPartiallyReceived: true,
  storeIssuanceReturns: true,
  equipmentRequests: true,
  equipmentDispatch: true,
  equipmentReturns: true,
  rentalExpiryReminders: true,
  equipmentMaintenance: true,
};

const humanizeProcurementCategory = (n) => {
  if (n._section === "equipment") return "Equipment & Rentals";
  const up = String(n.category || "").toUpperCase();
  const cp = String(n.checkpoint || "");
  if (up === "EQUIPMENT" || EQUIPMENT_CHECKPOINTS.includes(cp)) {
    return "Equipment & Rentals";
  }
  if (cp === "purchaseOrderApprovalsRejections" || ["PURCHASE_ORDER", "PO"].includes(up)) {
    return "Purchase Orders";
  }
  if (["upcomingOrOverdueDeliveries", "damagedOrMissingDeliveryItems", "deliveryReceivedOrPartiallyReceived"].includes(cp)) {
    return "Deliveries & Receiving";
  }
  if (["lowStockMaterials", "outOfStockMaterials", "storeIssuanceReturns"].includes(cp) || up === "INVENTORY") {
    return "Store & Inventory";
  }
  return "Material Requests";
};

const getSeverityBadge = (type = "INFO") => {
  const up = String(type || "INFO").toUpperCase();
  if (up === "ERROR" || up === "URGENT" || up === "CRITICAL") {
    return { cls: "bg-rose-500/15 text-rose-500 border-rose-500/30", label: up, Icon: AlertTriangle };
  }
  if (up === "WARNING") {
    return { cls: "bg-[#ff5c00]/15 text-[#ff5c00] border-[#ff5c00]/30", label: "WARNING", Icon: AlertTriangle };
  }
  if (up === "SUCCESS") {
    return { cls: "bg-[#16a34a]/15 text-[#16a34a] border-[#16a34a]/30", label: "SUCCESS", Icon: CheckCircle2 };
  }
  if (up === "ACTION") {
    return { cls: "bg-[#2563eb]/15 text-[#2563eb] border-[#2563eb]/30", label: "ACTION", Icon: Info };
  }
  return { cls: "bg-[#2563eb]/15 text-[#2563eb] border-[#2563eb]/30", label: "INFO", Icon: Info };
};

const resolvingLink = (n) => {
  if (n.link && n.link.startsWith("/procurement")) return n.link;
  const cp = String(n.checkpoint || "");
  if (cp === "purchaseOrderApprovalsRejections") return "/procurement/purchase-orders";
  if (["damagedOrMissingDeliveryItems", "deliveryReceivedOrPartiallyReceived", "upcomingOrOverdueDeliveries"].includes(cp)) {
    return "/procurement/goods-receiving";
  }
  if (cp === "storeIssuanceReturns" || cp === "equipmentReturns") return "/procurement/material-issuance";
  const up = String(n.category || "").toUpperCase();
  if (up === "INVENTORY") return "/procurement/material-issuance";
  return "/procurement/material-requests";
};

function FilterPopover({ label, value, options, onChange, icon: Icon, isDark }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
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
          className={`absolute right-0 mt-2 w-64 rounded-2xl border backdrop-blur-xl shadow-2xl z-40 overflow-hidden p-1.5 space-y-0.5 ${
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

export default function ProcurementNotificationsPage() {
  const { isDark } = useTheme();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(null);

  const [notifications, setNotifications] = useState([]);
  const [notifPrefs, setNotifPrefs] = useState(DEFAULT_PREFS);

  const [sectionFilter, setSectionFilter] = useState("ALL"); // ALL | materials | equipment
  const [readFilter, setReadFilter] = useState("ALL"); // ALL | UNREAD | READ | WARNING
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selectedNotif, setSelectedNotif] = useState(null);

  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  };

  const loadAll = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      // Fetch Materials, Equipment, and Procurement-targeted notifications
      const [matRes, eqRes, allRes, prefRes] = await Promise.all([
        notificationsApi.getNotifications({ page: 1, limit: 100, section: "materials" }),
        notificationsApi.getNotifications({ page: 1, limit: 100, section: "equipment" }),
        notificationsApi.getNotifications({ page: 1, limit: 100 }),
        preferencesApi.getPreferences(),
      ]);

      const matList = matRes?.success ? (matRes.data?.notifications || []) : [];
      const eqList = eqRes?.success ? (eqRes.data?.notifications || []) : [];
      const allList = allRes?.success ? (allRes.data?.notifications || []) : [];

      if (!matRes?.success && !eqRes?.success && !allRes?.success) {
        setError(matRes?.message || eqRes?.message || "Failed to load notifications.");
      }

      // Merge & deduplicate by id, keeping only Materials, Equipment, or Procurement-targeted alerts
      const byId = new Map();
      matList.forEach((n) => byId.set(n.id, { ...n, _section: "materials" }));
      eqList.forEach((n) => {
        if (!byId.has(n.id)) byId.set(n.id, { ...n, _section: "equipment" });
      });
      allList.forEach((n) => {
        if (byId.has(n.id)) return;
        const isProcTarget =
          n.recipientRole === "PROCUREMENT_OFFICER" ||
          String(n.link || "").startsWith("/procurement");
        if (isProcTarget) {
          const isEq = String(n.category || "").toUpperCase() === "EQUIPMENT" || EQUIPMENT_CHECKPOINTS.includes(n.checkpoint);
          byId.set(n.id, { ...n, _section: isEq ? "equipment" : "materials" });
        }
      });
      const merged = Array.from(byId.values()).sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      setNotifications(merged);

      if (prefRes?.success && prefRes.data?.notifications) {
        setNotifPrefs((prev) => ({ ...prev, ...prefRes.data.notifications }));
      }
    } catch {
      setError("Failed to load notifications.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadAll(false);
  }, []);

  useEffect(() => {
    setPage(1);
  }, [sectionFilter, readFilter, categoryFilter, search]);

  const handleMarkAsRead = async (id) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    try {
      await notificationsApi.markAsRead(id);
    } catch {
      // keep optimistic update
    }
  };

  const handleMarkAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    try {
      await notificationsApi.markAllAsRead();
      showToast("success", "All notifications marked as read.");
    } catch {
      showToast("error", "Unable to mark all notifications as read.");
    }
  };

  const handleOpenNotification = async (n) => {
    setSelectedNotif({ ...n, isRead: true });
    if (!n.isRead) {
      await handleMarkAsRead(n.id);
    }
  };

  // Connected with Settings: respect inAppAlerts and per-checkpoint toggles
  const visibleByPrefs = useMemo(() => {
    if (notifPrefs.inAppAlerts === false) return [];
    return notifications.filter((n) => {
      if (sectionFilter !== "ALL" && n._section !== sectionFilter) return false;
      if (n.checkpoint && notifPrefs[n.checkpoint] === false) return false;
      return true;
    });
  }, [notifications, notifPrefs, sectionFilter]);

  const stats = useMemo(() => {
    const total = visibleByPrefs.length;
    const unread = visibleByPrefs.filter((n) => !n.isRead).length;
    const warnings = visibleByPrefs.filter((n) =>
      ["WARNING", "ERROR", "URGENT", "CRITICAL", "ACTION"].includes(String(n.type || "").toUpperCase())
    ).length;
    const enabledCount = CHANNEL_GROUPS.filter((keys) => keys.some((k) => notifPrefs[k] !== false)).length;
    return { total, unread, warnings, enabledCount, totalChannels: CHANNEL_GROUPS.length };
  }, [visibleByPrefs, notifPrefs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return visibleByPrefs.filter((n) => {
      if (readFilter === "UNREAD" && n.isRead) return false;
      if (readFilter === "READ" && !n.isRead) return false;
      if (
        readFilter === "WARNING" &&
        !["WARNING", "ERROR", "URGENT", "CRITICAL", "ACTION"].includes(String(n.type || "").toUpperCase())
      ) {
        return false;
      }
      if (categoryFilter !== "ALL" && humanizeProcurementCategory(n) !== categoryFilter) return false;
      if (q && !`${n.title} ${n.message} ${n.category} ${n.projectName || ""}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [visibleByPrefs, readFilter, categoryFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const cardSurface = isDark
    ? "bg-slate-900/75 border-slate-800/90 text-slate-100"
    : "bg-white border-slate-200/90 text-slate-900 shadow-sm";

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-12 rounded-2xl bg-slate-200/60 dark:bg-slate-800/60 w-72" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 rounded-3xl bg-slate-200/60 dark:bg-slate-800/60" />
          ))}
        </div>
        <div className="h-80 rounded-3xl bg-slate-200/60 dark:bg-slate-800/60" />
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
        .gm-fade-up { animation: gmFadeUp 0.4s cubic-bezier(0.16, 1, 0.3, 1) both; }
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

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight">Notifications</h1>
          <p className="text-xs font-medium text-slate-400 mt-1">
            Materials &amp; Equipment alerts synced with your procurement notification preferences
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => navigate("/procurement/settings")}
            className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
              isDark
                ? "bg-slate-900/90 border-slate-800 text-slate-200 hover:border-[#2563eb]"
                : "bg-white border-slate-200 text-slate-700 hover:border-[#2563eb] shadow-sm"
            }`}
          >
            <Settings className="w-3.5 h-3.5 text-[#2daebf]" />
            <span>Notification Settings</span>
          </button>

          {stats.unread > 0 && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#16a34a] hover:bg-emerald-600 text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Mark All Read</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl border border-rose-500/30 bg-rose-500/10 text-rose-500 text-xs font-bold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 4 Clickable Executive KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 gm-fade-up">
        <button
          type="button"
          onClick={() => setReadFilter("ALL")}
          className={`text-left relative overflow-hidden rounded-3xl border p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl cursor-pointer ${cardSurface} ${
            readFilter === "ALL" ? "ring-2 ring-[#2563eb]" : ""
          }`}
        >
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#2563eb] via-[#2daebf] to-transparent" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">Total Alerts</span>
            <span className="p-2.5 rounded-2xl bg-[#2563eb]/15 text-[#2563eb]">
              <Bell className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-black mt-3 tabular-nums">{stats.total}</div>
          <p className="text-xs text-slate-400 mt-1 font-medium">Materials &amp; Equipment alerts</p>
        </button>

        <button
          type="button"
          onClick={() => setReadFilter("UNREAD")}
          className={`text-left relative overflow-hidden rounded-3xl border p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl cursor-pointer ${cardSurface} ${
            readFilter === "UNREAD" ? "ring-2 ring-[#2daebf]" : ""
          }`}
        >
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#2daebf] via-[#2563eb] to-transparent" />
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-black uppercase tracking-wider text-[#2daebf]">Unread</span>
              {stats.unread > 0 && <span className="w-2 h-2 rounded-full bg-[#2daebf] animate-ping" />}
            </div>
            <span className="p-2.5 rounded-2xl bg-[#2daebf]/15 text-[#2daebf]">
              <BellRing className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-black mt-3 tabular-nums text-[#2daebf]">{stats.unread}</div>
          <p className="text-xs text-slate-400 mt-1 font-medium">Awaiting your action</p>
        </button>

        <button
          type="button"
          onClick={() => setReadFilter("WARNING")}
          className={`text-left relative overflow-hidden rounded-3xl border p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl cursor-pointer ${cardSurface} ${
            readFilter === "WARNING" ? "ring-2 ring-[#ff5c00]" : ""
          }`}
        >
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#ff5c00] via-amber-500 to-transparent" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-[#ff5c00]">Warnings &amp; Urgent</span>
            <span className="p-2.5 rounded-2xl bg-[#ff5c00]/15 text-[#ff5c00]">
              <AlertTriangle className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-black mt-3 tabular-nums text-[#ff5c00]">{stats.warnings}</div>
          <p className="text-xs text-slate-400 mt-1 font-medium">Stockouts, delays &amp; rentals</p>
        </button>

        <button
          type="button"
          onClick={() => navigate("/procurement/settings")}
          className={`text-left relative overflow-hidden rounded-3xl border p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl cursor-pointer ${cardSurface}`}
        >
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#16a34a] via-[#22c55e] to-transparent" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-[#16a34a]">Active Channels</span>
            <span className="p-2.5 rounded-2xl bg-[#16a34a]/15 text-[#16a34a]">
              <SlidersHorizontal className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-black mt-3 tabular-nums">
            {stats.enabledCount} <span className="text-sm font-bold text-slate-400">/ {stats.totalChannels}</span>
          </div>
          <p className="text-xs text-slate-400 mt-1 font-medium">
            {notifPrefs.inAppAlerts !== false ? "In-App On" : "In-App Paused"} · {notifPrefs.email !== false ? "Email On" : "Email Off"}
          </p>
        </button>
      </div>

      {/* Filter Bar & Notification Stream */}
      <div className={`rounded-3xl border overflow-hidden ${cardSurface}`}>
        <div className="p-6 border-b border-slate-200/70 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800/80 self-start">
            {[
              { key: "ALL", label: "All" },
              { key: "UNREAD", label: `Unread (${stats.unread})` },
              { key: "READ", label: "Read" },
              { key: "WARNING", label: "Urgent" },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setReadFilter(tab.key)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  readFilter === tab.key
                    ? "bg-[#2563eb] text-white shadow-sm"
                    : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <FilterPopover
              label="Materials & Equipment"
              value={sectionFilter}
              icon={Boxes}
              isDark={isDark}
              onChange={setSectionFilter}
              options={[
                { value: "ALL", label: "Materials & Equipment" },
                { value: "materials", label: "Materials Only" },
                { value: "equipment", label: "Equipment Only" },
              ]}
            />

            <FilterPopover
              label="All Categories"
              value={categoryFilter}
              icon={Layers}
              isDark={isDark}
              onChange={setCategoryFilter}
              options={[
                { value: "ALL", label: "All Categories" },
                { value: "Material Requests", label: "Material Requests" },
                { value: "Purchase Orders", label: "Purchase Orders" },
                { value: "Deliveries & Receiving", label: "Deliveries & Receiving" },
                { value: "Store & Inventory", label: "Store & Inventory" },
                { value: "Equipment & Rentals", label: "Equipment & Rentals" },
              ]}
            />

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search alerts..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className={`pl-9 pr-3 py-2 rounded-xl border text-xs focus:outline-none focus:border-[#2563eb] ${
                  isDark ? "bg-slate-950 border-slate-800 text-white" : "bg-slate-50 border-slate-200 text-slate-900"
                }`}
              />
            </div>
          </div>
        </div>

        <div className="p-5 space-y-3">
          {paged.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              {notifPrefs.inAppAlerts === false
                ? "In-App Live Alerts are paused in Notification Settings."
                : "No Materials or Equipment notifications match your current filter."}
            </div>
          ) : (
            paged.map((n) => {
              const sev = getSeverityBadge(n.type);
              const isUnread = !n.isRead;
              const isEq = n._section === "equipment";
              return (
                <div
                  key={n.id}
                  onClick={() => handleOpenNotification(n)}
                  className={`group rounded-2xl border border-l-4 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md cursor-pointer ${
                    isUnread
                      ? isDark
                        ? "border-l-[#2563eb] border-[#2563eb]/40 bg-[#2563eb]/10"
                        : "border-l-[#2563eb] border-[#2563eb]/30 bg-[#2563eb]/[0.05]"
                      : isDark
                      ? "border-l-slate-700 border-slate-800/80 bg-slate-950/40 opacity-80"
                      : "border-l-slate-300 border-slate-200/80 bg-slate-50/50 opacity-85"
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      {isUnread && <span className="w-2 h-2 rounded-full bg-[#2563eb] shrink-0" />}
                      <span className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${sev.cls}`}>
                        {sev.label}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-500/10 text-slate-400 inline-flex items-center gap-1">
                        {isEq ? <Wrench className="w-3 h-3" /> : <Boxes className="w-3 h-3" />}
                        {humanizeProcurementCategory(n)}
                      </span>
                      <span className="text-[10px] font-semibold text-slate-400 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(n.createdAt).toLocaleString()}
                      </span>
                    </div>

                    <h3
                      className={`text-sm truncate ${
                        isUnread
                          ? "font-black text-[#2563eb] dark:text-blue-300"
                          : "font-semibold text-slate-600 dark:text-slate-400"
                      }`}
                    >
                      {n.title}
                    </h3>

                    <p
                      className={`text-xs line-clamp-1 ${
                        isUnread ? "text-slate-700 dark:text-slate-200 font-medium" : "text-slate-400"
                      }`}
                    >
                      {n.message}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    {isUnread && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleMarkAsRead(n.id);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-[#2563eb] hover:bg-blue-500 text-white text-[11px] font-bold cursor-pointer"
                      >
                        Mark Read
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {filtered.length > PAGE_SIZE && (
          <div className="px-6 py-4 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">
              {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className={`flex items-center gap-1 px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer disabled:opacity-40 ${
                  isDark ? "border-slate-700 text-slate-200 hover:bg-slate-800" : "border-slate-200 text-slate-700 hover:bg-slate-100"
                }`}
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="flex items-center gap-1 px-4 py-2 rounded-xl bg-[#2563eb] hover:bg-blue-500 text-white text-xs font-bold cursor-pointer disabled:opacity-40"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Notification Detail Modal */}
      {selectedNotif && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm">
          <div
            className={`w-full max-w-lg rounded-3xl border shadow-2xl overflow-hidden gm-fade-up ${
              isDark ? "bg-slate-900 border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <div className="px-6 py-5 border-b border-slate-200/70 dark:border-slate-800 flex items-start justify-between gap-3">
              <div>
                <span className="text-[11px] font-black text-[#2563eb]">
                  {humanizeProcurementCategory(selectedNotif)}
                </span>
                <h3 className="text-base font-black mt-0.5">{selectedNotif.title}</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {new Date(selectedNotif.createdAt).toLocaleString()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedNotif(null)}
                className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5 text-xs">
              <p className="leading-relaxed text-sm">{selectedNotif.message}</p>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setSelectedNotif(null)}
                  className={`px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                    isDark ? "border-slate-700 hover:bg-slate-800" : "border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = resolvingLink(selectedNotif);
                    setSelectedNotif(null);
                    navigate(target);
                  }}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2563eb] hover:bg-blue-500 text-white text-xs font-bold cursor-pointer"
                >
                  <span>Open Related Page</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
