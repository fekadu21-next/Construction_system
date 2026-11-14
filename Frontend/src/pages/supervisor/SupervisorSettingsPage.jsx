import { useState } from "react";
import { useTheme } from "../../contexts/ThemeContext.jsx";

export default function SupervisorSettingsPage() {
  const { isDark, toggleTheme } = useTheme();

  const [settings, setSettings] = useState({
    // Attendance View Preferences
    shiftStartTime: "08:00",
    shiftEndTime: "17:00",
    dailyAttendanceCutoff: "18:00",
    autoFillHours: true,
    showOvertimeColumn: true,

    // Notification Preferences
    notifyOnHRApproval: true,
    notifyOnHRCorrectionReturn: true,
    attendanceDeadlineReminder: true,
    notifyOnWorkerDiscrepancy: true,

    // Account & Security Settings
    confirmBeforeSubmission: true,
    sessionTimeoutMinutes: 60,
  });

  const [saved, setSaved] = useState(false);

  const handleSave = (e) => {
    e.preventDefault();
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider bg-blue-500/10 text-blue-600 dark:text-cyan-400 border border-blue-500/20">
            Supervisor Preferences
          </span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
          Settings & Operational Preferences
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
          Configure site shift hours, daily attendance recording defaults, notification alerts, and account security preferences.
        </p>
      </div>

      {saved && (
        <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-500 text-xs sm:text-sm font-semibold flex items-center gap-2 shadow-xs">
          <span>✓</span> Supervisor operational preferences saved successfully!
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* 1. Attendance View Preferences */}
        <div
          className={`p-6 rounded-2xl border transition-all ${
            isDark ? "bg-[#0b172d]/90 border-slate-800" : "bg-white border-slate-200 shadow-xs"
          }`}
        >
          <div className="flex items-center gap-2 mb-1">
            <span className="text-lg">⏱️</span>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              Attendance View & Shift Defaults
            </h2>
          </div>
          <p className="text-xs text-slate-400 mb-4">
            Default operational shift hours and automated time tracking rules for your construction site
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                Standard Shift Start
              </label>
              <input
                type="time"
                value={settings.shiftStartTime}
                onChange={(e) => setSettings({ ...settings, shiftStartTime: e.target.value })}
                className={`w-full px-3.5 py-2 rounded-xl text-xs border font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none ${
                  isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-300 text-slate-900"
                }`}
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                Standard Shift End
              </label>
              <input
                type="time"
                value={settings.shiftEndTime}
                onChange={(e) => setSettings({ ...settings, shiftEndTime: e.target.value })}
                className={`w-full px-3.5 py-2 rounded-xl text-xs border font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none ${
                  isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-300 text-slate-900"
                }`}
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                Submission Cutoff Time
              </label>
              <input
                type="time"
                value={settings.dailyAttendanceCutoff}
                onChange={(e) => setSettings({ ...settings, dailyAttendanceCutoff: e.target.value })}
                className={`w-full px-3.5 py-2 rounded-xl text-xs border font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none ${
                  isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-300 text-slate-900"
                }`}
              />
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.autoFillHours}
                onChange={(e) => setSettings({ ...settings, autoFillHours: e.target.checked })}
                className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
              />
              <div>
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  Auto-fill 8.0 Standard Work Hours on "Present"
                </p>
                <p className="text-[11px] text-slate-400">
                  Automatically populates 08:00 - 17:00 when marking workers present
                </p>
              </div>
            </label>

            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.showOvertimeColumn}
                onChange={(e) => setSettings({ ...settings, showOvertimeColumn: e.target.checked })}
                className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
              />
              <div>
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  Display Overtime Hours Field in Daily Roster
                </p>
                <p className="text-[11px] text-slate-400">
                  Allow logging additional site overtime hours for daily laborers and tradesmen
                </p>
              </div>
            </label>
          </div>
        </div>

        {/* 2. Notification Preferences */}
        <div
          className={`p-6 rounded-2xl border transition-all ${
            isDark ? "bg-[#0b172d]/90 border-slate-800" : "bg-white border-slate-200 shadow-xs"
          }`}
        >
          <div className="flex items-center gap-2 mb-1">
            <span className="text-lg">🔔</span>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              Supervisor Notification Preferences
            </h2>
          </div>
          <p className="text-xs text-slate-400 mb-4">
            Manage alerts for temporary worker HR decisions and daily shift deadlines
          </p>

          <div className="space-y-3.5">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.notifyOnHRApproval}
                onChange={(e) => setSettings({ ...settings, notifyOnHRApproval: e.target.checked })}
                className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 mt-0.5"
              />
              <div>
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  Temporary Worker Approved by HR Alert
                </p>
                <p className="text-[11px] text-slate-400">
                  Receive instant notification when HR verifies your registered daily worker, placing them on your attendance list
                </p>
              </div>
            </label>

            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.notifyOnHRCorrectionReturn}
                onChange={(e) => setSettings({ ...settings, notifyOnHRCorrectionReturn: e.target.checked })}
                className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 mt-0.5"
              />
              <div>
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  Worker Returned for Correction Alert
                </p>
                <p className="text-[11px] text-slate-400">
                  High-priority notification when HR returns a registration requesting more details
                </p>
              </div>
            </label>

            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.attendanceDeadlineReminder}
                onChange={(e) => setSettings({ ...settings, attendanceDeadlineReminder: e.target.checked })}
                className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 mt-0.5"
              />
              <div>
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  Daily Attendance Submission Reminder
                </p>
                <p className="text-[11px] text-slate-400">
                  Remind 30 minutes before cutoff (17:30) if today's attendance has not been submitted to HR
                </p>
              </div>
            </label>
          </div>
        </div>

        {/* 3. Account & Security Settings */}
        <div
          className={`p-6 rounded-2xl border transition-all ${
            isDark ? "bg-[#0b172d]/90 border-slate-800" : "bg-white border-slate-200 shadow-xs"
          }`}
        >
          <div className="flex items-center gap-2 mb-1">
            <span className="text-lg">🛡️</span>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              Permitted Account & Security Preferences
            </h2>
          </div>
          <p className="text-xs text-slate-400 mb-4">
            Session limits, submission confirmations, and visual display preferences
          </p>

          <div className="space-y-3.5">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.confirmBeforeSubmission}
                onChange={(e) => setSettings({ ...settings, confirmBeforeSubmission: e.target.checked })}
                className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 mt-0.5"
              />
              <div>
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  Require Confirmation Prompt Before Submitting to HR
                </p>
                <p className="text-[11px] text-slate-400">
                  Displays a modal confirmation to prevent accidental submission of incomplete site attendance
                </p>
              </div>
            </label>

            <div className="pt-2 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100">Interface Color Theme</p>
                <p className="text-[11px] text-slate-400">Toggle between Dark Mode and Light Mode</p>
              </div>
              <button
                type="button"
                onClick={toggleTheme}
                className="px-3.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                {isDark ? "🌙 Dark Theme" : "☀️ Light Theme"}
              </button>
            </div>
          </div>
        </div>

        {/* Save Actions */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="submit"
            className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs uppercase tracking-wider shadow-md shadow-blue-500/25 transition-all hover:scale-[1.02]"
          >
            Save Settings
          </button>
        </div>
      </form>
    </div>
  );
}
