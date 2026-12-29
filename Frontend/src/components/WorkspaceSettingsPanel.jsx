import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Settings,
  Palette,
  CalendarClock,
  Bell,
  Save,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  Sun,
  BellRing,
  Mail,
  Truck,
  ArrowUpRight,
  LayoutDashboard,
  Globe,
  Check,
  Clock,
  MoonStar,
  Boxes,
  Package,
  Users,
  DollarSign,
  ShieldAlert,
  ClipboardCheck,
  Calendar,
  FolderKanban,
  BookOpen,
  Activity,
} from "lucide-react";
import { useTheme } from "../contexts/ThemeContext.jsx";
import { useLanguage } from "../contexts/LanguageContext.jsx";
import { preferencesApi } from "../services/preferencesApi.js";

const MATERIAL_KEYS = [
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

const EQUIPMENT_KEYS = [
  "equipmentRequests",
  "equipmentDispatch",
  "equipmentReturns",
  "rentalExpiryReminders",
  "equipmentMaintenance",
];

const ALL_CHECKPOINT_KEYS = [...MATERIAL_KEYS, ...EQUIPMENT_KEYS];

const buildDefaultNotifications = () => ({
  email: true,
  inAppAlerts: true,
  projectUpdates: true,
  procurementUpdates: true,
  financeAlerts: true,
  workforceAlerts: true,
  incidentAlerts: true,
  ...Object.fromEntries(ALL_CHECKPOINT_KEYS.map((key) => [key, true])),
});

const ROLE_CONFIG = {
  "project-manager": {
    heading: "Project Manager Settings",
    subheading: "Customize your project workspace, formats, landing page, and notification routing.",
    defaultPage: "/project-manager/dashboard",
    settingsPath: "/project-manager/settings",
    accent: "#2563eb",
    landingPages: [
      { path: "/project-manager/dashboard", label: "Dashboard", Icon: LayoutDashboard },
      { path: "/project-manager/projects", label: "My Projects", Icon: FolderKanban },
      { path: "/project-manager/schedule", label: "Schedule", Icon: Calendar },
      { path: "/project-manager/activities", label: "Activities", Icon: Activity },
      { path: "/project-manager/materials", label: "Manage Materials", Icon: Boxes },
      { path: "/project-manager/equipment", label: "Manage Equipment", Icon: Truck },
      { path: "/project-manager/budget", label: "Project Budget", Icon: DollarSign },
      { path: "/project-manager/notifications", label: "Notifications", Icon: Bell },
    ],
    notificationGroups: [
      {
        id: "projectUpdates",
        keys: ["projectUpdates"],
        label: "Projects, Schedule & Reports",
        desc: "Milestones, site reports, progress reviews, and schedule updates for your projects",
        Icon: ClipboardCheck,
        color: "#6366f1",
      },
      {
        id: "materials",
        keys: MATERIAL_KEYS,
        label: "Materials, Deliveries & Stock",
        desc: "Site material requests, procurement decisions, deliveries, stock alerts, and usage",
        Icon: Package,
        color: "#16a34a",
      },
      {
        id: "equipment",
        keys: EQUIPMENT_KEYS,
        label: "Equipment & Rentals",
        desc: "Equipment requests, dispatch, receipt, usage, returns, rental expiry, and maintenance",
        Icon: Truck,
        color: "#ff5c00",
      },
      {
        id: "financeAlerts",
        keys: ["financeAlerts"],
        label: "Budget & Finance",
        desc: "Budget thresholds, expenditure updates, and finance flags from accounting",
        Icon: DollarSign,
        color: "#f59e0b",
      },
      {
        id: "workforceAlerts",
        keys: ["workforceAlerts"],
        label: "Workforce & Attendance",
        desc: "Workforce assignments, attendance exceptions, and labor alerts",
        Icon: Users,
        color: "#8b5cf6",
      },
      {
        id: "incidentAlerts",
        keys: ["incidentAlerts"],
        label: "Incidents & Safety",
        desc: "Site incidents, safety reports, and escalation alerts",
        Icon: ShieldAlert,
        color: "#ef4444",
      },
    ],
  },
  "site-engineer": {
    heading: "Site Engineer Settings",
    subheading: "Customize your field workspace, formats, landing page, and notification routing.",
    defaultPage: "/site-engineer/dashboard",
    settingsPath: "/site-engineer/settings",
    accent: "#0ea5e9",
    landingPages: [
      { path: "/site-engineer/dashboard", label: "Dashboard", Icon: LayoutDashboard },
      { path: "/site-engineer/projects", label: "My Projects", Icon: FolderKanban },
      { path: "/site-engineer/activities", label: "My Activities", Icon: Activity },
      { path: "/site-engineer/site-diary", label: "Site Diary", Icon: BookOpen },
      { path: "/site-engineer/material-tracking", label: "Manage Materials", Icon: Boxes },
      { path: "/site-engineer/equipment", label: "Manage Equipment", Icon: Truck },
      { path: "/site-engineer/workforce", label: "Manage Workforce", Icon: Users },
      { path: "/site-engineer/notifications", label: "Notifications", Icon: Bell },
    ],
    notificationGroups: [
      {
        id: "projectUpdates",
        keys: ["projectUpdates"],
        label: "Projects, Activities & Reports",
        desc: "Task assignments, activity updates, report reviews, and clarification requests",
        Icon: ClipboardCheck,
        color: "#6366f1",
      },
      {
        id: "materials",
        keys: MATERIAL_KEYS,
        label: "Materials, Deliveries & Stock",
        desc: "Material request decisions, allocation updates, receipts, and stock alerts",
        Icon: Package,
        color: "#16a34a",
      },
      {
        id: "equipment",
        keys: EQUIPMENT_KEYS,
        label: "Equipment & Rentals",
        desc: "Equipment request approvals, receipts, usage, returns, and maintenance alerts",
        Icon: Truck,
        color: "#ff5c00",
      },
      {
        id: "workforceAlerts",
        keys: ["workforceAlerts"],
        label: "Workforce & Attendance",
        desc: "Workforce requests, attendance reminders, and labor updates",
        Icon: Users,
        color: "#8b5cf6",
      },
      {
        id: "incidentAlerts",
        keys: ["incidentAlerts"],
        label: "Incidents & Safety",
        desc: "Site incidents, safety reports, and escalation alerts",
        Icon: ShieldAlert,
        color: "#ef4444",
      },
    ],
  },
};

export default function WorkspaceSettingsPanel({ roleKey }) {
  const config = ROLE_CONFIG[roleKey] || ROLE_CONFIG["project-manager"];
  const { isDark, toggleTheme } = useTheme();
  const { language, setLanguage } = useLanguage();
  const navigate = useNavigate();

  const defaultNotifications = buildDefaultNotifications();

  const [preferences, setPreferences] = useState({
    theme: isDark ? "dark" : "light",
    language: language || "en",
    dateFormat: "DD/MM/YYYY",
    timeFormat: "12-hour",
    timeZone: "Africa/Addis_Ababa",
    defaultPage: config.defaultPage,
    notifications: { ...defaultNotifications },
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const result = await preferencesApi.getPreferences();
        if (!active) return;
        if (result.success && result.data) {
          setPreferences((prev) => ({
            ...prev,
            ...result.data,
            notifications: {
              ...prev.notifications,
              ...(result.data.notifications || {}),
            },
          }));
        }
      } catch {
        // fall back to defaults
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [roleKey]);

  const handleSave = async () => {
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const result = await preferencesApi.updatePreferences(preferences);
      if (result.success) {
        setPreferences((prev) => ({
          ...prev,
          ...(result.data || {}),
          notifications: {
            ...prev.notifications,
            ...(result.data?.notifications || {}),
          },
        }));
        setSuccess("Settings and notification preferences saved.");
        setTimeout(() => setSuccess(""), 4000);
      } else {
        setError(result.error || "Failed to save preferences.");
      }
    } catch {
      setError("Failed to save preferences.");
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setPreferences({
      theme: isDark ? "dark" : "light",
      language: "en",
      dateFormat: "DD/MM/YYYY",
      timeFormat: "12-hour",
      timeZone: "Africa/Addis_Ababa",
      defaultPage: config.defaultPage,
      notifications: { ...defaultNotifications },
    });
    setSuccess("Preferences reset to defaults. Click Save Changes to apply.");
    setTimeout(() => setSuccess(""), 4000);
  };

  const handleThemeChange = (newTheme) => {
    setPreferences((prev) => ({ ...prev, theme: newTheme }));
    if ((newTheme === "dark" && !isDark) || (newTheme === "light" && isDark)) {
      toggleTheme();
    }
  };

  const isChannelEnabled = (keys) => keys.some((k) => preferences.notifications?.[k] !== false);

  const toggleChannelGroup = (keys) => {
    const nextVal = !isChannelEnabled(keys);
    setPreferences((prev) => {
      const updated = { ...prev.notifications };
      keys.forEach((k) => {
        updated[k] = nextVal;
      });
      return { ...prev, notifications: updated };
    });
  };

  const cardSurface = isDark
    ? "bg-slate-900/75 border-slate-800/90 text-slate-100"
    : "bg-white border-slate-200/90 text-slate-900 shadow-sm";

  if (loading) {
    return (
      <div className="space-y-6 max-w-6xl mx-auto animate-pulse">
        <div className="h-12 rounded-2xl bg-slate-200/60 dark:bg-slate-800/60 w-72" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-80 rounded-3xl bg-slate-200/60 dark:bg-slate-800/60" />
          <div className="h-80 rounded-3xl bg-slate-200/60 dark:bg-slate-800/60" />
        </div>
        <div className="h-64 rounded-3xl bg-slate-200/60 dark:bg-slate-800/60" />
      </div>
    );
  }

  return (
    <div className="space-y-7 pb-12 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight flex items-center gap-2.5">
            <Settings className="w-6 h-6" style={{ color: config.accent }} />
            <span>{config.heading}</span>
          </h1>
          <p className="text-xs font-medium text-slate-400 mt-1">{config.subheading}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => navigate(`${config.settingsPath.replace("/settings", "")}/notifications`)}
            className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
              isDark
                ? "bg-slate-900/90 border-slate-800 text-slate-200 hover:border-slate-600"
                : "bg-white border-slate-200 text-slate-700 hover:border-slate-300 shadow-sm"
            }`}
          >
            <Bell className="w-3.5 h-3.5 text-[#2daebf]" />
            <span>Open Notifications</span>
            <ArrowUpRight className="w-3.5 h-3.5 opacity-60" />
          </button>

          <button
            type="button"
            onClick={handleReset}
            className={`flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border text-xs font-bold cursor-pointer ${
              isDark
                ? "border-slate-800 hover:bg-slate-800 text-slate-300"
                : "border-slate-200 hover:bg-slate-100 text-slate-700"
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#16a34a] hover:bg-emerald-600 text-white text-xs font-bold shadow-md shadow-emerald-600/20 transition-all cursor-pointer disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? "Saving..." : "Save Changes"}</span>
          </button>
        </div>
      </div>

      {success && (
        <div className="p-4 rounded-2xl border border-[#16a34a]/30 bg-[#16a34a]/10 text-[#16a34a] text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-2xl border border-rose-500/30 bg-rose-500/10 text-rose-500 text-xs font-bold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Appearance & Workspace */}
        <div className={`relative overflow-hidden rounded-3xl border p-6 space-y-5 ${cardSurface}`}>
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#2563eb] via-[#2daebf] to-transparent" />
          <div className="flex items-center gap-3">
            <span className="p-2.5 rounded-2xl bg-[#2563eb]/15 text-[#2563eb]">
              <Palette className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-base font-black">Appearance &amp; Workspace</h2>
              <p className="text-xs text-slate-400">Theme, language, and default landing route</p>
            </div>
          </div>

          <div className="space-y-5">
            <div>
              <label className="text-[11px] font-black uppercase tracking-wider text-slate-400 block mb-2.5">
                Theme Mode
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => handleThemeChange("light")}
                  className={`group relative text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                    !isDark
                      ? "border-[#2563eb] ring-2 ring-[#2563eb]/25 bg-[#2563eb]/5"
                      : "border-slate-800 bg-slate-900/50 hover:border-slate-700"
                  }`}
                >
                  <div className="h-12 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mb-2.5">
                    <Sun className="w-6 h-6 text-amber-500 group-hover:rotate-12 transition-transform duration-300" />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-black">
                      <Sun className="w-3.5 h-3.5 text-amber-500" /> Light
                    </span>
                    {!isDark && (
                      <span className="w-4 h-4 rounded-full bg-[#2563eb] text-white flex items-center justify-center">
                        <Check className="w-2.5 h-2.5" />
                      </span>
                    )}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleThemeChange("dark")}
                  className={`group relative text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                    isDark
                      ? "border-[#2563eb] ring-2 ring-[#2563eb]/25 bg-[#2563eb]/10"
                      : "border-slate-200 bg-slate-50 hover:border-slate-300"
                  }`}
                >
                  <div className="h-12 rounded-xl bg-gradient-to-br from-[#2563eb]/15 to-[#2daebf]/15 border border-[#2563eb]/25 flex items-center justify-center mb-2.5">
                    <MoonStar className="w-6 h-6 text-[#2563eb] group-hover:-rotate-12 transition-transform duration-300" />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-black">
                      <MoonStar className="w-3.5 h-3.5 text-[#2563eb]" /> Dark
                    </span>
                    {isDark && (
                      <span className="w-4 h-4 rounded-full bg-[#2563eb] text-white flex items-center justify-center">
                        <Check className="w-2.5 h-2.5" />
                      </span>
                    )}
                  </div>
                </button>
              </div>
            </div>

            <div>
              <label className="text-[11px] font-black uppercase tracking-wider text-slate-400 block mb-2">
                Interface Language
              </label>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { code: "en", tag: "EN", label: "English" },
                  { code: "am", tag: "አማ", label: "Amharic" },
                ].map((lang) => {
                  const active = preferences.language === lang.code;
                  return (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => {
                        setPreferences((prev) => ({ ...prev, language: lang.code }));
                        setLanguage(lang.code);
                      }}
                      className={`px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-2 text-xs font-bold cursor-pointer transition-all ${
                        active
                          ? "bg-[#2daebf]/15 border-[#2daebf] text-[#2daebf]"
                          : isDark
                          ? "border-slate-800 bg-slate-950/50 text-slate-300 hover:border-slate-700"
                          : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300"
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span
                          className={`px-1.5 py-0.5 rounded-md text-[10px] font-black ${
                            active ? "bg-[#2daebf] text-white" : "bg-slate-500/15 text-slate-400"
                          }`}
                        >
                          {lang.tag}
                        </span>
                        <span>{lang.label}</span>
                      </span>
                      {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="text-[11px] font-black uppercase tracking-wider text-slate-400 block mb-2">
                Default Landing Page
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                {config.landingPages.map(({ path, label, Icon }) => {
                  const active = preferences.defaultPage === path;
                  return (
                    <button
                      key={path}
                      type="button"
                      onClick={() => setPreferences((prev) => ({ ...prev, defaultPage: path }))}
                      className={`px-3 py-2.5 rounded-2xl border flex items-center justify-between gap-2 text-xs font-bold cursor-pointer transition-all ${
                        active
                          ? "bg-[#2563eb]/15 border-[#2563eb] text-[#2563eb]"
                          : isDark
                          ? "border-slate-800 bg-slate-950/50 text-slate-300 hover:border-slate-700"
                          : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300"
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{label}</span>
                      </span>
                      {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Date, Time & Region */}
        <div className={`relative overflow-hidden rounded-3xl border p-6 space-y-5 ${cardSurface}`}>
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#2daebf] via-[#16a34a] to-transparent" />
          <div className="flex items-center gap-3">
            <span className="p-2.5 rounded-2xl bg-[#2daebf]/15 text-[#2daebf]">
              <CalendarClock className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-base font-black">Date, Time &amp; Region</h2>
              <p className="text-xs text-slate-400">Display formats for schedules, logs, and reports</p>
            </div>
          </div>

          <div
            className={`px-4 py-3 rounded-2xl border flex items-center justify-between gap-2 text-xs ${
              isDark ? "bg-slate-950/70 border-slate-800" : "bg-slate-50 border-slate-200"
            }`}
          >
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Live Preview</span>
            <span className="font-black text-[#2563eb] tabular-nums">
              {preferences.dateFormat === "DD/MM/YYYY"
                ? "15/12/2026"
                : preferences.dateFormat === "MM/DD/YYYY"
                ? "12/15/2026"
                : "2026-12-15"}{" "}
              · {preferences.timeFormat === "12-hour" ? "10:06 AM" : "10:06"} EAT
            </span>
          </div>

          <div className="space-y-5">
            <div>
              <label className="text-[11px] font-black uppercase tracking-wider text-slate-400 block mb-2">
                Date Format
              </label>
              <div className="grid grid-cols-3 gap-2.5">
                {[
                  { fmt: "DD/MM/YYYY", ex: "15/12/2026" },
                  { fmt: "MM/DD/YYYY", ex: "12/15/2026" },
                  { fmt: "YYYY-MM-DD", ex: "2026-12-15" },
                ].map(({ fmt, ex }) => {
                  const active = preferences.dateFormat === fmt;
                  return (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setPreferences((prev) => ({ ...prev, dateFormat: fmt }))}
                      className={`p-3 rounded-2xl border text-left cursor-pointer transition-all ${
                        active
                          ? "bg-[#2563eb]/15 border-[#2563eb] text-[#2563eb]"
                          : isDark
                          ? "border-slate-800 bg-slate-950/50 text-slate-300 hover:border-slate-700"
                          : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300"
                      }`}
                    >
                      <div className="text-[11px] font-black">{fmt}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5 tabular-nums">{ex}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="text-[11px] font-black uppercase tracking-wider text-slate-400 block mb-2">
                Time Format
              </label>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { val: "12-hour", label: "12-Hour", ex: "02:30 PM" },
                  { val: "24-hour", label: "24-Hour", ex: "14:30" },
                ].map((tf) => {
                  const active = preferences.timeFormat === tf.val;
                  return (
                    <button
                      key={tf.val}
                      type="button"
                      onClick={() => setPreferences((prev) => ({ ...prev, timeFormat: tf.val }))}
                      className={`px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-2 text-xs font-bold cursor-pointer transition-all ${
                        active
                          ? "bg-[#2daebf]/15 border-[#2daebf] text-[#2daebf]"
                          : isDark
                          ? "border-slate-800 bg-slate-950/50 text-slate-300 hover:border-slate-700"
                          : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300"
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                        <span>{tf.label}</span>
                      </span>
                      <span className="text-[10px] opacity-75 tabular-nums">{tf.ex}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="text-[11px] font-black uppercase tracking-wider text-slate-400 block mb-2">
                System Time Zone
              </label>
              <div
                className={`px-4 py-3 rounded-2xl border flex items-center justify-between text-xs font-bold ${
                  isDark
                    ? "border-slate-800 bg-slate-950/60 text-slate-200"
                    : "border-slate-200 bg-slate-50 text-slate-800"
                }`}
              >
                <span className="flex items-center gap-2">
                  <Globe className="w-4 h-4 text-[#16a34a]" />
                  <span>Africa / Addis Ababa</span>
                </span>
                <span className="px-2 py-0.5 rounded-lg bg-[#16a34a]/15 text-[#16a34a] text-[10px] font-black">
                  EAT · UTC+3
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Notification Routing */}
      <div className={`relative overflow-hidden rounded-3xl border p-6 sm:p-7 ${cardSurface}`}>
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#ff5c00] via-[#2563eb] to-[#16a34a]" />
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-3">
            <span className="p-2.5 rounded-2xl bg-[#ff5c00]/15 text-[#ff5c00]">
              <Bell className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-base font-black">Notification Routing</h2>
              <p className="text-xs text-slate-400">
                Control which alerts appear in your notification feed and trigger real-time popups
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {[
            {
              id: "inAppAlerts",
              keys: ["inAppAlerts"],
              label: "In-App Live Alerts",
              desc: "Real-time popups and the notifications feed in your workspace",
              Icon: BellRing,
              color: "#2563eb",
            },
            {
              id: "email",
              keys: ["email"],
              label: "Email Alerts",
              desc: "Receive important updates and escalations by email",
              Icon: Mail,
              color: "#2daebf",
            },
            ...config.notificationGroups,
          ].map(({ id, keys, label, desc, Icon, color }) => {
            const enabled = isChannelEnabled(keys);
            return (
              <button
                key={id}
                type="button"
                onClick={() => toggleChannelGroup(keys)}
                className={`text-left p-4 rounded-2xl border flex items-center justify-between gap-4 transition-all cursor-pointer ${
                  enabled
                    ? isDark
                      ? "bg-slate-950/70 border-slate-700 hover:border-[#2563eb]"
                      : "bg-slate-50/80 border-slate-200 hover:border-[#2563eb]"
                    : isDark
                    ? "bg-slate-950/30 border-slate-800/60 opacity-60"
                    : "bg-slate-50/30 border-slate-200/60 opacity-65"
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span
                    className="p-2 rounded-xl shrink-0 mt-0.5"
                    style={{ backgroundColor: `${color}20`, color }}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-black truncate">{label}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">{desc}</p>
                  </div>
                </div>

                <div
                  className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                    enabled ? "bg-[#16a34a]" : isDark ? "bg-slate-700" : "bg-slate-300"
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                      enabled ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
