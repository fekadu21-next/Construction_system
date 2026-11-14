import { useState } from "react";
import { useTheme } from "../../contexts/ThemeContext.jsx";

const Section = ({ title, subtitle, isDark, children }) => (
  <div
    className={`rounded-2xl border p-6 ${
      isDark ? "bg-[#0b172d]/90 border-slate-800" : "bg-white border-slate-200 shadow-xs"
    }`}
  >
    <div className="mb-5">
      <h2 className={`text-sm font-bold uppercase tracking-widest ${isDark ? "text-slate-200" : "text-slate-800"}`}>
        {title}
      </h2>
      {subtitle && (
        <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>
      )}
    </div>
    {children}
  </div>
);

const FieldGroup = ({ children }) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">{children}</div>
);

const Field = ({ label, hint, isDark, children }) => (
  <div>
    <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">
      {label}
    </label>
    {children}
    {hint && <p className="text-[11px] text-slate-400 mt-1">{hint}</p>}
  </div>
);

const inputCls = (isDark) =>
  `w-full px-3.5 py-2.5 rounded-xl text-sm border focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-colors ${
    isDark
      ? "bg-slate-800/80 border-slate-700 text-white placeholder-slate-500"
      : "bg-slate-50 border-slate-200 text-slate-800"
  }`;

const Toggle = ({ checked, onChange, label, description, isDark }) => (
  <label className="flex items-start gap-3.5 cursor-pointer group">
    <div className="relative mt-0.5 flex-shrink-0">
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="sr-only"
      />
      <div
        className={`w-10 h-5.5 rounded-full transition-colors duration-200 ${
          checked ? "bg-emerald-500" : isDark ? "bg-slate-700" : "bg-slate-300"
        }`}
        style={{ height: "1.375rem" }}
      >
        <div
          className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform duration-200 ${
            checked ? "translate-x-5" : "translate-x-0.5"
          }`}
        />
      </div>
    </div>
    <div>
      <p className={`text-sm font-semibold ${isDark ? "text-slate-200" : "text-slate-700"}`}>{label}</p>
      {description && (
        <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">{description}</p>
      )}
    </div>
  </label>
);

export default function HRSettingsPage() {
  const { isDark, toggleTheme, theme } = useTheme();

  const [shift, setShift] = useState({
    standardWorkHours: 8,
    overtimeMultiplier: 1.5,
    defaultCurrency: "ETB",
    dailyAttendanceCutoff: "18:00",
    overtimeAlertHours: 4,
    shiftStartTime: "08:00",
    shiftEndTime: "17:00",
  });

  const [policy, setPolicy] = useState({
    autoApproveLeaves: false,
    requireAttendanceRemarks: true,
    lockAttendanceAfterHours: 24,
    allowHalfDay: true,
  });

  const [notifications, setNotifications] = useState({
    emailDailySummary: true,
    notifyOnOvertimeThreshold: true,
    notifyPendingTemporaryWorkers: true,
    notifyMissingSubmissions: true,
    notifyExpiringContracts: true,
  });

  const [saved, setSaved] = useState(false);

  const handleSave = (e) => {
    e.preventDefault();
    setSaved(true);
    setTimeout(() => setSaved(false), 4000);
  };

  const badgeColor = isDark
    ? "bg-emerald-900/40 text-emerald-300 border border-emerald-700/50"
    : "bg-emerald-50 text-emerald-700 border border-emerald-200";

  return (
    <div className="max-w-4xl space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className={`text-2xl font-bold tracking-tight ${isDark ? "text-white" : "text-slate-900"}`}>
            HR &amp; Workforce Settings
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Configure shift policies, attendance rules, alerts, and display preferences for the HR module.
          </p>
        </div>
        <span className={`text-xs font-semibold px-3 py-1.5 rounded-full ${badgeColor} self-start sm:self-auto`}>
          HR Manager Only
        </span>
      </div>

      {/* Success Banner */}
      {saved && (
        <div className="flex items-center gap-3 p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-sm font-medium">
          <svg className="w-4 h-4 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
          </svg>
          Settings saved successfully! Changes are applied across the HR module.
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">

        {/* ── 1. Work Shift & Overtime Policy ── */}
        <Section
          title="Work Shift & Overtime Policy"
          subtitle="Define standard labor hours, shift windows, and overtime compensation rules."
          isDark={isDark}
        >
          <FieldGroup>
            <Field label="Shift Start Time" isDark={isDark} hint="When the standard work shift begins each day.">
              <input
                type="time"
                value={shift.shiftStartTime}
                onChange={(e) => setShift({ ...shift, shiftStartTime: e.target.value })}
                className={inputCls(isDark)}
              />
            </Field>

            <Field label="Shift End Time" isDark={isDark} hint="When the standard work shift ends each day.">
              <input
                type="time"
                value={shift.shiftEndTime}
                onChange={(e) => setShift({ ...shift, shiftEndTime: e.target.value })}
                className={inputCls(isDark)}
              />
            </Field>

            <Field label="Standard Work Hours / Day" isDark={isDark} hint="Used as the base divisor for daily rate → hourly rate calculations.">
              <input
                type="number"
                min="4"
                max="12"
                value={shift.standardWorkHours}
                onChange={(e) => setShift({ ...shift, standardWorkHours: Number(e.target.value) })}
                className={inputCls(isDark)}
              />
            </Field>

            <Field label="Overtime Multiplier Rate" isDark={isDark} hint="e.g. 1.5× means 150% of the hourly wage for overtime hours.">
              <input
                type="number"
                step="0.1"
                min="1.0"
                max="3.0"
                value={shift.overtimeMultiplier}
                onChange={(e) => setShift({ ...shift, overtimeMultiplier: Number(e.target.value) })}
                className={inputCls(isDark)}
              />
            </Field>

            <Field label="Overtime Alert Threshold (hours)" isDark={isDark} hint="Trigger a notification when a worker exceeds this overtime limit in a single shift.">
              <input
                type="number"
                min="1"
                max="8"
                value={shift.overtimeAlertHours}
                onChange={(e) => setShift({ ...shift, overtimeAlertHours: Number(e.target.value) })}
                className={inputCls(isDark)}
              />
            </Field>

            <Field label="Daily Attendance Cutoff" isDark={isDark} hint="Attendance records cannot be submitted after this time for the same day.">
              <input
                type="time"
                value={shift.dailyAttendanceCutoff}
                onChange={(e) => setShift({ ...shift, dailyAttendanceCutoff: e.target.value })}
                className={inputCls(isDark)}
              />
            </Field>

            <Field label="Default Currency" isDark={isDark}>
              <select
                value={shift.defaultCurrency}
                onChange={(e) => setShift({ ...shift, defaultCurrency: e.target.value })}
                className={inputCls(isDark)}
              >
                <option value="ETB">ETB — Ethiopian Birr</option>
                <option value="USD">USD — US Dollar</option>
                <option value="EUR">EUR — Euro</option>
              </select>
            </Field>

            <Field label="Lock Attendance After (hours)" isDark={isDark} hint="Number of hours after submission before attendance records are locked for editing.">
              <input
                type="number"
                min="1"
                max="72"
                value={policy.lockAttendanceAfterHours}
                onChange={(e) => setPolicy({ ...policy, lockAttendanceAfterHours: Number(e.target.value) })}
                className={inputCls(isDark)}
              />
            </Field>
          </FieldGroup>
        </Section>

        {/* ── 2. Attendance Approval Policies ── */}
        <Section
          title="Attendance & Approval Policies"
          subtitle="Control how attendance is reviewed, approved, and what statuses are permitted."
          isDark={isDark}
        >
          <div className="space-y-5">
            <Toggle
              checked={policy.requireAttendanceRemarks}
              onChange={(e) => setPolicy({ ...policy, requireAttendanceRemarks: e.target.checked })}
              label="Require Attendance Remarks for Exceptions"
              description="Supervisors must provide a reason when marking a worker as Absent or Late."
              isDark={isDark}
            />
            <div className={`border-t ${isDark ? "border-slate-800" : "border-slate-100"}`} />
            <Toggle
              checked={policy.allowHalfDay}
              onChange={(e) => setPolicy({ ...policy, allowHalfDay: e.target.checked })}
              label="Allow Half-Day Attendance Status"
              description="Supervisors can mark workers as Half-Day present in addition to Present, Absent, and Late."
              isDark={isDark}
            />
            <div className={`border-t ${isDark ? "border-slate-800" : "border-slate-100"}`} />
            <Toggle
              checked={policy.autoApproveLeaves}
              onChange={(e) => setPolicy({ ...policy, autoApproveLeaves: e.target.checked })}
              label="Auto-Approve Submitted Leave Requests"
              description="When enabled, leave requests submitted by workers are automatically approved without HR review."
              isDark={isDark}
            />
          </div>
        </Section>

        {/* ── 3. Notification Preferences ── */}
        <Section
          title="Notification Preferences"
          subtitle="Choose which workforce events trigger alerts and email digests for the HR Manager."
          isDark={isDark}
        >
          <div className="space-y-5">
            <Toggle
              checked={notifications.notifyPendingTemporaryWorkers}
              onChange={(e) => setNotifications({ ...notifications, notifyPendingTemporaryWorkers: e.target.checked })}
              label="Pending Temporary Worker Approvals"
              description="Receive a notification when a Supervisor submits a new temporary worker registration awaiting HR review."
              isDark={isDark}
            />
            <div className={`border-t ${isDark ? "border-slate-800" : "border-slate-100"}`} />
            <Toggle
              checked={notifications.notifyMissingSubmissions}
              onChange={(e) => setNotifications({ ...notifications, notifyMissingSubmissions: e.target.checked })}
              label="Missing Attendance Submissions"
              description="Alert HR when a Supervisor has not submitted attendance for their site by the daily cutoff time."
              isDark={isDark}
            />
            <div className={`border-t ${isDark ? "border-slate-800" : "border-slate-100"}`} />
            <Toggle
              checked={notifications.notifyExpiringContracts}
              onChange={(e) => setNotifications({ ...notifications, notifyExpiringContracts: e.target.checked })}
              label="Expiring Worker Assignments"
              description="Alert when a worker's project assignment is due to end within the next 14 days."
              isDark={isDark}
            />
            <div className={`border-t ${isDark ? "border-slate-800" : "border-slate-100"}`} />
            <Toggle
              checked={notifications.notifyOnOvertimeThreshold}
              onChange={(e) => setNotifications({ ...notifications, notifyOnOvertimeThreshold: e.target.checked })}
              label="Overtime Threshold Alerts"
              description={`Notify HR when a worker exceeds ${shift.overtimeAlertHours} hours of overtime in a single shift.`}
              isDark={isDark}
            />
            <div className={`border-t ${isDark ? "border-slate-800" : "border-slate-100"}`} />
            <Toggle
              checked={notifications.emailDailySummary}
              onChange={(e) => setNotifications({ ...notifications, emailDailySummary: e.target.checked })}
              label="Daily Attendance Email Digest"
              description="Receive a daily email summary of on-site workers, absences, and late arrivals at shift close."
              isDark={isDark}
            />
          </div>
        </Section>

        {/* ── 4. Display & Theme ── */}
        <Section
          title="Display & Theme"
          subtitle="Adjust the visual appearance of the HR dashboard."
          isDark={isDark}
        >
          <div className="flex items-center gap-4">
            <span className={`text-sm font-medium ${isDark ? "text-slate-300" : "text-slate-700"}`}>
              Current theme:
            </span>
            <button
              type="button"
              onClick={toggleTheme}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border transition-all ${
                isDark
                  ? "bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700"
                  : "bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {isDark ? (
                <>
                  <svg className="w-4 h-4 text-yellow-400" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0zm-.464 4.95l.707.707a1 1 0 001.414-1.414l-.707-.707a1 1 0 00-1.414 1.414zm2.12-10.607a1 1 0 010 1.414l-.706.707a1 1 0 11-1.414-1.414l.707-.707a1 1 0 011.414 0zM17 11a1 1 0 100-2h-1a1 1 0 100 2h1zm-7 4a1 1 0 011 1v1a1 1 0 11-2 0v-1a1 1 0 011-1zM5.05 6.464A1 1 0 106.465 5.05l-.708-.707a1 1 0 00-1.414 1.414l.707.707zm1.414 8.486l-.707.707a1 1 0 01-1.414-1.414l.707-.707a1 1 0 011.414 1.414zM4 11a1 1 0 100-2H3a1 1 0 000 2h1z" clipRule="evenodd" />
                  </svg>
                  Switch to Light Mode
                </>
              ) : (
                <>
                  <svg className="w-4 h-4 text-slate-500" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z" />
                  </svg>
                  Switch to Dark Mode
                </>
              )}
            </button>
            <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${
              isDark
                ? "bg-slate-800 text-slate-400 border border-slate-700"
                : "bg-slate-100 text-slate-500 border border-slate-200"
            }`}>
              {isDark ? "Dark" : "Light"}
            </span>
          </div>
        </Section>

        {/* ── Save Button ── */}
        <div className="flex items-center justify-between pt-2">
          <p className="text-xs text-slate-400">
            Changes apply immediately to the HR module. No page reload required.
          </p>
          <button
            type="submit"
            className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            Save Settings
          </button>
        </div>

      </form>
    </div>
  );
}
