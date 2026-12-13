import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  CalendarDays,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  ClipboardList,
  Clock,
  Eye,
  FileText,
  FolderKanban,
  HardHat,
  Inbox,
  Info,
  Package,
  Plane,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Wrench,
  X,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { useNotifications } from "../../contexts/NotificationContext.jsx";
import { notificationsApi } from "../../services/notificationsApi.js";
import { preferencesApi } from "../../services/preferencesApi.js";

const CATEGORY_LABELS = {
  PROJECTS: "Projects",
  SCHEDULE: "Schedule & Milestones",
  PROGRESS_REPORTS: "Progress Reports",
  WORKFORCE: "Workforce",
  STAFF_REQUEST: "Staff Requests",
  ATTENDANCE: "Attendance",
  LEAVE: "Leave",
  RESOURCE_REQUESTS: "Resource Requests",
  MATERIAL_REQUESTS: "Material Requests",
  MATERIALS: "Materials & Inventory",
  MATERIAL: "Materials",
  INVENTORY: "Inventory",
  EQUIPMENT: "Equipment",
  BUDGET: "Budget",
  FINANCE: "Finance",
  FINANCIAL: "Finance",
  LABOR_COSTS: "Labor Costs",
  LABOR: "Labor",
  INCIDENT: "Incidents",
  INCIDENTS: "Incidents",
  GENERAL: "General",
  OVERALL: "Overall",
};

const CATEGORY_ICONS = {
  PROJECTS: FolderKanban,
  SCHEDULE: CalendarDays,
  PROGRESS_REPORTS: FileText,
  WORKFORCE: HardHat,
  STAFF_REQUEST: ClipboardList,
  ATTENDANCE: Clock,
  LEAVE: Plane,
  RESOURCE_REQUESTS: ClipboardList,
  MATERIAL_REQUESTS: Package,
  MATERIALS: Package,
  MATERIAL: Package,
  INVENTORY: Package,
  EQUIPMENT: Wrench,
  BUDGET: CircleDollarSign,
  FINANCE: CircleDollarSign,
  FINANCIAL: CircleDollarSign,
  LABOR_COSTS: CircleDollarSign,
  LABOR: HardHat,
  INCIDENT: AlertTriangle,
  INCIDENTS: AlertTriangle,
};

const ROLE_AUDIENCE_LABELS = {
  GENERAL_MANAGER: "General Managers",
  PROJECT_MANAGER: "Project Managers",
  HR_MANAGER: "HR Managers",
  SITE_ENGINEER: "Site Engineers",
  PROCUREMENT_OFFICER: "Procurement Officers",
  ACCOUNTANT: "Accountants",
  SUPERVISOR: "Supervisors",
  SUPERVISER: "Supervisors",
};

const NOTIFICATION_SETTING_LABELS = {
  projectUpdates: "Project updates",
  procurementUpdates: "Procurement updates",
  financeAlerts: "Finance alerts",
  workforceAlerts: "Workforce alerts",
  incidentAlerts: "Incident alerts",
};

const WARNINGS_TYPE_FILTER = "WARNING,ERROR";
const ACTION_TYPE_FILTER = "ACTION";

function categoryLabel(category) {
  const key = String(category || "GENERAL").toUpperCase();
  return CATEGORY_LABELS[key] || key.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

function typeLabel(type) {
  if (type === WARNINGS_TYPE_FILTER) return "Warnings & errors";
  return String(type || "INFO").replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

function audienceLabel(notification) {
  if (notification.recipientUserId) return "Addressed directly to you";
  if (notification.recipientRole) {
    return ROLE_AUDIENCE_LABELS[notification.recipientRole] || notification.recipientRole.replace(/_/g, " ");
  }
  return "Broadcast to all users";
}

function formatRelative(dateString) {
  if (!dateString) return "";
  const date = new Date(dateString);
  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSeconds < 60) return "Just now";
  if (diffSeconds < 3600) {
    const minutes = Math.floor(diffSeconds / 60);
    return `${minutes} min${minutes > 1 ? "s" : ""} ago`;
  }
  if (diffSeconds < 86400) {
    const hours = Math.floor(diffSeconds / 3600);
    return `${hours} hour${hours > 1 ? "s" : ""} ago`;
  }
  if (diffSeconds < 604800) {
    const days = Math.floor(diffSeconds / 86400);
    return `${days} day${days > 1 ? "s" : ""} ago`;
  }
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function formatAbsolute(dateString, preferences) {
  if (!dateString) return "";
  const date = new Date(dateString);
  const timeZone = preferences?.timeZone || "Africa/Addis_Ababa";
  const hour12 = preferences?.timeFormat !== "24-hour";
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12,
    }).formatToParts(date);
    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    const timeSuffix = hour12 ? ` ${values.dayPeriod || ""}`.trim() : "";
    const pattern = preferences?.dateFormat || "DD/MM/YYYY";
    let datePart = `${values.day}/${values.month}/${values.year}`;
    if (pattern === "MM/DD/YYYY") datePart = `${values.month}/${values.day}/${values.year}`;
    if (pattern === "YYYY-MM-DD") datePart = `${values.year}-${values.month}-${values.day}`;
    return `${datePart} · ${values.hour}:${values.minute}${timeSuffix}`;
  } catch {
    return date.toLocaleString();
  }
}

function groupLabel(dateString, preferences) {
  if (!dateString) return "Earlier";
  const timeZone = preferences?.timeZone || "Africa/Addis_Ababa";
  const dayKey = (value) => {
    try {
      return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(value);
    } catch {
      return new Date(value).toDateString();
    }
  };
  const target = dayKey(new Date(dateString));
  const today = dayKey(new Date());
  const yesterday = dayKey(new Date(Date.now() - 86400000));
  if (target === today) return "Today";
  if (target === yesterday) return "Yesterday";
  return "Earlier";
}

function iconFor(notification) {
  const type = String(notification.type || "INFO").toUpperCase();
  const category = String(notification.category || "GENERAL").toUpperCase();
  if (type === "ERROR") return { Icon: AlertCircle, tone: "text-rose-600 bg-rose-100 dark:bg-rose-950/60 dark:text-rose-400" };
  if (type === "WARNING") return { Icon: AlertTriangle, tone: "text-amber-600 bg-amber-100 dark:bg-amber-950/60 dark:text-amber-400" };
  if (type === "SUCCESS") return { Icon: CheckCheck, tone: "text-emerald-600 bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-400" };
  if (type === "ACTION") return { Icon: ClipboardList, tone: "text-violet-600 bg-violet-100 dark:bg-violet-950/60 dark:text-violet-400" };
  const Icon = CATEGORY_ICONS[category] || Info;
  const tones = {
    BUDGET: "text-emerald-600 bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-400",
    FINANCE: "text-emerald-600 bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-400",
    FINANCIAL: "text-emerald-600 bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-400",
    INCIDENT: "text-rose-600 bg-rose-100 dark:bg-rose-950/60 dark:text-rose-400",
    INCIDENTS: "text-rose-600 bg-rose-100 dark:bg-rose-950/60 dark:text-rose-400",
  };
  return { Icon, tone: tones[category] || "text-blue-600 bg-blue-100 dark:bg-blue-950/60 dark:text-cyan-400" };
}

function typeBadgeClass(type) {
  const key = String(type || "INFO").toUpperCase();
  if (key === "ERROR") return "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800";
  if (key === "WARNING") return "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800";
  if (key === "SUCCESS") return "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800";
  if (key === "ACTION") return "bg-violet-100 text-violet-700 border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800";
  return "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700";
}

export default function GMNotificationsPage() {
  const { isDark } = useTheme();
  const { notifications: liveNotifications, connected, refreshNotifications } = useNotifications();

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [selected, setSelected] = useState(null);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [statusTab, setStatusTab] = useState("all");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [activeCategory, setActiveCategory] = useState("ALL");
  const [page, setPage] = useState(1);

  const [unreadCount, setUnreadCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [categoryCounts, setCategoryCounts] = useState({});
  const [typeCounts, setTypeCounts] = useState({});
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });

  const [preferences, setPreferences] = useState(null);

  const lastLiveHeadRef = useRef(null);
  const isFirstLiveSyncRef = useRef(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const result = await preferencesApi.getPreferences();
        if (active && result.success) setPreferences(result.data);
      } catch {
        if (active) setPreferences(null);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selected) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selected]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadData = useCallback(
    async (targetPage = page) => {
      setLoading(true);
      try {
        const res = await notificationsApi.getNotifications({
          page: targetPage,
          limit: 20,
          isRead: statusTab === "unread" ? false : statusTab === "read" ? true : null,
          category: activeCategory,
          type: typeFilter,
          search,
        });
        if (res.success) {
          setItems(res.data?.notifications || []);
          setUnreadCount(res.data?.unreadCount || 0);
          setTotalCount(res.data?.totalCount || 0);
          setCategoryCounts(res.data?.categoryCounts || {});
          setTypeCounts(res.data?.typeCounts || {});
          setPagination(
            res.data?.pagination || { page: targetPage, limit: 20, total: 0, totalPages: 1 }
          );
          setError("");
        } else {
          setError(res.message || "Unable to load notifications.");
        }
      } catch (err) {
        setError(err.response?.data?.message || "Unable to load notifications. Check the backend connection and retry.");
      } finally {
        setLoading(false);
      }
    },
    [page, statusTab, activeCategory, typeFilter, search]
  );

  const loadRef = useRef(loadData);
  useEffect(() => {
    loadRef.current = loadData;
  });

  useEffect(() => {
    loadData(page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCategory, typeFilter, statusTab, search, page]);

  useEffect(() => {
    const headId = liveNotifications?.[0]?.id || null;
    if (isFirstLiveSyncRef.current) {
      isFirstLiveSyncRef.current = false;
      lastLiveHeadRef.current = headId;
      return;
    }
    if (headId && headId !== lastLiveHeadRef.current) {
      lastLiveHeadRef.current = headId;
      if (page !== 1) {
        setPage(1);
      } else {
        void loadRef.current(1);
      }
    }
  }, [liveNotifications, page]);

  const mutateLocal = useCallback((id, updater) => {
    setItems((prev) => prev.map((item) => (item.id === id ? updater(item) : item)));
  }, []);

  const markReadLocally = useCallback(
    (notification) => {
      mutateLocal(notification.id, (item) => ({ ...item, isRead: true }));
      setSelected((prev) => (prev?.id === notification.id ? { ...prev, isRead: true } : prev));
      setUnreadCount((prev) => Math.max(0, prev - 1));
    },
    [mutateLocal]
  );

  const handleOpenDetail = (notification) => {
    setSelected(notification);
    if (!notification.isRead) {
      markReadLocally(notification);
      notificationsApi
        .markAsRead(notification.id)
        .then(() => refreshNotifications())
        .catch(() => loadRef.current(page));
    }
  };

  const handleMarkRead = async (notification) => {
    if (notification.isRead || busyId) return;
    setBusyId(notification.id);
    markReadLocally(notification);
    try {
      await notificationsApi.markAsRead(notification.id);
      void refreshNotifications();
    } catch {
      void loadRef.current(page);
    } finally {
      setBusyId(null);
    }
  };

  const handleDismiss = async (notification) => {
    if (busyId) return;
    setBusyId(notification.id);
    const wasUnread = !notification.isRead;
    setSelected((prev) => (prev?.id === notification.id ? null : prev));
    setItems((prev) => prev.filter((item) => item.id !== notification.id));
    if (wasUnread) setUnreadCount((prev) => Math.max(0, prev - 1));
    setTotalCount((prev) => Math.max(0, prev - 1));
    try {
      await notificationsApi.dismissNotification(notification.id);
      void refreshNotifications();
      void loadRef.current(page);
    } catch (err) {
      setError(err.response?.data?.message || "Could not dismiss this notification.");
      void loadRef.current(page);
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkAllRead = async () => {
    if (!unreadCount || busyId) return;
    setBusyId("all");
    setItems((prev) => prev.map((item) => ({ ...item, isRead: true })));
    setSelected((prev) => (prev ? { ...prev, isRead: true } : prev));
    setUnreadCount(0);
    try {
      await notificationsApi.markAllAsRead();
      void refreshNotifications();
    } catch (err) {
      setError(err.response?.data?.message || "Could not mark notifications as read.");
      void loadRef.current(page);
    } finally {
      setBusyId(null);
    }
  };

  const clearFilters = () => {
    setSearchInput("");
    setSearch("");
    setStatusTab("all");
    setTypeFilter("ALL");
    setActiveCategory("ALL");
    setPage(1);
  };

  const toggleTypeFilter = (value) => {
    setTypeFilter((prev) => (prev === value ? "ALL" : value));
    setPage(1);
  };

  const toggleUnreadFilter = () => {
    setStatusTab((prev) => (prev === "unread" ? "all" : "unread"));
    setPage(1);
  };

  const hasActiveFilters =
    search.trim() !== "" || statusTab !== "all" || typeFilter !== "ALL" || activeCategory !== "ALL";

  const mutedLabels = useMemo(() => {
    if (!preferences?.notifications) return [];
    return Object.entries(NOTIFICATION_SETTING_LABELS)
      .filter(([key]) => preferences.notifications[key] === false)
      .map(([, label]) => label);
  }, [preferences]);

  const presentCategories = useMemo(
    () => Object.entries(categoryCounts).sort((a, b) => b[1] - a[1]).map(([key]) => key),
    [categoryCounts]
  );

  const typeOptions = useMemo(() => {
    const values = new Set(Object.keys(typeCounts));
    values.add(ACTION_TYPE_FILTER);
    return [...values].sort();
  }, [typeCounts]);

  const grouped = useMemo(() => {
    const groups = new Map();
    for (const item of items) {
      const label = groupLabel(item.createdAt, preferences);
      if (!groups.has(label)) groups.set(label, []);
      groups.get(label).push(item);
    }
    const order = ["Today", "Yesterday", "Earlier"];
    return order.filter((label) => groups.has(label)).map((label) => ({ label, items: groups.get(label) }));
  }, [items, preferences]);

  const actionCount = typeCounts.ACTION || 0;
  const attentionCount = (typeCounts.WARNING || 0) + (typeCounts.ERROR || 0);
  const showingFrom = items.length === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const showingTo = showingFrom + items.length - 1;

  const kpiCards = [
    {
      label: "Inbox alerts",
      value: totalCount,
      Icon: Bell,
      tone: "text-blue-600 bg-blue-500/10",
      active: !hasActiveFilters,
      onClick: clearFilters,
      ariaLabel: "Show all executive inbox alerts",
    },
    {
      label: "Unread for you",
      value: unreadCount,
      Icon: Inbox,
      tone: "text-rose-600 bg-rose-500/10",
      active: statusTab === "unread",
      onClick: toggleUnreadFilter,
      ariaLabel: "Toggle showing unread alerts only",
    },
    {
      label: "Needs action",
      value: actionCount,
      Icon: ClipboardList,
      tone: "text-violet-600 bg-violet-500/10",
      active: typeFilter === ACTION_TYPE_FILTER,
      onClick: () => toggleTypeFilter(ACTION_TYPE_FILTER),
      ariaLabel: "Toggle showing alerts that need action",
    },
    {
      label: "Warnings & errors",
      value: attentionCount,
      Icon: AlertTriangle,
      tone: "text-amber-600 bg-amber-500/10",
      active: typeFilter === WARNINGS_TYPE_FILTER,
      onClick: () => toggleTypeFilter(WARNINGS_TYPE_FILTER),
      ariaLabel: "Toggle showing warnings and errors",
    },
  ];

  const cardClass = isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs";
  const mutedButtonClass =
    "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-xs";

  const selectedIcon = selected ? iconFor(selected) : null;

  return (
    <div className="space-y-5 max-w-5xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Notification Center
            </h1>
            {connected && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live
              </span>
            )}
            <span
              className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                unreadCount > 0
                  ? "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300 border-rose-200 dark:border-rose-800"
                  : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700"
              }`}
            >
              {unreadCount} Unread
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 max-w-2xl">
            Your executive inbox — alerts addressed to you as General Manager. Tap a card below to filter, or use the eye icon on any alert to read its full details here.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button type="button" onClick={() => loadData(page)} className={mutedButtonClass} aria-label="Refresh notifications">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleMarkAllRead}
            disabled={!unreadCount || busyId === "all"}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-blue-500/30 bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-cyan-400 text-xs font-bold hover:bg-blue-100 dark:hover:bg-blue-900/40 transition-colors shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            <span>Mark all read{unreadCount > 0 ? ` (${unreadCount})` : ""}</span>
          </button>
          <Link to="/general-manager/settings" className={mutedButtonClass}>
            <Settings className="w-3.5 h-3.5" />
            <span>Preferences</span>
          </Link>
        </div>
      </div>

      {/* Clickable overview cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {kpiCards.map(({ label, value, Icon, tone, active, onClick, ariaLabel }) => (
          <button
            key={label}
            type="button"
            onClick={onClick}
            aria-pressed={active}
            aria-label={ariaLabel}
            title={active ? "Active filter — click to clear" : "Click to filter the list below"}
            className={`p-4 rounded-2xl border text-left transition-all hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-blue-500 ${
              active ? "ring-2 ring-blue-500 border-blue-500/60 shadow-md shadow-blue-500/10" : ""
            } ${cardClass}`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">{label}</p>
              <span className={`h-8 w-8 rounded-lg flex items-center justify-center ${tone}`}>
                <Icon className="w-4 h-4" />
              </span>
            </div>
            <p className="text-2xl font-black text-slate-900 dark:text-white mt-1.5">{value}</p>
            <p className={`text-[10px] font-bold mt-1 ${active ? "text-blue-600 dark:text-cyan-400" : "text-slate-400 dark:text-slate-500"}`}>
              {active ? "Filtering below — click to clear" : "Click to view"}
            </p>
          </button>
        ))}
      </div>

      {/* Muted categories notice (connected to Settings) */}
      {mutedLabels.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 dark:border-amber-800/60 dark:bg-amber-950/30 px-4 py-3">
          <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">
            Muted in your Settings: <span className="font-bold">{mutedLabels.join(", ")}</span>. Those alerts stay hidden here until you re-enable them.
          </p>
          <Link
            to="/general-manager/settings"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-300 hover:underline shrink-0"
          >
            <Settings className="w-3.5 h-3.5" />
            Manage in Settings
          </Link>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-900 px-4 py-3 text-xs font-semibold text-rose-700 dark:text-rose-300 flex items-center justify-between gap-3">
          <span>{error}</span>
          <button type="button" onClick={() => loadData(page)} className="font-bold underline shrink-0">
            Retry
          </button>
        </div>
      )}

      {/* Toolbar */}
      <div className={`p-4 rounded-2xl border space-y-3.5 ${cardClass}`}>
        <div className="flex flex-col lg:flex-row gap-3 lg:items-center">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search title or message…"
              aria-label="Search notifications"
              className="w-full pl-9 pr-9 py-2.5 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {searchInput && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchInput("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {[
              { value: "all", label: "All" },
              { value: "unread", label: "Unread" },
              { value: "read", label: "Read" },
            ].map((tab) => (
              <button
                key={tab.value}
                type="button"
                aria-pressed={statusTab === tab.value}
                onClick={() => {
                  setStatusTab(tab.value);
                  setPage(1);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                  statusTab === tab.value
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700"
                }`}
              >
                {tab.label}
              </button>
            ))}

            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by notification type"
              className="px-3 py-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
            >
              <option value="ALL">All types</option>
              <option value={WARNINGS_TYPE_FILTER}>Warnings &amp; errors</option>
              {typeOptions.map((type) => (
                <option key={type} value={type}>
                  {typeLabel(type)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {presentCategories.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap" role="group" aria-label="Filter by category">
            <button
              type="button"
              aria-pressed={activeCategory === "ALL"}
              onClick={() => {
                setActiveCategory("ALL");
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all ${
                activeCategory === "ALL"
                  ? "bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900 dark:border-white"
                  : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400"
              }`}
            >
              All categories ({totalCount})
            </button>
            {presentCategories.map((category) => (
              <button
                key={category}
                type="button"
                aria-pressed={activeCategory === category}
                onClick={() => {
                  setActiveCategory(category);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all ${
                  activeCategory === category
                    ? "bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900 dark:border-white"
                    : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400"
                }`}
              >
                {categoryLabel(category)} ({categoryCounts[category] || 0})
              </button>
            ))}
          </div>
        )}
      </div>

      {/* List */}
      {loading && items.length === 0 ? (
        <div className="space-y-3" aria-busy="true">
          {[0, 1, 2].map((skeleton) => (
            <div key={skeleton} className={`p-5 rounded-2xl border animate-pulse ${cardClass}`}>
              <div className="flex gap-3.5">
                <div className="h-10 w-10 rounded-xl bg-slate-200 dark:bg-slate-700 shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-1/3 rounded bg-slate-200 dark:bg-slate-700" />
                  <div className="h-3 w-2/3 rounded bg-slate-200 dark:bg-slate-700" />
                  <div className="h-3 w-1/4 rounded bg-slate-200 dark:bg-slate-700" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className={`text-center py-16 px-6 rounded-2xl border ${cardClass}`}>
          {hasActiveFilters ? (
            <>
              <Search className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-600" />
              <h3 className="mt-3 text-sm font-bold text-slate-800 dark:text-slate-100">No notifications match your filters</h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {typeFilter === ACTION_TYPE_FILTER
                  ? "There are currently no alerts that need your action in this view."
                  : typeFilter === WARNINGS_TYPE_FILTER
                    ? "There are currently no warnings or errors in this view."
                    : "Try a different search term, category, or status — or clear the filters to see everything."}
              </p>
              <button
                type="button"
                onClick={clearFilters}
                className="mt-4 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors"
              >
                Clear filters
              </button>
            </>
          ) : (
            <>
              <ShieldCheck className="w-10 h-10 mx-auto text-emerald-500" />
              <h3 className="mt-3 text-sm font-bold text-slate-800 dark:text-slate-100">You are all caught up</h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                No executive alerts yet. Project, procurement, finance, workforce, and safety events addressed to you will appear here in real time.
              </p>
              {mutedLabels.length > 0 && (
                <Link to="/general-manager/settings" className="inline-block mt-4 text-xs font-bold text-blue-600 dark:text-cyan-400 hover:underline">
                  Review muted categories in Settings →
                </Link>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {grouped.map((group) => (
            <section key={group.label}>
              <h2 className="text-[11px] font-black uppercase tracking-widest text-slate-400 dark:text-slate-500 mb-2.5 px-1">
                {group.label}
              </h2>
              <div className="space-y-3">
                {group.items.map((notification) => {
                  const { Icon, tone } = iconFor(notification);
                  const isUnread = !notification.isRead;
                  return (
                    <article
                      key={notification.id}
                      onClick={() => handleOpenDetail(notification)}
                      className={`p-4 sm:p-5 rounded-2xl border transition-all cursor-pointer group ${
                        isUnread
                          ? isDark
                            ? "bg-[#0d1c33] border-blue-500/40 shadow-sm hover:border-blue-500/60"
                            : "bg-blue-50/40 border-blue-200 shadow-xs hover:border-blue-300"
                          : isDark
                            ? "bg-slate-900/40 border-slate-800 hover:border-slate-700"
                            : "bg-white border-slate-200/80 hover:border-slate-300"
                      }`}
                      title="View details"
                    >
                      <div className="flex items-start gap-3.5">
                        <div className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${tone}`}>
                          <Icon className="w-5 h-5" />
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3
                              className={`text-sm font-bold leading-snug ${
                                isUnread ? "text-slate-900 dark:text-white" : "text-slate-700 dark:text-slate-300"
                              }`}
                            >
                              {notification.title}
                            </h3>
                            {isUnread && <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0" aria-label="Unread" />}
                          </div>

                          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                            {notification.message}
                          </p>

                          <div className="flex items-center gap-2 mt-2.5 flex-wrap">
                            <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                              {categoryLabel(notification.category)}
                            </span>
                            <span className={`text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full border ${typeBadgeClass(notification.type)}`}>
                              {String(notification.type || "INFO").replace(/_/g, " ")}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              {formatRelative(notification.createdAt)}
                              {notification.createdAt ? ` · ${formatAbsolute(notification.createdAt, preferences)}` : ""}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => handleOpenDetail(notification)}
                            aria-label="View notification details"
                            title="View details"
                            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-300 hover:text-blue-600 hover:border-blue-300 dark:hover:text-cyan-400 transition-colors"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {isUnread && (
                            <button
                              type="button"
                              disabled={busyId === notification.id}
                              onClick={() => handleMarkRead(notification)}
                              aria-label="Mark as read"
                              title="Mark as read"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-bold text-blue-600 dark:text-cyan-400 hover:bg-blue-50 dark:hover:bg-slate-700 transition-colors disabled:opacity-50"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">Mark read</span>
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busyId === notification.id}
                            onClick={() => handleDismiss(notification)}
                            aria-label="Dismiss notification"
                            title="Dismiss (removes it from your inbox)"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors disabled:opacity-50"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Pagination */}
      {pagination.total > 0 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold">
            Showing {showingFrom}–{showingTo} of {pagination.total} notifications
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((prev) => Math.max(1, prev - 1))}
              className={`${mutedButtonClass} disabled:opacity-50 disabled:cursor-not-allowed`}
              aria-label="Previous page"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Previous</span>
            </button>
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300 px-1">
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <button
              type="button"
              disabled={page >= pagination.totalPages || loading}
              onClick={() => setPage((prev) => Math.min(pagination.totalPages, prev + 1))}
              className={`${mutedButtonClass} disabled:opacity-50 disabled:cursor-not-allowed`}
              aria-label="Next page"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Notification details modal — details stay inside this page */}
      {selected && selectedIcon && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4" role="presentation">
          <button
            type="button"
            aria-label="Close notification details"
            onClick={() => setSelected(null)}
            className="absolute inset-0 bg-slate-950/60 backdrop-blur-[2px] cursor-default"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Notification details"
            className={`relative w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border shadow-2xl ${
              isDark ? "bg-[#0d1c33] border-slate-700" : "bg-white border-slate-200"
            }`}
          >
            <div className="flex items-start gap-3.5 p-5 sm:p-6 pb-0">
              <div className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 ${selectedIcon.tone}`}>
                <selectedIcon.Icon className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="text-base font-black leading-snug text-slate-900 dark:text-white">{selected.title}</h2>
                <div className="flex items-center gap-2 mt-2 flex-wrap">
                  <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {categoryLabel(selected.category)}
                  </span>
                  <span className={`text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full border ${typeBadgeClass(selected.type)}`}>
                    {typeLabel(selected.type)}
                  </span>
                  {!selected.isRead && (
                    <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-cyan-300">
                      Unread
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close details"
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-5">
              <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-line">
                {selected.message}
              </p>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className={`p-3 rounded-xl border ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-200 bg-slate-50"}`}>
                  <dt className="font-bold uppercase tracking-wider text-[10px] text-slate-400">Received</dt>
                  <dd className="mt-1 font-semibold text-slate-800 dark:text-slate-100">
                    {formatAbsolute(selected.createdAt, preferences)}
                  </dd>
                  <dd className="text-slate-400">{formatRelative(selected.createdAt)}</dd>
                </div>
                <div className={`p-3 rounded-xl border ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-200 bg-slate-50"}`}>
                  <dt className="font-bold uppercase tracking-wider text-[10px] text-slate-400">Addressed to</dt>
                  <dd className="mt-1 font-semibold text-slate-800 dark:text-slate-100">{audienceLabel(selected)}</dd>
                  <dd className="text-slate-400">Reference {String(selected.id || "").slice(0, 8)}</dd>
                </div>
                <div className={`p-3 rounded-xl border ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-200 bg-slate-50"}`}>
                  <dt className="font-bold uppercase tracking-wider text-[10px] text-slate-400">Category</dt>
                  <dd className="mt-1 font-semibold text-slate-800 dark:text-slate-100">{categoryLabel(selected.category)}</dd>
                </div>
                <div className={`p-3 rounded-xl border ${isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-200 bg-slate-50"}`}>
                  <dt className="font-bold uppercase tracking-wider text-[10px] text-slate-400">Status</dt>
                  <dd className="mt-1 font-semibold text-slate-800 dark:text-slate-100">{selected.isRead ? "Read" : "Unread"}</dd>
                </div>
              </dl>

              <div className="flex items-center justify-end gap-2 flex-wrap pt-1">
                {!selected.isRead && (
                  <button
                    type="button"
                    disabled={busyId === selected.id}
                    onClick={() => handleMarkRead(selected)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-blue-500/30 bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-cyan-400 text-xs font-bold hover:bg-blue-100 dark:hover:bg-blue-900/40 transition-colors disabled:opacity-50"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Mark as read</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={busyId === selected.id}
                  onClick={() => handleDismiss(selected)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-bold hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 transition-colors disabled:opacity-50"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Dismiss</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors shadow-sm"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
