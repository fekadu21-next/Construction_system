
import { useMemo, useState } from "react";
import {
  Clock, Shield, Globe, Bell, Check, RotateCcw, Zap,
  Calendar, DollarSign, ChevronRight, Minus, Plus,
  Sun, Moon, Languages,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { useLanguage } from "../../contexts/LanguageContext.jsx";
import {
  useHRSettings,
  toEthiopianDate,
  format24hTo12h,
  DEFAULT_HR_SETTINGS,
} from "../../contexts/HRSettingsContext.jsx";

const TABS = [
  {
    id: "shift", label: "Shift & Labor", icon: Clock,
    color: "blue", desc: "Working hours and overtime rules"
  },
  {
    id: "policies", label: "Policies", icon: Shield,
    color: "emerald", desc: "Attendance and leave policies"
  },
  {
    id: "localization", label: "Localization", icon: Globe,
    color: "purple", desc: "Calendar, currency and language"
  },
  {
    id: "notifications", label: "Notifications", icon: Bell,
    color: "amber", desc: "Alerts and email preferences"
  },
];

const ACCENTS = {
  blue: {
    icon: "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300",
    active: "bg-blue-600",
    soft: "bg-blue-50/70 dark:bg-blue-500/[0.05]",
    text: "text-blue-700 dark:text-blue-300",
  },
  emerald: {
    icon: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
    active: "bg-emerald-600",
    soft: "bg-emerald-50/70 dark:bg-emerald-500/[0.05]",
    text: "text-emerald-700 dark:text-emerald-300",
  },
  purple: {
    icon: "bg-purple-100 text-purple-700 dark:bg-purple-500/15 dark:text-purple-300",
    active: "bg-purple-600",
    soft: "bg-purple-50/70 dark:bg-purple-500/[0.05]",
    text: "text-purple-700 dark:text-purple-300",
  },
  amber: {
    icon: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
    active: "bg-amber-600",
    soft: "bg-amber-50/70 dark:bg-amber-500/[0.05]",
    text: "text-amber-700 dark:text-amber-300",
  },
};

const CURRENCIES = [
  { code: "ETB", label: "Ethiopian Birr", flag: "🇪🇹", symbol: "Br" },
  { code: "USD", label: "US Dollar", flag: "🇺🇸", symbol: "$" },
  { code: "EUR", label: "Euro", flag: "🇪🇺", symbol: "€" },
];

const panelClass = (isDark) =>
  `rounded-2xl border transition-colors duration-200 ${isDark
    ? "border-slate-700/80 bg-[#10203a]"
    : "border-slate-200 bg-white"
  }`;

const inputClass = (isDark) =>
  `w-full rounded-xl border px-3 py-2.5 text-sm outline-none
   transition focus:border-emerald-500 focus:ring-4
   focus:ring-emerald-500/10 ${isDark
    ? "border-slate-700 bg-[#0b1730] text-slate-100"
    : "border-slate-200 bg-slate-50 text-slate-900"
  }`;

function SectionTitle({ title, description, isDark }) {
  return (
    <div className="mb-4">
      <h3 className={`text-sm font-bold ${isDark ? "text-white" : "text-slate-900"
        }`}>
        {title}
      </h3>
      {description && (
        <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          {description}
        </p>
      )}
    </div>
  );
}

function Divider({ isDark }) {
  return (
    <div className={`border-t ${isDark ? "border-slate-700/70" : "border-slate-200"
      }`} />
  );
}

function Toggle({ checked, onChange, label, description, isDark }) {
  return (
    <div className="flex items-start gap-3">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange({ target: { checked: !checked } })}
        className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full
          transition-colors focus-visible:outline-none
          focus-visible:ring-4 focus-visible:ring-emerald-500/20 ${checked
            ? "bg-[#16a34a]"
            : isDark ? "bg-slate-600" : "bg-slate-200"
          }`}
      >
        <span className={`absolute top-0.5 h-5 w-5 rounded-full
          bg-white shadow-sm transition-transform ${checked ? "translate-x-5" : "translate-x-0.5"
          }`} />
      </button>

      <div className="min-w-0 flex-1">
        <p className={`text-sm font-semibold ${isDark ? "text-slate-100" : "text-slate-800"
          }`}>
          {label}
        </p>
        {description && (
          <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            {description}
          </p>
        )}
      </div>

      {checked && (
        <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
      )}
    </div>
  );
}

function SettingCard({ children, isDark, className = "" }) {
  return (
    <div className={`${panelClass(isDark)} p-4 sm:p-5 ${className}`}>
      {children}
    </div>
  );
}

function TimeField({ label, hint, value, onChange, isDark, accent = "blue" }) {
  return (
    <SettingCard isDark={isDark}
      className="transition-all hover:-translate-y-0.5 hover:shadow-md">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <p className={`text-xs font-bold ${isDark ? "text-slate-200" : "text-slate-600"
            }`}>
            {label}
          </p>
          {hint && (
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {hint}
            </p>
          )}
        </div>
        <span className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-bold ${accent === "purple"
            ? "bg-purple-500/10 text-purple-600 dark:text-purple-300"
            : "bg-blue-500/10 text-blue-600 dark:text-blue-300"
          }`}>
          {format24hTo12h(value)}
        </span>
      </div>

      <div className="relative">
        <Clock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="time"
          value={value}
          onChange={onChange}
          className={`${inputClass(isDark)} pl-9 font-mono`}
        />
      </div>
    </SettingCard>
  );
}

function NumberField({
  label, hint, value, onChange, min, max, step = 1,
  suffix = "", isDark,
}) {
  const update = (direction) => {
    const next = Math.min(max, Math.max(min, value + direction * step));
    onChange({ target: { value: next } });
  };

  const buttonClass = `flex h-10 w-10 shrink-0 items-center justify-center
    rounded-xl border transition hover:-translate-y-0.5 disabled:opacity-30 ${isDark
      ? "border-slate-700 bg-[#132844] text-slate-200 hover:bg-[#1a3555]"
      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
    }`;

  return (
    <SettingCard isDark={isDark}
      className="transition-all hover:-translate-y-0.5 hover:shadow-md">
      <p className={`text-xs font-bold ${isDark ? "text-slate-200" : "text-slate-600"
        }`}>
        {label}
      </p>
      {hint && (
        <p className="mb-3 mt-1 text-xs text-slate-500 dark:text-slate-400">
          {hint}
        </p>
      )}

      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label={`Decrease ${label}`}
          disabled={value <= min}
          onClick={() => update(-1)}
          className={buttonClass}
        >
          <Minus className="h-4 w-4" />
        </button>

        <div className="relative min-w-0 flex-1">
          <input
            type="number"
            value={value}
            min={min}
            max={max}
            step={step}
            onChange={(e) =>
              onChange({ target: { value: Number(e.target.value) } })
            }
            className={`${inputClass(isDark)} text-center font-bold ${suffix ? "pr-10" : ""
              }`}
          />
          {suffix && (
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
              {suffix}
            </span>
          )}
        </div>

        <button
          type="button"
          aria-label={`Increase ${label}`}
          disabled={value >= max}
          onClick={() => update(1)}
          className={buttonClass}
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </SettingCard>
  );
}

function InfoBanner({ icon: Icon, title, children, color = "blue", isDark }) {
  const styles = {
    blue: "border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-500/20 dark:bg-blue-500/[0.07] dark:text-blue-200",
    green: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/20 dark:bg-emerald-500/[0.07] dark:text-emerald-200",
    purple: "border-purple-200 bg-purple-50 text-purple-800 dark:border-purple-500/20 dark:bg-purple-500/[0.07] dark:text-purple-200",
  };

  return (
    <div className={`flex items-start gap-3 rounded-2xl border p-4 ${styles[color]}`}>
      <Icon className="mt-0.5 h-5 w-5 shrink-0" />
      <div>
        <p className="text-sm font-bold">{title}</p>
        <div className="mt-1 text-xs leading-relaxed opacity-90">
          {children}
        </div>
      </div>
    </div>
  );
}

export default function HRSettingsPage() {
  const { isDark, setTheme } = useTheme();
  const { language, setLanguage } = useLanguage();
  const { settings, updateSettings } = useHRSettings();

  const [activeTab, setActiveTab] = useState("shift");
  const [draft, setDraft] = useState({ ...settings });
  const [saved, setSaved] = useState(false);
  const [resetConfirm, setResetConfirm] = useState(false);

  const set = (key, value) =>
    setDraft((previous) => ({ ...previous, [key]: value }));

  const handleApply = () => {
    updateSettings(draft);
    setSaved(true);
    setTimeout(() => setSaved(false), 3500);
  };

  const handleReset = () => {
    if (resetConfirm) {
      const defaults = { ...DEFAULT_HR_SETTINGS };
      setDraft(defaults);
      updateSettings(defaults);
      setResetConfirm(false);
    } else {
      setResetConfirm(true);
      setTimeout(() => setResetConfirm(false), 3000);
    }
  };

  const todayEthiopian = useMemo(
    () => toEthiopianDate(new Date()),
    []
  );

  const todayGregorian = useMemo(
    () => new Date().toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    }),
    []
  );

  const activeTabMeta =
    TABS.find((tab) => tab.id === activeTab) ?? TABS[0];
  const accent = ACCENTS[activeTabMeta.color];
  const card = panelClass(isDark);
  const heading = isDark ? "text-white" : "text-slate-900";

  const notifications = [
    {
      key: "notifyPendingTemporaryWorkers",
      label: "Pending Temporary Worker Approvals",
      description: "Notify HR when a new temporary worker registration awaits review.",
    },
    {
      key: "notifyMissingSubmissions",
      label: "Missing Attendance Submissions",
      description: "Alert HR when a site has not submitted attendance by the daily cutoff.",
    },
    {
      key: "notifyExpiringContracts",
      label: "Expiring Worker Assignments",
      description: "Alert HR when a project assignment is due to end within 14 days.",
    },
    {
      key: "notifyOnOvertimeThreshold",
      label: "Overtime Threshold Alerts",
      description: `Notify HR when overtime exceeds ${draft.overtimeAlertHours} hours in a shift.`,
    },
    {
      key: "emailDailySummary",
      label: "Daily Attendance Email Digest",
      description: "Receive a daily summary of workers, absences, and late arrivals.",
    },
  ];

  return (
    <div className={`mx-auto max-w-6xl space-y-5 rounded-3xl p-1 ${isDark ? "bg-[#0a1830]" : "bg-slate-50/70"
      }`}>
      {/* Overview */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-2 pt-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-600">
            Administration
          </p>
          <h1 className={`mt-1 text-2xl font-extrabold tracking-tight ${heading}`}>
            HR Settings
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Manage working hours, policies and preferences.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Quick Theme Switcher (Light / Black) */}
          <div
            className={`inline-flex items-center rounded-xl border p-1 shadow-sm ${
              isDark ? "border-slate-700 bg-[#10203a]" : "border-slate-200 bg-white"
            }`}
            role="group"
            aria-label="Color theme"
          >
            <button
              type="button"
              onClick={() => setTheme("light")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                !isDark
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <Sun className="h-3.5 w-3.5" /> Light
            </button>
            <button
              type="button"
              onClick={() => setTheme("dark")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                isDark
                  ? "bg-slate-950 text-emerald-300 border border-slate-700 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Moon className="h-3.5 w-3.5" /> Black
            </button>
          </div>

          {[
            {
              icon: Clock,
              value: `${format24hTo12h(settings.shiftStartTime)} – ${format24hTo12h(settings.shiftEndTime)}`,
              color: "text-blue-500",
            },
            {
              icon: Zap,
              value: `OT ${settings.overtimeMultiplier}×`,
              color: "text-amber-500",
            },
            {
              icon: Calendar,
              value: settings.calendarSystem === "ethiopian"
                ? "Ethiopian" : "Gregorian",
              color: "text-purple-500",
            },
            {
              icon: DollarSign,
              value: settings.defaultCurrency,
              color: "text-emerald-500",
            },
          ].map(({ icon: Icon, value, color }) => (
            <span key={value}
              className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold shadow-sm ${isDark
                  ? "border-slate-700 bg-[#10203a] text-slate-200"
                  : "border-slate-200 bg-white text-slate-700"
                }`}>
              <Icon className={`h-4 w-4 ${color}`} />
              {value}
            </span>
          ))}
        </div>
      </div>

      {/* Main layout */}
      <div className="flex flex-col gap-5 lg:flex-row">
        <aside className="shrink-0 lg:w-64">
          <div className={`${card} overflow-hidden`}>
            <div className={`border-b px-4 py-4 ${isDark
                ? "border-slate-700 bg-[#0f1f38]"
                : "border-slate-100 bg-slate-50"
              }`}>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">
                Preferences
              </p>
              <p className={`mt-1 text-sm font-bold ${heading}`}>
                HR Configuration
              </p>
            </div>

            <nav className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-1">
              {TABS.map((tab) => {
                const Icon = tab.icon;
                const selected = activeTab === tab.id;
                const tabAccent = ACCENTS[tab.color];

                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    aria-current={selected ? "page" : undefined}
                    className={`relative flex min-w-0 items-center gap-3 border-b p-3 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-500 sm:p-4 ${isDark ? "border-slate-700/60" : "border-slate-100"
                      } ${selected
                        ? isDark ? "bg-[#142945]" : "bg-emerald-50/60"
                        : isDark ? "hover:bg-[#132844]" : "hover:bg-slate-50"
                      }`}
                  >
                    {selected && (
                      <span className="absolute bottom-2 left-0 top-2 w-1 rounded-r-full bg-[#16a34a]" />
                    )}

                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${selected
                        ? tabAccent.icon
                        : isDark
                          ? "bg-[#1a2c46] text-slate-400"
                          : "bg-slate-100 text-slate-500"
                      }`}>
                      <Icon className="h-5 w-5" />
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className={`block text-xs font-bold sm:text-sm ${selected ? heading : "text-slate-600 dark:text-slate-300"
                        }`}>
                        {tab.label}
                      </span>
                      <span className="mt-1 hidden text-[11px] leading-relaxed text-slate-500 dark:text-slate-400 lg:block">
                        {tab.desc}
                      </span>
                    </span>

                    {selected && (
                      <ChevronRight className={`hidden h-4 w-4 lg:block ${tabAccent.text}`} />
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          <button
            type="button"
            onClick={handleReset}
            className={`mt-3 flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-bold transition-all hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/20 ${resetConfirm
                ? "border-rose-600 bg-rose-600 text-white"
                : isDark
                  ? "border-slate-700 bg-[#10203a] text-slate-300 hover:border-rose-400/50 hover:text-rose-300"
                  : "border-slate-200 bg-white text-slate-600 hover:border-rose-300 hover:text-rose-600"
              }`}
          >
            <RotateCcw className={`h-4 w-4 ${resetConfirm ? "animate-spin" : ""}`} />
            {resetConfirm ? "Confirm Reset?" : "Reset to Defaults"}
          </button>

          {resetConfirm && (
            <p className="mt-2 text-center text-xs text-rose-500">
              Click again to restore default settings.
            </p>
          )}
        </aside>

        {/* Settings content */}
        <section className="min-w-0 flex-1">
          <div className={`${card} overflow-hidden`}>
            <header className={`relative flex items-center gap-4 border-b p-5 sm:px-6 ${isDark
                ? "border-slate-700 bg-[#0f1f38]"
                : "border-slate-100 bg-white"
              }`}>
              <span className={`absolute left-0 right-0 top-0 h-1 ${accent.active}`} />
              <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${accent.icon}`}>
                <activeTabMeta.icon className="h-6 w-6" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className={`text-lg font-extrabold tracking-tight ${heading}`}>
                  {activeTabMeta.label}
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {activeTabMeta.desc}
                </p>
              </div>
              <span className={`hidden items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold sm:inline-flex ${accent.icon
                }`}>
                <span className="h-1.5 w-1.5 rounded-full bg-current" />
                Configuration
              </span>
            </header>

            <div className={`space-y-6 p-4 transition-colors sm:p-6 ${accent.soft}`}>
              {/* Shift and labor */}
              {activeTab === "shift" && (
                <div className="space-y-6">
                  <div>
                    <SectionTitle
                      title="Shift Windows"
                      description="Configure the working schedule and daily attendance cutoff."
                      isDark={isDark}
                    />
                    <div className="grid gap-4 sm:grid-cols-2">
                      <TimeField
                        label="Shift Start Time"
                        hint="When the standard shift begins."
                        value={draft.shiftStartTime}
                        onChange={(e) => set("shiftStartTime", e.target.value)}
                        isDark={isDark}
                      />
                      <TimeField
                        label="Shift End Time"
                        hint="When the standard shift ends."
                        value={draft.shiftEndTime}
                        onChange={(e) => set("shiftEndTime", e.target.value)}
                        isDark={isDark}
                      />
                      <TimeField
                        label="Daily Attendance Cutoff"
                        hint="Daily attendance submission deadline."
                        value={draft.dailyAttendanceCutoff}
                        onChange={(e) => set("dailyAttendanceCutoff", e.target.value)}
                        isDark={isDark}
                        accent="purple"
                      />
                    </div>
                  </div>

                  <Divider isDark={isDark} />

                  <div>
                    <SectionTitle
                      title="Labor & Overtime Rules"
                      description="Set standard working hours and overtime thresholds."
                      isDark={isDark}
                    />
                    <div className="grid gap-4 sm:grid-cols-2">
                      <NumberField
                        label="Standard Work Hours / Day"
                        hint="Base hours used for hourly-rate calculations."
                        value={draft.standardWorkHours}
                        onChange={(e) => set("standardWorkHours", Number(e.target.value))}
                        min={4} max={12} suffix="hrs" isDark={isDark}
                      />
                      <NumberField
                        label="Overtime Multiplier Rate"
                        hint="1.5× means 150% of the hourly wage."
                        value={draft.overtimeMultiplier}
                        onChange={(e) => set("overtimeMultiplier", Number(e.target.value))}
                        min={1} max={3} step={0.1} suffix="×" isDark={isDark}
                      />
                      <NumberField
                        label="Overtime Alert Threshold"
                        hint="Notify when overtime exceeds this limit."
                        value={draft.overtimeAlertHours}
                        onChange={(e) => set("overtimeAlertHours", Number(e.target.value))}
                        min={1} max={8} suffix="hrs" isDark={isDark}
                      />
                      <NumberField
                        label="Lock Attendance After"
                        hint="Hours after submission before records lock."
                        value={draft.lockAttendanceAfterHours}
                        onChange={(e) => set("lockAttendanceAfterHours", Number(e.target.value))}
                        min={1} max={72} suffix="hrs" isDark={isDark}
                      />
                    </div>
                  </div>

                  <InfoBanner
                    icon={Clock}
                    title="Live Shift Preview"
                    color="blue"
                    isDark={isDark}
                  >
                    {format24hTo12h(draft.shiftStartTime)} →{" "}
                    {format24hTo12h(draft.shiftEndTime)}
                    {" · "}{draft.standardWorkHours}h standard
                    {" · "}{draft.overtimeMultiplier}× OT
                    {" · Cutoff "}{format24hTo12h(draft.dailyAttendanceCutoff)}
                    {" · Lock after "}{draft.lockAttendanceAfterHours}h
                  </InfoBanner>
                </div>
              )}

              {/* Policies */}
              {activeTab === "policies" && (
                <div className="space-y-4">
                  <SectionTitle
                    title="Attendance & Leave Policies"
                    description="Control how attendance exceptions and leave requests are handled."
                    isDark={isDark}
                  />

                  {[
                    {
                      key: "requireAttendanceRemarks",
                      label: "Require Remarks for Attendance Exceptions",
                      description: "Supervisors must provide a reason when marking a worker Absent or Late.",
                    },
                    {
                      key: "allowHalfDay",
                      label: "Allow Half-Day Attendance Status",
                      description: "Allow supervisors to mark workers as Half-Day present.",
                    },
                    {
                      key: "autoApproveLeaves",
                      label: "Auto-Approve Submitted Leave Requests",
                      description: "Automatically approve submitted leave requests without HR review.",
                    },
                  ].map((item) => (
                    <SettingCard key={item.key} isDark={isDark}>
                      <Toggle
                        checked={draft[item.key]}
                        onChange={(e) => set(item.key, e.target.checked)}
                        label={item.label}
                        description={item.description}
                        isDark={isDark}
                      />
                    </SettingCard>
                  ))}

                  <InfoBanner
                    icon={Shield}
                    title="Policy Protection"
                    color="green"
                    isDark={isDark}
                  >
                    These settings control how attendance and leave workflows
                    are processed throughout the HR module.
                  </InfoBanner>
                </div>
              )}

              {/* Localization */}
              {activeTab === "localization" && (
                <div className="space-y-6">
                  <div>
                    <SectionTitle
                      title="Calendar System"
                      description="Choose the calendar used to display HR dates."
                      isDark={isDark}
                    />

                    <div className="grid gap-3 sm:grid-cols-2">
                      {[
                        {
                          value: "gregorian",
                          label: "Gregorian",
                          icon: "🗓️",
                          description: "Standard international calendar",
                          months: "January – December",
                          date: todayGregorian,
                          color: "blue",
                        },
                        {
                          value: "ethiopian",
                          label: "Ethiopian (Ge'ez)",
                          icon: "📅",
                          description: "Official Ethiopian calendar",
                          months: "Meskerem – Pagume · 13 months",
                          date: todayEthiopian.formatted,
                          color: "purple",
                        },
                      ].map((option) => {
                        const selected = draft.calendarSystem === option.value;
                        const purple = option.color === "purple";

                        return (
                          <button
                            key={option.value}
                            type="button"
                            onClick={() => set("calendarSystem", option.value)}
                            className={`relative rounded-2xl border-2 p-5 text-left transition-all hover:-translate-y-0.5 hover:shadow-md ${selected
                                ? purple
                                  ? "border-purple-500 bg-purple-50 dark:border-purple-400 dark:bg-purple-500/10"
                                  : "border-blue-500 bg-blue-50 dark:border-blue-400 dark:bg-blue-500/10"
                                : isDark
                                  ? "border-slate-700 bg-[#10203a] hover:border-slate-500"
                                  : "border-slate-200 bg-white hover:border-slate-300"
                              }`}
                          >
                            {selected && (
                              <span className={`absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full text-white ${purple ? "bg-purple-600" : "bg-blue-600"
                                }`}>
                                <Check className="h-3.5 w-3.5" />
                              </span>
                            )}

                            <span className="mb-3 block text-3xl">
                              {option.icon}
                            </span>
                            <span className={`block text-sm font-extrabold ${heading}`}>
                              {option.label}
                            </span>
                            <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">
                              {option.description}
                            </span>
                            <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">
                              {option.months}
                            </span>
                            <span className={`mt-3 block text-xs font-bold ${purple
                                ? "text-purple-700 dark:text-purple-300"
                                : "text-blue-700 dark:text-blue-300"
                              }`}>
                              Today: {option.date}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-4">
                      <InfoBanner
                        icon={Calendar}
                        title="Date Display Preview"
                        color="purple"
                        isDark={isDark}
                      >
                        Today is{" "}
                        <strong>
                          {draft.calendarSystem === "ethiopian"
                            ? todayEthiopian.formatted
                            : todayGregorian}
                        </strong>
                        <p className="mt-1">
                          {draft.calendarSystem === "ethiopian"
                            ? "Attendance pages, date pickers, and history will show Ethiopian Ge'ez dates."
                            : "Attendance pages, date pickers, and history will show Gregorian dates."}
                        </p>
                      </InfoBanner>
                    </div>
                  </div>

                  <Divider isDark={isDark} />

                  <div>
                    <SectionTitle
                      title="Default Currency"
                      description="Select the currency used for payroll and labor costs."
                      isDark={isDark}
                    />

                    <div className="grid gap-3 sm:grid-cols-3">
                      {CURRENCIES.map((currency) => {
                        const selected = draft.defaultCurrency === currency.code;

                        return (
                          <button
                            key={currency.code}
                            type="button"
                            onClick={() => set("defaultCurrency", currency.code)}
                            className={`relative flex items-center gap-3 rounded-2xl border-2 p-4 text-left transition-all hover:-translate-y-0.5 hover:shadow-md sm:flex-col sm:items-start ${selected
                                ? "border-emerald-500 bg-emerald-50 dark:border-emerald-400 dark:bg-emerald-500/10"
                                : isDark
                                  ? "border-slate-700 bg-[#10203a] hover:border-slate-500"
                                  : "border-slate-200 bg-white hover:border-slate-300"
                              }`}
                          >
                            <span className="text-2xl">{currency.flag}</span>
                            <span className="min-w-0 flex-1">
                              <span className={`block text-sm font-extrabold ${heading}`}>
                                {currency.code}
                              </span>
                              <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                                {currency.label}
                              </span>
                            </span>
                            <span className="text-sm font-bold text-emerald-600 dark:text-emerald-300">
                              {currency.symbol}
                            </span>
                            {selected && (
                              <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-[#16a34a] text-white">
                                <Check className="h-3 w-3" />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                    <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                      {CURRENCIES.find((c) => c.code === draft.defaultCurrency)?.label}
                      {" "}is used for payroll and labor cost displays.
                    </p>
                  </div>

                  <Divider isDark={isDark} />

                  <div className="grid gap-4 sm:grid-cols-2">
                    <SettingCard isDark={isDark}>
                      <div className="mb-4 flex items-center gap-3">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
                          <Sun className="h-5 w-5" />
                        </span>
                        <div>
                          <p className={`text-sm font-bold ${heading}`}>
                            Appearance
                          </p>
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            Choose your preferred theme
                          </p>
                        </div>
                      </div>

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setTheme("light")}
                          className={`flex flex-1 items-center justify-center gap-2 rounded-xl border py-3 text-xs font-bold transition ${!isDark
                              ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                              : "border-slate-700 bg-[#132844] text-slate-300 hover:border-slate-500"
                            }`}
                        >
                          <Sun className="h-4 w-4" /> Light
                        </button>
                        <button
                          type="button"
                          onClick={() => setTheme("dark")}
                          className={`flex flex-1 items-center justify-center gap-2 rounded-xl border py-3 text-xs font-bold transition ${isDark
                              ? "border-emerald-400 bg-slate-950 text-emerald-300"
                              : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300"
                            }`}
                        >
                          <Moon className="h-4 w-4" /> Black (Dark)
                        </button>
                      </div>
                    </SettingCard>

                    <SettingCard isDark={isDark}>
                      <div className="mb-4 flex items-center gap-3">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300">
                          <Languages className="h-5 w-5" />
                        </span>
                        <div>
                          <p className={`text-sm font-bold ${heading}`}>
                            Language
                          </p>
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            Select your display language
                          </p>
                        </div>
                      </div>

                      <div className="flex gap-2">
                        {[
                          { value: "en", label: "English" },
                          { value: "am", label: "አማርኛ" },
                        ].map((option) => (
                          <button
                            key={option.value}
                            type="button"
                            onClick={() => setLanguage(option.value)}
                            className={`flex-1 rounded-xl border py-3 text-xs font-bold transition ${language === option.value
                                ? "border-emerald-500 bg-emerald-50 text-emerald-700 dark:border-emerald-400 dark:bg-emerald-500/10 dark:text-emerald-300"
                                : isDark
                                  ? "border-slate-700 bg-[#132844] text-slate-300 hover:border-slate-500"
                                  : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300"
                              }`}
                          >
                            {option.label}
                          </button>
                        ))}
                      </div>
                    </SettingCard>
                  </div>
                </div>
              )}

              {/* Notifications */}
              {activeTab === "notifications" && (
                <div className="space-y-4">
                  <SectionTitle
                    title="Notification Preferences"
                    description="Choose which HR events should trigger notifications."
                    isDark={isDark}
                  />

                  {notifications.map((item) => (
                    <SettingCard key={item.key} isDark={isDark}>
                      <Toggle
                        checked={draft[item.key]}
                        onChange={(e) => set(item.key, e.target.checked)}
                        label={item.label}
                        description={item.description}
                        isDark={isDark}
                      />
                    </SettingCard>
                  ))}
                </div>
              )}

              {/* Save */}
              <div className={`flex flex-col gap-4 border-t pt-5 sm:flex-row sm:items-center sm:justify-between ${isDark ? "border-slate-700/70" : "border-slate-200"
                }`}>
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                    <Shield className="h-5 w-5" />
                  </span>
                  <div>
                    <p className={`text-sm font-bold ${heading}`}>
                      Ready to apply
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Apply your configuration across the HR module.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleApply}
                  className="group inline-flex items-center justify-center gap-2 rounded-xl bg-[#16a34a] px-5 py-3 text-sm font-bold text-white shadow-md shadow-emerald-600/15 transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#15803d] hover:shadow-lg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/25 active:translate-y-0"
                >
                  <Check className="h-4 w-4 transition-transform group-hover:scale-110" />
                  Apply Changes
                  <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Success notification */}
      {saved && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 items-center gap-3 rounded-2xl border p-4 shadow-2xl animate-in fade-in slide-in-from-bottom-3 duration-200 ${isDark
              ? "border-emerald-500/30 bg-[#10203a] text-white"
              : "border-emerald-200 bg-white text-slate-800"
            }`}
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10">
            <Check className="h-5 w-5 text-[#16a34a]" />
          </span>
          <div>
            <p className="text-sm font-bold">Settings saved successfully</p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Changes applied to the HR module.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
