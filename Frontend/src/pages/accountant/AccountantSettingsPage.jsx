import { useState, useEffect, useMemo } from "react";
import {
  DollarSign,
  Shield,
  Globe,
  Bell,
  Check,
  RotateCcw,
  Calendar,
  ChevronRight,
  Minus,
  Plus,
  Sun,
  Moon,
  Languages,
  AlertTriangle,
  Receipt,
  FileSpreadsheet,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { useLanguage } from "../../contexts/LanguageContext.jsx";
import {
  getActiveCalendarType,
  setActiveCalendarType,
  formatSiteDate,
} from "../../utils/ethiopianCalendar.js";
import { preferencesApi } from "../../services/preferencesApi.js";

const TABS = [
  {
    id: "fiscal",
    label: "Fiscal & Budgets",
    icon: DollarSign,
    color: "blue",
    desc: "Currency, fiscal year, and threshold limits",
  },
  {
    id: "controls",
    label: "Audit & Controls",
    icon: Shield,
    color: "emerald",
    desc: "Expenditure triggers and cost rules",
  },
  {
    id: "localization",
    label: "Localization & Display",
    icon: Globe,
    color: "purple",
    desc: "Calendar, language, and theme modes",
  },
  {
    id: "notifications",
    label: "Financial Alerts",
    icon: Bell,
    color: "amber",
    desc: "Budget warnings and digest preferences",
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

const DEFAULT_ACCOUNTANT_SETTINGS = {
  currency: "ETB",
  fiscalYear: "2026",
  decimalPlaces: 2,
  budgetWarningThreshold: 85,
  budgetCriticalThreshold: 95,
  largeExpenseThreshold: 50000,
  duplicateCheckHours: 48,
  laborVarianceAllowance: 15,
  requireReceiptOverThreshold: true,
  autoFlagUnverifiedProcurement: true,
  strictEquipmentApproval: true,
  lockPastPeriods: false,
  compactTables: false,
  notifyBudgetOverrun: true,
  notifyLaborSubmissions: true,
  notifyPendingInvoices: true,
  notifyEquipmentVariance: true,
  invoiceDueReminderDays: 7,
  emailDailyDigest: false,
};

const panelClass = (isDark) =>
  `rounded-2xl border transition-colors duration-200 ${
    isDark
      ? "border-slate-700/80 bg-[#10203a]"
      : "border-slate-200 bg-white"
  }`;

const inputClass = (isDark) =>
  `w-full rounded-xl border px-3 py-2.5 text-sm outline-none
   transition focus:border-blue-500 focus:ring-4
   focus:ring-blue-500/10 ${
     isDark
       ? "border-slate-700 bg-[#0b1730] text-slate-100"
       : "border-slate-200 bg-slate-50 text-slate-900"
   }`;

function SectionTitle({ title, description, isDark }) {
  return (
    <div className="mb-4">
      <h3 className={`text-sm font-bold ${isDark ? "text-white" : "text-slate-900"}`}>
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

function SettingCard({ children, isDark, className = "" }) {
  return (
    <div className={`${panelClass(isDark)} p-4 sm:p-5 ${className}`}>
      {children}
    </div>
  );
}

function Toggle({ checked, onChange, label, description, isDark, accentColor = "emerald" }) {
  const activeBg = accentColor === "blue" ? "bg-blue-600" : "bg-[#16a34a]";
  return (
    <div className="flex items-start gap-3">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full
          transition-colors focus-visible:outline-none
          focus-visible:ring-4 focus-visible:ring-blue-500/20 ${
            checked ? activeBg : isDark ? "bg-slate-600" : "bg-slate-200"
          }`}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full
          bg-white shadow-sm transition-transform ${
            checked ? "translate-x-5" : "translate-x-0.5"
          }`}
        />
      </button>

      <div className="min-w-0 flex-1">
        <p className={`text-sm font-semibold ${isDark ? "text-slate-100" : "text-slate-800"}`}>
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

function NumberField({
  label,
  hint,
  value,
  onChange,
  min,
  max,
  step = 1,
  suffix = "",
  isDark,
}) {
  const update = (direction) => {
    const next = Math.min(max, Math.max(min, Number(value) + direction * step));
    onChange(next);
  };

  const buttonClass = `flex h-10 w-10 shrink-0 items-center justify-center
    rounded-xl border transition hover:-translate-y-0.5 disabled:opacity-30 ${
      isDark
        ? "border-slate-700 bg-[#132844] text-slate-200 hover:bg-[#1a3555]"
        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
    }`;

  return (
    <SettingCard isDark={isDark} className="transition-all hover:-translate-y-0.5 hover:shadow-md">
      <p className={`text-xs font-bold ${isDark ? "text-slate-200" : "text-slate-600"}`}>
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
            onChange={(e) => onChange(Number(e.target.value))}
            className={`${inputClass(isDark)} text-center font-bold ${suffix ? "pr-10" : ""}`}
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

function InfoBanner({ icon: Icon, title, children, color = "blue" }) {
  const styles = {
    blue: "border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-500/20 dark:bg-blue-500/[0.07] dark:text-blue-200",
    emerald: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/20 dark:bg-emerald-500/[0.07] dark:text-emerald-200",
    purple: "border-purple-200 bg-purple-50 text-purple-800 dark:border-purple-500/20 dark:bg-purple-500/[0.07] dark:text-purple-200",
    amber: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/[0.07] dark:text-amber-200",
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

export default function AccountantSettingsPage() {
  const { theme, setTheme, isDark } = useTheme();
  const { language, setLanguage } = useLanguage();

  const [calendarType, setCalendarState] = useState(() => getActiveCalendarType());
  const [activeTab, setActiveTab] = useState("fiscal");

  // Load saved settings with fallback to defaults
  const [settings, setSettings] = useState(() => {
    try {
      const saved = localStorage.getItem("accountant_custom_settings");
      if (saved) return { ...DEFAULT_ACCOUNTANT_SETTINGS, ...JSON.parse(saved) };
    } catch {
      // Fallback
    }
    return DEFAULT_ACCOUNTANT_SETTINGS;
  });

  const [savedToast, setSavedToast] = useState(false);
  const [resetConfirm, setResetConfirm] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    preferencesApi.getPreferences().then((res) => {
      if (res.success && res.data) {
        setSettings((prev) => ({
          ...prev,
          currency: res.data.currency || prev.currency,
          fiscalYear: res.data.fiscalYear || prev.fiscalYear,
        }));
      }
    }).catch(() => {});
  }, []);

  const updateField = (field, value) => {
    setSettings((prev) => {
      const next = { ...prev, [field]: value };
      localStorage.setItem("accountant_custom_settings", JSON.stringify(next));
      return next;
    });
  };

  const triggerToast = () => {
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2500);
  };

  const handleCalendarChange = (type) => {
    setCalendarState(type);
    setActiveCalendarType(type);
    triggerToast();
  };

  const handleLanguageChange = (lang) => {
    setLanguage(lang);
    triggerToast();
  };

  const handleThemeChange = (mode) => {
    setTheme(mode);
    triggerToast();
  };

  const handleSaveAll = async (e) => {
    e?.preventDefault();
    setSaving(true);
    try {
      localStorage.setItem("accountant_custom_settings", JSON.stringify(settings));
      localStorage.setItem("app_compact_tables", String(settings.compactTables));
      setActiveCalendarType(calendarType);

      await preferencesApi.updatePreferences({
        currency: settings.currency,
        fiscalYear: settings.fiscalYear,
        theme,
        notifications: {
          budgetAlerts: settings.notifyBudgetOverrun,
          laborSubmissions: settings.notifyLaborSubmissions,
          pendingPayments: settings.notifyPendingInvoices,
          emailDigest: settings.emailDailyDigest,
        },
      });
    } catch {
      // Local changes remain active
    } finally {
      setSaving(false);
      triggerToast();
    }
  };

  const handleReset = () => {
    if (resetConfirm) {
      setSettings(DEFAULT_ACCOUNTANT_SETTINGS);
      localStorage.setItem("accountant_custom_settings", JSON.stringify(DEFAULT_ACCOUNTANT_SETTINGS));
      setResetConfirm(false);
      triggerToast();
    } else {
      setResetConfirm(true);
      setTimeout(() => setResetConfirm(false), 3000);
    }
  };

  const today = useMemo(() => new Date(), []);
  const todayFormatted = useMemo(
    () => formatSiteDate(today, calendarType, language),
    [today, calendarType, language]
  );

  const activeTabMeta = TABS.find((t) => t.id === activeTab) || TABS[0];
  const accent = ACCENTS[activeTabMeta.color];
  const card = panelClass(isDark);
  const heading = isDark ? "text-white" : "text-slate-900";

  return (
    <div
      className={`mx-auto max-w-6xl space-y-5 rounded-3xl p-1 ${
        isDark ? "bg-[#0a1830]" : "bg-slate-50/70"
      }`}
    >
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-2 pt-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-600 dark:text-blue-400">
            {language === "am" ? "የሂሳብ እና በጀት አስተዳደር" : "Financial Administration"}
          </p>
          <h1 className={`mt-1 text-2xl font-extrabold tracking-tight ${heading}`}>
            {language === "am" ? "የሂሳብ ባለሙያ ቅንብሮች" : "Accountant Settings"}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {language === "am"
              ? "የበጀት ገደቦችን፣ የክፍያ ቁጥጥሮችን እና የሂሳብ አቀራረብ ደንቦችን ያስተካክሉ።"
              : "Configure fiscal policies, budget warning thresholds, and audit controls."}
          </p>
        </div>

        {/* Live Badges */}
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold shadow-xs ${
              isDark
                ? "border-slate-700 bg-[#10203a] text-slate-200"
                : "border-slate-200 bg-white text-slate-700"
            }`}
          >
            <DollarSign className="h-4 w-4 text-emerald-500" />
            {settings.currency} (Br)
          </span>

          <span
            className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold shadow-xs ${
              isDark
                ? "border-slate-700 bg-[#10203a] text-slate-200"
                : "border-slate-200 bg-white text-slate-700"
            }`}
          >
            <AlertTriangle className="h-4 w-4 text-amber-500" />
            {settings.budgetWarningThreshold}% Alert
          </span>

          <div className="inline-flex items-center gap-2 rounded-xl border border-blue-500/30 bg-blue-500/10 px-3.5 py-2 text-xs font-semibold text-blue-600 dark:text-cyan-300 shadow-xs">
            <Calendar className="h-4 w-4" />
            <span>{todayFormatted}</span>
          </div>
        </div>
      </div>

      {/* Success Saved Toast */}
      {savedToast && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400 shadow-xs animate-in fade-in duration-150">
          <div className="flex items-center gap-2">
            <Check className="h-4 w-4" />
            <span>
              {language === "am"
                ? "ምርጫዎችዎ በተሳካ ሁኔታ ተቀምጠዋል!"
                : "Accountant preferences saved successfully!"}
            </span>
          </div>
        </div>
      )}

      {/* Main Layout: Aside Navigation + Content Section */}
      <div className="flex flex-col gap-5 lg:flex-row">
        {/* Aside Sidebar */}
        <aside className="shrink-0 lg:w-64">
          <div className={`${card} overflow-hidden`}>
            <div
              className={`border-b px-4 py-4 ${
                isDark
                  ? "border-slate-700 bg-[#0f1f38]"
                  : "border-slate-100 bg-slate-50"
              }`}
            >
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">
                {language === "am" ? "ምርጫዎች" : "Preferences"}
              </p>
              <p className={`mt-1 text-sm font-bold ${heading}`}>
                {language === "am" ? "የሂሳብ ቅንብሮች" : "Accountant Controls"}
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
                    className={`relative flex min-w-0 items-center gap-3 border-b p-3 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500 sm:p-4 ${
                      isDark ? "border-slate-700/60" : "border-slate-100"
                    } ${
                      selected
                        ? isDark
                          ? "bg-[#142945]"
                          : "bg-blue-50/70"
                        : isDark
                        ? "hover:bg-[#132844]"
                        : "hover:bg-slate-50"
                    }`}
                  >
                    {selected && (
                      <span className="absolute bottom-2 left-0 top-2 w-1 rounded-r-full bg-blue-600" />
                    )}

                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                        selected
                          ? tabAccent.icon
                          : isDark
                          ? "bg-[#1a2c46] text-slate-400"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>

                    <span className="min-w-0 flex-1">
                      <span
                        className={`block text-xs font-bold sm:text-sm ${
                          selected ? heading : "text-slate-600 dark:text-slate-300"
                        }`}
                      >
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

          {/* Reset Defaults */}
          <button
            type="button"
            onClick={handleReset}
            className={`mt-3 flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-bold transition-all hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/20 ${
              resetConfirm
                ? "border-rose-600 bg-rose-600 text-white"
                : isDark
                ? "border-slate-700 bg-[#10203a] text-slate-300 hover:border-rose-400/50 hover:text-rose-300"
                : "border-slate-200 bg-white text-slate-600 hover:border-rose-300 hover:text-rose-600"
            }`}
          >
            <RotateCcw className={`h-4 w-4 ${resetConfirm ? "animate-spin" : ""}`} />
            {resetConfirm
              ? language === "am"
                ? "እርግጠኛ ነዎት?"
                : "Confirm Reset?"
              : language === "am"
              ? "ወደ መደበኛ መልስ"
              : "Reset to Defaults"}
          </button>

          {resetConfirm && (
            <p className="mt-2 text-center text-xs text-rose-500">
              {language === "am"
                ? "ሁሉንም ቅንብሮች ወደ ቀድሞው ለመመለስ በድጋሚ ይጫኑ።"
                : "Click again to restore default settings."}
            </p>
          )}

          {/* Save All Button */}
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveAll}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-bold text-white shadow-md shadow-blue-500/20 transition-all hover:bg-blue-500 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50"
          >
            <Check className="h-4 w-4" />
            {saving
              ? language === "am"
                ? "በመመዝገብ ላይ..."
                : "Saving..."
              : language === "am"
              ? "ሁሉንም አስቀምጥ"
              : "Save All Preferences"}
          </button>
        </aside>

        {/* Content Section */}
        <section className="min-w-0 flex-1">
          <div className={`${card} overflow-hidden`}>
            {/* Header of Active Tab */}
            <header
              className={`relative flex items-center gap-4 border-b p-5 sm:px-6 ${
                isDark
                  ? "border-slate-700 bg-[#0f1f38]"
                  : "border-slate-100 bg-white"
              }`}
            >
              <span className={`absolute left-0 right-0 top-0 h-1 ${accent.active}`} />
              <span
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${accent.icon}`}
              >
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
              <span
                className={`hidden items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold sm:inline-flex ${accent.icon}`}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-current" />
                Live Policy
              </span>
            </header>

            <div className={`space-y-6 p-4 transition-colors sm:p-6 ${accent.soft}`}>
              {/* TAB 1: Fiscal & Budgets */}
              {activeTab === "fiscal" && (
                <div className="space-y-6">
                  {/* Reporting Currency & Period */}
                  <div>
                    <SectionTitle
                      title={
                        language === "am"
                          ? "የሪፖርት ገንዘብ እና የበጀት ዓመት"
                          : "Reporting Currency & Fiscal Period"
                      }
                      description={
                        language === "am"
                          ? "ለፕሮጀክት ወጪዎች እና የፋይናንስ ሪፖርቶች የሚውል ነባሪ ገንዘብ ይምረጡ።"
                          : "Choose the standard reporting currency and active fiscal reporting year."
                      }
                      isDark={isDark}
                    />

                    <div className="grid gap-4 sm:grid-cols-3">
                      {CURRENCIES.map((curr) => {
                        const isSelected = settings.currency === curr.code;
                        return (
                          <button
                            key={curr.code}
                            type="button"
                            onClick={() => updateField("currency", curr.code)}
                            className={`flex items-center justify-between rounded-xl border p-4 text-left transition-all ${
                              isSelected
                                ? "border-blue-500 bg-blue-50/80 shadow-xs ring-2 ring-blue-500/20 dark:border-blue-500 dark:bg-blue-500/10"
                                : isDark
                                ? "border-slate-700 bg-[#0f1f38] hover:border-slate-600"
                                : "border-slate-200 bg-white hover:border-slate-300"
                            }`}
                          >
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-xl">{curr.flag}</span>
                                <span className={`font-bold ${isDark ? "text-white" : "text-slate-900"}`}>
                                  {curr.code}
                                </span>
                              </div>
                              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                {curr.label}
                              </p>
                            </div>
                            <span className="rounded-lg bg-slate-100 px-2 py-1 font-mono text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                              {curr.symbol}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Fiscal Year & Precision */}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <SettingCard isDark={isDark}>
                      <p className={`text-xs font-bold ${isDark ? "text-slate-200" : "text-slate-600"}`}>
                        {language === "am" ? "የበጀት ዓመት" : "Active Fiscal Year"}
                      </p>
                      <p className="mb-3 mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {language === "am"
                          ? "የወጪ እና የበጀት ስሌት የሚካሄድበት ዓመት"
                          : "Target year for ledger calculations and annual financial summaries."}
                      </p>
                      <select
                        value={settings.fiscalYear}
                        onChange={(e) => updateField("fiscalYear", e.target.value)}
                        className={inputClass(isDark)}
                      >
                        <option value="2024">FY 2024</option>
                        <option value="2025">FY 2025</option>
                        <option value="2026">FY 2026 (Current)</option>
                        <option value="2027">FY 2027</option>
                      </select>
                    </SettingCard>

                    <SettingCard isDark={isDark}>
                      <p className={`text-xs font-bold ${isDark ? "text-slate-200" : "text-slate-600"}`}>
                        {language === "am" ? "የዲሲማል ትክክለኛነት" : "Decimal Precision"}
                      </p>
                      <p className="mb-3 mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {language === "am"
                          ? "በሰንጠረዦች እና ሪፖርቶች ላይ የሚታዩ የሳንቲም ዲሲማሎች"
                          : "Decimal places displayed across expense tables and audit summaries."}
                      </p>
                      <select
                        value={settings.decimalPlaces}
                        onChange={(e) => updateField("decimalPlaces", Number(e.target.value))}
                        className={inputClass(isDark)}
                      >
                        <option value={0}>0 decimals (e.g. Br 5,000)</option>
                        <option value={2}>2 decimals (e.g. Br 5,000.00)</option>
                        <option value={4}>4 decimals (Precision unit rate)</option>
                      </select>
                    </SettingCard>
                  </div>

                  {/* Budget Warning Thresholds */}
                  <div>
                    <SectionTitle
                      title={
                        language === "am"
                          ? "የበጀት ማስጠንቀቂያ ገደቦች"
                          : "Budget Warning & Overrun Thresholds"
                      }
                      description={
                        language === "am"
                          ? "ወጪዎች ከተፈቀደው በጀት መቶኛ ሲደርሱ ስርዓቱ በራስ-ሰር ምልክት ያደርጋል።"
                          : "Automatic triggers that mark projects as 'Near budget' or 'Exceeded' in financial views."
                      }
                      isDark={isDark}
                    />

                    <div className="grid gap-4 sm:grid-cols-2">
                      <NumberField
                        label={
                          language === "am"
                            ? "የበጀት መጠጋት ማስጠንቀቂያ (%)"
                            : "Near Budget Alert Threshold (%)"
                        }
                        hint="Flags project when expenses cross this % of approved budget"
                        value={settings.budgetWarningThreshold}
                        onChange={(v) => updateField("budgetWarningThreshold", v)}
                        min={50}
                        max={95}
                        step={5}
                        suffix="%"
                        isDark={isDark}
                      />

                      <NumberField
                        label={
                          language === "am"
                            ? "አስጊ የበጀት ማለፊያ ማስጠንቀቂያ (%)"
                            : "Critical Budget Red Alert (%)"
                        }
                        hint="Dispatches high-priority alert to the accountant dashboard"
                        value={settings.budgetCriticalThreshold}
                        onChange={(v) => updateField("budgetCriticalThreshold", v)}
                        min={75}
                        max={100}
                        step={5}
                        suffix="%"
                        isDark={isDark}
                      />
                    </div>
                  </div>

                  <InfoBanner
                    icon={Receipt}
                    title="Real-Time Budget Utilization Rules"
                    color="blue"
                  >
                    Whenever total recorded project expenses (Labor + Materials + Equipment + Other)
                    cross {settings.budgetWarningThreshold}% of the approved budget, the Project Budgets page
                    automatically highlights the project status as &ldquo;Near budget&rdquo; and flags cost
                    variances.
                  </InfoBanner>
                </div>
              )}

              {/* TAB 2: Audit & Controls */}
              {activeTab === "controls" && (
                <div className="space-y-6">
                  <div>
                    <SectionTitle
                      title={
                        language === "am"
                          ? "የወጪ ኦዲት ደንቦች"
                          : "Expenditure Audit Rules"
                      }
                      description={
                        language === "am"
                          ? "ትልልቅ ክፍያዎች እና ያልተለመዱ ወጪዎች ከመጽደቃቸው በፊት ልዩ ምርመራ ይደረግባቸዋል።"
                          : "Set financial thresholds for triggering mandatory accounting reviews and supervisor verification."
                      }
                      isDark={isDark}
                    />

                    <div className="grid gap-4 sm:grid-cols-3">
                      <NumberField
                        label={
                          language === "am"
                            ? "የትልቅ ወጪ ኦዲት ገደብ (ETB)"
                            : "Large Expense Audit Trigger (ETB)"
                        }
                        hint="Receipt required for single expense equal or above this sum"
                        value={settings.largeExpenseThreshold}
                        onChange={(v) => updateField("largeExpenseThreshold", v)}
                        min={5000}
                        max={500000}
                        step={5000}
                        suffix="Br"
                        isDark={isDark}
                      />

                      <NumberField
                        label={
                          language === "am"
                            ? "ተደጋጋሚ ወጪ ፍተሻ መስኮት"
                            : "Duplicate Expense Window"
                        }
                        hint="Flags potential duplicate invoices submitted within hours"
                        value={settings.duplicateCheckHours}
                        onChange={(v) => updateField("duplicateCheckHours", v)}
                        min={12}
                        max={168}
                        step={12}
                        suffix="hrs"
                        isDark={isDark}
                      />

                      <NumberField
                        label={
                          language === "am"
                            ? "የትርፍ ሰዓት የጉልበት ልዩነት ፈቃድ"
                            : "Overtime Variance Tolerance"
                        }
                        hint="Flag labor cost batches exceeding shift baseline by %"
                        value={settings.laborVarianceAllowance}
                        onChange={(v) => updateField("laborVarianceAllowance", v)}
                        min={5}
                        max={50}
                        step={5}
                        suffix="%"
                        isDark={isDark}
                      />
                    </div>
                  </div>

                  <div>
                    <SectionTitle
                      title={
                        language === "am"
                          ? "የውስጥ ቁጥጥር እና ማረጋገጫ ፖሊሲዎች"
                          : "Internal Controls & Verification Policies"
                      }
                      description={
                        language === "am"
                          ? "የግዢ፣ የጉልበት እና የኪራይ ወጪዎች ስርዓተ-ደንብ"
                          : "Rules governing invoice attachments, supplier delivery cross-matching, and accounting period locks."
                      }
                      isDark={isDark}
                    />

                    <div className="space-y-3">
                      <SettingCard isDark={isDark}>
                        <Toggle
                          checked={settings.requireReceiptOverThreshold}
                          onChange={(val) => updateField("requireReceiptOverThreshold", val)}
                          label="Enforce Receipt / Invoice Attachment"
                          description={`Mandatory document upload for all expenditures exceeding ETB ${settings.largeExpenseThreshold.toLocaleString()}`}
                          isDark={isDark}
                          accentColor="emerald"
                        />
                      </SettingCard>

                      <SettingCard isDark={isDark}>
                        <Toggle
                          checked={settings.autoFlagUnverifiedProcurement}
                          onChange={(val) => updateField("autoFlagUnverifiedProcurement", val)}
                          label="Auto-Flag Unverified Material & Procurement Deliveries"
                          description="Highlights supplier invoices where goods delivery note has not been signed off by site supervisor."
                          isDark={isDark}
                          accentColor="emerald"
                        />
                      </SettingCard>

                      <SettingCard isDark={isDark}>
                        <Toggle
                          checked={settings.strictEquipmentApproval}
                          onChange={(val) => updateField("strictEquipmentApproval", val)}
                          label="Strict Equipment Rental Approval Barrier"
                          description="Requires accountant review before payment when equipment operating hours exceed planned budget rate."
                          isDark={isDark}
                          accentColor="emerald"
                        />
                      </SettingCard>

                      <SettingCard isDark={isDark}>
                        <Toggle
                          checked={settings.lockPastPeriods}
                          onChange={(val) => updateField("lockPastPeriods", val)}
                          label="Lock Past Accounting Periods"
                          description="Prevents adding retroactive expense entries to closed months without General Manager approval."
                          isDark={isDark}
                          accentColor="emerald"
                        />
                      </SettingCard>
                    </div>
                  </div>

                  <InfoBanner
                    icon={Shield}
                    title="Audit Integrity Protection"
                    color="emerald"
                  >
                    All expense additions, budget revisions, and status adjustments are stamped with the
                    responsible accountant ID, timestamp, and audit trail record in compliance with construction
                    cost accounting standards.
                  </InfoBanner>
                </div>
              )}

              {/* TAB 3: Localization & Display */}
              {activeTab === "localization" && (
                <div className="space-y-6">
                  {/* Theme & Display */}
                  <div>
                    <SectionTitle
                      title={
                        language === "am" ? "የገጽታ እና የእይታ ምርጫዎች" : "Theme & Display Preferences"
                      }
                      description={
                        language === "am"
                          ? "የስርዓቱን ቀለም ገጽታ እና የሰንጠረዥ እይታ ይምረጡ።"
                          : "Customize interface styling, color mode, and ledger density."
                      }
                      isDark={isDark}
                    />

                    <div className="grid gap-4 sm:grid-cols-2">
                      {/* Theme Mode Card */}
                      <SettingCard isDark={isDark}>
                        <p className={`text-xs font-bold ${isDark ? "text-slate-200" : "text-slate-600"}`}>
                          {language === "am" ? "የገጽታ ቀለም" : "Interface Theme"}
                        </p>
                        <p className="mb-3 mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {language === "am"
                            ? "በቀን ብርሃን ወይም በጨለማ ገጽታ መካከል ይቀያይሩ"
                            : "Switch between daytime Light mode and low-glare Dark mode"}
                        </p>

                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => handleThemeChange("light")}
                            className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-xs font-bold transition-all ${
                              theme === "light"
                                ? "border-blue-500 bg-white text-blue-600 shadow-xs ring-2 ring-blue-500/20"
                                : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-400"
                            }`}
                          >
                            <Sun className="h-4 w-4 text-amber-500" />
                            <span>Light Mode</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleThemeChange("dark")}
                            className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-xs font-bold transition-all ${
                              theme === "dark"
                                ? "border-blue-500 bg-blue-600 text-white shadow-xs ring-2 ring-blue-500/20"
                                : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-400"
                            }`}
                          >
                            <Moon className="h-4 w-4 text-blue-300" />
                            <span>Dark Mode</span>
                          </button>
                        </div>
                      </SettingCard>

                      {/* Compact Table Density */}
                      <SettingCard isDark={isDark}>
                        <p className={`text-xs font-bold ${isDark ? "text-slate-200" : "text-slate-600"}`}>
                          {language === "am" ? "የሰንጠረዥ ጥግግት" : "Ledger Table Density"}
                        </p>
                        <p className="mb-3 mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {language === "am"
                            ? "በአንድ ገጽ ላይ ተጨማሪ የወጪ ዝርዝሮችን ለማየት"
                            : "Show more line items per page with compact row padding"}
                        </p>

                        <Toggle
                          checked={settings.compactTables}
                          onChange={(val) => updateField("compactTables", val)}
                          label={settings.compactTables ? "Compact Density Active" : "Comfortable Density"}
                          description="Reduces vertical table row padding across expenses and labor lists"
                          isDark={isDark}
                          accentColor="blue"
                        />
                      </SettingCard>
                    </div>
                  </div>

                  {/* Calendar & Language */}
                  <div>
                    <SectionTitle
                      title={
                        language === "am" ? "የቀን መቁጠሪያ እና ቋንቋ" : "Calendar & System Language"
                      }
                      description={
                        language === "am"
                          ? "የኢትዮጵያ ወይም የፈረንጆች የቀን አቆጣጠር እና የሥራ ቋንቋ"
                          : "Choose between Ethiopian (Ge'ez) and Gregorian calendar systems."
                      }
                      isDark={isDark}
                    />

                    <div className="grid gap-4 sm:grid-cols-2">
                      {/* Calendar Selector */}
                      <SettingCard isDark={isDark}>
                        <div className="flex items-center justify-between">
                          <p className={`text-xs font-bold ${isDark ? "text-slate-200" : "text-slate-600"}`}>
                            {language === "am" ? "የቀን አቆጣጠር" : "Calendar System"}
                          </p>
                          <span className="rounded-md bg-blue-500/10 px-2 py-0.5 text-[10px] font-bold text-blue-600 dark:text-blue-300">
                            {calendarType === "ethiopian" ? "የኢትዮጵያ" : "Gregorian"}
                          </span>
                        </div>
                        <p className="mb-3 mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {language === "am"
                            ? "በሁሉም የፋይናንስ ሰነዶች ላይ የሚታይ የቀን አቆጣጠር"
                            : "Determines how invoice dates, payroll cycles, and fiscal quarters are rendered."}
                        </p>

                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => handleCalendarChange("gregorian")}
                            className={`rounded-xl border p-3 text-center text-xs font-bold transition-all ${
                              calendarType === "gregorian"
                                ? "border-purple-500 bg-purple-50 text-purple-700 shadow-xs ring-2 ring-purple-500/20 dark:border-purple-500 dark:bg-purple-500/15 dark:text-purple-300"
                                : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-400"
                            }`}
                          >
                            <span className="block text-sm mb-0.5">🌍</span>
                            <span>Gregorian (GC)</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleCalendarChange("ethiopian")}
                            className={`rounded-xl border p-3 text-center text-xs font-bold transition-all ${
                              calendarType === "ethiopian"
                                ? "border-purple-500 bg-purple-50 text-purple-700 shadow-xs ring-2 ring-purple-500/20 dark:border-purple-500 dark:bg-purple-500/15 dark:text-purple-300"
                                : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-400"
                            }`}
                          >
                            <span className="block text-sm mb-0.5">🇪🇹</span>
                            <span>Ethiopian (EC)</span>
                          </button>
                        </div>
                      </SettingCard>

                      {/* Language Selector */}
                      <SettingCard isDark={isDark}>
                        <div className="flex items-center justify-between">
                          <p className={`text-xs font-bold ${isDark ? "text-slate-200" : "text-slate-600"}`}>
                            {language === "am" ? "የሥርዓት ቋንቋ" : "System Language"}
                          </p>
                          <span className="rounded-md bg-purple-500/10 px-2 py-0.5 text-[10px] font-bold text-purple-600 dark:text-purple-300">
                            {language === "am" ? "አማርኛ" : "English"}
                          </span>
                        </div>
                        <p className="mb-3 mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {language === "am"
                            ? "የተጠቃሚ በይነገጽ እና የምናሌ ቋንቋ ምርጫ"
                            : "Interface labels, notifications, and menu terms."}
                        </p>

                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => handleLanguageChange("en")}
                            className={`rounded-xl border p-3 text-center text-xs font-bold transition-all ${
                              language === "en"
                                ? "border-purple-500 bg-purple-50 text-purple-700 shadow-xs ring-2 ring-purple-500/20 dark:border-purple-500 dark:bg-purple-500/15 dark:text-purple-300"
                                : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-400"
                            }`}
                          >
                            <span className="block text-sm mb-0.5">🇬🇧</span>
                            <span>English</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleLanguageChange("am")}
                            className={`rounded-xl border p-3 text-center text-xs font-bold transition-all ${
                              language === "am"
                                ? "border-purple-500 bg-purple-50 text-purple-700 shadow-xs ring-2 ring-purple-500/20 dark:border-purple-500 dark:bg-purple-500/15 dark:text-purple-300"
                                : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-400"
                            }`}
                          >
                            <span className="block text-sm mb-0.5">🇪🇹</span>
                            <span>አማርኛ</span>
                          </button>
                        </div>
                      </SettingCard>
                    </div>
                  </div>

                  <InfoBanner
                    icon={Globe}
                    title="Live Active Date Preview"
                    color="purple"
                  >
                    Today is displayed as &ldquo;<span className="font-bold">{todayFormatted}</span>&rdquo; across all
                    accountant financial reports, balance inquiries, and invoice listings.
                  </InfoBanner>
                </div>
              )}

              {/* TAB 4: Financial Alerts */}
              {activeTab === "notifications" && (
                <div className="space-y-6">
                  <div>
                    <SectionTitle
                      title={
                        language === "am"
                          ? "የፋይናንስ ማስጠንቀቂያ ማሳወቂያዎች"
                          : "Financial Alert Notifications"
                      }
                      description={
                        language === "am"
                          ? "የትኞቹ ክስተቶች ለሂሳብ ባለሙያው የማስጠንቀቂያ መልእክት እንደሚልኩ ይምረጡ።"
                          : "Configure instant in-app alerts and notifications for the accountant dashboard."
                      }
                      isDark={isDark}
                    />

                    <div className="space-y-3">
                      <SettingCard isDark={isDark}>
                        <Toggle
                          checked={settings.notifyBudgetOverrun}
                          onChange={(val) => updateField("notifyBudgetOverrun", val)}
                          label="Budget Overrun & Near-Limit Alerts"
                          description={`Notify immediately when a project's expenses reach ${settings.budgetWarningThreshold}% of approved allocation.`}
                          isDark={isDark}
                          accentColor="amber"
                        />
                      </SettingCard>

                      <SettingCard isDark={isDark}>
                        <Toggle
                          checked={settings.notifyLaborSubmissions}
                          onChange={(val) => updateField("notifyLaborSubmissions", val)}
                          label="Weekly Labor Cost Submissions"
                          description="Alert accountant whenever site supervisor submits weekly worker hours and wage calculations."
                          isDark={isDark}
                          accentColor="amber"
                        />
                      </SettingCard>

                      <SettingCard isDark={isDark}>
                        <Toggle
                          checked={settings.notifyPendingInvoices}
                          onChange={(val) => updateField("notifyPendingInvoices", val)}
                          label="Upcoming Supplier Payment Reminders"
                          description="Notify accountant before scheduled vendor payment due dates."
                          isDark={isDark}
                          accentColor="amber"
                        />
                      </SettingCard>

                      <SettingCard isDark={isDark}>
                        <Toggle
                          checked={settings.notifyEquipmentVariance}
                          onChange={(val) => updateField("notifyEquipmentVariance", val)}
                          label="Equipment & Machinery Rate Discrepancies"
                          description="Alert when rented equipment hours or daily fuel costs exceed standard machine budget rates."
                          isDark={isDark}
                          accentColor="amber"
                        />
                      </SettingCard>
                    </div>
                  </div>

                  <div>
                    <SectionTitle
                      title={
                        language === "am"
                          ? "የኢሜይል ማጠቃለያ እና አስታዋሾች"
                          : "Digest & Reminder Schedules"
                      }
                      description={
                        language === "am"
                          ? "የክፍያ ማስታወሻ ቀናት እና ዕለታዊ የፋይናንስ ማጠቃለያ"
                          : "Set advance notice days for pending payables and automated report digests."
                      }
                      isDark={isDark}
                    />

                    <div className="grid gap-4 sm:grid-cols-2">
                      <NumberField
                        label="Payment Due Reminder (Days in Advance)"
                        hint="Days before invoice maturity to trigger payment reminder"
                        value={settings.invoiceDueReminderDays}
                        onChange={(v) => updateField("invoiceDueReminderDays", v)}
                        min={1}
                        max={30}
                        step={1}
                        suffix="days"
                        isDark={isDark}
                      />

                      <SettingCard isDark={isDark} className="flex flex-col justify-center">
                        <Toggle
                          checked={settings.emailDailyDigest}
                          onChange={(val) => updateField("emailDailyDigest", val)}
                          label="Daily Financial Email Digest"
                          description="Receive an automated end-of-day summary email of recorded expenses, labor approvals, and bank disbursements."
                          isDark={isDark}
                          accentColor="amber"
                        />
                      </SettingCard>
                    </div>
                  </div>

                  <InfoBanner
                    icon={Bell}
                    title="Real-Time Notification Pipeline"
                    color="amber"
                  >
                    Alerts configured above stream directly to your Notifications bell icon and Accountant
                    Overview dashboard in real-time. Critical budget warnings also generate persistent ledger tags.
                  </InfoBanner>
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
