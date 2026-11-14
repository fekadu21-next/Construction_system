import { useState, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { supervisorApi } from "../../services/supervisor/supervisorApi.js";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { useTheme } from "../../contexts/ThemeContext.jsx";

/* ══════════════════════════════ HELPERS ══════════════════════════════ */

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

const BLANK_FORM = {
  fullName: "", phone: "", trade: "GENERAL_LABORER",
  registrationDate: new Date().toISOString().split("T")[0],
  notes: "", nationalId: "", emergencyContactName: "",
  emergencyContactPhone: "", dailyRate: 400,
};

const tradeName = (val) => {
  const match = TRADES.find((t) => t.value === val);
  if (match) return match.label;
  return val?.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) || "—";
};

const fmtDate = (d) => d ? new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—";

const statusMeta = (status) => {
  switch ((status || "").toUpperCase()) {
    case "ACTIVE":           return { label: "Active",             cls: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20", dot: "bg-emerald-500" };
    case "ON_LEAVE":         return { label: "On Leave",           cls: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",             dot: "bg-blue-500" };
    case "PENDING_APPROVAL":
    case "PENDING":          return { label: "Pending Approval",   cls: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",          dot: "bg-amber-500" };
    case "RETURNED":         return { label: "Returned",           cls: "bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20",      dot: "bg-orange-500" };
    case "REJECTED":         return { label: "Rejected",           cls: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20",              dot: "bg-rose-500" };
    default:                 return { label: status || "Unknown",  cls: "bg-slate-500/10 text-slate-500 border-slate-500/20",                              dot: "bg-slate-400" };
  }
};

const StatusBadge = ({ status }) => {
  const m = statusMeta(status);
  return (
    <span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-full border ${m.cls}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${m.dot}`} />
      {m.label}
    </span>
  );
};

const Avatar = ({ name, size = "md" }) => {
  const initials = (name || "?").split(" ").slice(0, 2).map(w => w[0]).join("").toUpperCase();
  const sz = size === "lg" ? "w-11 h-11 text-base" : "w-8 h-8 text-xs";
  return (
    <div className={`${sz} rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center font-bold text-white shrink-0`}>
      {initials}
    </div>
  );
};

const InfoRow = ({ label, value, isDark }) => (
  <div className={`flex items-start justify-between py-2.5 border-b last:border-0 ${isDark ? "border-slate-800" : "border-slate-100"}`}>
    <span className="text-xs font-semibold text-slate-400 uppercase tracking-wide w-36 shrink-0">{label}</span>
    <span className={`text-sm text-right ${isDark ? "text-slate-200" : "text-slate-700"}`}>{value || "—"}</span>
  </div>
);

/* ══════════════════════════════ MODALS ══════════════════════════════ */

function ModalShell({ title, subtitle, onClose, isDark, children, wide = false }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className={`w-full ${wide ? "max-w-2xl" : "max-w-md"} rounded-2xl border shadow-2xl flex flex-col max-h-[90vh] ${
        isDark ? "bg-[#0b1a30] border-slate-700" : "bg-white border-slate-200"
      }`}>
        {/* header */}
        <div className={`flex items-start justify-between p-5 border-b ${isDark ? "border-slate-800" : "border-slate-100"}`}>
          <div>
            <h3 className={`text-base font-bold ${isDark ? "text-white" : "text-slate-900"}`}>{title}</h3>
            {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors ml-4 mt-0.5">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        {/* body */}
        <div className="overflow-y-auto flex-1 p-5">{children}</div>
      </div>
    </div>
  );
}

function WorkerDetailModal({ worker, isDark, onClose }) {
  if (!worker) return null;
  const sm = statusMeta(worker.status);
  return (
    <ModalShell title="Worker Details" subtitle={worker.employeeCode} onClose={onClose} isDark={isDark} wide>
      <div className="space-y-5">
        {/* identity card */}
        <div className={`flex items-center gap-4 p-4 rounded-xl border ${isDark ? "bg-slate-800/40 border-slate-700" : "bg-slate-50 border-slate-200"}`}>
          <Avatar name={worker.fullName} size="lg" />
          <div className="flex-1 min-w-0">
            <h4 className={`text-base font-bold truncate ${isDark ? "text-white" : "text-slate-900"}`}>{worker.fullName}</h4>
            <p className="text-xs text-slate-400 mt-0.5">{tradeName(worker.trade)}</p>
            <div className="mt-1.5"><StatusBadge status={worker.status} /></div>
          </div>
          <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg border ${isDark ? "bg-blue-500/10 text-blue-400 border-blue-500/20" : "bg-blue-50 text-blue-600 border-blue-200"}`}>
            {worker.workerType === "PERMANENT" ? "Permanent" : "Temporary"}
          </span>
        </div>

        {/* details */}
        <div>
          <InfoRow label="Employee Code" value={worker.employeeCode} isDark={isDark} />
          <InfoRow label="Phone" value={worker.phone} isDark={isDark} />
          <InfoRow label="National ID" value={worker.nationalId} isDark={isDark} />
          <InfoRow label="Trade / Skill" value={tradeName(worker.trade)} isDark={isDark} />
          <InfoRow label="Daily Rate" value={worker.dailyRate ? `${Number(worker.dailyRate).toLocaleString()} ETB` : undefined} isDark={isDark} />
          <InfoRow label="Employment" value={worker.employmentType?.replace(/_/g, " ")} isDark={isDark} />
          <InfoRow label="Project" value={worker.assignedProject?.projectName} isDark={isDark} />
          <InfoRow label="Site" value={worker.assignedProject?.location} isDark={isDark} />
          <InfoRow label="Assigned Date" value={fmtDate(worker.assignedDate || worker.createdAt)} isDark={isDark} />
          <InfoRow label="Emergency Contact" value={worker.emergencyContactName} isDark={isDark} />
          <InfoRow label="Emergency Phone" value={worker.emergencyContactPhone} isDark={isDark} />
          {worker.notes && <InfoRow label="Notes" value={worker.notes} isDark={isDark} />}
        </div>
      </div>
    </ModalShell>
  );
}

function AssignmentModal({ worker, isDark, onClose }) {
  if (!worker) return null;
  return (
    <ModalShell title="Assignment Details" subtitle={worker.fullName} onClose={onClose} isDark={isDark}>
      <div className="space-y-4">
        <div className={`flex items-center gap-3 p-3.5 rounded-xl border ${isDark ? "bg-slate-800/40 border-slate-700" : "bg-slate-50 border-slate-200"}`}>
          <Avatar name={worker.fullName} />
          <div className="min-w-0">
            <p className={`text-sm font-bold truncate ${isDark ? "text-white" : "text-slate-900"}`}>{worker.fullName}</p>
            <p className="text-xs text-slate-400">{tradeName(worker.trade)}</p>
          </div>
        </div>
        <InfoRow label="Project" value={worker.assignedProject?.projectName} isDark={isDark} />
        <InfoRow label="Location" value={worker.assignedProject?.location} isDark={isDark} />
        <InfoRow label="Project Code" value={worker.assignedProject?.projectCode} isDark={isDark} />
        <InfoRow label="Assignment Status" value={worker.status} isDark={isDark} />
        <InfoRow label="Start Date" value={fmtDate(worker.assignedDate || worker.createdAt)} isDark={isDark} />
        <InfoRow label="Assignment Type" value={worker.workerType === "PERMANENT" ? "Permanent Assignment" : "Temporary — Pending HR"} isDark={isDark} />
        <div className={`mt-2 p-3 rounded-xl border text-xs text-slate-400 ${isDark ? "bg-slate-800/30 border-slate-700" : "bg-slate-50 border-slate-200"}`}>
          Assignments are managed by the HR Manager. Contact HR to request transfers or assignment changes.
        </div>
      </div>
    </ModalShell>
  );
}

function AttendanceHistoryModal({ worker, records, loading, isDark, onClose }) {
  if (!worker) return null;
  return (
    <ModalShell title="Attendance History" subtitle={`${worker.fullName} · Last 10 records`} onClose={onClose} isDark={isDark} wide>
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="w-7 h-7 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : records.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className={`border-b ${isDark ? "border-slate-700" : "border-slate-100"}`}>
                {["Date", "Status", "Check In", "Check Out", "Recorded By"].map(h => (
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
          <div className="w-10 h-10 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto mb-3">
            <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
          </div>
          <p className="text-sm font-medium text-slate-400">No attendance records found</p>
        </div>
      )}
    </ModalShell>
  );
}

function RegisterModal({ editing, formData, setFormData, projects, selectedProjectId, submitting, onSubmit, onClose, isDark }) {
  const isEdit = !!editing;
  const project = projects.find(p => p.id === selectedProjectId) || projects[0];

  const inp = (isDark) =>
    `w-full px-3.5 py-2.5 rounded-xl text-sm border focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors ${
      isDark ? "bg-slate-800 border-slate-700 text-white placeholder-slate-500" : "bg-slate-50 border-slate-200 text-slate-800"
    }`;

  return (
    <ModalShell
      title={isEdit ? "Edit & Resubmit to HR" : "Register Temporary Worker"}
      subtitle={isEdit ? `Correcting: ${editing.fullName}` : `Site: ${project?.projectName || "Assigned site"}`}
      onClose={onClose}
      isDark={isDark}
      wide
    >
      <form onSubmit={onSubmit} className="space-y-5">
        {isEdit && (
          <div className={`flex items-center gap-2.5 p-3 rounded-xl border text-xs ${isDark ? "bg-orange-500/8 border-orange-500/20 text-orange-400" : "bg-orange-50 border-orange-200 text-orange-700"}`}>
            <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.962-.833-2.732 0L3.07 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
            <span>HR returned this registration for correction. Update the details and resubmit.</span>
          </div>
        )}

        {/* Assigned site — locked */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">Assigned Site</label>
          <div className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-sm ${isDark ? "bg-slate-800/50 border-slate-700 text-slate-400" : "bg-slate-100 border-slate-200 text-slate-500"}`}>
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
            {project?.projectName || "Assigned project"} — auto-assigned
          </div>
        </div>

        {/* Name + Phone */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">Full Name <span className="text-rose-500">*</span></label>
            <input required className={inp(isDark)} placeholder="Worker full name" value={formData.fullName}
              onChange={e => setFormData({ ...formData, fullName: e.target.value })} />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">Phone Number</label>
            <input className={inp(isDark)} placeholder="09xxxxxxxx" value={formData.phone}
              onChange={e => setFormData({ ...formData, phone: e.target.value })} />
          </div>
        </div>

        {/* Trade + Rate */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">Skill / Trade <span className="text-rose-500">*</span></label>
            <select className={inp(isDark)} value={formData.trade}
              onChange={e => setFormData({ ...formData, trade: e.target.value })}>
              {TRADES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">Daily Rate (ETB)</label>
            <input type="number" min="0" className={inp(isDark)} placeholder="400" value={formData.dailyRate}
              onChange={e => setFormData({ ...formData, dailyRate: Number(e.target.value) })} />
          </div>
        </div>

        {/* National ID + Registration Date */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">National ID</label>
            <input className={inp(isDark)} placeholder="ID number (optional)" value={formData.nationalId}
              onChange={e => setFormData({ ...formData, nationalId: e.target.value })} />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">Registration Date</label>
            <input type="date" className={inp(isDark)} value={formData.registrationDate}
              onChange={e => setFormData({ ...formData, registrationDate: e.target.value })} />
          </div>
        </div>

        {/* Emergency contacts */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">Emergency Contact Name</label>
            <input className={inp(isDark)} placeholder="Contact person" value={formData.emergencyContactName}
              onChange={e => setFormData({ ...formData, emergencyContactName: e.target.value })} />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">Emergency Contact Phone</label>
            <input className={inp(isDark)} placeholder="09xxxxxxxx" value={formData.emergencyContactPhone}
              onChange={e => setFormData({ ...formData, emergencyContactPhone: e.target.value })} />
          </div>
        </div>

        {/* Notes */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">Notes</label>
          <textarea rows={2} className={`${inp(isDark)} resize-none`} placeholder="Any additional remarks about this worker…"
            value={formData.notes} onChange={e => setFormData({ ...formData, notes: e.target.value })} />
        </div>

        {/* Footer */}
        <div className={`flex items-center justify-end gap-3 pt-2 border-t ${isDark ? "border-slate-800" : "border-slate-100"}`}>
          <button type="button" onClick={onClose}
            className={`px-4 py-2 rounded-xl text-sm font-semibold border transition-colors ${isDark ? "border-slate-700 text-slate-300 hover:bg-slate-800" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}>
            Cancel
          </button>
          <button type="submit" disabled={submitting}
            className={`flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-semibold text-white transition-colors shadow-sm ${
              isEdit ? "bg-orange-600 hover:bg-orange-500 disabled:bg-orange-800" : "bg-blue-600 hover:bg-blue-500 disabled:bg-blue-800"
            }`}>
            {submitting ? (
              <><div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" /><span>Submitting…</span></>
            ) : isEdit ? (
              <><svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg><span>Resubmit to HR</span></>
            ) : (
              <><svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg><span>Submit to HR</span></>
            )}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

/* ══════════════════════════════ MAIN PAGE ══════════════════════════════ */

const card = (isDark) =>
  `rounded-2xl border ${isDark ? "bg-[#0b172d]/90 border-slate-800" : "bg-white border-slate-200 shadow-sm"}`;

const IconBtn = ({ onClick, title, isDark, children }) => (
  <button onClick={onClick} title={title}
    className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 ${isDark ? "hover:bg-slate-700" : "hover:bg-slate-100"}`}>
    {children}
  </button>
);

export default function SupervisorWorkersPage() {
  const { user } = useAuth();
  const { isDark } = useTheme();
  const [searchParams] = useSearchParams();

  const initialTab = searchParams.get("tab") === "temporary" ? "temporary" : "assigned";
  const [activeSection, setActiveSection] = useState(initialTab);

  const [projects,         setProjects]         = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [workers,          setWorkers]          = useState([]);
  const [loading,          setLoading]          = useState(true);
  const [statusMsg,        setStatusMsg]        = useState({ text: "", type: "" });

  const [searchQuery,  setSearchQuery]  = useState("");
  const [tradeFilter,  setTradeFilter]  = useState("ALL");

  /* modal state */
  const [showRegister,          setShowRegister]          = useState(false);
  const [editingWorker,         setEditingWorker]         = useState(null);
  const [submitting,            setSubmitting]            = useState(false);
  const [formData,              setFormData]              = useState(BLANK_FORM);
  const [detailsWorker,         setDetailsWorker]         = useState(null);
  const [assignmentWorker,      setAssignmentWorker]      = useState(null);
  const [attendanceWorker,      setAttendanceWorker]      = useState(null);
  const [attendanceRecords,     setAttendanceRecords]     = useState([]);
  const [loadingHistory,        setLoadingHistory]        = useState(false);

  /* ── data loading ── */
  useEffect(() => { loadProjects(); }, []);

  useEffect(() => {
    if (searchParams.get("action") === "register" && searchParams.get("tab") === "temporary") {
      setActiveSection("temporary");
      openRegister();
    }
  }, [searchParams]);

  useEffect(() => { if (selectedProjectId) loadWorkers(selectedProjectId); }, [selectedProjectId]);

  const loadProjects = async () => {
    setLoading(true);
    try {
      const res = await supervisorApi.getProjects();
      if (res.success && res.data.length > 0) {
        setProjects(res.data);
        setSelectedProjectId(res.data[0].id);
      } else { setProjects([]); setSelectedProjectId(""); setWorkers([]); setLoading(false); }
    } catch { setStatusMsg({ text: "Failed to load assigned project sites", type: "error" }); setLoading(false); }
  };

  const loadWorkers = async (projectId) => {
    setLoading(true);
    setStatusMsg({ text: "", type: "" });
    try {
      const res = await supervisorApi.getProjectWorkers(projectId);
      if (res.success) {
        const all = (res.data.workers || []).filter(w => w.trade !== "SUPERVISOR" && w.trade !== "SUPERVISER");
        setWorkers(all);
      } else { setStatusMsg({ text: res.error, type: "error" }); }
    } catch { setStatusMsg({ text: "Failed to load site workers", type: "error" }); }
    finally { setLoading(false); }
  };

  /* ── derived lists ── */
  const assignedWorkers = useMemo(() =>
    workers.filter(w => ["ACTIVE", "ON_LEAVE"].includes((w.status || "").toUpperCase())),
    [workers]);

  const tempWorkers = useMemo(() =>
    workers.filter(w =>
      ["PENDING_APPROVAL", "PENDING", "RETURNED", "REJECTED"].includes((w.status || "").toUpperCase())
      || w.employmentType === "DAILY_LABORER"
    ), [workers]);

  const selectedProject = projects.find(p => p.id === selectedProjectId) || projects[0];

  const applyFilter = (list) =>
    list.filter(w => {
      const q = searchQuery.toLowerCase();
      const matchSearch = !q || w.fullName?.toLowerCase().includes(q) || w.employeeCode?.toLowerCase().includes(q) || w.phone?.includes(q);
      const matchTrade  = tradeFilter === "ALL" || w.trade === tradeFilter;
      return matchSearch && matchTrade;
    });

  const filteredAssigned = applyFilter(assignedWorkers);
  const filteredTemp     = applyFilter(tempWorkers);

  /* ── actions ── */
  const openRegister = (worker = null) => {
    setEditingWorker(worker);
    setFormData(worker ? {
      fullName: worker.fullName || "", phone: worker.phone || "",
      trade: worker.trade || "GENERAL_LABORER",
      registrationDate: new Date().toISOString().split("T")[0],
      notes: worker.notes || "", nationalId: worker.nationalId || "",
      emergencyContactName: worker.emergencyContactName || "",
      emergencyContactPhone: worker.emergencyContactPhone || "",
      dailyRate: worker.dailyRate || 400,
    } : BLANK_FORM);
    setShowRegister(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.fullName.trim()) { setStatusMsg({ text: "Worker full name is required", type: "error" }); return; }
    if (!selectedProjectId) { setStatusMsg({ text: "No project selected", type: "error" }); return; }

    const trimName  = formData.fullName.trim().toLowerCase();
    const trimPhone = (formData.phone || "").trim();
    const dup = !editingWorker && workers.some(w =>
      w.fullName.toLowerCase() === trimName || (trimPhone && w.phone?.trim() === trimPhone)
    );
    if (dup && !window.confirm(`A worker named "${formData.fullName}" already exists on this site. Continue anyway?`)) return;

    setSubmitting(true);
    setStatusMsg({ text: "", type: "" });
    try {
      const payload = { ...formData, projectId: selectedProjectId };
      const res = editingWorker
        ? await supervisorApi.updateDailyWorker(editingWorker.id, payload)
        : await supervisorApi.addDailyWorker(selectedProjectId, payload);

      if (res.success) {
        setStatusMsg({
          text: editingWorker
            ? `✓ ${res.data.fullName} corrected and resubmitted to HR.`
            : `✓ ${res.data.fullName} registered. Pending HR authorization.`,
          type: "success",
        });
        setShowRegister(false);
        setEditingWorker(null);
        await loadWorkers(selectedProjectId);
      } else {
        setStatusMsg({ text: res.error || "Submission failed", type: "error" });
      }
    } catch (err) {
      setStatusMsg({ text: err.message || "Submission failed", type: "error" });
    } finally { setSubmitting(false); }
  };

  const openAttendanceHistory = async (worker) => {
    setAttendanceWorker(worker);
    setLoadingHistory(true);
    setAttendanceRecords([]);
    try {
      const res = await supervisorApi.getAttendanceHistory({ projectId: selectedProjectId, search: worker.fullName, limit: 10 });
      if (res.success && res.data.records) setAttendanceRecords(res.data.records);
    } catch { /* silent */ }
    finally { setLoadingHistory(false); }
  };

  /* ── empty state ── */
  const EmptyState = ({ message, action }) => (
    <div className="py-14 text-center">
      <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto mb-3">
        <svg className="w-5 h-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
            d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      </div>
      <p className="text-sm font-semibold text-slate-400">{message}</p>
      {action}
    </div>
  );

  /* ══════════════════════════════ RENDER ══════════════════════════════ */

  if (loading && workers.length === 0) return (
    <div className="flex items-center justify-center min-h-[400px]">
      <div className="flex flex-col items-center gap-3">
        <div className="w-9 h-9 border-[3px] border-blue-500 border-t-transparent rounded-full animate-spin" />
        <span className="text-xs font-semibold uppercase tracking-widest text-slate-400">Loading site workers…</span>
      </div>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto space-y-6">

      {/* ── Page Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className={`text-2xl font-bold tracking-tight ${isDark ? "text-white" : "text-slate-900"}`}>My Site Workers</h1>
          <p className="text-sm text-slate-400 mt-1">
            {selectedProject ? `${selectedProject.projectName} · ${selectedProject.location || "Site"}` : "No project assigned"}
          </p>
        </div>
        {/* Stats chips */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className={`text-xs font-semibold px-3 py-1.5 rounded-full border ${isDark ? "bg-blue-500/10 text-blue-400 border-blue-500/20" : "bg-blue-50 text-blue-600 border-blue-200"}`}>
            {assignedWorkers.length} Assigned
          </span>
          <span className={`text-xs font-semibold px-3 py-1.5 rounded-full border ${isDark ? "bg-amber-500/10 text-amber-400 border-amber-500/20" : "bg-amber-50 text-amber-600 border-amber-200"}`}>
            {tempWorkers.filter(w => ["PENDING_APPROVAL","PENDING"].includes((w.status||"").toUpperCase())).length} Pending HR
          </span>
        </div>
      </div>

      {/* ── Status message ── */}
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

      {/* ── Tab switcher + controls row ── */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        {/* Tabs */}
        <div className={`flex rounded-xl border p-1 w-fit ${isDark ? "bg-slate-900 border-slate-800" : "bg-slate-100 border-slate-200"}`}>
          {[
            { key: "assigned",  label: "Assigned Workers",           count: assignedWorkers.length },
            { key: "temporary", label: "Temporary Registrations",    count: tempWorkers.length },
          ].map(tab => (
            <button key={tab.key} onClick={() => setActiveSection(tab.key)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                activeSection === tab.key
                  ? isDark ? "bg-slate-800 text-white shadow-sm" : "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
              }`}>
              {tab.label}
              <span className={`text-[11px] font-bold px-1.5 py-0.5 rounded-full ${
                activeSection === tab.key
                  ? "bg-blue-500 text-white"
                  : isDark ? "bg-slate-700 text-slate-400" : "bg-slate-200 text-slate-500"
              }`}>{tab.count}</span>
            </button>
          ))}
        </div>

        {/* Search + Trade filter */}
        <div className="flex items-center gap-2 flex-1 sm:justify-end">
          <div className="relative">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              className={`pl-9 pr-3.5 py-2 rounded-xl text-sm border focus:outline-none focus:ring-2 focus:ring-blue-500 w-48 ${isDark ? "bg-slate-800 border-slate-700 text-white placeholder-slate-500" : "bg-white border-slate-200 text-slate-800"}`}
              placeholder="Search workers…"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
          </div>
          <select
            className={`px-3 py-2 rounded-xl text-sm border focus:outline-none focus:ring-2 focus:ring-blue-500 ${isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-800"}`}
            value={tradeFilter}
            onChange={e => setTradeFilter(e.target.value)}
          >
            <option value="ALL">All trades</option>
            {TRADES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>

          {/* Register button — only shows in temporary tab */}
          {activeSection === "temporary" && (
            <button onClick={() => openRegister()}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold shadow-sm transition-colors">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Register Worker
            </button>
          )}
        </div>
      </div>

      {/* ══════════════════ SECTION A: ASSIGNED WORKERS ══════════════════ */}
      {activeSection === "assigned" && (
        <div className={card(isDark)}>
          {/* Table header */}
          <div className={`px-5 py-3.5 border-b text-[11px] font-semibold uppercase tracking-widest text-slate-400 grid grid-cols-12 gap-3 ${isDark ? "border-slate-800" : "border-slate-100"}`}>
            <span className="col-span-4">Worker</span>
            <span className="col-span-2">Trade</span>
            <span className="col-span-2">Type</span>
            <span className="col-span-2">Status</span>
            <span className="col-span-2 text-right">Actions</span>
          </div>

          {filteredAssigned.length > 0 ? (
            <div className={`divide-y ${isDark ? "divide-slate-800" : "divide-slate-100"}`}>
              {filteredAssigned.map(w => (
                <div key={w.id} className={`px-5 py-3.5 grid grid-cols-12 gap-3 items-center transition-colors ${isDark ? "hover:bg-slate-800/30" : "hover:bg-slate-50"}`}>
                  {/* Worker identity */}
                  <div className="col-span-4 flex items-center gap-3 min-w-0">
                    <Avatar name={w.fullName} />
                    <div className="min-w-0">
                      <p className={`text-sm font-semibold truncate ${isDark ? "text-white" : "text-slate-900"}`}>{w.fullName}</p>
                      <p className="text-[11px] text-slate-400 truncate">{w.employeeCode}</p>
                    </div>
                  </div>
                  {/* Trade */}
                  <div className="col-span-2">
                    <p className={`text-xs font-medium ${isDark ? "text-slate-300" : "text-slate-600"}`}>{tradeName(w.trade)}</p>
                  </div>
                  {/* Type */}
                  <div className="col-span-2">
                    <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                      w.workerType === "PERMANENT"
                        ? isDark ? "bg-blue-500/10 text-blue-400 border-blue-500/20" : "bg-blue-50 text-blue-600 border-blue-200"
                        : isDark ? "bg-purple-500/10 text-purple-400 border-purple-500/20" : "bg-purple-50 text-purple-600 border-purple-200"
                    }`}>
                      {w.workerType === "PERMANENT" ? "Permanent" : "Temporary"}
                    </span>
                  </div>
                  {/* Status */}
                  <div className="col-span-2"><StatusBadge status={w.status} /></div>
                  {/* Actions */}
                  <div className="col-span-2 flex items-center justify-end gap-1">
                    <IconBtn onClick={() => setDetailsWorker(w)} title="View Details" isDark={isDark}>
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    </IconBtn>
                    <IconBtn onClick={() => openAttendanceHistory(w)} title="View Attendance History" isDark={isDark}>
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                      </svg>
                    </IconBtn>
                    <IconBtn onClick={() => setAssignmentWorker(w)} title="View Assignment" isDark={isDark}>
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                      </svg>
                    </IconBtn>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState message={searchQuery || tradeFilter !== "ALL" ? "No workers match your filter." : "No authorized workers assigned to this site yet."} />
          )}

          {/* Footer count */}
          {filteredAssigned.length > 0 && (
            <div className={`px-5 py-3 border-t text-xs text-slate-400 ${isDark ? "border-slate-800" : "border-slate-100"}`}>
              Showing {filteredAssigned.length} of {assignedWorkers.length} assigned workers
            </div>
          )}
        </div>
      )}

      {/* ══════════════════ SECTION B: TEMPORARY REGISTRATIONS ══════════════════ */}
      {activeSection === "temporary" && (
        <div className={card(isDark)}>
          {/* Table header */}
          <div className={`px-5 py-3.5 border-b text-[11px] font-semibold uppercase tracking-widest text-slate-400 grid grid-cols-12 gap-3 ${isDark ? "border-slate-800" : "border-slate-100"}`}>
            <span className="col-span-4">Worker</span>
            <span className="col-span-2">Trade</span>
            <span className="col-span-2">Rate</span>
            <span className="col-span-2">HR Status</span>
            <span className="col-span-2 text-right">Actions</span>
          </div>

          {filteredTemp.length > 0 ? (
            <div className={`divide-y ${isDark ? "divide-slate-800" : "divide-slate-100"}`}>
              {filteredTemp.map(w => {
                const isReturned = (w.status || "").toUpperCase() === "RETURNED";
                return (
                  <div key={w.id} className={`px-5 py-3.5 grid grid-cols-12 gap-3 items-center transition-colors ${isDark ? "hover:bg-slate-800/30" : "hover:bg-slate-50"}`}>
                    {/* Identity */}
                    <div className="col-span-4 flex items-center gap-3 min-w-0">
                      <Avatar name={w.fullName} />
                      <div className="min-w-0">
                        <p className={`text-sm font-semibold truncate ${isDark ? "text-white" : "text-slate-900"}`}>{w.fullName}</p>
                        <p className="text-[11px] text-slate-400 truncate">{w.phone || w.employeeCode || "—"}</p>
                      </div>
                    </div>
                    {/* Trade */}
                    <div className="col-span-2">
                      <p className={`text-xs font-medium ${isDark ? "text-slate-300" : "text-slate-600"}`}>{tradeName(w.trade)}</p>
                    </div>
                    {/* Rate */}
                    <div className="col-span-2">
                      <p className={`text-xs ${isDark ? "text-slate-300" : "text-slate-600"}`}>
                        {w.dailyRate ? `${Number(w.dailyRate).toLocaleString()} ETB` : "—"}
                      </p>
                    </div>
                    {/* Status */}
                    <div className="col-span-2"><StatusBadge status={w.status} /></div>
                    {/* Actions */}
                    <div className="col-span-2 flex items-center justify-end gap-1">
                      <IconBtn onClick={() => setDetailsWorker(w)} title="View Details" isDark={isDark}>
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                        </svg>
                      </IconBtn>
                      {isReturned && (
                        <button onClick={() => openRegister(w)}
                          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-orange-500/10 hover:bg-orange-500/20 text-orange-500 border border-orange-500/20 text-[11px] font-semibold transition-colors">
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                          Edit &amp; Resubmit
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState
              message="No temporary worker registrations yet."
              action={
                <button onClick={() => openRegister()}
                  className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  Register First Worker
                </button>
              }
            />
          )}

          {filteredTemp.length > 0 && (
            <div className={`px-5 py-3 border-t text-xs text-slate-400 flex items-center justify-between ${isDark ? "border-slate-800" : "border-slate-100"}`}>
              <span>Showing {filteredTemp.length} registration{filteredTemp.length !== 1 ? "s" : ""}</span>
              <span className="flex items-center gap-3">
                <span>{tempWorkers.filter(w => ["PENDING_APPROVAL","PENDING"].includes((w.status||"").toUpperCase())).length} pending</span>
                <span>·</span>
                <span className="text-emerald-500">{tempWorkers.filter(w => ["ACTIVE"].includes((w.status||"").toUpperCase())).length} approved</span>
                <span>·</span>
                <span className="text-orange-500">{tempWorkers.filter(w => (w.status||"").toUpperCase() === "RETURNED").length} returned</span>
              </span>
            </div>
          )}
        </div>
      )}

      {/* ══════════════════ MODALS ══════════════════ */}
      {showRegister && (
        <RegisterModal
          editing={editingWorker}
          formData={formData}
          setFormData={setFormData}
          projects={projects}
          selectedProjectId={selectedProjectId}
          submitting={submitting}
          onSubmit={handleSubmit}
          onClose={() => { setShowRegister(false); setEditingWorker(null); }}
          isDark={isDark}
        />
      )}
      {detailsWorker && (
        <WorkerDetailModal worker={detailsWorker} isDark={isDark} onClose={() => setDetailsWorker(null)} />
      )}
      {assignmentWorker && (
        <AssignmentModal worker={assignmentWorker} isDark={isDark} onClose={() => setAssignmentWorker(null)} />
      )}
      {attendanceWorker && (
        <AttendanceHistoryModal
          worker={attendanceWorker}
          records={attendanceRecords}
          loading={loadingHistory}
          isDark={isDark}
          onClose={() => { setAttendanceWorker(null); setAttendanceRecords([]); }}
        />
      )}
    </div>
  );
}
