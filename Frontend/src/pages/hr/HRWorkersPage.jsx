import { useState, useEffect, useMemo, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { hrApi } from "../../services/hr/hrApi.js";
import { usersApi } from "../../services/general-manager/usersApi.js";
import RegisterSystemUserModal from "../../components/hr/RegisterSystemUserModal.jsx";
import ApprovedWorkerRequestsTab from "../../components/hr/ApprovedWorkerRequestsTab.jsx";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { useLanguage } from "../../contexts/LanguageContext.jsx";
import {
  Users, UserPlus, Briefcase, Building2, Search, Filter,
  ChevronRight, CheckCircle2, XCircle, AlertCircle, RefreshCw,
  HardHat, Shield, Mail, Phone, Calendar, Edit3, Trash2,
  Eye, UserCheck, Clock, Settings, X, Check, MapPin,
  Layers, KeyRound, Hash, DollarSign,
  CheckSquare, Square, CheckCircle, Circle, LayoutGrid, List,
} from "lucide-react";

/* ══════════════════════════════════════════════
   CONSTANTS & METADATA
══════════════════════════════════════════════ */

const TRADES = [
  { value: "GENERAL_LABORER",          label: "General Laborer" },
  { value: "SITE_LABORER",             label: "Site Laborer" },
  { value: "SITE_HELPER",              label: "Site Helper" },
  { value: "CARPENTER",                label: "Carpenter" },
  { value: "MASON",                    label: "Mason" },
  { value: "STEEL_FIXER",              label: "Steel Fixer" },
  { value: "ELECTRICIAN",              label: "Electrician" },
  { value: "PLUMBER",                  label: "Plumber" },
  { value: "PAINTER",                  label: "Painter" },
  { value: "WELDER",                   label: "Welder" },
  { value: "SCAFFOLDER",               label: "Scaffolder" },
  { value: "PLASTERER",                label: "Plasterer" },
  { value: "TILER",                    label: "Tiler" },
  { value: "GLAZIER",                  label: "Glazier" },
  { value: "ROOFER",                   label: "Roofer" },
  { value: "HVAC_TECHNICIAN",          label: "HVAC Technician" },
  { value: "WATERPROOFER",             label: "Waterproofer" },
  { value: "CONCRETE_FINISHER",        label: "Concrete Finisher" },
  { value: "HEAVY_OPERATOR",           label: "Heavy Equipment Operator" },
  { value: "HEAVY_EQUIPMENT_OPERATOR", label: "Heavy Machinery Operator" },
  { value: "CRANE_OPERATOR",           label: "Crane Operator" },
  { value: "DRIVER",                   label: "Driver" },
  { value: "FOREMAN",                  label: "Foreman" },
  { value: "SURVEYOR",                 label: "Surveyor" },
  { value: "SAFETY_OFFICER",           label: "Safety Officer" },
  { value: "CIVIL_ENGINEER",           label: "Civil Engineer" },
];

const TRADE_LABELS = Object.fromEntries(TRADES.map((t) => [t.value, t.label]));

// 5 Authorized System User Roles that HR can create (strictly NO HR_MANAGER, NO GENERAL_MANAGER)
const HR_CREATABLE_ROLES = [
  {
    role: "PROJECT_MANAGER",
    label: "Project Manager",
    color: "text-teal-500",
    bg: "bg-teal-500/10",
    border: "border-teal-500/30",
    desc: "Oversees assigned project execution, schedules & milestone deliverables",
    multi: false,
    policyText: "Single project assignment (one project per Project Manager)",
  },
  {
    role: "SITE_ENGINEER",
    label: "Site Engineer",
    color: "text-amber-500",
    bg: "bg-amber-500/10",
    border: "border-amber-500/30",
    desc: "Manages daily on-site technical execution, site quality & engineering specs",
    multi: false,
    policyText: "Single project assignment (one project per Site Engineer)",
  },
  {
    role: "SUPERVISOR",
    label: "Supervisor",
    color: "text-teal-500",
    bg: "bg-teal-500/10",
    border: "border-teal-500/30",
    desc: "Supervises on-site workforce, daily attendance logs & shift operations",
    multi: false,
    policyText: "Single project assignment (one project per Site Supervisor)",
  },
  {
    role: "ACCOUNTANT",
    label: "Accountant",
    color: "text-indigo-500",
    bg: "bg-indigo-500/10",
    border: "border-indigo-500/30",
    desc: "Manages project financial ledgers, labor payroll & site disbursements",
    multi: true,
    policyText: "Multi-project assignment (Accountants can manage multiple projects simultaneously)",
  },
  {
    role: "PROCUREMENT_OFFICER",
    label: "Procurement Officer",
    color: "text-rose-500",
    bg: "bg-rose-500/10",
    border: "border-rose-500/30",
    desc: "Procures raw construction materials, manages purchase orders & site suppliers",
    multi: false,
    policyText: "Single project assignment (one active project scope)",
  },
];

const ROLE_META = Object.fromEntries(HR_CREATABLE_ROLES.map((r) => [r.role, r]));
const getRoleMeta = (role) =>
  ROLE_META[role] || {
    label: role,
    color: "text-slate-400",
    bg: "bg-slate-500/10",
    border: "border-slate-500/30",
    multi: false,
    policyText: "Standard assignment policy",
  };

// Employment types that HR manages in Worker Records
const HR_WORKER_CATEGORIES = [
  {
    value: "PERMANENT",
    label: "Permanent Worker (Official Company Employee)",
    desc: "Official full-time company workforce paid on monthly payroll with standard probation.",
  },
  {
    value: "CONTRACT",
    label: "Contract Worker (Piece-Rate / Fixed Task)",
    desc: "Fixed-scope milestone contract with agreed deliverables and specified duration.",
  },
  {
    value: "DAILY_LABORER",
    label: "Daily Laborer (Site Day Worker)",
    desc: "On-site physical worker engaged on daily wage rate.",
  },
];

const BLANK_WORKER_FORM = {
  fullName: "",
  phone: "",
  email: "",
  address: "",
  trade: "GENERAL_LABORER",
  employmentType: "PERMANENT", // "PERMANENT" | "CONTRACT" only
  monthlySalary: 12000,
  probationMonths: "3",
  contractAmount: 25000,
  startDate: new Date().toISOString().split("T")[0],
  endDate: "",
  taskScope: "",
  workShift: "DAY",
  workTeam: "Structure Crew",
  nationalId: "",
  emergencyContactName: "",
  emergencyContactPhone: "",
  notes: "",
  status: "ACTIVE", // Auto-approved, no approval flow needed for HR
};

const BLANK_USER_FORM = {
  fullName: "",
  email: "",
  phone: "",
  role: "PROJECT_MANAGER", // default to first of the 5 roles
  jobPosition: "",
  department: "",
  address: "",
  isActive: true,
  assignedProjectId: "",
  password: "",
  mustChangePassword: true,
};

/* ══════════════════════════════════════════════
   ATOMIC UI COMPONENTS
══════════════════════════════════════════════ */

const Spinner = ({ size = 4 }) => (
  <div className={`w-${size} h-${size} border-2 border-teal-500 border-t-transparent rounded-full animate-spin`} />
);

const WorkerStatusBadge = ({ status }) => {
  const map = {
    ACTIVE:   { label: "Active",    cls: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20", dot: "bg-emerald-500" },
    INACTIVE: { label: "Inactive",  cls: "bg-slate-500/10 text-slate-500 border-slate-500/20", dot: "bg-slate-400" },
    ON_LEAVE: { label: "On Leave",  cls: "bg-teal-500/10 text-teal-600 dark:text-teal-400 border-teal-500/20", dot: "bg-teal-500" },
  };
  const m = map[(status || "").toUpperCase()] || map.ACTIVE;
  return (
    <span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${m.cls}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${m.dot}`} />
      {m.label}
    </span>
  );
};

const CategoryBadge = ({ type }) => {
  const norm = (type || "").toUpperCase();
  if (norm === "PERMANENT" || norm === "FULL_TIME") {
    return (
      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-md border bg-teal-500/10 text-teal-600 dark:text-teal-400 border-teal-500/20">
        Permanent
      </span>
    );
  }
  if (norm === "CONTRACT") {
    return (
      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-md border bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20">
        Contract
      </span>
    );
  }
  if (norm.includes("DAILY")) {
    return (
      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-md border bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20">
        Daily Laborer
      </span>
    );
  }
  if (norm === "INTERN") {
    return (
      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-md border bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/20">
        Intern
      </span>
    );
  }
  return (
    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-md border bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20">
      {type || "Worker"}
    </span>
  );
};

const Field = ({ label, required, children, note }) => (
  <div>
    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
      {label} {required && <span className="text-rose-500">*</span>}
    </label>
    {children}
    {note && <p className="text-[10px] text-slate-400 mt-1">{note}</p>}
  </div>
);

const Input = ({ isDark, ...props }) => (
  <input
    {...props}
    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 transition-all ${
      isDark
        ? "bg-slate-800/80 border-slate-700 text-white placeholder-slate-500"
        : "bg-white border-slate-200 text-slate-900 placeholder-slate-400"
    } ${props.disabled ? "opacity-50 cursor-not-allowed" : ""}`}
  />
);

const Select = ({ isDark, children, ...props }) => (
  <select
    {...props}
    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 transition-all ${
      isDark
        ? "bg-slate-800/80 border-slate-700 text-white"
        : "bg-white border-slate-200 text-slate-900"
    } ${props.disabled ? "opacity-50 cursor-not-allowed" : ""}`}
  >
    {children}
  </select>
);

/* ══════════════════════════════════════════════
   MAIN COMPONENT: HR WORKERS & SYSTEM USERS PAGE
══════════════════════════════════════════════ */

export default function HRWorkersPage() {
  const { isDark } = useTheme();
  const { language } = useLanguage();

  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = ["workers", "system-users", "approved-requests"].includes(searchParams.get("tab"))
    ? searchParams.get("tab")
    : "workers";

  // Active Tab: "workers" (Physical Worker Records) | "system-users" (System Logins) | "approved-requests"
  const [activeTab, setActiveTabState] = useState(initialTab);
  const setActiveTab = useCallback((tab) => {
    setActiveTabState(tab);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("tab", tab);
      return next;
    }, { replace: true });
  }, [setSearchParams]);

  useEffect(() => {
    const urlTab = searchParams.get("tab");
    if (urlTab && ["workers", "system-users", "approved-requests"].includes(urlTab) && urlTab !== activeTab) {
      setActiveTabState(urlTab);
    }
  }, [searchParams, activeTab]);

  // ── Worker Records State ──
  const [workers, setWorkers]         = useState([]);
  const [wTotal, setWTotal]           = useState(0);
  const [wPage, setWPage]             = useState(1);
  const [wSearch, setWSearch]         = useState("");
  const [wType, setWType]             = useState("");
  const [wTrade, setWTrade]           = useState("");
  const [wLoading, setWLoading]       = useState(true);
  const [wError, setWError]           = useState("");

  const [showWorkerModal, setShowWorkerModal] = useState(false);
  const [editingWorker, setEditingWorker]     = useState(null);
  const [viewingWorker, setViewingWorker]     = useState(null);
  const [deletingWorker, setDeletingWorker]   = useState(null);
  const [workerForm, setWorkerForm]           = useState(BLANK_WORKER_FORM);
  const [wFormErr, setWFormErr]               = useState("");
  const [wSubmitting, setWSubmitting]         = useState(false);
  const [wSuccess, setWSuccess]               = useState("");

  // ── System Users State ──
  const [sysUsers, setSysUsers]       = useState([]);
  const [uSearch, setUSearch]         = useState("");
  const [uRoleFilter, setURoleFilter] = useState("");
  const [uLoading, setULoading]       = useState(true);
  const [uError, setUError]           = useState("");
  const [uViewMode, setUViewMode]     = useState("table"); // "table" | "grid"

  const [showUserModal, setShowUserModal]     = useState(false);
  const [showRegisterSystemUserModal, setShowRegisterSystemUserModal] = useState(false);
  const [editingUser, setEditingUser]         = useState(null);
  const [viewingUser, setViewingUser]         = useState(null);
  const [assigningUser, setAssigningUser]     = useState(null);
  const [userForm, setUserForm]               = useState(BLANK_USER_FORM);
  const [uFormErr, setUFormErr]               = useState("");
  const [uSubmitting, setUSubmitting]         = useState(false);
  const [uSuccess, setUSuccess]               = useState("");

  // Project Assignment State
  const [selectedProjectIds, setSelectedProjectIds] = useState([]);
  const [assignSubmitting, setAssignSubmitting]      = useState(false);

  // Projects Master List
  const [projects, setProjects] = useState([]);

  /* ── Initial Load ── */
  useEffect(() => {
    fetchProjects();
    fetchSystemUsers();
  }, []);

  useEffect(() => {
    if (activeTab === "workers") {
      fetchWorkers();
    } else {
      fetchSystemUsers();
    }
  }, [activeTab, wPage, wSearch, wType, wTrade]);

  const fetchProjects = async () => {
    const res = await hrApi.getProjects();
    if (res.success && res.data) {
      setProjects(Array.isArray(res.data) ? res.data : []);
    }
  };

  const fetchWorkers = useCallback(async () => {
    setWLoading(true);
    setWError("");
    try {
      const res = await hrApi.getEmployees({
        page: wPage,
        limit: 50,
        search: wSearch,
        employmentType: wType,
        trade: wTrade,
      });
      if (res.success && res.data) {
        const list = Array.isArray(res.data)
          ? res.data
          : (res.data.employees || res.data.workers || []);
        setWorkers(list);
        setWTotal(res.data.total || list.length);
      } else {
        setWError(res.error || "Failed to load workers");
      }
    } catch {
      setWError("Failed to load workers");
    } finally {
      setWLoading(false);
    }
  }, [wPage, wSearch, wType, wTrade]);

  const fetchSystemUsers = async () => {
    setULoading(true);
    setUError("");
    try {
      const res = await hrApi.getSystemUsers();
      if (res.success && res.data) {
        setSysUsers(Array.isArray(res.data) ? res.data : []);
      } else {
        setUError(res.error || "Failed to load system users");
      }
    } catch {
      setUError("Failed to load system users");
    } finally {
      setULoading(false);
    }
  };

  // Strictly 7 administrative system roles that MUST NEVER appear in Worker Records
  const SYSTEM_USER_ROLES = useMemo(() => [
    "GENERAL_MANAGER",
    "PROJECT_MANAGER",
    "HR_MANAGER",
    "SITE_ENGINEER",
    "ACCOUNTANT",
    "PROCUREMENT_OFFICER",
    "SUPERVISOR",
    "SUPERVISER",
  ], []);

  /* ── Filtered Worker Records: All Physical Construction Workers in the System ── */
  const filteredWorkers = useMemo(() => {
    return workers.filter((w) => {
      const tr = (w.trade || "").toUpperCase();
      // Exclude any staff members whose trade is an administrative system role
      if (SYSTEM_USER_ROLES.includes(tr)) return false;
      return true; // Displays all workforce records across all employment types
    });
  }, [workers, SYSTEM_USER_ROLES]);

  // Strictly 5 authorized operational roles for HR-managed system accounts
  const ALLOWED_SYSTEM_ROLES = useMemo(() => [
    "PROJECT_MANAGER",
    "SITE_ENGINEER",
    "SUPERVISOR",
    "ACCOUNTANT",
    "PROCUREMENT_OFFICER",
  ], []);

  /* ── Filtered System Users (Strict 5 roles, deduplicated, no GM/HR) ── */
  const filteredSysUsers = useMemo(() => {
    const userMap = new Map();
    sysUsers.forEach((u) => {
      if (!u || !u.id) return;
      const rawRole = (u.role || "").toUpperCase();
      const normRole = rawRole === "SUPERVISER" ? "SUPERVISOR" : rawRole;
      if (ALLOWED_SYSTEM_ROLES.includes(normRole)) {
        userMap.set(u.id, { ...u, role: normRole });
      }
    });

    let list = Array.from(userMap.values());
    if (uSearch.trim()) {
      const q = uSearch.toLowerCase();
      list = list.filter(
        (u) =>
          u.fullName?.toLowerCase().includes(q) ||
          u.email?.toLowerCase().includes(q) ||
          u.phone?.includes(q)
      );
    }
    if (uRoleFilter) {
      list = list.filter((u) => u.role === uRoleFilter);
    }
    return list;
  }, [sysUsers, uSearch, uRoleFilter, ALLOWED_SYSTEM_ROLES]);

  /* ── Worker Modal Openers & Submit ── */
  const openAddWorker = async () => {
    let nextCode = "";
    try {
      const codeRes = await hrApi.getNextCode();
      if (codeRes.success && codeRes.data) nextCode = codeRes.data.nextCode || "";
    } catch { /* ignore */ }

    setWorkerForm({
      ...BLANK_WORKER_FORM,
      employeeCode: nextCode,
    });
    setEditingWorker(null);
    setWFormErr("");
    setShowWorkerModal(true);
  };

  const openEditWorker = (worker) => {
    const rawType = (worker.employmentType || "").toUpperCase();
    const isPerm = rawType === "PERMANENT" || rawType === "FULL_TIME";
    const isDaily = rawType.includes("DAILY");
    const normalizedType = isPerm ? "PERMANENT" : isDaily ? "DAILY_LABORER" : "CONTRACT";
    setWorkerForm({
      fullName: worker.fullName || "",
      phone: worker.phone || "",
      email: worker.email || "",
      address: worker.address || "",
      trade: worker.trade || "GENERAL_LABORER",
      employmentType: normalizedType,
      monthlySalary: worker.monthlySalary || 12000,
      probationMonths: worker.probationMonths || "3",
      contractAmount: worker.dailyRate || worker.contractAmount || worker.monthlySalary || 25000,
      startDate: worker.hireDate ? new Date(worker.hireDate).toISOString().split("T")[0] : new Date().toISOString().split("T")[0],
      endDate: worker.endDate ? new Date(worker.endDate).toISOString().split("T")[0] : "",
      taskScope: worker.taskScope || "",
      workShift: worker.workShift || "DAY",
      workTeam: worker.workTeam || "Structure Crew",
      nationalId: worker.nationalId || "",
      emergencyContactName: worker.emergencyContactName || "",
      emergencyContactPhone: worker.emergencyContactPhone || "",
      notes: worker.notes || "",
      status: "ACTIVE",
    });
    setEditingWorker(worker);
    setWFormErr("");
    setShowWorkerModal(true);
  };

  const handleWorkerSubmit = async (e) => {
    e.preventDefault();
    if (!workerForm.fullName.trim()) return setWFormErr("Worker full name is required.");
    if (!workerForm.phone.trim()) return setWFormErr("Phone number is required.");
    if (!workerForm.trade) return setWFormErr("Trade / skill specialization is required.");

    setWSubmitting(true);
    setWFormErr("");
    try {
      const payload = {
        fullName: workerForm.fullName.trim(),
        phone: workerForm.phone.trim(),
        email: workerForm.email.trim() || undefined,
        address: workerForm.address.trim() || undefined,
        trade: workerForm.trade,
        employmentType: workerForm.employmentType, // "PERMANENT" | "CONTRACT" only
        monthlySalary: workerForm.employmentType === "PERMANENT" ? Number(workerForm.monthlySalary) : undefined,
        dailyRate: workerForm.employmentType === "CONTRACT" ? Number(workerForm.contractAmount) : undefined,
        hireDate: workerForm.startDate || new Date().toISOString(),
        nationalId: workerForm.nationalId.trim() || undefined,
        emergencyContactName: workerForm.emergencyContactName.trim() || undefined,
        emergencyContactPhone: workerForm.emergencyContactPhone.trim() || undefined,
        workTeam: workerForm.workTeam.trim() || undefined,
        status: "ACTIVE", // Direct HR registration has immediate active status (no approval queue)
      };

      let res;
      if (editingWorker) {
        res = await hrApi.updateEmployee(editingWorker.id, payload);
      } else {
        res = await hrApi.createEmployee(payload);
      }

      if (res.success) {
        setWSuccess(
          editingWorker
            ? `Worker "${workerForm.fullName}" updated successfully.`
            : `Worker "${workerForm.fullName}" registered directly with Active status.`
        );
        setShowWorkerModal(false);
        fetchWorkers();
        setTimeout(() => setWSuccess(""), 4000);
      } else {
        setWFormErr(res.error || "Failed to save worker record");
      }
    } catch {
      setWFormErr("An error occurred while saving worker record.");
    } finally {
      setWSubmitting(false);
    }
  };

  const handleDeleteWorker = async () => {
    if (!deletingWorker) return;
    setWSubmitting(true);
    try {
      const res = await hrApi.deleteEmployee(deletingWorker.id);
      if (res.success) {
        setWSuccess(`Worker "${deletingWorker.fullName}" removed.`);
        setDeletingWorker(null);
        fetchWorkers();
        setTimeout(() => setWSuccess(""), 4000);
      } else {
        setWFormErr(res.error || "Failed to remove worker");
      }
    } catch {
      setWFormErr("Failed to remove worker record");
    } finally {
      setWSubmitting(false);
    }
  };

  /* ── System User Modal Openers & Submit ── */
  const openAddUser = () => {
    setUserForm(BLANK_USER_FORM);
    setEditingUser(null);
    setUFormErr("");
    setShowUserModal(true);
  };

  const openEditUser = (u) => {
    setUserForm({
      fullName: u.fullName || "",
      email: u.email || "",
      phone: u.phone || "",
      role: u.role || "PROJECT_MANAGER",
      jobPosition: u.jobPosition || "",
      department: u.department || "",
      address: u.address || "",
      isActive: u.isActive !== undefined ? Boolean(u.isActive) : true,
      assignedProjectId: u.assignedProjects?.[0]?.id || "",
      password: "",
      mustChangePassword: u.mustChangePassword !== undefined ? Boolean(u.mustChangePassword) : true,
    });
    setEditingUser(u);
    setUFormErr("");
    setShowUserModal(true);
  };

  const handleUserSubmit = async (e) => {
    e.preventDefault();
    if (!userForm.fullName.trim()) return setUFormErr("Full name is required.");
    if (!userForm.email.trim()) return setUFormErr("Email address is required.");
    if (!editingUser && !userForm.password.trim()) return setUFormErr("Initial password is required.");

    setUSubmitting(true);
    setUFormErr("");
    try {
      const payload = {
        fullName: userForm.fullName.trim(),
        email: userForm.email.trim().toLowerCase(),
        phone: userForm.phone.trim() || undefined,
        role: userForm.role, // strictly one of the 5 allowed roles
        jobPosition: userForm.jobPosition.trim() || undefined,
        department: userForm.department.trim() || undefined,
        address: userForm.address.trim() || undefined,
        isActive: Boolean(userForm.isActive),
        assignedProjectId: userForm.assignedProjectId || undefined,
        mustChangePassword: userForm.mustChangePassword,
        ...(userForm.password.trim() ? { password: userForm.password.trim() } : {}),
      };

      let res;
      if (editingUser) {
        res = await usersApi.updateUser(editingUser.id, payload);
      } else {
        res = await usersApi.createUser(payload);
      }

      if (res.success) {
        if (payload.assignedProjectId && res.data?.id) {
          await hrApi.assignProjectsToSystemUser(res.data.id, [payload.assignedProjectId]).catch(() => {});
        }
        setUSuccess(
          editingUser
            ? `User "${userForm.fullName}" updated successfully.`
            : `System user account "${userForm.fullName}" created.`
        );
        setShowUserModal(false);
        fetchSystemUsers();
        setTimeout(() => setUSuccess(""), 4000);
      } else {
        setUFormErr(res.error || "Failed to save system user");
      }
    } catch {
      setUFormErr("An error occurred while saving user account.");
    } finally {
      setUSubmitting(false);
    }
  };

  /* ── Project Assignment Flow (Enforcing Multi for Accountants, Single for Others) ── */
  const openAssignProjects = (user) => {
    setAssigningUser(user);
    const existingIds = (user.assignedProjects || []).map((p) => p.id);
    setSelectedProjectIds(existingIds);
    setUFormErr("");
  };

  const toggleProjectInSelection = (projId) => {
    const roleMeta = assigningUser ? getRoleMeta(assigningUser.role) : null;
    const isMulti = roleMeta?.multi ?? false;

    if (isMulti) {
      // Accountant: multiple projects toggle
      setSelectedProjectIds((prev) =>
        prev.includes(projId) ? prev.filter((id) => id !== projId) : [...prev, projId]
      );
    } else {
      // Single project: Project Manager, Site Engineer, Supervisor, Procurement Officer
      // Clicking already selected project clears it; clicking another selects only that one
      setSelectedProjectIds((prev) => (prev.includes(projId) ? [] : [projId]));
    }
  };

  const handleSaveAssignments = async () => {
    if (!assigningUser) return;
    setAssignSubmitting(true);
    setUFormErr("");
    try {
      const res = await hrApi.assignProjectsToSystemUser(assigningUser.id, selectedProjectIds);
      if (res.success) {
        setUSuccess(`Project assignments updated for ${assigningUser.fullName}.`);
        const assignedProjObjects = projects.filter((p) => selectedProjectIds.includes(p.id));
        setSysUsers((prev) =>
          prev.map((u) =>
            u.id === assigningUser.id
              ? { ...u, assignedProjects: assignedProjObjects }
              : u
          )
        );
        setAssigningUser(null);
        fetchSystemUsers();
        setTimeout(() => setUSuccess(""), 4000);
      } else {
        setUFormErr(res.error || "Failed to update project assignments");
      }
    } catch {
      setUFormErr("Failed to update project assignments");
    } finally {
      setAssignSubmitting(false);
    }
  };

  // Quick stats across all worker categories
  const permCount = useMemo(
    () => filteredWorkers.filter((w) => ["PERMANENT", "FULL_TIME"].includes((w.employmentType || "").toUpperCase())).length,
    [filteredWorkers]
  );
  const contractCount = useMemo(
    () => filteredWorkers.filter((w) => (w.employmentType || "").toUpperCase() === "CONTRACT").length,
    [filteredWorkers]
  );
  const dailyCount = useMemo(
    () => filteredWorkers.filter((w) => (w.employmentType || "").toUpperCase().includes("DAILY")).length,
    [filteredWorkers]
  );

  return (
    <div className="w-full space-y-5">

      {/* ── Tab Switcher ── */}
      <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
        <div className={`p-1.5 rounded-2xl border flex items-center gap-1.5 ${
          isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-xs"
        }`}>
          <button
            onClick={() => setActiveTab("workers")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === "workers"
                ? "bg-teal-600 text-white shadow-md shadow-teal-600/25"
                : isDark ? "text-slate-400 hover:text-white" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Worker Records</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
              activeTab === "workers" ? "bg-white/20 text-white" : isDark ? "bg-slate-800 text-slate-300" : "bg-slate-100 text-slate-600"
            }`}>
              {filteredWorkers.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab("system-users")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === "system-users"
                ? "bg-[#2daebf] text-white shadow-md shadow-cyan-600/25"
                : isDark ? "text-slate-400 hover:text-white" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Shield className="w-4 h-4" />
            <span>System Users</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
              activeTab === "system-users" ? "bg-white/20 text-white" : isDark ? "bg-slate-800 text-slate-300" : "bg-slate-100 text-slate-600"
            }`}>
              {filteredSysUsers.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab("approved-requests")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === "approved-requests"
                ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/25"
                : isDark ? "text-slate-400 hover:text-white" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Requested Worker</span>
          </button>
        </div>
      </div>

      {/* Success Notifications */}
      {(wSuccess || uSuccess) && (
        <div className="p-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs sm:text-sm font-semibold flex items-center justify-between shadow-sm animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{wSuccess || uSuccess}</span>
          </div>
          <button onClick={() => { setWSuccess(""); setUSuccess(""); }} className="p-1 hover:opacity-75">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          TAB 1: WORKER RECORDS (ALL WORKERS IN SYSTEM)
      ══════════════════════════════════════════════════════════════ */}
      {activeTab === "workers" && (
        <div className="space-y-5">
          {/* Summary Stat Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className={`p-4 rounded-2xl border ${isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Registered</p>
              <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">{filteredWorkers.length}</p>
              <p className="text-[10px] text-slate-500 mt-0.5">All system workforce</p>
            </div>
            <div className={`p-4 rounded-2xl border ${isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
              <p className="text-[11px] font-bold uppercase tracking-wider text-teal-500">Permanent Employees</p>
              <p className="text-2xl font-black text-teal-600 dark:text-teal-400 mt-1">{permCount}</p>
              <p className="text-[10px] text-slate-500 mt-0.5">Monthly salaried staff</p>
            </div>
            <div className={`p-4 rounded-2xl border ${isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
              <p className="text-[11px] font-bold uppercase tracking-wider text-purple-500">Contract Workers</p>
              <p className="text-2xl font-black text-purple-600 dark:text-purple-400 mt-1">{contractCount}</p>
              <p className="text-[10px] text-slate-500 mt-0.5">Piece-rate / Fixed task</p>
            </div>
            <div className={`p-4 rounded-2xl border ${isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-500">Daily Laborers</p>
              <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">{dailyCount}</p>
              <p className="text-[10px] text-amber-600/80 dark:text-amber-400/80 mt-0.5">On-site daily wage labor</p>
            </div>
          </div>

          {/* Controls Bar: Search, Category, Trade, Refresh & Add Button */}
          <div className={`p-4 rounded-2xl border flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 ${
            isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-sm"
          }`}>
            <div className="flex flex-1 flex-col sm:flex-row items-stretch sm:items-center gap-3">
              {/* Search */}
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={wSearch}
                  onChange={(e) => { setWSearch(e.target.value); setWPage(1); }}
                  placeholder="Search by worker name, phone or code..."
                  className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 ${
                    isDark ? "bg-slate-800/80 border-slate-700 text-white placeholder-slate-500" : "bg-slate-50 border-slate-200 text-slate-900"
                  }`}
                />
              </div>

              {/* Category Filter */}
              <select
                value={wType}
                onChange={(e) => { setWType(e.target.value); setWPage(1); }}
                className={`px-3 py-2.5 rounded-xl border text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 ${
                  isDark ? "bg-slate-800/80 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"
                }`}
              >
                <option value="">All Categories ({filteredWorkers.length})</option>
                <option value="PERMANENT">Permanent Only</option>
                <option value="CONTRACT">Contract Only</option>
                <option value="DAILY_LABORER">Daily Laborers</option>
                <option value="INTERN">Interns</option>
              </select>

              {/* Trade Filter */}
              <select
                value={wTrade}
                onChange={(e) => { setWTrade(e.target.value); setWPage(1); }}
                className={`px-3 py-2.5 rounded-xl border text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 ${
                  isDark ? "bg-slate-800/80 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"
                }`}
              >
                <option value="">All Trades</option>
                {TRADES.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={fetchWorkers}
                className={`p-2.5 rounded-xl border transition-all ${
                  isDark ? "bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700" : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                }`}
                title="Refresh worker list"
              >
                <RefreshCw className={`w-4 h-4 ${wLoading ? "animate-spin text-teal-500" : ""}`} />
              </button>

              <button
                onClick={openAddWorker}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#16a34a] hover:bg-[#22c55e] text-white text-xs sm:text-sm font-bold transition-all shadow-md shadow-green-600/25 cursor-pointer hover:scale-[1.02]"
              >
                <UserPlus className="w-4 h-4" />
                <span>Register Worker</span>
              </button>
            </div>
          </div>

          {/* Workers Table */}
          <div className={`rounded-2xl border overflow-hidden ${isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
            {wLoading ? (
              <div className="py-20 flex flex-col items-center justify-center gap-3">
                <Spinner size={8} />
                <p className="text-xs font-semibold text-slate-400">Loading worker records...</p>
              </div>
            ) : wError ? (
              <div className="p-8 text-center text-rose-500 text-sm">
                <AlertCircle className="w-6 h-6 mx-auto mb-2" />
                {wError}
              </div>
            ) : filteredWorkers.length === 0 ? (
              <div className="py-20 text-center text-slate-400">
                <HardHat className="w-10 h-10 mx-auto mb-2 opacity-30" />
                <p className="text-sm font-semibold">No worker records found</p>
                <p className="text-xs text-slate-500 mt-1">Register new workers directly above or adjust filters.</p>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className={`border-b text-[11px] font-bold uppercase tracking-wider ${
                      isDark ? "border-slate-800 bg-slate-900/60 text-slate-400" : "border-slate-100 bg-slate-50/70 text-slate-500"
                    }`}>
                      <th className="py-3 px-4">Worker &amp; Code</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4">Trade / Specialization</th>
                      <th className="py-3 px-4">Contact</th>
                      <th className="py-3 px-4">Compensation</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${isDark ? "divide-slate-800/80" : "divide-slate-100"}`}>
                    {filteredWorkers.map((w) => {
                      const isPerm = (w.employmentType || "").toUpperCase() === "PERMANENT" || (w.employmentType || "").toUpperCase() === "FULL_TIME";
                      const isDaily = (w.employmentType || "").toUpperCase().includes("DAILY");
                      const compValue = isPerm
                        ? (w.monthlySalary ?? w.dailyRate)
                        : (w.dailyRate ?? w.contractAmount ?? w.monthlySalary);
                      const compNum = Number(compValue);
                      return (
                        <tr key={w.id} className={`transition-colors ${isDark ? "hover:bg-slate-800/40" : "hover:bg-slate-50/80"}`}>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-teal-500 to-indigo-600 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-sm">
                                {w.fullName?.charAt(0) || "W"}
                              </div>
                              <div className="min-w-0">
                                <p className="font-bold text-slate-900 dark:text-slate-100 truncate">{w.fullName}</p>
                                <p className="text-[11px] font-mono text-slate-400">{w.employeeCode || "—"}</p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <CategoryBadge type={w.employmentType} />
                          </td>
                          <td className="py-3 px-4 font-semibold text-xs text-slate-700 dark:text-slate-300">
                            {TRADE_LABELS[w.trade] || w.trade || "—"}
                          </td>
                          <td className="py-3 px-4">
                            <div className="text-xs space-y-0.5">
                              <p className="font-medium text-slate-800 dark:text-slate-200">{w.phone || "—"}</p>
                              {w.email && <p className="text-slate-400 text-[11px] truncate max-w-[130px]">{w.email}</p>}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            {!isNaN(compNum) && compNum > 0 ? (
                              <div>
                                <span className={`text-xs font-bold ${
                                  isPerm
                                    ? "text-teal-600 dark:text-teal-400"
                                    : isDaily
                                    ? "text-amber-600 dark:text-amber-400"
                                    : "text-purple-600 dark:text-purple-400"
                                }`}>
                                  {compNum.toLocaleString()} ETB
                                </span>
                                <span className="block text-[10px] text-slate-400">
                                  {isPerm ? "Monthly gross" : isDaily ? "Daily wage rate" : "Contract rate"}
                                </span>
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400 italic">Not set</span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <WorkerStatusBadge status={w.status} />
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => setViewingWorker(w)}
                                className={`p-1.5 rounded-lg border text-xs transition-all ${
                                  isDark ? "bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700" : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                                }`}
                                title="View worker profile"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => openEditWorker(w)}
                                className={`p-1.5 rounded-lg border text-xs transition-all ${
                                  isDark ? "bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700" : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                                }`}
                                title="Edit worker details"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => setDeletingWorker(w)}
                                className="p-1.5 rounded-lg border border-rose-500/20 text-rose-500 hover:bg-rose-500/10 transition-all text-xs"
                                title="Delete worker record"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Pagination Controls */}
              {wTotal > 50 && (
                <div className={`p-3 border-t flex items-center justify-between text-xs ${
                  isDark ? "border-slate-800 bg-slate-900/40 text-slate-400" : "border-slate-100 bg-slate-50 text-slate-600"
                }`}>
                  <span>
                    Showing Page <strong className="text-slate-900 dark:text-white">{wPage}</strong> of{" "}
                    <strong className="text-slate-900 dark:text-white">{Math.ceil(wTotal / 50) || 1}</strong> ({wTotal} total workers)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      disabled={wPage <= 1}
                      onClick={() => setWPage((prev) => Math.max(1, prev - 1))}
                      className="px-3 py-1.5 rounded-lg border text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      Previous
                    </button>
                    <button
                      disabled={wPage >= Math.ceil(wTotal / 50)}
                      onClick={() => setWPage((prev) => prev + 1)}
                      className="px-3 py-1.5 rounded-lg border text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
              </>
            )}
          </div>
        </div>
      )}

      {activeTab === "approved-requests" && (
        <ApprovedWorkerRequestsTab onWorkersAssigned={fetchWorkers} />
      )}

      {/* ══════════════════════════════════════════════════════════════
          TAB 2: SYSTEM USER ACCOUNTS (5 AUTHORIZED ROLES)
      ══════════════════════════════════════════════════════════════ */}
      {activeTab === "system-users" && (
        <div className="space-y-5">
          {/* Role Policy Header Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {HR_CREATABLE_ROLES.map((r) => {
              const count = sysUsers.filter((u) => u.role === r.role).length;
              return (
                <div
                  key={r.role}
                  className={`p-3.5 rounded-2xl border transition-all ${
                    isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-sm"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-[11px] font-bold ${r.color}`}>{r.label}</span>
                    <span className={`text-[10px] font-black px-1.5 py-0.5 rounded-md ${r.bg} ${r.color}`}>
                      {count}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1 leading-tight line-clamp-2">{r.desc}</p>
                  <span className={`text-[9px] font-bold mt-2 inline-block px-1.5 py-0.5 rounded ${
                    r.multi
                      ? "bg-indigo-500/15 text-indigo-400 border border-indigo-500/30"
                      : "bg-slate-500/10 text-slate-400 border border-slate-500/20"
                  }`}>
                    {r.multi ? "Multi-Project Capable" : "Single-Project Only"}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Controls Bar: Search, Role Filter, Refresh & Create User */}
          <div className={`p-4 rounded-2xl border flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 ${
            isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-sm"
          }`}>
            <div className="flex flex-1 flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={uSearch}
                  onChange={(e) => setUSearch(e.target.value)}
                  placeholder="Search system user by name, email or phone..."
                  className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 ${
                    isDark ? "bg-slate-800/80 border-slate-700 text-white placeholder-slate-500" : "bg-slate-50 border-slate-200 text-slate-900"
                  }`}
                />
              </div>

              {/* Role Dropdown Filter (Strictly the 5 allowed roles) */}
              <select
                value={uRoleFilter}
                onChange={(e) => setURoleFilter(e.target.value)}
                className={`px-3 py-2.5 rounded-xl border text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 ${
                  isDark ? "bg-slate-800/80 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"
                }`}
              >
                <option value="">All Authorized Roles</option>
                {HR_CREATABLE_ROLES.map((r) => (
                  <option key={r.role} value={r.role}>{r.label}</option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* View Toggle */}
              <div className={`p-1 rounded-xl border flex items-center gap-1 ${
                isDark ? "bg-slate-800/80 border-slate-700" : "bg-slate-100 border-slate-200"
              }`}>
                <button
                  type="button"
                  onClick={() => setUViewMode("table")}
                  className={`p-1.5 rounded-lg transition-all ${
                    uViewMode === "table"
                      ? "bg-teal-600 text-white shadow-xs"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                  title="Table View"
                >
                  <List className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setUViewMode("grid")}
                  className={`p-1.5 rounded-lg transition-all ${
                    uViewMode === "grid"
                      ? "bg-teal-600 text-white shadow-xs"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                  title="Card Grid View"
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
              </div>

              <button
                onClick={fetchSystemUsers}
                className={`p-2.5 rounded-xl border transition-all ${
                  isDark ? "bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700" : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                }`}
                title="Refresh system users"
              >
                <RefreshCw className={`w-4 h-4 ${uLoading ? "animate-spin text-teal-500" : ""}`} />
              </button>

              <button
                onClick={() => setShowRegisterSystemUserModal(true)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs sm:text-sm font-bold shadow-md shadow-teal-600/25 transition-all hover:scale-[1.02]"
              >
                <UserPlus className="w-4 h-4" />
                <span>Register System User</span>
              </button>
            </div>
          </div>

          {/* System Users List / Table / Grid */}
          {uLoading ? (
            <div className="py-20 flex flex-col items-center justify-center gap-3">
              <Spinner size={8} />
              <p className="text-xs font-semibold text-slate-400">Loading system user accounts...</p>
            </div>
          ) : uError ? (
            <div className="p-8 text-center text-rose-500 text-sm">
              <AlertCircle className="w-6 h-6 mx-auto mb-2" />
              {uError}
            </div>
          ) : filteredSysUsers.length === 0 ? (
            <div className="py-20 text-center text-slate-400">
              <Shield className="w-10 h-10 mx-auto mb-2 opacity-30" />
              <p className="text-sm font-semibold">No system users found</p>
              <p className="text-xs text-slate-500 mt-1">Create new accounts for Project Managers, Site Engineers, Supervisors, Accountants or Procurement Officers.</p>
            </div>
          ) : uViewMode === "table" ? (
            <div className={`rounded-2xl border overflow-hidden ${isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
              <div className="overflow-x-auto w-full">
                <table className="w-full text-left text-sm border-collapse min-w-[700px]">
                  <thead>
                    <tr className={`border-b text-[11px] font-bold uppercase tracking-wider ${
                      isDark ? "border-slate-800 bg-slate-900/60 text-slate-400" : "border-slate-100 bg-slate-50/70 text-slate-500"
                    }`}>
                      <th className="py-3 px-4">Staff Member</th>
                      <th className="py-3 px-4">Role</th>
                      <th className="py-3 px-4">Phone</th>
                      <th className="py-3 px-4">Assigned Projects</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${isDark ? "divide-slate-800/80" : "divide-slate-100"}`}>
                    {filteredSysUsers.map((u) => {
                      const meta = getRoleMeta(u.role);
                      const assigned = u.assignedProjects || [];
                      return (
                        <tr key={u.id} className={`transition-colors ${isDark ? "hover:bg-slate-800/40" : "hover:bg-slate-50/80"}`}>
                          <td className="py-3 px-4 align-middle">
                            <div className="flex items-center gap-3">
                              <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-xs shrink-0 ${meta.bg} ${meta.color} border ${meta.border}`}>
                                {u.fullName?.charAt(0) || "U"}
                              </div>
                              <div className="min-w-0 max-w-[200px]">
                                <p className="font-bold text-slate-900 dark:text-slate-100 truncate">{u.fullName}</p>
                                <p className="text-xs text-slate-400 truncate">{u.email}</p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 align-middle">
                            <div className="flex items-center gap-1.5 whitespace-nowrap">
                              <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border shrink-0 ${meta.bg} ${meta.color} ${meta.border}`}>
                                {meta.label}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-4 align-middle text-xs font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                            {u.phone || "—"}
                          </td>
                          <td className="py-3 px-4 align-middle">
                            <div className="flex items-center gap-1.5 whitespace-nowrap">
                              {assigned.length > 0 ? (
                                <span
                                  key={assigned[0].id}
                                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border inline-flex items-center gap-1 max-w-[190px] truncate ${
                                    isDark ? "bg-slate-800 border-slate-700 text-slate-300" : "bg-slate-50 border-slate-200 text-slate-700"
                                  }`}
                                  title={assigned.map((p) => `${p.projectName}${p.projectCode ? ` (${p.projectCode})` : ""}`).join(", ")}
                                >
                                  <Building2 className="w-3 h-3 text-teal-500 shrink-0" />
                                  <span className="truncate">{assigned[0].projectName}</span>
                                </span>
                              ) : (
                                <span className="text-xs text-slate-400 italic whitespace-nowrap">Unassigned</span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-4 align-middle">
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border bg-emerald-500/10 text-emerald-500 border-emerald-500/20 whitespace-nowrap">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              {u.status || "Active"}
                            </span>
                          </td>
                          <td className="py-3 px-4 align-middle text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => openAssignProjects(u)}
                                className="flex items-center gap-1 py-1.5 px-2.5 rounded-lg text-xs font-bold bg-teal-600/10 hover:bg-teal-600/20 text-teal-600 dark:text-teal-400 border border-teal-500/20 transition-all"
                                title="Assign projects"
                              >
                                <Layers className="w-3.5 h-3.5" />
                                <span>Assign</span>
                              </button>
                              <button
                                onClick={() => openEditUser(u)}
                                className={`p-1.5 rounded-lg border text-xs transition-all ${
                                  isDark ? "bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700" : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                                }`}
                                title="Edit user"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => setViewingUser(u)}
                                className={`p-1.5 rounded-lg border text-xs transition-all ${
                                  isDark ? "bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700" : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                                }`}
                                title="View details"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredSysUsers.map((u) => {
                const meta = getRoleMeta(u.role);
                const assigned = u.assignedProjects || [];
                return (
                  <div
                    key={u.id}
                    className={`p-5 rounded-2xl border flex flex-col justify-between transition-all hover:shadow-lg ${
                      isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-sm"
                    }`}
                  >
                    <div className="space-y-4">
                      {/* Top Row: Avatar, Name, Role Badge & Account Status */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={`w-11 h-11 rounded-xl flex items-center justify-center font-black text-sm shrink-0 ${meta.bg} ${meta.color} border ${meta.border}`}>
                            {u.fullName?.charAt(0) || "U"}
                          </div>
                          <div className="min-w-0">
                            <h3 className="font-bold text-sm text-slate-900 dark:text-white truncate">
                              {u.fullName}
                            </h3>
                            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${meta.bg} ${meta.color} ${meta.border}`}>
                                {meta.label}
                              </span>
                              {u.employeeCode && (
                                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-500/10 text-slate-400 border border-slate-500/20">
                                  {u.employeeCode}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${
                          u.isActive !== false
                            ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                            : "bg-rose-500/10 text-rose-500 border-rose-500/20"
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${u.isActive !== false ? "bg-emerald-500" : "bg-rose-500"}`} />
                          {u.isActive !== false ? "Active" : "Inactive"}
                        </span>
                      </div>

                      {/* Contact & Account Details */}
                      <div className="space-y-1.5 text-xs text-slate-500 dark:text-slate-400">
                        <div className="flex items-center gap-2">
                          <Mail className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                          <span className="truncate">{u.email}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Phone className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                          <span>{u.phone || "No phone"}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Briefcase className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                          <span className="truncate">
                            {u.jobPosition || meta.label}
                            {u.department ? ` · ${u.department}` : ""}
                          </span>
                        </div>
                        {u.address && (
                          <div className="flex items-center gap-2">
                            <MapPin className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                            <span className="truncate">{u.address}</span>
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            Joined {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : "—"}
                          </span>
                          <span className={`inline-flex items-center gap-1 font-semibold ${u.mustChangePassword ? "text-amber-500" : "text-emerald-500"}`}>
                            <KeyRound className="w-3 h-3" />
                            {u.mustChangePassword ? "Pwd Reset Pending" : "Credentials Set"}
                          </span>
                        </div>
                      </div>

                      {/* Assigned Projects Section */}
                      <div className={`p-3 rounded-xl border ${isDark ? "bg-slate-900/40 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Assigned Projects ({assigned.length})
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {meta.multi ? "Multiple Allowed" : "Single Max"}
                          </span>
                        </div>

                        {assigned.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {assigned.map((p) => (
                              <span
                                key={p.id}
                                className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border flex items-center gap-1.5 ${
                                  isDark ? "bg-slate-800 border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"
                                }`}
                              >
                                <Building2 className="w-3 h-3 text-teal-500" />
                                <span className="truncate max-w-[130px]">{p.projectName}</span>
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">No construction project assigned yet</span>
                        )}
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex items-center gap-2 pt-4 mt-4 border-t border-slate-100 dark:border-slate-800">
                      <button
                        onClick={() => openAssignProjects(u)}
                        className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold bg-teal-600/10 hover:bg-teal-600/20 text-teal-600 dark:text-teal-400 border border-teal-500/20 transition-all"
                      >
                        <Layers className="w-3.5 h-3.5" />
                        <span>Assign Projects</span>
                      </button>

                      <button
                        onClick={() => openEditUser(u)}
                        className={`p-2 rounded-xl border text-xs transition-all ${
                          isDark ? "bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700" : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                        }`}
                        title="Edit user credentials"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>

                      <button
                        onClick={() => setViewingUser(u)}
                        className={`p-2 rounded-xl border text-xs transition-all ${
                          isDark ? "bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700" : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                        }`}
                        title="View user details"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          MODAL: ADD / EDIT WORKER (PERMANENT & CONTRACT ONLY)
      ══════════════════════════════════════════════════════════════ */}
      {showWorkerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className={`w-full max-w-3xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[92vh] ${
            isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200"
          }`}>
            {/* Header */}
            <div className={`p-5 border-b flex items-start justify-between ${
              isDark ? "border-slate-800 bg-slate-900/60" : "border-slate-100 bg-slate-50"
            }`}>
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  {editingWorker ? "Edit Worker Record" : "Register Worker Record"}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Permanent and Contract workers are activated instantly (no approval flow required)
                </p>
              </div>
              <button
                onClick={() => { setShowWorkerModal(false); setWFormErr(""); }}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form Body */}
            <form onSubmit={handleWorkerSubmit} className="p-5 space-y-5 overflow-y-auto flex-1">
              {wFormErr && (
                <div className="p-3.5 rounded-xl border border-rose-300 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{wFormErr}</span>
                </div>
              )}

              {/* Instant Active Banner */}
              <div className="p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  <strong>Instant Active Authorization:</strong> Workers registered by HR Manager have automatic Active status on site.
                </span>
              </div>

              {/* 1. Worker Category & Engagement Model (Permanent vs Contract) */}
              <div className={`p-4 rounded-xl border ${isDark ? "bg-slate-800/40 border-slate-700" : "bg-teal-50/50 border-teal-100"}`}>
                <label className="block text-xs font-bold uppercase tracking-wider text-teal-600 dark:text-cyan-400 mb-1.5">
                  1. Worker Category &amp; Engagement Model <span className="text-rose-500">*</span>
                </label>
                <Select
                  isDark={isDark}
                  value={workerForm.employmentType}
                  onChange={(e) => setWorkerForm({ ...workerForm, employmentType: e.target.value })}
                >
                  {HR_WORKER_CATEGORIES.map((cat) => (
                    <option key={cat.value} value={cat.value}>{cat.label}</option>
                  ))}
                </Select>
                <p className="text-[11px] text-slate-400 mt-1.5">
                  {workerForm.employmentType === "PERMANENT"
                    ? "Official full-time company employee paid on regular monthly payroll with probation terms."
                    : workerForm.employmentType === "DAILY_LABORER"
                    ? "On-site physical worker engaged on daily attendance wage rate."
                    : "Fixed-task contractor engaged for specific project deliverables with milestone amount."}
                </p>
              </div>

              {/* 2. Full Name & Primary Phone */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Full Name" required>
                  <Input
                    isDark={isDark}
                    type="text"
                    required
                    value={workerForm.fullName}
                    onChange={(e) => setWorkerForm({ ...workerForm, fullName: e.target.value })}
                    placeholder="e.g. Alazar Tadesse"
                  />
                </Field>
                <Field label="Primary Phone" required>
                  <Input
                    isDark={isDark}
                    type="tel"
                    required
                    value={workerForm.phone}
                    onChange={(e) => setWorkerForm({ ...workerForm, phone: e.target.value })}
                    placeholder="e.g. +251 9..."
                  />
                </Field>
              </div>

              {/* 3. Trade / Skill Specialization */}
              <Field label="Trade / Skill Specialization" required>
                <Select
                  isDark={isDark}
                  value={workerForm.trade}
                  onChange={(e) => setWorkerForm({ ...workerForm, trade: e.target.value })}
                >
                  {TRADES.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </Select>
              </Field>

              {/* 4. Compensation Details (Conditional on Category) */}
              {workerForm.employmentType === "PERMANENT" ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <Field label="Monthly Salary (ETB)" required>
                    <Input
                      isDark={isDark}
                      type="number"
                      min="0"
                      step="100"
                      required
                      value={workerForm.monthlySalary}
                      onChange={(e) => setWorkerForm({ ...workerForm, monthlySalary: e.target.value })}
                      placeholder="e.g. 15000"
                    />
                  </Field>
                  <Field label="Probation Period">
                    <Select
                      isDark={isDark}
                      value={workerForm.probationMonths}
                      onChange={(e) => setWorkerForm({ ...workerForm, probationMonths: e.target.value })}
                    >
                      <option value="0">None / Confirmed</option>
                      <option value="1">1 Month</option>
                      <option value="3">3 Months (Standard)</option>
                      <option value="6">6 Months</option>
                    </Select>
                  </Field>
                  <Field label="Hire / Start Date">
                    <Input
                      isDark={isDark}
                      type="date"
                      value={workerForm.startDate}
                      onChange={(e) => setWorkerForm({ ...workerForm, startDate: e.target.value })}
                    />
                  </Field>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <Field label={workerForm.employmentType === "DAILY_LABORER" ? "Daily Wage Rate (ETB)" : "Contract Amount (ETB)"} required>
                      <Input
                        isDark={isDark}
                        type="number"
                        min="0"
                        step="100"
                        required
                        value={workerForm.contractAmount}
                        onChange={(e) => setWorkerForm({ ...workerForm, contractAmount: e.target.value })}
                        placeholder="e.g. 35000"
                      />
                    </Field>
                    <Field label="Contract Start Date">
                      <Input
                        isDark={isDark}
                        type="date"
                        value={workerForm.startDate}
                        onChange={(e) => setWorkerForm({ ...workerForm, startDate: e.target.value })}
                      />
                    </Field>
                    <Field label="Target End Date">
                      <Input
                        isDark={isDark}
                        type="date"
                        value={workerForm.endDate}
                        onChange={(e) => setWorkerForm({ ...workerForm, endDate: e.target.value })}
                      />
                    </Field>
                  </div>
                  <Field label="Contract Deliverables / Task Scope">
                    <Input
                      isDark={isDark}
                      type="text"
                      value={workerForm.taskScope}
                      onChange={(e) => setWorkerForm({ ...workerForm, taskScope: e.target.value })}
                      placeholder="e.g. Concrete slab casting & beam shuttering on 4th floor"
                    />
                  </Field>
                </div>
              )}

              {/* 5. Operational Placement & Shift */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Work Team / Crew">
                  <Input
                    isDark={isDark}
                    type="text"
                    value={workerForm.workTeam}
                    onChange={(e) => setWorkerForm({ ...workerForm, workTeam: e.target.value })}
                    placeholder="e.g. Structure Crew"
                  />
                </Field>

                <Field label="Work Shift">
                  <Select
                    isDark={isDark}
                    value={workerForm.workShift}
                    onChange={(e) => setWorkerForm({ ...workerForm, workShift: e.target.value })}
                  >
                    <option value="DAY">Day Shift (07:00 – 16:00)</option>
                    <option value="NIGHT">Night Shift (19:00 – 04:00)</option>
                    <option value="SPLIT">Split Shift</option>
                  </Select>
                </Field>
              </div>

              {/* 6. Identity & Emergency Contacts */}
              <div className={`p-4 rounded-xl border space-y-4 ${
                isDark ? "bg-slate-800/30 border-slate-700/60" : "bg-slate-50 border-slate-200"
              }`}>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Identity &amp; Emergency Contacts
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <Field label="National ID / Kebele">
                    <Input
                      isDark={isDark}
                      type="text"
                      value={workerForm.nationalId}
                      onChange={(e) => setWorkerForm({ ...workerForm, nationalId: e.target.value })}
                      placeholder="e.g. ET-AA-09-..."
                    />
                  </Field>
                  <Field label="Emergency Contact Name">
                    <Input
                      isDark={isDark}
                      type="text"
                      value={workerForm.emergencyContactName}
                      onChange={(e) => setWorkerForm({ ...workerForm, emergencyContactName: e.target.value })}
                      placeholder="e.g. Aster Kebede"
                    />
                  </Field>
                  <Field label="Emergency Contact Phone">
                    <Input
                      isDark={isDark}
                      type="tel"
                      value={workerForm.emergencyContactPhone}
                      onChange={(e) => setWorkerForm({ ...workerForm, emergencyContactPhone: e.target.value })}
                      placeholder="+251 9..."
                    />
                  </Field>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label="Residence / Address">
                    <Input
                      isDark={isDark}
                      type="text"
                      value={workerForm.address}
                      onChange={(e) => setWorkerForm({ ...workerForm, address: e.target.value })}
                      placeholder="e.g. Yeka Subcity, Woreda 04"
                    />
                  </Field>
                  <Field label="Email Address (Optional)">
                    <Input
                      isDark={isDark}
                      type="email"
                      value={workerForm.email}
                      onChange={(e) => setWorkerForm({ ...workerForm, email: e.target.value })}
                      placeholder="worker@example.com"
                    />
                  </Field>
                </div>
              </div>

              {/* Remarks */}
              <Field label="HR Notes &amp; Remarks">
                <Input
                  isDark={isDark}
                  type="text"
                  value={workerForm.notes}
                  onChange={(e) => setWorkerForm({ ...workerForm, notes: e.target.value })}
                  placeholder="Optional internal remarks..."
                />
              </Field>

              {/* Footer */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => { setShowWorkerModal(false); setWFormErr(""); }}
                  className={`px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold border transition-all ${
                    isDark ? "border-slate-700 text-slate-300 hover:bg-slate-800" : "border-slate-200 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={wSubmitting}
                  className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs sm:text-sm font-bold flex items-center gap-2 disabled:opacity-60 transition-all shadow-md shadow-teal-600/25"
                >
                  {wSubmitting && <Spinner size={4} />}
                  <span>{editingWorker ? "Save Changes" : "Register Worker"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          MODAL: ADD / EDIT SYSTEM USER (5 ROLES DROPDOWN ONLY)
      ══════════════════════════════════════════════════════════════ */}
      {showUserModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className={`w-full max-w-2xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[92vh] ${
            isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200"
          }`}>
            {/* Header */}
            <div className={`p-5 border-b flex items-start justify-between ${
              isDark ? "border-slate-800 bg-slate-900/60" : "border-slate-100 bg-slate-50"
            }`}>
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  {editingUser ? "Edit System User" : "Create System User Account"}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Authorize login credentials for Site Engineers, Supervisors, Project Managers, Accountants or Procurement Officers
                </p>
              </div>
              <button
                onClick={() => { setShowUserModal(false); setUFormErr(""); }}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleUserSubmit} className="p-5 space-y-4 overflow-y-auto flex-1">
              {uFormErr && (
                <div className="p-3.5 rounded-xl border border-rose-300 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{uFormErr}</span>
                </div>
              )}

              {/* 5-Role Dropdown Selector */}
              <div>
                <Field label="System Staff Role" required note="Only these 5 authorized operational roles can be created by HR">
                  <Select
                    isDark={isDark}
                    value={userForm.role}
                    onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}
                  >
                    {HR_CREATABLE_ROLES.map((r) => (
                      <option key={r.role} value={r.role}>
                        {r.label} — {r.multi ? "Multi-Project Allowed" : "Single Project"}
                      </option>
                    ))}
                  </Select>
                </Field>

                {/* Role Information Banner */}
                {(() => {
                  const meta = getRoleMeta(userForm.role);
                  return (
                    <div className={`mt-2.5 p-3 rounded-xl border flex items-center justify-between text-xs ${meta.bg} ${meta.border}`}>
                      <div className="flex items-center gap-2 min-w-0">
                        <Shield className={`w-4 h-4 shrink-0 ${meta.color}`} />
                        <div className="min-w-0">
                          <span className={`font-bold ${meta.color}`}>{meta.label}: </span>
                          <span className="text-slate-400">{meta.desc}</span>
                        </div>
                      </div>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                        meta.multi
                          ? "bg-indigo-500/20 text-indigo-400 border border-indigo-500/30"
                          : "bg-slate-500/20 text-slate-400 border border-slate-500/30"
                      }`}>
                        {meta.multi ? "Multi-Project" : "Single Project"}
                      </span>
                    </div>
                  );
                })()}
              </div>

              {/* Full Name & Email */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Full Name" required>
                  <Input
                    isDark={isDark}
                    type="text"
                    required
                    value={userForm.fullName}
                    onChange={(e) => setUserForm({ ...userForm, fullName: e.target.value })}
                    placeholder="e.g. Dawit Haile"
                  />
                </Field>
                <Field label="Email Address (Login Username)" required>
                  <Input
                    isDark={isDark}
                    type="email"
                    required
                    value={userForm.email}
                    onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                    placeholder="user@buildmanage.com"
                  />
                </Field>
              </div>

              {/* Phone & Initial Project */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Phone Number">
                  <Input
                    isDark={isDark}
                    type="tel"
                    value={userForm.phone}
                    onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })}
                    placeholder="+251 9..."
                  />
                </Field>
                <Field label="Initial Construction Project">
                  <Select
                    isDark={isDark}
                    value={userForm.assignedProjectId}
                    onChange={(e) => setUserForm({ ...userForm, assignedProjectId: e.target.value })}
                  >
                    <option value="">No initial project (assign later)</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.projectName} {p.projectCode ? `(${p.projectCode})` : ""}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>

              {/* Job Position & Department */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Job Position / Title">
                  <Input
                    isDark={isDark}
                    type="text"
                    value={userForm.jobPosition}
                    onChange={(e) => setUserForm({ ...userForm, jobPosition: e.target.value })}
                    placeholder="e.g. Senior Site Engineer"
                  />
                </Field>
                <Field label="Department">
                  <Input
                    isDark={isDark}
                    type="text"
                    value={userForm.department}
                    onChange={(e) => setUserForm({ ...userForm, department: e.target.value })}
                    placeholder="e.g. Field Operations"
                  />
                </Field>
              </div>

              {/* Address & Account Status */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Address / Office Location">
                  <Input
                    isDark={isDark}
                    type="text"
                    value={userForm.address}
                    onChange={(e) => setUserForm({ ...userForm, address: e.target.value })}
                    placeholder="e.g. Addis Ababa, Bole"
                  />
                </Field>
                <Field label="Account Status">
                  <Select
                    isDark={isDark}
                    value={userForm.isActive ? "true" : "false"}
                    onChange={(e) => setUserForm({ ...userForm, isActive: e.target.value === "true" })}
                  >
                    <option value="true">Active (Login Enabled)</option>
                    <option value="false">Inactive (Login Disabled)</option>
                  </Select>
                </Field>
              </div>

              {/* Password */}
              <Field
                label={editingUser ? "Change Password (leave empty to keep current)" : "Initial Password"}
                required={!editingUser}
              >
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    value={userForm.password}
                    onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                    placeholder={editingUser ? "••••••••" : "Minimum 6 characters"}
                    required={!editingUser}
                    className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 ${
                      isDark ? "bg-slate-800/80 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
                    }`}
                  />
                </div>
              </Field>

              {/* Force Password Change Toggle */}
              <label className="flex items-center gap-2.5 cursor-pointer text-xs text-slate-500 dark:text-slate-400">
                <input
                  type="checkbox"
                  checked={userForm.mustChangePassword}
                  onChange={(e) => setUserForm({ ...userForm, mustChangePassword: e.target.checked })}
                  className="rounded text-teal-600 focus:ring-teal-500"
                />
                <span>User must change password on first login</span>
              </label>

              {/* Footer */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => { setShowUserModal(false); setUFormErr(""); }}
                  className={`px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold border transition-all ${
                    isDark ? "border-slate-700 text-slate-300 hover:bg-slate-800" : "border-slate-200 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uSubmitting}
                  className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs sm:text-sm font-bold flex items-center gap-2 disabled:opacity-60 transition-all shadow-md shadow-teal-600/25"
                >
                  {uSubmitting && <Spinner size={4} />}
                  <span>{editingUser ? "Save Changes" : "Create User Account"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          MODAL: ASSIGN PROJECTS (ROLE-BASED MULTI/SINGLE ENFORCEMENT)
      ══════════════════════════════════════════════════════════════ */}
      {assigningUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className={`w-full max-w-2xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[92vh] ${
            isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200"
          }`}>
            {/* Header */}
            <div className={`p-5 border-b flex items-start justify-between ${
              isDark ? "border-slate-800 bg-slate-900/60" : "border-slate-100 bg-slate-50"
            }`}>
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  Assign Construction Projects
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {assigningUser.fullName} · {getRoleMeta(assigningUser.role)?.label}
                </p>
              </div>
              <button
                onClick={() => setAssigningUser(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Policy Banner */}
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40">
              {(() => {
                const meta = getRoleMeta(assigningUser.role);
                return (
                  <div className={`p-3 rounded-xl border flex items-start gap-2.5 text-xs ${meta.bg} ${meta.border}`}>
                    <Shield className={`w-4 h-4 shrink-0 mt-0.5 ${meta.color}`} />
                    <div>
                      <p className={`font-bold ${meta.color}`}>
                        {meta.multi ? "Multi-Project Capable (Accountant)" : `Single-Project Mode (${meta.label})`}
                      </p>
                      <p className="text-slate-400 mt-0.5 leading-relaxed">
                        {meta.multi
                          ? "Check one or more projects to assign this accountant. They will manage financial ledgers for all selected projects."
                          : `Selecting a project assigns this ${meta.label} exclusively to that site (maximum 1 project). Clicking an assigned project deselects it.`}
                      </p>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Projects List */}
            <div className="p-5 space-y-2.5 overflow-y-auto flex-1">
              {projects.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-sm">
                  <Building2 className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  <p>No active construction projects available</p>
                </div>
              ) : (
                projects.map((p) => {
                  const isSelected = selectedProjectIds.includes(p.id);
                  const isMulti = getRoleMeta(assigningUser.role)?.multi;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => toggleProjectInSelection(p.id)}
                      className={`w-full p-3.5 rounded-xl border text-left flex items-center justify-between gap-3 transition-all ${
                        isSelected
                          ? "bg-teal-500/10 border-teal-500/40 shadow-sm"
                          : isDark
                          ? "bg-slate-800/40 border-slate-700/60 hover:border-slate-600"
                          : "bg-white border-slate-200 hover:border-slate-300"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className={`text-sm font-bold truncate ${
                          isSelected ? "text-teal-600 dark:text-teal-400" : "text-slate-900 dark:text-slate-100"
                        }`}>
                          {p.projectName}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5 text-xs text-slate-400">
                          {p.projectCode && <span className="font-mono">{p.projectCode}</span>}
                          {p.location && (
                            <span className="flex items-center gap-1">
                              <MapPin className="w-3 h-3" />
                              {p.location}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Checkbox for Multi, Radio for Single */}
                      <div className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border transition-all ${
                        isSelected
                          ? "bg-teal-600 border-teal-600 text-white"
                          : isDark ? "border-slate-600 bg-slate-800" : "border-slate-300 bg-white"
                      }`}>
                        {isSelected && (isMulti ? <CheckSquare className="w-4 h-4" /> : <Check className="w-4 h-4 stroke-[3]" />)}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Footer */}
            <div className={`p-4 border-t flex items-center justify-between ${
              isDark ? "border-slate-800 bg-slate-900/40" : "border-slate-100 bg-slate-50"
            }`}>
              <span className="text-xs font-semibold text-slate-400">
                {selectedProjectIds.length} project(s) selected
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAssigningUser(null)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all ${
                    isDark ? "border-slate-700 text-slate-300 hover:bg-slate-800" : "border-slate-200 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveAssignments}
                  disabled={assignSubmitting}
                  className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold flex items-center gap-2 disabled:opacity-60 transition-all shadow-md shadow-teal-600/25"
                >
                  {assignSubmitting && <Spinner size={4} />}
                  <span>Save Assignments</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          MODAL: VIEW WORKER DETAILS
      ══════════════════════════════════════════════════════════════ */}
      {viewingWorker && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className={`w-full max-w-lg rounded-2xl border shadow-2xl overflow-hidden p-6 space-y-5 ${
            isDark ? "bg-[#0b172d] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"
          }`}>
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-teal-600 text-white font-black text-lg flex items-center justify-center">
                  {viewingWorker.fullName?.charAt(0) || "W"}
                </div>
                <div>
                  <h3 className="text-base font-black">{viewingWorker.fullName}</h3>
                  <p className="text-xs text-slate-400">{TRADE_LABELS[viewingWorker.trade] || viewingWorker.trade} · {viewingWorker.employeeCode || "—"}</p>
                </div>
              </div>
              <button onClick={() => setViewingWorker(null)} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className={`p-3 rounded-xl border ${isDark ? "bg-slate-800/40 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Category</span>
                <span className="font-bold">{viewingWorker.employmentType}</span>
              </div>
              <div className={`p-3 rounded-xl border ${isDark ? "bg-slate-800/40 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Status</span>
                <span className="font-bold text-emerald-500">{viewingWorker.status}</span>
              </div>
              <div className={`p-3 rounded-xl border ${isDark ? "bg-slate-800/40 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Phone</span>
                <span className="font-bold">{viewingWorker.phone || "—"}</span>
              </div>
              <div className={`p-3 rounded-xl border ${isDark ? "bg-slate-800/40 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Project</span>
                <span className="font-bold">{viewingWorker.assignedProject?.projectName || "Unassigned"}</span>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                onClick={() => setViewingWorker(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-teal-600 text-white"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          MODAL: VIEW USER DETAILS
      ══════════════════════════════════════════════════════════════ */}
      {viewingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className={`w-full max-w-lg rounded-2xl border shadow-2xl overflow-hidden p-6 space-y-5 ${
            isDark ? "bg-[#0b172d] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"
          }`}>
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-black text-lg ${getRoleMeta(viewingUser.role).bg} ${getRoleMeta(viewingUser.role).color}`}>
                  {viewingUser.fullName?.charAt(0) || "U"}
                </div>
                <div>
                  <h3 className="text-base font-black">{viewingUser.fullName}</h3>
                  <p className="text-xs text-slate-400">{getRoleMeta(viewingUser.role).label} · {viewingUser.email}</p>
                </div>
              </div>
              <button onClick={() => setViewingUser(null)} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className={`p-3 rounded-xl border ${isDark ? "bg-slate-800/40 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Phone</span>
                <span className="font-bold">{viewingUser.phone || "—"}</span>
              </div>
              <div className={`p-3 rounded-xl border ${isDark ? "bg-slate-800/40 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Account Status</span>
                <span className={`font-bold ${viewingUser.isActive !== false ? "text-emerald-500" : "text-rose-500"}`}>
                  {viewingUser.isActive !== false ? "ACTIVE" : "INACTIVE"}
                </span>
              </div>
              <div className={`p-3 rounded-xl border ${isDark ? "bg-slate-800/40 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Job Position</span>
                <span className="font-bold">{viewingUser.jobPosition || getRoleMeta(viewingUser.role).label}</span>
              </div>
              <div className={`p-3 rounded-xl border ${isDark ? "bg-slate-800/40 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Department</span>
                <span className="font-bold">{viewingUser.department || "—"}</span>
              </div>
              <div className={`p-3 rounded-xl border ${isDark ? "bg-slate-800/40 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Address</span>
                <span className="font-bold">{viewingUser.address || "—"}</span>
              </div>
              <div className={`p-3 rounded-xl border ${isDark ? "bg-slate-800/40 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Employee Code / Joined</span>
                <span className="font-bold">
                  {viewingUser.employeeCode || "—"} · {viewingUser.createdAt ? new Date(viewingUser.createdAt).toLocaleDateString() : "—"}
                </span>
              </div>
            </div>

            <div className={`p-3 rounded-xl border text-xs ${isDark ? "bg-slate-800/40 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
              <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Assigned Projects</span>
              {viewingUser.assignedProjects?.length > 0 ? (
                <div className="flex flex-wrap gap-1 mt-1">
                  {viewingUser.assignedProjects.map((p) => (
                    <span key={p.id} className="px-2 py-0.5 rounded bg-teal-500/10 text-teal-400 text-xs font-semibold">
                      {p.projectName}
                    </span>
                  ))}
                </div>
              ) : (
                <span className="text-slate-400 italic">No assigned projects</span>
              )}
            </div>

            <div className="flex justify-end">
              <button
                onClick={() => setViewingUser(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-teal-600 text-white"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          MODAL: DELETE WORKER CONFIRMATION
      ══════════════════════════════════════════════════════════════ */}
      {deletingWorker && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className={`w-full max-w-md rounded-2xl border shadow-2xl p-6 space-y-4 ${
            isDark ? "bg-[#0b172d] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"
          }`}>
            <div className="flex items-center gap-3 text-rose-500">
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20">
                <Trash2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-black">Remove Worker Record</h3>
                <p className="text-xs text-slate-400">This action cannot be undone</p>
              </div>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-300 leading-relaxed">
              Are you sure you want to remove <strong>{deletingWorker.fullName}</strong> ({deletingWorker.employeeCode || "Worker"}) from the company worker records?
            </p>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setDeletingWorker(null)}
                className={`px-4 py-2 rounded-xl text-xs font-bold border ${
                  isDark ? "border-slate-700 text-slate-300 hover:bg-slate-800" : "border-slate-200 text-slate-700 hover:bg-slate-50"
                }`}
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteWorker}
                disabled={wSubmitting}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-2"
              >
                {wSubmitting && <Spinner size={3} />}
                <span>Delete Worker</span>
              </button>
            </div>
          </div>
        </div>
      )}
      <RegisterSystemUserModal
        open={showRegisterSystemUserModal}
        onClose={() => setShowRegisterSystemUserModal(false)}
        projects={projects}
        isDark={isDark}
        onRegistered={(created) => {
          setUSuccess(
            `System user "${created?.fullName || ""}" registered (${created?.employeeCode || ""}). Activation invitation generated.`
          );
          fetchSystemUsers();
          fetchWorkers();
          setTimeout(() => setUSuccess(""), 5000);
        }}
      />
    </div>
  );
}
