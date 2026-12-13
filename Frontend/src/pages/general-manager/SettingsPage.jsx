import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { useLanguage } from "../../contexts/LanguageContext.jsx";
import { useNotifications } from "../../contexts/NotificationContext.jsx";
import { preferencesApi } from "../../services/preferencesApi.js";

const DEFAULT_NOTIFICATIONS = {
  email: true,
  inAppAlerts: true,
  projectUpdates: true,
  procurementUpdates: true,
  financeAlerts: true,
  workforceAlerts: true,
  incidentAlerts: true,
};

const NOTIFICATION_OPTIONS = [
  {
    key: "projectUpdates",
    title: "Project updates",
    icon: "🏗️",
    badge: "Projects",
    badgeColor: "bg-blue-500/15 text-blue-600 dark:text-cyan-400 border-blue-500/30",
    description: "New projects, assignments, schedule and milestone changes, and progress-report activity across the portfolio.",
  },
  {
    key: "procurementUpdates",
    title: "Procurement updates",
    icon: "📦",
    badge: "Supply Chain",
    badgeColor: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30",
    description: "Material and resource requests, approved requisitions, inventory movements, and equipment events.",
  },
  {
    key: "financeAlerts",
    title: "Financial & budget alerts",
    icon: "💰",
    badge: "Finance",
    badgeColor: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
    description: "Budget allocations and reallocations, expense reviews, and labor-cost postings that affect project funds.",
  },
  {
    key: "workforceAlerts",
    title: "Workforce alerts",
    icon: "👷",
    badge: "People",
    badgeColor: "bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border-cyan-500/30",
    description: "Staffing requests, attendance submissions, leave activity, and labor assignments needing executive awareness.",
  },
  {
    key: "incidentAlerts",
    title: "Site incident alerts",
    icon: "⚠️",
    badge: "Safety",
    badgeColor: "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30",
    description: "Safety incidents and urgent site concerns reported by supervisors and engineers.",
  },
];

const GM_PAGES = [
  { value: "/general-manager/dashboard", label: "Executive Dashboard" },
  { value: "/general-manager/notifications", label: "Notification Center" },
  { value: "/general-manager/projects", label: "Projects Portfolio" },
  { value: "/general-manager/tasks", label: "Tasks & Progress" },
  { value: "/general-manager/users", label: "User Management" },
  { value: "/general-manager/workforce", label: "Workforce" },
  { value: "/general-manager/inventory", label: "Materials & Inventory" },
  { value: "/general-manager/equipment", label: "Equipment & Machinery" },
  { value: "/general-manager/procurement", label: "Procurement & Suppliers" },
  { value: "/general-manager/finance", label: "Finance & Expenses" },
  { value: "/general-manager/reports", label: "Reports & Analytics" },
  { value: "/general-manager/audit-logs", label: "Audit Logs" },
];

export default function SettingsPage() {
  const { user, updateUserData } = useAuth();
  const { isDark, setTheme } = useTheme();
  const { language, setLanguage } = useLanguage();
  const { unreadCount } = useNotifications();

  const [preferences, setPreferences] = useState({
    theme: isDark ? "dark" : "light",
    language: language || "en",
    dateFormat: "DD/MM/YYYY",
    timeFormat: "12-hour",
    timeZone: "Africa/Addis_Ababa",
    defaultPage: "/general-manager/dashboard",
    notifications: { ...DEFAULT_NOTIFICATIONS },
  });
  const [savedSnapshot, setSavedSnapshot] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const isDirty = useMemo(
    () => savedSnapshot !== "" && JSON.stringify(preferences) !== savedSnapshot,
    [preferences, savedSnapshot]
  );

  useEffect(() => {
    if (!isDirty) return undefined;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  const fetchPreferences = async () => {
    setLoading(true);
    try {
      const result = await preferencesApi.getPreferences();
      if (result.success && result.data) {
        const merged = {
          theme: isDark ? "dark" : "light",
          language: language || "en",
          dateFormat: "DD/MM/YYYY",
          timeFormat: "12-hour",
          timeZone: "Africa/Addis_Ababa",
          defaultPage: "/general-manager/dashboard",
          ...result.data,
          notifications: {
            ...DEFAULT_NOTIFICATIONS,
            ...(result.data.notifications || {}),
          },
        };
        setPreferences(merged);
        setSavedSnapshot(JSON.stringify(merged));
        if (merged.theme === "dark" || merged.theme === "light") setTheme(merged.theme);
        if (merged.language === "en" || merged.language === "am") setLanguage(merged.language);
      }
    } catch (err) {
      console.error("Failed to fetch preferences", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPreferences();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const result = await preferencesApi.updatePreferences(preferences);
      if (result.success) {
        const saved = {
          ...preferences,
          ...(result.data || {}),
          notifications: {
            ...preferences.notifications,
            ...(result.data?.notifications || {}),
          },
        };
        setPreferences(saved);
        setSavedSnapshot(JSON.stringify(saved));
        updateUserData({ preferences: saved });
        setSuccess("Settings and preferences saved successfully! Notification rules and your landing page are now active.");
        setTimeout(() => setSuccess(""), 5000);
      } else {
        setError(result.error || "Failed to save preferences");
      }
    } catch {
      setError("Failed to save preferences. Please check your network and retry.");
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    const defaults = {
      theme: "dark",
      language: "en",
      dateFormat: "DD/MM/YYYY",
      timeFormat: "12-hour",
      timeZone: "Africa/Addis_Ababa",
      defaultPage: "/general-manager/dashboard",
      notifications: { ...DEFAULT_NOTIFICATIONS },
    };
    setPreferences(defaults);
    setTheme("dark");
    setLanguage("en");
    setSuccess("Preferences reset to default values. Click Save to apply.");
    setTimeout(() => setSuccess(""), 4000);
  };

  const handleThemeChange = (newTheme) => {
    setPreferences((prev) => ({ ...prev, theme: newTheme }));
    setTheme(newTheme);
  };

  const handleLanguageChange = (newLang) => {
    setPreferences((prev) => ({ ...prev, language: newLang }));
    setLanguage(newLang);
  };

  const toggleNotification = (key) => {
    setPreferences((prev) => ({
      ...prev,
      notifications: {
        ...prev.notifications,
        [key]: !prev.notifications[key],
      },
    }));
  };

  const setAllCategories = (enabled) => {
    setPreferences((prev) => {
      const notifications = { ...prev.notifications };
      NOTIFICATION_OPTIONS.forEach((option) => {
        notifications[option.key] = enabled;
      });
      return { ...prev, notifications };
    });
  };

  const mutedCount = NOTIFICATION_OPTIONS.filter((option) => preferences.notifications[option.key] === false).length;

  const TIME_ZONES = [
    "Africa/Addis_Ababa",
    "Africa/Nairobi",
    "Africa/Cairo",
    "Africa/Johannesburg",
    "Africa/Lagos",
    "Asia/Dubai",
    "Europe/London",
    "Europe/Paris",
    "America/New_York",
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="flex items-center gap-3 text-slate-500 dark:text-slate-400">
          <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          <span className="text-sm font-semibold">Loading preferences...</span>
        </div>
      </div>
    );
  }

  const cardClass = isDark
    ? "bg-[#0c1830] border-slate-800 text-slate-100"
    : "bg-white border-slate-200/80 text-slate-900";
  const inputClass =
    "w-full px-3.5 py-2.5 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500";

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
            Settings & Preferences
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Personalize your executive workspace — appearance, regional formats, landing page, and which platform alerts reach your Notification Center.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={handleReset}
            className="px-4 py-2.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-xs"
          >
            Reset Defaults
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-5 py-2.5 text-xs font-bold uppercase tracking-wider rounded-xl bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-600/30 transition-all disabled:opacity-50"
          >
            {saving ? "Saving..." : isDirty ? "Save Changes • Unsaved" : "Save Changes"}
          </button>
        </div>
      </div>

      {/* Feedback Messages */}
      {success && (
        <div className="p-4 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center gap-2">
          <span>✓</span> {success}
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl text-xs font-bold bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300 border border-rose-200 dark:border-rose-900 flex items-center gap-2">
          <span>✕</span> {error}
        </div>
      )}

      {/* Notification Center status — live connection to the inbox */}
      <div className={`p-5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm ${cardClass}`}>
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="h-11 w-11 rounded-xl bg-blue-600 text-white flex items-center justify-center text-xl shrink-0 shadow-md shadow-blue-600/30">
            🔔
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-black">Executive Notification Center</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {unreadCount > 0
                ? `You have ${unreadCount} unread alert${unreadCount === 1 ? "" : "s"} waiting for your review.`
                : "Your inbox is clear — no unread executive alerts right now."}
              {mutedCount > 0
                ? ` ${mutedCount} categor${mutedCount === 1 ? "y is" : "ies are"} currently muted below and hidden from your inbox.`
                : " All executive categories are currently enabled."}
            </p>
          </div>
        </div>
        <Link
          to="/general-manager/notifications"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold shadow-md shadow-blue-500/20 transition-all shrink-0"
        >
          Open Notification Center →
        </Link>
      </div>

      {/* Settings Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Appearance & Theme Card */}
        <div className={`p-6 rounded-2xl border transition-all duration-200 shadow-sm ${cardClass}`}>
          <div className="flex items-center gap-2.5 mb-4 border-b border-slate-100 dark:border-slate-800/80 pb-3">
            <span className="text-xl">🎨</span>
            <div>
              <h2 className="text-base font-black">Appearance</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Choose the visual interface theme for the system.
              </p>
            </div>
          </div>

          <div className="space-y-3 pt-1">
            <label
              onClick={() => handleThemeChange("dark")}
              className={`flex items-center justify-between p-3.5 rounded-xl border cursor-pointer transition-all ${
                isDark
                  ? "bg-blue-500/10 border-blue-500/40 text-blue-400 font-bold"
                  : "border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/40"
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="text-lg">🌙</span>
                <div>
                  <p className="text-xs font-bold">Dark Mode</p>
                  <p className="text-[11px] text-slate-400">High-contrast sleek dark theme</p>
                </div>
              </div>
              <input
                type="radio"
                name="theme"
                checked={isDark}
                onChange={() => handleThemeChange("dark")}
                className="w-4 h-4 text-blue-600"
              />
            </label>

            <label
              onClick={() => handleThemeChange("light")}
              className={`flex items-center justify-between p-3.5 rounded-xl border cursor-pointer transition-all ${
                !isDark
                  ? "bg-blue-50 border-blue-300 text-blue-600 font-bold"
                  : "border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/40"
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="text-lg">☀️</span>
                <div>
                  <p className="text-xs font-bold">Light Mode</p>
                  <p className="text-[11px] text-slate-400">Bright and clean daylight theme</p>
                </div>
              </div>
              <input
                type="radio"
                name="theme"
                checked={!isDark}
                onChange={() => handleThemeChange("light")}
                className="w-4 h-4 text-blue-600"
              />
            </label>
          </div>
        </div>

        {/* Language & Regional Settings */}
        <div className={`p-6 rounded-2xl border transition-all duration-200 shadow-sm ${cardClass}`}>
          <div className="flex items-center gap-2.5 mb-4 border-b border-slate-100 dark:border-slate-800/80 pb-3">
            <span className="text-xl">🌐</span>
            <div>
              <h2 className="text-base font-black">Language & Locale</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Configure default language, time zones, and your start page.
              </p>
            </div>
          </div>

          <div className="space-y-4 pt-1">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                System Language
              </label>
              <select
                value={preferences.language}
                onChange={(e) => handleLanguageChange(e.target.value)}
                className={inputClass}
              >
                <option value="en">🇺🇸 English (US)</option>
                <option value="am">🇪🇹 አማርኛ (Amharic)</option>
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                  Time Zone
                </label>
                <select
                  value={preferences.timeZone}
                  onChange={(e) => setPreferences({ ...preferences, timeZone: e.target.value })}
                  className={inputClass}
                >
                  {TIME_ZONES.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz.replace("_", " ")}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                  Open after login
                </label>
                <select
                  value={preferences.defaultPage}
                  onChange={(e) => setPreferences({ ...preferences, defaultPage: e.target.value })}
                  className={inputClass}
                  aria-label="Landing page after login"
                >
                  {GM_PAGES.map((page) => (
                    <option key={page.value} value={page.value}>
                      {page.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <p className="text-[11px] text-slate-400">
              Signed in as {user?.fullName || "General Manager"} — this start page applies the next time you log in or open BuildManage.
            </p>
          </div>
        </div>

        {/* Date & Time Formats */}
        <div className={`p-6 rounded-2xl border transition-all duration-200 shadow-sm ${cardClass}`}>
          <div className="flex items-center gap-2.5 mb-4 border-b border-slate-100 dark:border-slate-800/80 pb-3">
            <span className="text-xl">📅</span>
            <div>
              <h2 className="text-base font-black">Date & Time Format</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Display formats for project timelines, deadlines, and alert timestamps.
              </p>
            </div>
          </div>

          <div className="space-y-4 pt-1">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Date Format
              </label>
              <select
                value={preferences.dateFormat}
                onChange={(e) => setPreferences({ ...preferences, dateFormat: e.target.value })}
                className={inputClass}
              >
                <option value="DD/MM/YYYY">DD/MM/YYYY (e.g. 25/10/2026)</option>
                <option value="MM/DD/YYYY">MM/DD/YYYY (e.g. 10/25/2026)</option>
                <option value="YYYY-MM-DD">YYYY-MM-DD (e.g. 2026-10-25)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Time Format
              </label>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setPreferences({ ...preferences, timeFormat: "12-hour" })}
                  className={`flex-1 py-2 text-xs font-bold rounded-xl border transition-all ${
                    preferences.timeFormat === "12-hour"
                      ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                      : "border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                  }`}
                >
                  12-Hour (AM/PM)
                </button>
                <button
                  type="button"
                  onClick={() => setPreferences({ ...preferences, timeFormat: "24-hour" })}
                  className={`flex-1 py-2 text-xs font-bold rounded-xl border transition-all ${
                    preferences.timeFormat === "24-hour"
                      ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                      : "border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                  }`}
                >
                  24-Hour (Military)
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Delivery Channels */}
        <div className={`p-6 rounded-2xl border transition-all duration-200 shadow-sm ${cardClass}`}>
          <div className="flex items-center gap-2.5 mb-4 border-b border-slate-100 dark:border-slate-800/80 pb-3">
            <span className="text-xl">📬</span>
            <div>
              <h2 className="text-base font-black">Delivery Channels</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                How alerts reach you once a category below is enabled.
              </p>
            </div>
          </div>

          <div className="space-y-3 pt-1 text-xs">
            <label className="flex items-start justify-between gap-3 p-3.5 rounded-xl border border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-800/40 cursor-pointer">
              <span>
                <span className="block font-bold text-slate-700 dark:text-slate-200">Live in-app alerts</span>
                <span className="block text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                  Real-time toasts and sound while you are signed in. Your Notification Center list always keeps enabled categories.
                </span>
              </span>
              <input
                type="checkbox"
                checked={!!preferences.notifications.inAppAlerts}
                onChange={() => toggleNotification("inAppAlerts")}
                className="mt-0.5 w-4 h-4 text-blue-600 rounded-md focus:ring-blue-500 shrink-0"
              />
            </label>

            <label className="flex items-start justify-between gap-3 p-3.5 rounded-xl border border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-800/40 cursor-pointer">
              <span>
                <span className="block font-bold text-slate-700 dark:text-slate-200">Email copies</span>
                <span className="block text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                  Email a copy of alerts addressed directly to you, subject to the categories enabled below.
                </span>
              </span>
              <input
                type="checkbox"
                checked={!!preferences.notifications.email}
                onChange={() => toggleNotification("email")}
                className="mt-0.5 w-4 h-4 text-blue-600 rounded-md focus:ring-blue-500 shrink-0"
              />
            </label>

            <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/60 text-[11px] leading-relaxed text-blue-700 dark:text-blue-300">
              Changes take effect as soon as you save: unchecking a category above stops those alerts from appearing in your Executive Inbox and stops their live toasts — for example, unchecking Project updates means you will no longer receive project, schedule, or progress-report notifications.
            </div>
          </div>
        </div>
      </div>

      {/* Executive Notification Categories (Full Width) */}
      <div className={`p-6 sm:p-7 rounded-2xl border transition-all duration-200 shadow-sm ${cardClass}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 border-b border-slate-100 dark:border-slate-800/80 pb-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-xl">
              🔔
            </div>
            <div>
              <h2 className="text-lg font-black tracking-tight">Executive Alert Categories</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Choose which platform-wide events appear in your Notification Center.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAllCategories(true)}
              className="text-[11px] font-bold text-blue-600 dark:text-cyan-400 hover:underline px-2 py-1"
            >
              Enable All
            </button>
            <span className="text-slate-300 dark:text-slate-700">|</span>
            <button
              type="button"
              onClick={() => setAllCategories(false)}
              className="text-[11px] font-bold text-slate-500 hover:underline px-2 py-1"
            >
              Disable All
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
          {NOTIFICATION_OPTIONS.map((opt) => {
            const isChecked = !!preferences.notifications[opt.key];
            return (
              <label
                key={opt.key}
                onClick={() => toggleNotification(opt.key)}
                className={`p-4 rounded-xl border cursor-pointer transition-all flex items-start gap-3.5 select-none ${
                  isChecked
                    ? isDark
                      ? "bg-blue-500/10 border-blue-500/40"
                      : "bg-blue-50/70 border-blue-200"
                    : isDark
                      ? "bg-[#09152a] border-slate-800/80 hover:border-slate-700 opacity-75"
                      : "bg-slate-50/50 border-slate-200/80 hover:border-slate-300 opacity-75"
                }`}
              >
                <div className="pt-0.5">
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => {}}
                    className="w-4 h-4 text-blue-600 rounded-md focus:ring-blue-500 cursor-pointer"
                  />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm shrink-0">{opt.icon}</span>
                    <span className="text-xs font-bold text-slate-900 dark:text-white">{opt.title}</span>
                    <span
                      className={`text-[9px] font-extrabold uppercase tracking-wider px-2 py-0.2 rounded-full border ${opt.badgeColor}`}
                    >
                      {opt.badge}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    {opt.description}
                  </p>
                </div>
              </label>
            );
          })}
        </div>
      </div>
    </div>
  );
}
