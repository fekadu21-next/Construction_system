import { useState, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { supervisorApi } from "../../services/supervisor/supervisorApi.js";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { getActiveCalendarType, formatSiteShortDate } from "../../utils/ethiopianCalendar.js";

/* ══════════════════════════════ CONSTANTS & HELPERS ══════════════════════════════ */

const TRADES = [
  { value: "GENERAL_LABORER",  label: "General Laborer" },
  { value: "CARPENTER",        label: "Carpenter" },
  { value: "MASON",            label: "Mason" },
  { value: "STEEL_FIXER",      label: "Steel Fixer" },
  { value: "ELECTRICIAN",      label: "Electrician" },
  { value: "PLUMBER",          label: "Plumber" },
  { value: "PAINTER",          label: "Painter" },
  { value: "WELDER",           label: "Welder" },
  { value: "SCAFFOLDER",       label: "Scaffolder" },
  { value: "HEAVY_OPERATOR",   label: "Heavy Equipment Operator" },
  { value: "SITE_HELPER",      label: "Site Helper" },
];

const WORKER_CATEGORIES = [
  { value: "TEMPORARY", label: "Temporary Worker (Daily / Short-Term)" },
  { value: "PERMANENT", label: "Permanent Worker (Official Company Employee)" },
  { value: "CONTRACT",  label: "Contract Worker (Piece-Rate / Fixed Task)" },
];

const TEMPORARY_SUBTYPES = [
  { value: "DAILY",    label: "Daily Wage Laborer (Paid Daily / Standard Shift)" },
  { value: "CONTRACT", label: "Short-Term Contract (Fixed Scope / Milestone Fee)" },
];

const BLANK_FORM = {
  fullName: "",
  phone: "",
  trade: "GENERAL_LABORER",
  workerCategory: "TEMPORARY",    // "PERMANENT" | "TEMPORARY" | "CONTRACT"
  temporaryType: "DAILY",         // "DAILY" | "CONTRACT" (when workerCategory === "TEMPORARY")
  dailyRate: 450,                 // for DAILY
  monthlySalary: 12000,           // for PERMANENT
  contractAmount: 25000,          // for CONTRACT or TEMPORARY -> CONTRACT
  startDate: new Date().toISOString().split("T")[0],
  endDate: "",
  probationMonths: "3",
  overtimeMultiplier: 1.5,
  workShift: "DAY",               // "DAY" | "NIGHT" | "SPLIT"
  workTeam: "Structure Crew",
  nationalId: "",
  emergencyContactName: "",
  emergencyContactPhone: "",
  taskScope: "",
  notes: "",
};

const tradeName = (val) => {
  const match = TRADES.find((t) => t.value === val);
  if (match) return match.label;
  return val?.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) || "—";
};

const fmtDate = (d) => {
  if (!d) return "—";
  const cal = getActiveCalendarType();
  const lang = localStorage.getItem("app_language") || "en";
  return formatSiteShortDate(d, cal, lang);
};

const statusMeta = (status) => {
  switch ((status || "").toUpperCase()) {
    case "ACTIVE":
      return { label: "Active & Authorized", cls: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20", dot: "bg-emerald-500" };
    case "ON_LEAVE":
      return { label: "On Approved Leave", cls: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20", dot: "bg-blue-500" };
    case "PENDING_APPROVAL":
    case "PENDING":
      return { label: "Pending HR Approval", cls: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20", dot: "bg-amber-500" };
    case "DRAFT":
      return { label: "Draft (Not Submitted)", cls: "bg-slate-500/10 text-slate-500 border-slate-500/20", dot: "bg-slate-400" };
    case "RETURNED":
      return { label: "Returned for Correction", cls: "bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20", dot: "bg-orange-500" };
    case "REJECTED":
      return { label: "Rejected by HR", cls: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20", dot: "bg-rose-500" };
    default:
      return { label: status || "Unknown", cls: "bg-slate-500/10 text-slate-500 border-slate-500/20", dot: "bg-slate-400" };
  }
};

const StatusBadge = ({ status }) => {
  const m = statusMeta(status);
  return (
    <span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${m.cls}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${m.dot}`} />
      {m.label}
    </span>
  );
};

const formatFeeBadge = (worker) => {
  const type = (worker.employmentType || "").toUpperCase();
  if (type === "PERMANENT") {
    const amt = Number(worker.monthlySalary || 0);
    return {
      type: "Permanent",
      sub: "Monthly Wage",
      text: amt > 0 ? `${amt.toLocaleString()} ETB / mo` : "Standard Monthly",
      badgeCls: "bg-blue-500/10 text-blue-500 border-blue-500/20",
    };
  }
  if (type === "CONTRACT") {
    const amt = Number(worker.monthlySalary || worker.dailyRate || 0);
    return {
      type: "Contract",
      sub: "Fixed Contract Fee",
      text: amt > 0 ? `${amt.toLocaleString()} ETB Contract` : "Milestone Fee",
      badgeCls: "bg-purple-500/10 text-purple-500 border-purple-500/20",
    };
  }
  // Default: Daily Laborer
  const amt = Number(worker.dailyRate || 0);
  return {
    type: "Temporary",
    sub: "Daily Rate",
    text: amt > 0 ? `${amt.toLocaleString()} ETB / day` : "Standard Daily",
    badgeCls: "bg-amber-500/10 text-amber-500 border-amber-500/20",
  };
};

const Avatar = ({ name, size = "md" }) => {
  const initials = (name || "?").split(" ").slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  const sz = size === "lg" ? "w-12 h-12 text-base" : "w-8 h-8 text-xs";
  return (
    <div className={`${sz} rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center font-bold text-white shrink-0`}>
      {initials}
    </div>
  );
};

const card = (isDark) =>
  `rounded-2xl border ${isDark ? "bg-[#0b172d]/90 border-slate-800" : "bg-white border-slate-200 shadow-sm"}`;

const InfoRow = ({ label, value, isDark, highlight = false }) => (
  <div className={`flex items-start justify-between py-2 border-b last:border-0 ${isDark ? "border-slate-800" : "border-slate-100"}`}>
    <span className="text-xs font-semibold text-slate-400 uppercase tracking-wide w-40 shrink-0">{label}</span>
    <span className={`text-xs text-right ${highlight ? "font-bold text-emerald-500" : isDark ? "text-slate-200" : "text-slate-700"}`}>
      {value || "—"}
    </span>
  </div>
);

/* ══════════════════════════════ MODALS ══════════════════════════════ */

function ModalShell({ title, subtitle, onClose, isDark, children, wide = false }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div
        className={`w-full ${wide ? "max-w-2xl" : "max-w-md"} rounded-2xl border shadow-2xl flex flex-col max-h-[92vh] ${
          isDark ? "bg-[#0b1a30] border-slate-700" : "bg-white border-slate-200"
        }`}
      >
        <div className={`flex items-start justify-between p-5 border-b ${isDark ? "border-slate-800" : "border-slate-100"}`}>
          <div>
            <h3 className={`text-base font-bold ${isDark ? "text-white" : "text-slate-900"}`}>{title}</h3>
            {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors ml-4 mt-0.5"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="overflow-y-auto flex-1 p-5">{children}</div>
      </div>
    </div>
  );
}

function WorkerDetailModal({ worker, isDark, onClose }) {
  if (!worker) return null;
  const fee = formatFeeBadge(worker);
  return (
    <ModalShell title="Worker Full Profile & Compensation" subtitle={worker.employeeCode} onClose={onClose} isDark={isDark} wide>
      <div className="space-y-5">
        {/* Profile Card */}
        <div className={`flex items-center gap-4 p-4 rounded-xl border ${isDark ? "bg-slate-800/40 border-slate-700" : "bg-slate-50 border-slate-200"}`}>
          <Avatar name={worker.fullName} size="lg" />
          <div className="flex-1 min-w-0">
            <h4 className={`text-base font-bold truncate ${isDark ? "text-white" : "text-slate-900"}`}>{worker.fullName}</h4>
            <p className="text-xs text-slate-400 mt-0.5">{tradeName(worker.trade)} • {worker.employeeCode}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <StatusBadge status={worker.status} />
              <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${fee.badgeCls}`}>
                {fee.type}
              </span>
            </div>
          </div>
        </div>

        {/* Compensation & Fee Structure */}
        <div className={`p-4 rounded-xl border ${isDark ? "bg-slate-800/20 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
          <h5 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1.5">
            <span>💰</span> Compensation &amp; Fee Structure
          </h5>
          <InfoRow label="Payment Structure" value={fee.sub} isDark={isDark} />
          <InfoRow label="Agreed Fee / Rate" value={fee.text} isDark={isDark} highlight />
          <InfoRow label="Currency" value={worker.currency || "ETB"} isDark={isDark} />
          <InfoRow label="Work Crew / Zone" value={worker.workTeam || "Main Site Team"} isDark={isDark} />
        </div>

        {/* Site Assignment Details */}
        <div className={`p-4 rounded-xl border ${isDark ? "bg-slate-800/20 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
          <h5 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1.5">
            <span>🏗️</span> Project &amp; Assignment Placement
          </h5>
          <InfoRow label="Assigned Project" value={worker.assignedProject?.projectName} isDark={isDark} />
          <InfoRow label="Site Location" value={worker.assignedProject?.location} isDark={isDark} />
          <InfoRow label="Project Code" value={worker.assignedProject?.projectCode} isDark={isDark} />
          <InfoRow label="Placement Date" value={fmtDate(worker.hireDate || worker.createdAt)} isDark={isDark} />
        </div>

        {/* Identity & Emergency Contacts */}
        <div className={`p-4 rounded-xl border ${isDark ? "bg-slate-800/20 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
          <h5 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1.5">
            <span>🪪</span> Identity &amp; Contact Records
          </h5>
          <InfoRow label="Primary Phone" value={worker.phone} isDark={isDark} />
          <InfoRow label="National ID / Kebele" value={worker.nationalId} isDark={isDark} />
          <InfoRow label="Emergency Contact" value={worker.emergencyContactName} isDark={isDark} />
          <InfoRow label="Emergency Phone" value={worker.emergencyContactPhone} isDark={isDark} />
          {worker.notes && <InfoRow label="Supervisor Remarks" value={worker.notes} isDark={isDark} />}
        </div>
      </div>
    </ModalShell>
  );
}

function AttendanceHistoryModal({ worker, records, loading, isDark, onClose }) {
  if (!worker) return null;
  return (
    <ModalShell title="Attendance History" subtitle={`${worker.fullName} · Last 10 records on this site`} onClose={onClose} isDark={isDark} wide>
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="w-7 h-7 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : records.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className={`border-b ${isDark ? "border-slate-700" : "border-slate-100"}`}>
                {["Date", "Status", "Check In", "Check Out", "Recorded By"].map((h) => (
                  <th key={h} className="py-2 pr-4 text-left text-[11px] font-semibold text-slate-400 uppercase tracking-wide whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className={`divide-y ${isDark ? "divide-slate-800" : "divide-slate-100"}`}>
              {records.map((rec, i) => (
                <tr key={i} className={`transition-colors ${isDark ? "hover:bg-slate-800/40" : "hover:bg-slate-50"}`}>
                  <td className={`py-2.5 pr-4 text-xs font-medium ${isDark ? "text-slate-200" : "text-slate-700"}`}>{fmtDate(rec.date || rec.attendanceDate)}</td>
                  <td className="py-2.5 pr-4"><StatusBadge status={rec.status || rec.attendanceStatus} /></td>
                  <td className={`py-2.5 pr-4 text-xs ${isDark ? "text-slate-300" : "text-slate-600"}`}>{rec.checkIn || rec.checkInTime || "—"}</td>
                  <td className={`py-2.5 pr-4 text-xs ${isDark ? "text-slate-300" : "text-slate-600"}`}>{rec.checkOut || rec.checkOutTime || "—"}</td>
                  <td className={`py-2.5 text-xs ${isDark ? "text-slate-400" : "text-slate-500"}`}>{rec.recordedBy?.fullName || rec.supervisor?.fullName || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="py-10 text-center">
          <p className="text-sm font-medium text-slate-400">No attendance logs found for this worker on this site.</p>
        </div>
      )}
    </ModalShell>
  );
}

function RegisterWorkerModal({ editing, formData, setFormData, projects, selectedProjectId, submitting, onSubmit, onClose, isDark }) {
  const isEdit = !!editing;
  const project = projects.find((p) => p.id === selectedProjectId) || projects[0];

  const inp = (isDark) =>
    `w-full px-3.5 py-2.5 rounded-xl text-sm border focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors ${
      isDark ? "bg-slate-800 border-slate-700 text-white placeholder-slate-500" : "bg-slate-50 border-slate-200 text-slate-800"
    }`;

  return (
    <ModalShell
      title={isEdit ? "Edit & Resubmit Registration" : "Register Worker for HR Approval"}
      subtitle={isEdit ? `Worker: ${editing.fullName} (${editing.employeeCode})` : `Site: ${project?.projectName || "Assigned Project"}`}
      onClose={onClose}
      isDark={isDark}
      wide
    >
      <form onSubmit={(e) => onSubmit(e, false)} className="space-y-5">
        {isEdit && (
          <div className={`flex items-center gap-2.5 p-3 rounded-xl border text-xs ${isDark ? "bg-orange-500/8 border-orange-500/20 text-orange-400" : "bg-orange-50 border-orange-200 text-orange-700"}`}>
            <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.962-.833-2.732 0L3.07 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
            <span>This registration was returned by HR for correction. Adjust details and submit back to HR for authorization.</span>
          </div>
        )}

        {/* 1. Category Dropdown: Permanent vs Temporary vs Contract */}
        <div className={`p-4 rounded-xl border ${isDark ? "bg-slate-800/40 border-slate-700" : "bg-blue-50/50 border-blue-100"}`}>
          <label className="block text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-cyan-400 mb-1.5">
            1. Worker Category &amp; Engagement Model <span className="text-rose-500">*</span>
          </label>
          <select
            className={inp(isDark)}
            value={formData.workerCategory}
            onChange={(e) => setFormData({ ...formData, workerCategory: e.target.value })}
          >
            {WORKER_CATEGORIES.map((cat) => (
              <option key={cat.value} value={cat.value}>{cat.label}</option>
            ))}
          </select>
          <p className="text-[11px] text-slate-400 mt-1">
            {formData.workerCategory === "PERMANENT" && "Official company workforce paid monthly salary. Requires full HR approval."}
            {formData.workerCategory === "TEMPORARY" && "Site-level laborers registered directly by supervisor. Select daily or piece-rate contract."}
            {formData.workerCategory === "CONTRACT" && "Independent piece-rate or task contractor engaged for specific milestones."}
          </p>
        </div>

        {/* 2. Sub-classification if Temporary */}
        {formData.workerCategory === "TEMPORARY" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">
                Temporary Classification <span className="text-rose-500">*</span>
              </label>
              <select
                className={inp(isDark)}
                value={formData.temporaryType}
                onChange={(e) => setFormData({ ...formData, temporaryType: e.target.value })}
              >
                {TEMPORARY_SUBTYPES.map((sub) => (
                  <option key={sub.value} value={sub.value}>{sub.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">
                Work Shift
              </label>
              <select
                className={inp(isDark)}
                value={formData.workShift}
                onChange={(e) => setFormData({ ...formData, workShift: e.target.value })}
              >
                <option value="DAY">Standard Day Shift (08:00 - 17:00)</option>
                <option value="NIGHT">Night Shift (Overnight Construction)</option>
                <option value="SPLIT">Split / Extended Shift</option>
              </select>
            </div>
          </div>
        )}

        {/* 3. Dynamic Fee Inputs based on Category */}
        <div className={`p-4 rounded-xl border ${isDark ? "bg-slate-800/20 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1.5">
            <span>💵</span> Agreed Fee &amp; Compensation Terms
          </h4>

          {/* If PERMANENT: Monthly Salary */}
          {formData.workerCategory === "PERMANENT" && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">
                  Monthly Salary (ETB) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  min="0"
                  step="50"
                  required
                  className={inp(isDark)}
                  placeholder="e.g. 15000"
                  value={formData.monthlySalary}
                  onChange={(e) => setFormData({ ...formData, monthlySalary: Number(e.target.value) })}
                />
                <span className="text-[10px] text-slate-400 mt-1 block">Monthly gross wage</span>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">
                  Probation Period
                </label>
                <select
                  className={inp(isDark)}
                  value={formData.probationMonths}
                  onChange={(e) => setFormData({ ...formData, probationMonths: e.target.value })}
                >
                  <option value="0">None / Confirmed</option>
                  <option value="1">1 Month</option>
                  <option value="3">3 Months (Standard)</option>
                  <option value="6">6 Months</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">
                  Hire / Start Date
                </label>
                <input
                  type="date"
                  className={inp(isDark)}
                  value={formData.startDate}
                  onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                />
              </div>
            </div>
          )}

          {/* If TEMPORARY -> DAILY: Daily Fee */}
          {formData.workerCategory === "TEMPORARY" && formData.temporaryType === "DAILY" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">
                  Daily Wage Rate (ETB / Day) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  min="0"
                  step="10"
                  required
                  className={inp(isDark)}
                  placeholder="e.g. 450"
                  value={formData.dailyRate}
                  onChange={(e) => setFormData({ ...formData, dailyRate: Number(e.target.value) })}
                />
                <span className="text-[10px] text-slate-400 mt-1 block">Calculated daily upon supervisor attendance check-in</span>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">
                  Overtime Multiplier Rate
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="1.0"
                  max="2.5"
                  className={inp(isDark)}
                  value={formData.overtimeMultiplier}
                  onChange={(e) => setFormData({ ...formData, overtimeMultiplier: Number(e.target.value) })}
                />
                <span className="text-[10px] text-slate-400 mt-1 block">e.g. 1.5× hourly wage for overtime</span>
              </div>
            </div>
          )}

          {/* If CONTRACT or (TEMPORARY -> CONTRACT): Contract Amount & Deliverables */}
          {(formData.workerCategory === "CONTRACT" || (formData.workerCategory === "TEMPORARY" && formData.temporaryType === "CONTRACT")) && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">
                    Total Contract Amount (ETB) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="100"
                    required
                    className={inp(isDark)}
                    placeholder="e.g. 35000"
                    value={formData.contractAmount}
                    onChange={(e) => setFormData({ ...formData, contractAmount: Number(e.target.value) })}
                  />
                  <span className="text-[10px] text-slate-400 mt-1 block">Fixed contract / milestone sum</span>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">
                    Contract Start Date
                  </label>
                  <input
                    type="date"
                    className={inp(isDark)}
                    value={formData.startDate}
                    onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">
                    Target End Date
                  </label>
                  <input
                    type="date"
                    className={inp(isDark)}
                    value={formData.endDate}
                    onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">
                  Contract Deliverables / Task Scope
                </label>
                <input
                  className={inp(isDark)}
                  placeholder="e.g. Rebar tying & beam shuttering on 3rd floor slab"
                  value={formData.taskScope}
                  onChange={(e) => setFormData({ ...formData, taskScope: e.target.value })}
                />
              </div>
            </div>
          )}
        </div>

        {/* 4. Worker Identity & Personal Information */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">
              Full Legal Name <span className="text-rose-500">*</span>
            </label>
            <input
              required
              className={inp(isDark)}
              placeholder="e.g. Abebe Kebede"
              value={formData.fullName}
              onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">
              Phone Number <span className="text-rose-500">*</span>
            </label>
            <input
              required
              className={inp(isDark)}
              placeholder="09xxxxxxxx"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
            />
          </div>
        </div>

        {/* Trade & Work Crew */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">
              Skill / Trade <span className="text-rose-500">*</span>
            </label>
            <select
              className={inp(isDark)}
              value={formData.trade}
              onChange={(e) => setFormData({ ...formData, trade: e.target.value })}
            >
              {TRADES.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">
              Assigned Crew / Zone
            </label>
            <input
              className={inp(isDark)}
              placeholder="e.g. Structure Crew, Block Work"
              value={formData.workTeam}
              onChange={(e) => setFormData({ ...formData, workTeam: e.target.value })}
            />
          </div>
        </div>

        {/* National ID & Emergency Contacts */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">
              National ID / Kebele Card
            </label>
            <input
              className={inp(isDark)}
              placeholder="e.g. ID-89472"
              value={formData.nationalId}
              onChange={(e) => setFormData({ ...formData, nationalId: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">
              Emergency Contact Name
            </label>
            <input
              className={inp(isDark)}
              placeholder="Contact Person"
              value={formData.emergencyContactName}
              onChange={(e) => setFormData({ ...formData, emergencyContactName: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">
              Emergency Contact Phone
            </label>
            <input
              className={inp(isDark)}
              placeholder="09xxxxxxxx"
              value={formData.emergencyContactPhone}
              onChange={(e) => setFormData({ ...formData, emergencyContactPhone: e.target.value })}
            />
          </div>
        </div>

        {/* Notes */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">
            Supervisor Recommendation / Notes
          </label>
          <textarea
            rows={2}
            className={`${inp(isDark)} resize-none`}
            placeholder="Special qualifications, task references, or notes for HR..."
            value={formData.notes}
            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
          />
        </div>

        {/* Action Buttons: Direct Submit vs Save Draft */}
        <div className={`flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t ${isDark ? "border-slate-800" : "border-slate-100"}`}>
          <button
            type="button"
            onClick={onClose}
            className={`w-full sm:w-auto px-4 py-2 rounded-xl text-xs font-semibold border transition-colors ${
              isDark ? "border-slate-700 text-slate-300 hover:bg-slate-800" : "border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            Cancel
          </button>

          <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
            {/* Secondary Option: Save as Draft */}
            {!isEdit && (
              <button
                type="button"
                disabled={submitting}
                onClick={(e) => onSubmit(e, true)}
                className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                  isDark ? "border-slate-700 bg-slate-800/80 text-slate-300 hover:bg-slate-700" : "border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                Save as Draft
              </button>
            )}

            {/* Primary Option: Submit Directly to HR Approvals */}
            <button
              type="submit"
              disabled={submitting}
              className={`flex items-center justify-center gap-2 px-5 py-2 rounded-xl text-xs font-semibold text-white transition-all shadow-md ${
                isEdit
                  ? "bg-orange-600 hover:bg-orange-500 shadow-orange-600/20"
                  : "bg-blue-600 hover:bg-blue-500 shadow-blue-600/20"
              }`}
            >
              {submitting ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Processing...</span>
                </>
              ) : isEdit ? (
                <>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  <span>Resubmit to HR</span>
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span>Submit to HR for Approval</span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </ModalShell>
  );
}

/* ══════════════════════════════ MAIN PAGE COMPONENT ══════════════════════════════ */

export default function SupervisorWorkersPage() {
  const { user } = useAuth();
  const { isDark } = useTheme();
  const [searchParams, setSearchParams] = useSearchParams();

  // Tab: "assigned" | "temporary"
  const initialTab = searchParams.get("tab") === "temporary" ? "temporary" : "assigned";
  const [activeSection, setActiveSection] = useState(initialTab);

  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [workers, setWorkers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState({ text: "", type: "" });
  const [, setCalTick] = useState(0);

  useEffect(() => {
    const handleCal = () => setCalTick((t) => t + 1);
    window.addEventListener("supervisor_calendar_change", handleCal);
    return () => window.removeEventListener("supervisor_calendar_change", handleCal);
  }, []);

  const [searchQuery, setSearchQuery] = useState("");
  const [tradeFilter, setTradeFilter] = useState("ALL");

  /* Modals */
  const [showRegister, setShowRegister] = useState(false);
  const [editingWorker, setEditingWorker] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState(BLANK_FORM);

  const [detailsWorker, setDetailsWorker] = useState(null);
  const [attendanceWorker, setAttendanceWorker] = useState(null);
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  useEffect(() => {
    loadProjects();
  }, []);

  useEffect(() => {
    if (searchParams.get("action") === "register" && searchParams.get("tab") === "temporary") {
      setActiveSection("temporary");
      openRegister();
    }
  }, [searchParams]);

  useEffect(() => {
    if (selectedProjectId) {
      loadWorkers(selectedProjectId);
    }
  }, [selectedProjectId]);

  const loadProjects = async () => {
    setLoading(true);
    try {
      const res = await supervisorApi.getProjects();
      if (res.success && res.data.length > 0) {
        setProjects(res.data);
        setSelectedProjectId(res.data[0].id);
      } else {
        setProjects([]);
        setSelectedProjectId("");
        setWorkers([]);
        setLoading(false);
      }
    } catch {
      setStatusMsg({ text: "Failed to load assigned project sites", type: "error" });
      setLoading(false);
    }
  };

  const loadWorkers = async (projectId) => {
    setLoading(true);
    setStatusMsg({ text: "", type: "" });
    try {
      const res = await supervisorApi.getProjectWorkers(projectId);
      if (res.success) {
        const all = (res.data.workers || []).filter(
          (w) => w.trade !== "SUPERVISOR" && w.trade !== "SUPERVISER"
        );
        setWorkers(all);
      } else {
        setStatusMsg({ text: res.error, type: "error" });
      }
    } catch {
      setStatusMsg({ text: "Failed to load site workers", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  /* 
   * Strict separation required:
   * 1. Assigned Workers: ONLY APPROVED / ACTIVE workers ("ACTIVE", "ON_LEAVE").
   * 2. Temporary Registrations: ONLY UNAPPROVED workers ("PENDING_APPROVAL", "PENDING", "RETURNED", "REJECTED", "DRAFT").
   */
  const assignedWorkers = useMemo(
    () => workers.filter((w) => ["ACTIVE", "ON_LEAVE"].includes((w.status || "").toUpperCase())),
    [workers]
  );

  const unapprovedRegistrations = useMemo(
    () => workers.filter((w) => !["ACTIVE", "ON_LEAVE"].includes((w.status || "").toUpperCase())),
    [workers]
  );

  const selectedProject = projects.find((p) => p.id === selectedProjectId) || projects[0];

  const applyFilter = (list) =>
    list.filter((w) => {
      const q = searchQuery.toLowerCase();
      const matchSearch =
        !q ||
        w.fullName?.toLowerCase().includes(q) ||
        w.employeeCode?.toLowerCase().includes(q) ||
        w.phone?.includes(q) ||
        w.nationalId?.toLowerCase().includes(q);
      const matchTrade = tradeFilter === "ALL" || w.trade === tradeFilter;
      return matchSearch && matchTrade;
    });

  const filteredAssigned = applyFilter(assignedWorkers);
  const filteredRegistrations = applyFilter(unapprovedRegistrations);

  /* Modal Openers */
  const openRegister = (worker = null) => {
    setEditingWorker(worker);
    if (worker) {
      const isPerm = worker.employmentType === "PERMANENT";
      const isCont = worker.employmentType === "CONTRACT";
      setFormData({
        fullName: worker.fullName || "",
        phone: worker.phone || "",
        trade: worker.trade || "GENERAL_LABORER",
        workerCategory: isPerm ? "PERMANENT" : isCont ? "CONTRACT" : "TEMPORARY",
        temporaryType: isCont ? "CONTRACT" : "DAILY",
        dailyRate: Number(worker.dailyRate) || 450,
        monthlySalary: Number(worker.monthlySalary) || 12000,
        contractAmount: Number(worker.monthlySalary || worker.dailyRate) || 25000,
        startDate: worker.hireDate ? worker.hireDate.split("T")[0] : new Date().toISOString().split("T")[0],
        endDate: "",
        probationMonths: "3",
        overtimeMultiplier: 1.5,
        workShift: "DAY",
        workTeam: worker.workTeam || "Structure Crew",
        nationalId: worker.nationalId || "",
        emergencyContactName: worker.emergencyContactName || "",
        emergencyContactPhone: worker.emergencyContactPhone || "",
        taskScope: "",
        notes: worker.notes || "",
      });
    } else {
      setFormData(BLANK_FORM);
    }
    setShowRegister(true);
  };

  /* Form submission (Direct Submit vs Draft) */
  const handleSubmit = async (e, saveAsDraft = false) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!formData.fullName.trim()) {
      setStatusMsg({ text: "Worker full name is required", type: "error" });
      return;
    }
    if (!selectedProjectId) {
      setStatusMsg({ text: "Please select an assigned project site", type: "error" });
      return;
    }

    const trimName = formData.fullName.trim().toLowerCase();
    const trimPhone = (formData.phone || "").trim();
    const dup = !editingWorker && workers.some(
      (w) => w.fullName.toLowerCase() === trimName || (trimPhone && w.phone?.trim() === trimPhone)
    );
    if (dup && !window.confirm(`A worker named "${formData.fullName}" already exists on this site roster. Continue registration?`)) {
      return;
    }

    setSubmitting(true);
    setStatusMsg({ text: "", type: "" });
    try {
      const payload = {
        ...formData,
        projectId: selectedProjectId,
        saveAsDraft,
      };

      const res = editingWorker
        ? await supervisorApi.updateDailyWorker(editingWorker.id, { ...payload, submitNow: !saveAsDraft })
        : await supervisorApi.addDailyWorker(selectedProjectId, payload);

      if (res.success) {
        setStatusMsg({
          text: saveAsDraft
            ? `✓ Registration for ${formData.fullName} saved as draft. You can submit it to HR anytime.`
            : editingWorker
            ? `✓ Registration for ${formData.fullName} corrected and resubmitted to HR for authorization.`
            : `✓ Worker ${formData.fullName} registered and submitted directly to HR Manager's Approvals queue.`,
          type: "success",
        });
        setShowRegister(false);
        setEditingWorker(null);
        await loadWorkers(selectedProjectId);
      } else {
        setStatusMsg({ text: res.error || "Submission failed", type: "error" });
      }
    } catch (err) {
      setStatusMsg({ text: err.message || "Failed to submit worker registration", type: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  /* One-click submit draft to HR */
  const handleQuickSubmitDraft = async (worker) => {
    setSubmitting(true);
    setStatusMsg({ text: "", type: "" });
    try {
      const res = await supervisorApi.updateDailyWorker(worker.id, { submitNow: true });
      if (res.success) {
        setStatusMsg({
          text: `✓ Registration for ${worker.fullName} submitted to HR Manager for approval.`,
          type: "success",
        });
        await loadWorkers(selectedProjectId);
      } else {
        setStatusMsg({ text: res.error || "Failed to submit draft to HR", type: "error" });
      }
    } catch (err) {
      setStatusMsg({ text: err.message || "Failed to submit draft", type: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  const openAttendanceHistory = async (worker) => {
    setAttendanceWorker(worker);
    setLoadingHistory(true);
    setAttendanceRecords([]);
    try {
      const res = await supervisorApi.getAttendanceHistory({
        projectId: selectedProjectId,
        search: worker.fullName,
        limit: 10,
      });
      if (res.success && res.data.records) setAttendanceRecords(res.data.records);
    } catch {
      /* silent */
    } finally {
      setLoadingHistory(false);
    }
  };

  if (loading && workers.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-9 h-9 border-[3px] border-blue-500 border-t-transparent rounded-full animate-spin" />
          <span className="text-xs font-semibold uppercase tracking-widest text-slate-400">Loading site workers…</span>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className={`text-2xl font-bold tracking-tight ${isDark ? "text-white" : "text-slate-900"}`}>
            My Site Workers
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            {selectedProject ? `${selectedProject.projectName} • ${selectedProject.location || "Active Construction Site"}` : "No project site assigned"}
          </p>
        </div>

        {/* Status Counts */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className={`text-xs font-semibold px-3 py-1.5 rounded-full border ${isDark ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : "bg-emerald-50 text-emerald-700 border-emerald-200"}`}>
            ✓ {assignedWorkers.length} Authorized Workers
          </span>
          <span className={`text-xs font-semibold px-3 py-1.5 rounded-full border ${isDark ? "bg-amber-500/10 text-amber-400 border-amber-500/20" : "bg-amber-50 text-amber-700 border-amber-200"}`}>
            ⏳ {unapprovedRegistrations.length} In-Review / Draft
          </span>
        </div>
      </div>

      {/* ── Status Message Toast ── */}
      {statusMsg.text && (
        <div className={`flex items-start justify-between p-4 rounded-xl border text-sm ${
          statusMsg.type === "success"
            ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300"
            : "border-rose-300 bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300"
        }`}>
          <span>{statusMsg.text}</span>
          <button onClick={() => setStatusMsg({ text: "", type: "" })} className="ml-4 font-bold text-xs opacity-60 hover:opacity-100">✕</button>
        </div>
      )}

      {/* ── Tab Switcher & Action Toolbar ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Segmented Tabs */}
        <div className={`flex rounded-xl border p-1 w-fit ${isDark ? "bg-slate-900 border-slate-800" : "bg-slate-100 border-slate-200"}`}>
          <button
            onClick={() => setActiveSection("assigned")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
              activeSection === "assigned"
                ? isDark ? "bg-slate-800 text-white shadow-sm" : "bg-white text-slate-900 shadow-sm"
                : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
            }`}
          >
            <span>Assigned Workers</span>
            <span className={`text-[11px] font-bold px-1.5 py-0.2 rounded-full ${
              activeSection === "assigned" ? "bg-emerald-500 text-white" : isDark ? "bg-slate-700 text-slate-400" : "bg-slate-200 text-slate-500"
            }`}>
              {assignedWorkers.length}
            </span>
          </button>

          <button
            onClick={() => setActiveSection("temporary")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
              activeSection === "temporary"
                ? isDark ? "bg-slate-800 text-white shadow-sm" : "bg-white text-slate-900 shadow-sm"
                : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
            }`}
          >
            <span>Temporary Registrations</span>
            <span className={`text-[11px] font-bold px-1.5 py-0.2 rounded-full ${
              activeSection === "temporary" ? "bg-amber-500 text-white" : isDark ? "bg-slate-700 text-slate-400" : "bg-slate-200 text-slate-500"
            }`}>
              {unapprovedRegistrations.length}
            </span>
          </button>
        </div>

        {/* Filter controls + Register Action */}
        <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
          {/* Search Input */}
          <div className="relative">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              className={`pl-9 pr-3.5 py-2 rounded-xl text-xs sm:text-sm border focus:outline-none focus:ring-2 focus:ring-blue-500 w-48 ${
                isDark ? "bg-slate-800 border-slate-700 text-white placeholder-slate-500" : "bg-white border-slate-200 text-slate-800"
              }`}
              placeholder="Search by name, ID, phone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          {/* Trade Filter */}
          <select
            className={`px-3 py-2 rounded-xl text-xs sm:text-sm border focus:outline-none focus:ring-2 focus:ring-blue-500 ${
              isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-800"
            }`}
            value={tradeFilter}
            onChange={(e) => setTradeFilter(e.target.value)}
          >
            <option value="ALL">All Trades</option>
            {TRADES.map((t) => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>

          {/* Register Worker Button */}
          <button
            onClick={() => openRegister()}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-semibold shadow-md shadow-blue-600/20 transition-all hover:scale-[1.02] shrink-0"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            <span>Register Worker</span>
          </button>
        </div>
      </div>

      {/* ══════════════════ TAB 1: ASSIGNED WORKERS (AUTHORIZED WORKFORCE ONLY) ══════════════════ */}
      {activeSection === "assigned" && (
        <div className={card(isDark)}>
          <div className={`px-5 py-3.5 border-b text-[11px] font-semibold uppercase tracking-widest text-slate-400 grid grid-cols-12 gap-3 ${isDark ? "border-slate-800" : "border-slate-100"}`}>
            <span className="col-span-4">Worker &amp; Contact</span>
            <span className="col-span-2">Trade / Role</span>
            <span className="col-span-2">Engagement &amp; Fee</span>
            <span className="col-span-2">Crew / Zone</span>
            <span className="col-span-2 text-right">Actions</span>
          </div>

          {filteredAssigned.length > 0 ? (
            <div className={`divide-y ${isDark ? "divide-slate-800" : "divide-slate-100"}`}>
              {filteredAssigned.map((w) => {
                const fee = formatFeeBadge(w);
                return (
                  <div key={w.id} className={`px-5 py-3.5 grid grid-cols-12 gap-3 items-center transition-colors ${isDark ? "hover:bg-slate-800/30" : "hover:bg-slate-50"}`}>
                    {/* Worker Info */}
                    <div className="col-span-4 flex items-center gap-3 min-w-0">
                      <Avatar name={w.fullName} />
                      <div className="min-w-0">
                        <p className={`text-sm font-bold truncate ${isDark ? "text-white" : "text-slate-900"}`}>{w.fullName}</p>
                        <p className="text-[11px] text-slate-400 truncate flex items-center gap-1.5 mt-0.5">
                          <span>{w.employeeCode}</span>
                          {w.phone && (
                            <>
                              <span>•</span>
                              <span>{w.phone}</span>
                            </>
                          )}
                        </p>
                      </div>
                    </div>

                    {/* Trade */}
                    <div className="col-span-2">
                      <p className={`text-xs font-semibold ${isDark ? "text-slate-200" : "text-slate-700"}`}>{tradeName(w.trade)}</p>
                      <StatusBadge status={w.status} />
                    </div>

                    {/* Engagement & Fee */}
                    <div className="col-span-2">
                      <p className="text-xs font-bold text-emerald-500">{fee.text}</p>
                      <span className={`text-[10px] font-semibold px-1.5 py-0.2 rounded border ${fee.badgeCls}`}>
                        {fee.type}
                      </span>
                    </div>

                    {/* Crew / Zone */}
                    <div className="col-span-2">
                      <p className={`text-xs ${isDark ? "text-slate-300" : "text-slate-600"}`}>{w.workTeam || "Main Site Team"}</p>
                      <p className="text-[10px] text-slate-400">Since {fmtDate(w.hireDate || w.createdAt)}</p>
                    </div>

                    {/* Actions */}
                    <div className="col-span-2 flex items-center justify-end gap-1.5">
                      <button
                        onClick={() => setDetailsWorker(w)}
                        title="View Full Profile & Compensation"
                        className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1 transition-colors ${
                          isDark ? "border-slate-700 bg-slate-800/80 text-slate-200 hover:bg-slate-700" : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-white shadow-xs"
                        }`}
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                        </svg>
                        <span>Details</span>
                      </button>

                      <button
                        onClick={() => openAttendanceHistory(w)}
                        title="View Attendance History"
                        className={`p-1.5 rounded-lg border transition-colors ${
                          isDark ? "border-slate-700 text-slate-400 hover:text-white hover:bg-slate-700" : "border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-100"
                        }`}
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                        </svg>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-14 text-center">
              <p className="text-sm font-semibold text-slate-400">
                {searchQuery || tradeFilter !== "ALL"
                  ? "No authorized workers match your search filters."
                  : "No authorized workers currently assigned to this site."}
              </p>
            </div>
          )}

          {filteredAssigned.length > 0 && (
            <div className={`px-5 py-3 border-t text-xs text-slate-400 flex items-center justify-between ${isDark ? "border-slate-800" : "border-slate-100"}`}>
              <span>Showing {filteredAssigned.length} authorized site workers</span>
              <span>Only approved &amp; active workers appear in attendance rosters</span>
            </div>
          )}
        </div>
      )}

      {/* ══════════════════ TAB 2: TEMPORARY REGISTRATIONS (ONLY UNAPPROVED / IN-REVIEW) ══════════════════ */}
      {activeSection === "temporary" && (
        <div className={card(isDark)}>
          <div className={`px-5 py-3.5 border-b text-[11px] font-semibold uppercase tracking-widest text-slate-400 grid grid-cols-12 gap-3 ${isDark ? "border-slate-800" : "border-slate-100"}`}>
            <span className="col-span-4">Worker &amp; Registration</span>
            <span className="col-span-2">Engagement Category</span>
            <span className="col-span-2">Agreed Rate / Fee</span>
            <span className="col-span-2">HR Approval Status</span>
            <span className="col-span-2 text-right">Actions</span>
          </div>

          {filteredRegistrations.length > 0 ? (
            <div className={`divide-y ${isDark ? "divide-slate-800" : "divide-slate-100"}`}>
              {filteredRegistrations.map((w) => {
                const fee = formatFeeBadge(w);
                const isDraft = (w.status || "").toUpperCase() === "DRAFT";
                const isReturned = (w.status || "").toUpperCase() === "RETURNED";
                return (
                  <div key={w.id} className={`px-5 py-3.5 grid grid-cols-12 gap-3 items-center transition-colors ${isDark ? "hover:bg-slate-800/30" : "hover:bg-slate-50"}`}>
                    {/* Worker Info */}
                    <div className="col-span-4 flex items-center gap-3 min-w-0">
                      <Avatar name={w.fullName} />
                      <div className="min-w-0">
                        <p className={`text-sm font-bold truncate ${isDark ? "text-white" : "text-slate-900"}`}>{w.fullName}</p>
                        <p className="text-[11px] text-slate-400 truncate flex items-center gap-1.5 mt-0.5">
                          <span>{tradeName(w.trade)}</span>
                          {w.phone && (
                            <>
                              <span>•</span>
                              <span>{w.phone}</span>
                            </>
                          )}
                        </p>
                      </div>
                    </div>

                    {/* Engagement Category */}
                    <div className="col-span-2">
                      <span className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${fee.badgeCls}`}>
                        {fee.type}
                      </span>
                      <p className="text-[10px] text-slate-400 mt-1">{w.workTeam || "Site Crew"}</p>
                    </div>

                    {/* Fee / Rate */}
                    <div className="col-span-2">
                      <p className="text-xs font-bold text-amber-500">{fee.text}</p>
                      <p className="text-[10px] text-slate-400">{fee.sub}</p>
                    </div>

                    {/* HR Status */}
                    <div className="col-span-2">
                      <StatusBadge status={w.status} />
                      <p className="text-[10px] text-slate-400 mt-1">Reg: {fmtDate(w.createdAt)}</p>
                    </div>

                    {/* Actions */}
                    <div className="col-span-2 flex items-center justify-end gap-1.5">
                      {/* If Draft: Quick Submit button */}
                      {isDraft && (
                        <button
                          onClick={() => handleQuickSubmitDraft(w)}
                          title="Submit this draft to HR for review"
                          className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold shadow-xs transition-colors"
                        >
                          Submit to HR
                        </button>
                      )}

                      {/* If Returned: Edit & Resubmit button */}
                      {isReturned && (
                        <button
                          onClick={() => openRegister(w)}
                          className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-orange-500/10 hover:bg-orange-500/20 text-orange-500 border border-orange-500/20 text-[11px] font-bold transition-colors"
                        >
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                          <span>Edit &amp; Resubmit</span>
                        </button>
                      )}

                      {/* View Details */}
                      <button
                        onClick={() => setDetailsWorker(w)}
                        title="View Registration Details"
                        className={`p-1.5 rounded-lg border transition-colors ${
                          isDark ? "border-slate-700 text-slate-400 hover:text-white hover:bg-slate-700" : "border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-100"
                        }`}
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                        </svg>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-14 text-center">
              <p className="text-sm font-semibold text-slate-400">
                {searchQuery || tradeFilter !== "ALL"
                  ? "No temporary registrations match your search filters."
                  : "All temporary registrations have been approved! Authorized workers appear under 'Assigned Workers'."}
              </p>
              <button
                onClick={() => openRegister()}
                className="mt-3.5 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-md transition-colors"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                <span>Register Temporary Worker</span>
              </button>
            </div>
          )}

          {filteredRegistrations.length > 0 && (
            <div className={`px-5 py-3 border-t text-xs text-slate-400 flex items-center justify-between ${isDark ? "border-slate-800" : "border-slate-100"}`}>
              <span>Showing {filteredRegistrations.length} registrations awaiting authorization</span>
              <span>Approved workers automatically transfer to "Assigned Workers"</span>
            </div>
          )}
        </div>
      )}

      {/* ══════════════════ MODALS ══════════════════ */}
      {showRegister && (
        <RegisterWorkerModal
          editing={editingWorker}
          formData={formData}
          setFormData={setFormData}
          projects={projects}
          selectedProjectId={selectedProjectId}
          submitting={submitting}
          onSubmit={handleSubmit}
          onClose={() => {
            setShowRegister(false);
            setEditingWorker(null);
          }}
          isDark={isDark}
        />
      )}

      {detailsWorker && (
        <WorkerDetailModal worker={detailsWorker} isDark={isDark} onClose={() => setDetailsWorker(null)} />
      )}

      {attendanceWorker && (
        <AttendanceHistoryModal
          worker={attendanceWorker}
          records={attendanceRecords}
          loading={loadingHistory}
          isDark={isDark}
          onClose={() => {
            setAttendanceWorker(null);
            setAttendanceRecords([]);
          }}
        />
      )}
    </div>
  );
}
