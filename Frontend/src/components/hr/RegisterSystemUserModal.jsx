import { useState, useEffect } from "react";
import {
  X, AlertCircle, CheckCircle2, Shield, Eye, EyeOff, Building2,
  UserPlus, CheckSquare, Square, RefreshCw,
} from "lucide-react";
import { hrApi } from "../../services/hr/hrApi.js";

const SYSTEM_ROLES = [
  {
    value: "PROJECT_MANAGER",
    label: "Project Manager",
    department: "Project Management",
    jobTitle: "Project Manager",
    multi: false,
    policy: "Single active project assignment per Project Manager.",
  },
  {
    value: "SITE_ENGINEER",
    label: "Site Engineer",
    department: "Engineering",
    jobTitle: "Site Engineer",
    multi: false,
    policy: "Assigned to a primary construction site.",
  },
  {
    value: "SUPERVISOR",
    label: "Supervisor",
    department: "Construction Operations",
    jobTitle: "Site Supervisor",
    multi: false,
    policy: "Single active Supervisor per construction site.",
  },
  {
    value: "ACCOUNTANT",
    label: "Accountant",
    department: "Finance and Accounting",
    jobTitle: "Project Accountant",
    multi: false,
    policy: "One active Accountant per construction project.",
  },
  {
    value: "PROCUREMENT_OFFICER",
    label: "Procurement Officer",
    department: "Procurement",
    jobTitle: "Procurement Officer",
    multi: false,
    policy: "Assigned according to procurement policy.",
  },
];

const DEPARTMENTS = [
  "Project Management",
  "Engineering",
  "Human Resources",
  "Construction Operations",
  "Finance and Accounting",
  "Procurement",
];

export default function RegisterSystemUserModal({
  open,
  onClose,
  projects = [],
  isDark = false,
  onRegistered,
}) {
  const todayStr = new Date().toISOString().split("T")[0];

  const [form, setForm] = useState({
    role: "PROJECT_MANAGER",
    fullName: "",
    employeeCode: "",
    department: "Project Management",
    jobTitle: "Project Manager",
    employmentType: "PERMANENT",
    hireDate: todayStr,
    phone: "",
    email: "",
    nationalId: "",
    address: "",
    emergencyContactName: "",
    emergencyContactPhone: "",
    password: "",
    accountStatus: "ACTIVE",
    projectIds: [],
    profilePhotoUrl: "",
    hrNotes: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [jobTitleEdited, setJobTitleEdited] = useState(false);
  const [loadingCode, setLoadingCode] = useState(false);
  const [roleProjects, setRoleProjects] = useState(projects);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const roleMeta = SYSTEM_ROLES.find((r) => r.value === form.role) || SYSTEM_ROLES[0];

  const loadNextCode = async () => {
    setLoadingCode(true);
    try {
      const res = await hrApi.getNextSystemUserCode();
      if (res.success && res.data?.employeeCode) {
        setForm((prev) => ({ ...prev, employeeCode: res.data.employeeCode }));
      }
    } finally {
      setLoadingCode(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    setError("");
    setShowPassword(false);
    setJobTitleEdited(false);
    setForm({
      role: "PROJECT_MANAGER",
      fullName: "",
      employeeCode: "",
      department: "Project Management",
      jobTitle: "Project Manager",
      employmentType: "PERMANENT",
      hireDate: new Date().toISOString().split("T")[0],
      phone: "",
      email: "",
      nationalId: "",
      address: "",
      emergencyContactName: "",
      emergencyContactPhone: "",
      password: "",
      accountStatus: "ACTIVE",
      projectIds: [],
      profilePhotoUrl: "",
      hrNotes: "",
    });
    loadNextCode();
  }, [open]);

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    setLoadingProjects(true);
    hrApi.getAvailableProjects(form.role).then((res) => {
      if (cancelled) return;
      if (res.success && Array.isArray(res.data?.projects)) {
        setRoleProjects(res.data.projects);
      } else {
        setRoleProjects([]);
      }
      setLoadingProjects(false);
    });

    return () => {
      cancelled = true;
    };
  }, [open, form.role]);

  if (!open) return null;

  const handleRoleChange = (nextRole) => {
    const meta = SYSTEM_ROLES.find((r) => r.value === nextRole) || SYSTEM_ROLES[0];
    setForm((prev) => ({
      ...prev,
      role: nextRole,
      department: meta.department,
      jobTitle: jobTitleEdited ? prev.jobTitle : meta.jobTitle,
      projectIds: [],
    }));
  };

  const handleFullNameChange = (value) => {
    setForm((prev) => ({ ...prev, fullName: value }));
  };

  const toggleProject = (projectId) => {
    setForm((prev) => {
      if (roleMeta.multi) {
        const exists = prev.projectIds.includes(projectId);
        return {
          ...prev,
          projectIds: exists
            ? prev.projectIds.filter((id) => id !== projectId)
            : [...prev.projectIds, projectId],
        };
      }
      return {
        ...prev,
        projectIds: projectId ? [projectId] : [],
      };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!form.role) return setError("System Role is required.");
    if (!form.fullName.trim()) {
      return setError("Full Name is required.");
    }
    if (!form.employeeCode.trim()) return setError("Employee ID is required.");
    if (!form.department) return setError("Department is required.");
    if (!form.jobTitle.trim()) return setError("Job Title is required.");
    const normalizedPhone = form.phone.replace(/[\s-]+/g, "").trim();
    if (!/^(\+251|0)[79]\d{8}$/.test(normalizedPhone)) {
      return setError("Primary Phone must be a valid Ethiopian number (e.g. +251931059567 or 0931059567).");
    }
    if (!form.email.trim() || !/^[^\s@]+@gmail\.com$/i.test(form.email.trim())) {
      return setError("Email Address must be a valid @gmail.com address.");
    }
    const normalizedNationalId = form.nationalId.trim();
    if (normalizedNationalId && !/^\d{14}$/.test(normalizedNationalId)) {
      return setError("National ID must be exactly 14 digits.");
    }
    const normalizedEmergencyPhone = form.emergencyContactPhone.replace(/[\s-]+/g, "").trim();
    if (normalizedEmergencyPhone && !/^(\+251|0)[79]\d{8}$/.test(normalizedEmergencyPhone)) {
      return setError(
        "Emergency Contact Phone must be a valid Ethiopian number (e.g. +251931059567 or 0931059567)."
      );
    }
    if (!form.password || form.password.length < 6) {
      return setError("Password is required and must be at least 6 characters.");
    }

    setSubmitting(true);
    try {
      const res = await hrApi.registerSystemUser({
        role: form.role,
        fullName: form.fullName.trim(),
        employeeCode: form.employeeCode.trim().toUpperCase(),
        department: form.department,
        jobTitle: form.jobTitle.trim(),
        employmentType: form.employmentType,
        hireDate: form.hireDate,
        phone: normalizedPhone,
        email: form.email.trim().toLowerCase(),
        nationalId: normalizedNationalId || undefined,
        address: form.address.trim() || undefined,
        emergencyContactName: form.emergencyContactName.trim() || undefined,
        emergencyContactPhone: normalizedEmergencyPhone || undefined,
        username: form.email.trim().toLowerCase(),
        password: form.password,
        accountStatus: form.accountStatus,
        projectIds: form.projectIds,
        profilePhotoUrl: form.profilePhotoUrl || undefined,
        hrNotes: form.hrNotes.trim() || undefined,
      });

      if (res.success) {
        onRegistered?.(res.data);
        onClose();
      } else {
        setError(res.error || "Failed to register system user.");
      }
    } catch (err) {
      setError(err?.message || "An error occurred while registering system user.");
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls = `w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 ${
    isDark
      ? "bg-slate-800/80 border-slate-700 text-white placeholder-slate-500"
      : "bg-white border-slate-200 text-slate-900 placeholder-slate-400"
  }`;

  const labelCls = "block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5";
  const sectionCls = `p-4 rounded-xl border space-y-4 ${
    isDark ? "bg-slate-800/40 border-slate-700" : "bg-slate-50/70 border-slate-200"
  }`;
  const sectionTitleCls =
    "text-xs font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400 flex items-center gap-2";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div
        className={`w-full max-w-3xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[92vh] ${
          isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200"
        }`}
      >
        {/* Header */}
        <div
          className={`p-5 border-b flex items-start justify-between ${
            isDark ? "border-slate-800 bg-slate-900/60" : "border-slate-100 bg-slate-50"
          }`}
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-500/15 border border-teal-500/30 flex items-center justify-center text-teal-500 shrink-0">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                Register System User
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Create an employee profile, system login account, role permissions, and project assignment
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-5 overflow-y-auto flex-1">
          {error && (
            <div className="p-3.5 rounded-xl border border-rose-300 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* 1. System Role & Employment Information */}
          <div className={sectionCls}>
            <div className={sectionTitleCls}>
              <Shield className="w-3.5 h-3.5" />
              <span>1. System Role &amp; Employment Information *</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>
                  System Role <span className="text-rose-500">*</span>
                </label>
                <select
                  value={form.role}
                  onChange={(e) => handleRoleChange(e.target.value)}
                  className={inputCls}
                  required
                >
                  {SYSTEM_ROLES.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={labelCls}>
                  Employee ID <span className="text-rose-500">*</span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    required
                    value={form.employeeCode}
                    onChange={(e) => setForm({ ...form, employeeCode: e.target.value.toUpperCase() })}
                    placeholder="EMP-0001"
                    className={`${inputCls} font-mono`}
                  />
                  <button
                    type="button"
                    onClick={loadNextCode}
                    disabled={loadingCode}
                    title="Regenerate unique Employee ID"
                    className={`p-2.5 rounded-xl border transition-colors shrink-0 ${
                      isDark
                        ? "border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <RefreshCw className={`w-4 h-4 ${loadingCode ? "animate-spin" : ""}`} />
                  </button>
                </div>
              </div>
            </div>

            <div>
              <label className={labelCls}>
                Full Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => handleFullNameChange(e.target.value)}
                placeholder="Enter your full name"
                className={inputCls}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>
                  Department <span className="text-rose-500">*</span>
                </label>
                <select
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                  className={inputCls}
                  required
                >
                  {DEPARTMENTS.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>
                  Job Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={form.jobTitle}
                  onChange={(e) => {
                    setJobTitleEdited(true);
                    setForm({ ...form, jobTitle: e.target.value });
                  }}
                  placeholder="Auto-suggested from role"
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>
                  Employment Type <span className="text-rose-500">*</span>
                </label>
                <select
                  value={form.employmentType}
                  onChange={(e) => setForm({ ...form, employmentType: e.target.value })}
                  className={inputCls}
                  required
                >
                  <option value="PERMANENT">Permanent</option>
                  <option value="CONTRACT">Contract</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Hire / Start Date</label>
                <input
                  type="date"
                  value={form.hireDate}
                  onChange={(e) => setForm({ ...form, hireDate: e.target.value })}
                  className={inputCls}
                />
              </div>
            </div>
          </div>

          {/* 2. Contact Information */}
          <div className={sectionCls}>
            <div className={sectionTitleCls}>
              <span>2. Contact Information</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>
                  Primary Phone <span className="text-rose-500">*</span>
                </label>
                <input
                  type="tel"
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+251 911 000 000"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>
                  Email Address <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="user@gmail.com"
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Emergency Contact Name</label>
                <input
                  type="text"
                  value={form.emergencyContactName}
                  onChange={(e) => setForm({ ...form, emergencyContactName: e.target.value })}
                  placeholder="Full name of emergency contact"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Emergency Contact Phone</label>
                <input
                  type="tel"
                  value={form.emergencyContactPhone}
                  onChange={(e) => setForm({ ...form, emergencyContactPhone: e.target.value })}
                  placeholder="+251931059567 or 0931059567"
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>National ID / Kebele (14 digits)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={14}
                  value={form.nationalId}
                  onChange={(e) =>
                    setForm({ ...form, nationalId: e.target.value.replace(/\D/g, "").slice(0, 14) })
                  }
                  placeholder="14-digit National ID (Optional)"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Residence / Address</label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="e.g. Addis Ababa, Bole"
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>
                  Password <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="Min. 6 characters"
                    className={`${inputCls} pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label className={labelCls}>Account Status</label>
                <select
                  value={form.accountStatus}
                  onChange={(e) => setForm({ ...form, accountStatus: e.target.value })}
                  className={inputCls}
                >
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                  <option value="SUSPENDED">Suspended</option>
                </select>
              </div>
            </div>
          </div>

          {/* 3. Project Assignment */}
          <div className={sectionCls}>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className={sectionTitleCls}>
                <Building2 className="w-3.5 h-3.5" />
                <span>3. Project Assignment</span>
              </div>
              <span className="text-[11px] text-slate-400">{roleMeta.policy}</span>
            </div>

            {loadingProjects ? (
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs text-slate-400 flex items-center gap-2">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Loading unassigned projects for {roleMeta.label}...</span>
              </div>
            ) : (
              <div className="space-y-1.5">
                <select
                  value={form.projectIds[0] || ""}
                  onChange={(e) => toggleProject(e.target.value)}
                  disabled={roleProjects.length === 0}
                  className={`${inputCls} ${roleProjects.length === 0 ? "opacity-60 cursor-not-allowed" : ""}`}
                >
                  <option value="">Unassigned (Assign later)</option>
                  {roleProjects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.projectName}
                      {p.projectCode ? ` (${p.projectCode})` : ""}
                      {p.location ? ` — ${p.location}` : ""}
                    </option>
                  ))}
                </select>
                {roleProjects.length === 0 && (
                  <p className="text-[11px] text-amber-500">
                    All active projects already have an assigned {roleMeta.label}. User will be created as Unassigned (Assign later).
                  </p>
                )}
              </div>
            )}
          </div>

          {/* 4. Additional Information */}
          <div className={sectionCls}>
            <div className={sectionTitleCls}>
              <span>4. Additional Information</span>
            </div>

            <div>
              <label className={labelCls}>HR Notes &amp; Remarks</label>
              <textarea
                rows={2}
                value={form.hrNotes}
                onChange={(e) => setForm({ ...form, hrNotes: e.target.value })}
                placeholder="Internal HR onboarding notes..."
                className={inputCls}
              />
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className={`px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold border transition-all ${
                isDark
                  ? "border-slate-700 text-slate-300 hover:bg-slate-800"
                  : "border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs sm:text-sm font-bold flex items-center gap-2 disabled:opacity-60 transition-all shadow-md shadow-teal-600/25"
            >
              {submitting && (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              )}
              <span>{submitting ? "Registering..." : "Register System User"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
