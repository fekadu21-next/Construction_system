import { useState, useEffect } from "react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { useLanguage } from "../../contexts/LanguageContext.jsx";
import {
  getActiveCalendarType,
  setActiveCalendarType,
  formatSiteDate,
} from "../../utils/ethiopianCalendar.js";

export default function SupervisorSettingsPage() {
  const { theme, setTheme, isDark } = useTheme();
  const { language, setLanguage, t } = useLanguage();

  // Calendar Preference: 'gregorian' | 'ethiopian'
  const [calendarType, setCalendarState] = useState(() => getActiveCalendarType());

  // Operational Timings & Preferences
  const [timings, setTimings] = useState(() => {
    try {
      const saved = localStorage.getItem("supervisor_timing_settings");
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      shiftStartTime: "08:00",
      shiftEndTime: "17:00",
      dailyAttendanceCutoff: "18:00",
      autoFillHours: true,
      notifyOnApproval: true,
      attendanceReminder: true,
    };
  });

  const [savedToast, setSavedToast] = useState(false);

  const handleCalendarChange = (newType) => {
    setCalendarState(newType);
    setActiveCalendarType(newType);
    triggerSaveToast();
  };

  const handleLanguageChange = (lang) => {
    setLanguage(lang);
    triggerSaveToast();
  };

  const handleThemeChange = (mode) => {
    setTheme(mode);
    triggerSaveToast();
  };

  const handleTimingChange = (field, value) => {
    setTimings((prev) => {
      const updated = { ...prev, [field]: value };
      localStorage.setItem("supervisor_timing_settings", JSON.stringify(updated));
      return updated;
    });
  };

  const triggerSaveToast = () => {
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2500);
  };

  const handleSaveAll = (e) => {
    e.preventDefault();
    localStorage.setItem("supervisor_timing_settings", JSON.stringify(timings));
    setActiveCalendarType(calendarType);
    triggerSaveToast();
  };

  const today = new Date();
  const todayFormatted = formatSiteDate(today, calendarType, language);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wider uppercase bg-blue-500/10 text-blue-600 dark:text-cyan-400 border border-blue-500/20">
              {language === "am" ? "የስርዓት ምርጫዎች" : "Supervisor Preferences"}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
            {language === "am" ? "ቅንብሮች" : "Settings & System Preferences"}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {language === "am"
              ? "የገጽታ፣ ቋንቋ፣ የቀን አቆጣጠር እና የጣቢያ የስራ ሰዓት ምርጫዎችዎን ያስተካክሉ።"
              : "Configure interface theme, language, calendar standard, and site attendance defaults."}
          </p>
        </div>

        {/* Live Date Preview Pill */}
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-blue-500/30 bg-blue-500/10 text-blue-600 dark:text-cyan-300 text-xs font-semibold shrink-0">
          <span>📅</span>
          <span>{todayFormatted}</span>
        </div>
      </div>

      {/* Success Toast */}
      {savedToast && (
        <div className="p-3.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs sm:text-sm font-semibold flex items-center justify-between shadow-xs animate-in fade-in duration-150">
          <div className="flex items-center gap-2">
            <span>✓</span>
            <span>
              {language === "am"
                ? "ምርጫዎችዎ በተሳካ ሁኔታ ተቀምጠዋል!"
                : "Preferences saved successfully!"}
            </span>
          </div>
        </div>
      )}

      <form onSubmit={handleSaveAll} className="space-y-6">
        {/* 1. Theme & Localization Section */}
        <div
          className={`p-5 sm:p-6 rounded-2xl border transition-all ${
            isDark ? "bg-[#0b172d]/90 border-slate-800" : "bg-white border-slate-200 shadow-xs"
          }`}
        >
          <div className="flex items-center gap-2 mb-4">
            <span className="text-lg">🎨</span>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              {language === "am" ? "ገጽታ እና ቋንቋ" : "Appearance & Regional Preferences"}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Theme Card */}
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 space-y-2.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-400 block">
                {language === "am" ? "የገጽታ ቀለም" : "Interface Theme"}
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleThemeChange("light")}
                  className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-bold transition-all border ${
                    theme === "light"
                      ? "bg-white text-blue-600 border-blue-500 shadow-xs ring-1 ring-blue-500"
                      : "bg-white/40 dark:bg-slate-900/40 text-slate-600 dark:text-slate-400 border-slate-300 dark:border-slate-700 hover:bg-white/80"
                  }`}
                >
                  <span>☀️ Light</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleThemeChange("dark")}
                  className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-bold transition-all border ${
                    theme === "dark"
                      ? "bg-blue-600 text-white border-blue-500 shadow-xs ring-1 ring-blue-500"
                      : "bg-white/40 dark:bg-slate-900/40 text-slate-600 dark:text-slate-400 border-slate-300 dark:border-slate-700 hover:bg-slate-800"
                  }`}
                >
                  <span>🌙 Dark</span>
                </button>
              </div>
            </div>

            {/* Language Card */}
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 space-y-2.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-400 block">
                {language === "am" ? "ስርዓተ ቋንቋ" : "System Language"}
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleLanguageChange("en")}
                  className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold transition-all border ${
                    language === "en"
                      ? "bg-blue-600 text-white border-blue-500 shadow-xs ring-1 ring-blue-500"
                      : "bg-white/40 dark:bg-slate-900/40 text-slate-600 dark:text-slate-400 border-slate-300 dark:border-slate-700 hover:bg-white/80 dark:hover:bg-slate-800"
                  }`}
                >
                  <span>🇬🇧 English</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleLanguageChange("am")}
                  className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold transition-all border ${
                    language === "am"
                      ? "bg-blue-600 text-white border-blue-500 shadow-xs ring-1 ring-blue-500"
                      : "bg-white/40 dark:bg-slate-900/40 text-slate-600 dark:text-slate-400 border-slate-300 dark:border-slate-700 hover:bg-white/80 dark:hover:bg-slate-800"
                  }`}
                >
                  <span>🇪🇹 አማርኛ</span>
                </button>
              </div>
            </div>

            {/* Calendar System Card */}
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 space-y-2.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-400 block">
                {language === "am" ? "የቀን አቆጣጠር" : "Calendar System"}
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleCalendarChange("gregorian")}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-bold transition-all border ${
                    calendarType === "gregorian"
                      ? "bg-blue-600 text-white border-blue-500 shadow-xs ring-1 ring-blue-500"
                      : "bg-white/40 dark:bg-slate-900/40 text-slate-600 dark:text-slate-400 border-slate-300 dark:border-slate-700 hover:bg-white/80 dark:hover:bg-slate-800"
                  }`}
                >
                  <span>Gregorian (GC)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCalendarChange("ethiopian")}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-bold transition-all border ${
                    calendarType === "ethiopian"
                      ? "bg-blue-600 text-white border-blue-500 shadow-xs ring-1 ring-blue-500"
                      : "bg-white/40 dark:bg-slate-900/40 text-slate-600 dark:text-slate-400 border-slate-300 dark:border-slate-700 hover:bg-white/80 dark:hover:bg-slate-800"
                  }`}
                >
                  <span>Ethiopian (EC)</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* 2. Site Timing & Attendance Cutoff Preferences */}
        <div
          className={`p-5 sm:p-6 rounded-2xl border transition-all ${
            isDark ? "bg-[#0b172d]/90 border-slate-800" : "bg-white border-slate-200 shadow-xs"
          }`}
        >
          <div className="flex items-center gap-2 mb-4">
            <span className="text-lg">⏱️</span>
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                {language === "am" ? "የጣቢያ ፈረቃ እና የሰዓት ደንቦች" : "Site Shift & Attendance Timing Defaults"}
              </h2>
              <p className="text-xs text-slate-400">
                {language === "am"
                  ? "የጣቢያ መደበኛ ስራ መግቢያ፣ መውጫ እና የቀን መዝገብ ማጠናቀቂያ ሰዓቶችን ይወስኑ።"
                  : "Standard work shift times and attendance submission cutoffs for your assigned site."}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                {language === "am" ? "መደበኛ የመግቢያ ሰዓት" : "Shift Start Time"}
              </label>
              <input
                type="time"
                value={timings.shiftStartTime}
                onChange={(e) => handleTimingChange("shiftStartTime", e.target.value)}
                className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-semibold border focus:ring-2 focus:ring-blue-500 focus:outline-none ${
                  isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-300 text-slate-900"
                }`}
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                {language === "am" ? "መደበኛ የመውጫ ሰዓት" : "Shift End Time"}
              </label>
              <input
                type="time"
                value={timings.shiftEndTime}
                onChange={(e) => handleTimingChange("shiftEndTime", e.target.value)}
                className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-semibold border focus:ring-2 focus:ring-blue-500 focus:outline-none ${
                  isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-300 text-slate-900"
                }`}
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                {language === "am" ? "የመዝገብ ማስረከቢያ የመጨረሻ ሰዓት" : "Daily Submission Cutoff"}
              </label>
              <input
                type="time"
                value={timings.dailyAttendanceCutoff}
                onChange={(e) => handleTimingChange("dailyAttendanceCutoff", e.target.value)}
                className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-semibold border focus:ring-2 focus:ring-blue-500 focus:outline-none ${
                  isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-300 text-slate-900"
                }`}
              />
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={timings.autoFillHours}
                onChange={(e) => handleTimingChange("autoFillHours", e.target.checked)}
                className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
              />
              <div>
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  {language === "am"
                    ? "ተገኝተዋል ሲባል በራስ-ሰር 08:00 - 17:00 ይሙላ"
                    : "Auto-fill standard 8.0 hours (08:00 - 17:00) when marked 'Present'"}
                </p>
                <p className="text-[11px] text-slate-400">
                  {language === "am"
                    ? "የተገኙ ሰራተኞች ላይ የፈረቃ ሰዓቱን በቀጥታ ያሟላል።"
                    : "Saves manual entry time by auto-populating check-in and check-out fields."}
                </p>
              </div>
            </label>
          </div>
        </div>

        {/* 3. Operational Notifications */}
        <div
          className={`p-5 sm:p-6 rounded-2xl border transition-all ${
            isDark ? "bg-[#0b172d]/90 border-slate-800" : "bg-white border-slate-200 shadow-xs"
          }`}
        >
          <div className="flex items-center gap-2 mb-4">
            <span className="text-lg">🔔</span>
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                {language === "am" ? "የማሳወቂያ ምርጫዎች" : "Site Notifications & Alerts"}
              </h2>
              <p className="text-xs text-slate-400">
                {language === "am"
                  ? "ከHR እና ከአቴንዳንስ ጋር የተያያዙ ማሳወቂያዎችን ያቀናብሩ።"
                  : "Stay informed about HR laborer approvals and daily site reporting deadlines."}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={timings.notifyOnApproval}
                onChange={(e) => handleTimingChange("notifyOnApproval", e.target.checked)}
                className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
              />
              <div>
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  {language === "am"
                    ? "የጊዜያዊ ሰራተኞች በHR ሲጸድቁ ማሳወቂያ ይድረሰኝ"
                    : "Notify when temporary worker registration is approved or returned by HR"}
                </p>
              </div>
            </label>

            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={timings.attendanceReminder}
                onChange={(e) => handleTimingChange("attendanceReminder", e.target.checked)}
                className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
              />
              <div>
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  {language === "am"
                    ? "የእለቱ አቴንዳንስ ማስረከቢያ ሰዓት ሲቃረብ አስታውሰኝ"
                    : "Send cutoff reminder before daily attendance submission deadline"}
                </p>
              </div>
            </label>
          </div>
        </div>

        {/* Submit Button */}
        <div className="flex justify-end pt-2">
          <button
            type="submit"
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-600 text-white text-xs font-bold shadow-md shadow-blue-500/20 transition-all flex items-center gap-2"
          >
            <span>💾</span>
            <span>{language === "am" ? "ምርጫዎችን አስቀምጥ" : "Save All Preferences"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
