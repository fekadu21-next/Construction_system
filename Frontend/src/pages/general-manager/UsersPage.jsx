import { useState, useEffect, useMemo } from "react";
import { usersApi } from "../../services/general-manager/usersApi.js";
import { projectsApi } from "../../services/general-manager/projectsApi.js";
import { USER_ROLES, ROLE_LABELS } from "../../constants/roles.js";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { useLanguage } from "../../contexts/LanguageContext.jsx";
import { useTheme } from "../../contexts/ThemeContext.jsx";

const ROLE_CONFIGS = {
  GENERAL_MANAGER: {
    label: "General Manager",
    description: "Oversees the entire organization, users, and projects with full executive permissions.",
    badgeClass: "bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300 border-purple-200 dark:border-purple-800",
    dotClass: "bg-purple-500",
  },
  PROJECT_MANAGER: {
    label: "Project Manager",
    description: "Leads assigned construction projects, milestone delivery, activity scheduling, and site deliverables.",
    badgeClass: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300 border-blue-200 dark:border-blue-800",
    dotClass: "bg-blue-500",
  },
  SITE_ENGINEER: {
    label: "Site Engineer",
    description: "Executes on-site engineering operations, daily activity logs, material consumption, and task progress.",
    badgeClass: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border-amber-200 dark:border-amber-800",
    dotClass: "bg-amber-500",
  },
  HR_MANAGER: {
    label: "HR Manager",
    description: "Handles workforce onboarding, labor allocations, and personnel records.",
    badgeClass: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800",
    dotClass: "bg-emerald-500",
  },
  PROCUREMENT_OFFICER: {
    label: "Procurement Officer",
    description: "Manages vendors, purchase orders, materials acquisition, and deliveries.",
    badgeClass: "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300 border-rose-200 dark:border-rose-800",
    dotClass: "bg-rose-500",
  },
  ACCOUNTANT: {
    label: "Accountant",
    description: "Tracks project financial ledgers, disbursements, invoicing, and budget compliance.",
    badgeClass: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800",
    dotClass: "bg-indigo-500",
  },
  SUPERVISOR: {
    label: "Supervisor",
    description: "Supervises site workforce and daily construction activities.",
    badgeClass: "bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300 border-teal-200 dark:border-teal-800",
    dotClass: "bg-teal-500",
  },
  SUPERVISER: {
    label: "Supervisor",
    description: "Supervises site workforce and daily construction activities.",
    badgeClass: "bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300 border-teal-200 dark:border-teal-800",
    dotClass: "bg-teal-500",
  },
};

export default function UsersPage() {
  const { user: currentAuthUser } = useAuth();
  const { t } = useLanguage();
  const { isDark } = useTheme();

  // State
  const [users, setUsers] = useState([]);
  const [summary, setSummary] = useState({
    totalUsers: 0,
    activeUsers: 0,
    inactiveUsers: 0,
    rolesCount: 7,
  });
  const [roles, setRoles] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [notification, setNotification] = useState(null);

  // Search & Filter state
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [activeTab, setActiveTab] = useState("ALL"); // "ALL", "PROJECT_MANAGER", "SITE_ENGINEER", "OTHER"
  const [sortBy, setSortBy] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState("desc");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const limit = 10;

  // Modals state
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [showStatusConfirmModal, setShowStatusConfirmModal] = useState(false);
  const [showDeleteConfirmModal, setShowDeleteConfirmModal] = useState(false);

  // Selected user
  const [selectedUser, setSelectedUser] = useState(null);
  const [viewUserData, setViewUserData] = useState(null);
  const [viewUserLoading, setViewUserLoading] = useState(false);

  // Form states
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    employeeId: "",
    jobPosition: "",
    department: "",
    phone: "",
    address: "",
    roleId: "",
    password: "",
    isActive: true,
    mustChangePassword: true,
    assignedProjectId: "",
  });

  // Fetch initial data
  useEffect(() => {
    fetchSummary();
    fetchRoles();
    fetchProjects();
  }, []);

  // Sync tab with role filter
  useEffect(() => {
    if (activeTab === "ALL") {
      setRoleFilter("");
    } else if (activeTab === "PROJECT_MANAGER") {
      setRoleFilter("PROJECT_MANAGER");
    } else if (activeTab === "SITE_ENGINEER") {
      setRoleFilter("SITE_ENGINEER");
    }
  }, [activeTab]);

  // Fetch users when query params change
  useEffect(() => {
    fetchUsers();
  }, [page, search, roleFilter, statusFilter, sortBy, sortOrder]);

  const showToast = (message, type = "success") => {
    setNotification({ message, type });
    setTimeout(() => {
      setNotification((curr) => (curr?.message === message ? null : curr));
    }, 5000);
  };

  const fetchSummary = async () => {
    setSummaryLoading(true);
    try {
      const res = await usersApi.getUserSummary();
      if (res.success && res.data) {
        setSummary(res.data);
      }
    } catch (e) {
      console.error("Failed to load user summary", e);
    } finally {
      setSummaryLoading(false);
    }
  };

  const fetchRoles = async () => {
    try {
      const res = await usersApi.getRoles();
      if (res.success && res.data) {
        setRoles(res.data);
      }
    } catch (e) {
      console.error("Failed to load roles", e);
    }
  };

  const fetchProjects = async () => {
    try {
      const res = await projectsApi.getProjects({ limit: 100 });
      if (res.success && res.data) {
        setProjects(res.data.projects || []);
      }
    } catch (e) {
      console.warn("Failed to load projects", e);
    }
  };
/*
    }
    }
  };

  */
  const fetchUsers = async () => {
    setLoading(true);
    try {
      const params = {
        page,
        limit,
        search,
        role: roleFilter,
        isActive: statusFilter,
        sortBy,
        sortOrder,
      };
      const res = await usersApi.getUsers(params);
      if (res.success && res.data) {
        setUsers(res.data.users);
        setTotal(res.data.total);
      } else {
        showToast(res.error || "Failed to fetch users", "error");
      }
    } catch (err) {
      showToast("Error connecting to server", "error");
    } finally {
      setLoading(false);
    }
  };

  // Helper to generate unique temporary password
  const handleGeneratePassword = () => {
    const chars = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
    const special = "!@#$%&*";
    let pwd = "";
    for (let i = 0; i < 7; i++) {
      pwd += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    pwd += special.charAt(Math.floor(Math.random() * special.length));
    pwd += Math.floor(100 + Math.random() * 900);
    setFormData((prev) => ({ ...prev, password: pwd }));
    setShowPassword(true);
  };

  // Helper to generate next employee ID
  const generateEmployeeIdSuggestion = (roleName) => {
    const prefix = roleName === "PROJECT_MANAGER" ? "EMP-PM" : roleName === "SITE_ENGINEER" ? "EMP-SE" : "EMP";
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `${prefix}-${rand}`;
  };

  // Open Add User Modal with role preset
  const handleOpenAddModal = (presetRole = "PROJECT_MANAGER") => {
    setFormError("");
    const targetRoleId = roles.find((r) => r.name === presetRole)?.id || presetRole;
    const defaultPosition =
      presetRole === "PROJECT_MANAGER"
        ? "Project Manager"
        : presetRole === "SITE_ENGINEER"
        ? "Site Engineer"
        : "";
    const defaultDept =
      presetRole === "PROJECT_MANAGER"
        ? "Project Management"
        : presetRole === "SITE_ENGINEER"
        ? "Engineering & Operations"
        : "";

    setFormData({
      fullName: "",
      email: "",
      employeeId: generateEmployeeIdSuggestion(presetRole),
      jobPosition: defaultPosition,
      department: defaultDept,
      phone: "",
      address: "",
      roleId: targetRoleId,
      password: "",
      isActive: true,
      mustChangePassword: true, // Default true: employee must update their temporary password on first login
      assignedProjectId: projects[0]?.id || "",
    });
    handleGeneratePassword();
    setShowAddModal(true);
  };

  // Open View User Details
  const handleOpenViewModal = async (user) => {
    setSelectedUser(user);
    setShowViewModal(true);
    setViewUserLoading(true);
    try {
      const res = await usersApi.getUserById(user.id);
      if (res.success && res.data) {
        setViewUserData(res.data);
      } else {
        setViewUserData(user);
      }
    } catch (e) {
      setViewUserData(user);
    } finally {
      setViewUserLoading(false);
    }
  };

  // Open Edit User Modal
  const handleOpenEditModal = (user) => {
    setSelectedUser(user);
    setFormError("");
    setFormData({
      fullName: user.fullName || "",
      email: user.email || "",
      employeeId: user.employeeId || "",
      jobPosition: user.jobPosition || "",
      department: user.department || "",
      phone: user.phone || "",
      address: user.address || "",
      roleId: user.role?.id || user.role?.name || "",
      password: "",
      isActive: user.isActive,
      mustChangePassword: false,
    assignedProjectId: "",
    });
    setShowPassword(false);
    setShowEditModal(true);
  };

  // Open Status Toggle Confirmation
  const handleOpenStatusModal = (user) => {
    setSelectedUser(user);
    setShowStatusConfirmModal(true);
  };

  // Open Delete Confirmation
  const handleOpenDeleteModal = (user) => {
    setSelectedUser(user);
    setShowDeleteConfirmModal(true);
  };

  // Submit Create User
  const handleSubmitCreate = async (e) => {
    e.preventDefault();
    setFormError("");
    setSubmitting(true);

    try {
      const payload = {
        fullName: formData.fullName.trim(),
        email: formData.email.trim().toLowerCase(),
        employeeId: formData.employeeId ? formData.employeeId.trim() : undefined,
        jobPosition: formData.jobPosition ? formData.jobPosition.trim() : undefined,
        department: formData.department ? formData.department.trim() : undefined,
        phone: formData.phone ? formData.phone.trim() : undefined,
        address: formData.address ? formData.address.trim() : undefined,
        roleId: formData.roleId,
        password: formData.password || undefined,
        isActive: formData.isActive,
        mustChangePassword: formData.mustChangePassword,
      };

      const res = await usersApi.createUser(payload);
      if (res.success) {
        showToast(`Employee account registered successfully for ${res.data.fullName} (${res.data.employeeId || "Staff"})`);
        setShowAddModal(false);
        fetchUsers();
        fetchSummary();
      } else {
        setFormError(res.error || "Failed to create employee account");
      }
    } catch (err) {
      setFormError("An unexpected error occurred while creating user.");
    } finally {
      setSubmitting(false);
    }
  };

  // Submit Edit User
  const handleSubmitEdit = async (e) => {
    e.preventDefault();
    if (!selectedUser) return;
    setFormError("");
    setSubmitting(true);

    try {
      const payload = {
        fullName: formData.fullName.trim(),
        email: formData.email.trim().toLowerCase(),
        employeeId: formData.employeeId ? formData.employeeId.trim() : undefined,
        jobPosition: formData.jobPosition ? formData.jobPosition.trim() : undefined,
        department: formData.department ? formData.department.trim() : undefined,
        phone: formData.phone ? formData.phone.trim() : undefined,
        address: formData.address ? formData.address.trim() : undefined,
        roleId: formData.roleId,
        isActive: formData.isActive,
      };
      if (formData.password && formData.password.trim()) {
        payload.password = formData.password.trim();
        if (formData.mustChangePassword) {
          payload.mustChangePassword = true;
        }
      }

      const res = await usersApi.updateUser(selectedUser.id, payload);
      if (res.success) {
        showToast(`Employee details updated for ${res.data.fullName}`);
        setShowEditModal(false);
        fetchUsers();
        fetchSummary();
      } else {
        setFormError(res.error || "Failed to update employee account");
      }
    } catch (err) {
      setFormError("An unexpected error occurred while updating employee.");
    } finally {
      setSubmitting(false);
    }
  };

  // Submit Status Change (Activate / Deactivate)
  const handleConfirmStatusToggle = async () => {
    if (!selectedUser) return;
    setSubmitting(true);
    try {
      const newStatus = !selectedUser.isActive;
      const res = await usersApi.updateUserStatus(selectedUser.id, newStatus);
      if (res.success) {
        const actionVerb = newStatus ? "activated" : "deactivated";
        let message = `Employee ${selectedUser.fullName} has been ${actionVerb}.`;
        if (res.warning) {
          message += ` Note: ${res.warning}`;
          showToast(message, "warning");
        } else {
          showToast(message, "success");
        }
        setShowStatusConfirmModal(false);
        fetchUsers();
        fetchSummary();
      } else {
        showToast(res.error || "Failed to change user status", "error");
        setShowStatusConfirmModal(false);
      }
    } catch (e) {
      showToast("Error updating user status", "error");
      setShowStatusConfirmModal(false);
    } finally {
      setSubmitting(false);
    }
  };

  // Submit Delete User
  const handleConfirmDelete = async () => {
    if (!selectedUser) return;
    setSubmitting(true);
    try {
      const res = await usersApi.deleteUser(selectedUser.id);
      if (res.success) {
        showToast(`User account ${selectedUser.fullName} has been removed.`);
        setShowDeleteConfirmModal(false);
        fetchUsers();
        fetchSummary();
      } else {
        showToast(res.error || "Failed to delete user", "error");
        setShowDeleteConfirmModal(false);
      }
    } catch (e) {
      showToast("Error deleting user account", "error");
      setShowDeleteConfirmModal(false);
    } finally {
      setSubmitting(false);
    }
  };

  const clearAllFilters = () => {
    setSearch("");
    setRoleFilter("");
    setStatusFilter("");
    setActiveTab("ALL");
    setSortBy("createdAt");
    setSortOrder("desc");
    setPage(1);
  };

  const isFiltered = search !== "" || roleFilter !== "" || statusFilter !== "" || activeTab !== "ALL";
  const totalPages = Math.ceil(total / limit) || 1;

  // Selected role configuration helper
  const selectedRoleConfig = useMemo(() => {
    const roleObj = roles.find((r) => r.id === formData.roleId || r.name === formData.roleId);
    const roleName = roleObj?.name || formData.roleId || "PROJECT_MANAGER";
    return ROLE_CONFIGS[roleName] || {
      label: roleName,
      description: "Custom role permissions and access.",
      badgeClass: "bg-slate-100 text-slate-800",
    };
  }, [formData.roleId, roles]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Toast Notification */}
      {notification && (
        <div
          className={`fixed top-5 right-5 z-50 flex items-center gap-3 px-4 py-3 rounded-2xl shadow-2xl border transition-all duration-300 animate-in fade-in slide-in-from-top-4 ${
            notification.type === "success"
              ? "bg-emerald-600 text-white border-emerald-500 shadow-emerald-500/20"
              : notification.type === "warning"
              ? "bg-amber-600 text-white border-amber-500 shadow-amber-500/20"
              : "bg-rose-600 text-white border-rose-500 shadow-rose-500/20"
          }`}
        >
          <span className="text-xl">
            {notification.type === "success" ? "✓" : notification.type === "warning" ? "⚠️" : "✕"}
          </span>
          <p className="text-sm font-semibold pr-2">{notification.message}</p>
          <button
            onClick={() => setNotification(null)}
            className="ml-auto opacity-75 hover:opacity-100 font-bold text-sm"
          >
            ×
          </button>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center text-xl shadow-md shadow-blue-500/25">
              👥
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
                Employee & User Management
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                Register and administer Project Managers, Site Engineers, and organization personnel.
              </p>
            </div>
          </div>
        </div>

        {/* Action Buttons: Dedicated Registration Shortcuts */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => {
              fetchUsers();
              fetchSummary();
            }}
            title="Refresh employee list"
            className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-xs"
          >
            <svg
              className={`w-5 h-5 ${loading ? "animate-spin text-blue-600" : ""}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          </button>

          <button
            onClick={() => handleOpenAddModal("PROJECT_MANAGER")}
            className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 dark:bg-blue-900/30 dark:hover:bg-blue-900/50 text-blue-700 dark:text-blue-300 text-xs font-bold border border-blue-200 dark:border-blue-800 shadow-xs transition-all active:scale-95"
          >
            <span>👔</span>
            <span>Register PM</span>
          </button>

          <button
            onClick={() => handleOpenAddModal("SITE_ENGINEER")}
            className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-900/30 dark:hover:bg-amber-900/50 text-amber-800 dark:text-amber-300 text-xs font-bold border border-amber-200 dark:border-amber-800 shadow-xs transition-all active:scale-95"
          >
            <span>👷‍♂️</span>
            <span>Register Site Engineer</span>
          </button>

          <button
            onClick={() => handleOpenAddModal("PROJECT_MANAGER")}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 via-blue-500 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs font-black shadow-md shadow-blue-600/30 transition-all hover:shadow-lg hover:shadow-blue-600/40 active:scale-95"
          >
            <span className="text-base font-black">+</span>
            <span>Add User</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Employees */}
        <div className="p-5 rounded-2xl border transition-all duration-200 bg-white dark:bg-[#0c1830] border-slate-200/90 dark:border-slate-800/90 shadow-xs hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Total Personnel
            </span>
            <div className="h-9 w-9 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center text-base">
              👥
            </div>
          </div>
          <div className="mt-3">
            <p className="text-3xl font-black tracking-tight text-slate-900 dark:text-white">
              {summaryLoading ? "..." : summary.totalUsers}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Registered employees & staff
            </p>
          </div>
        </div>

        {/* Active Personnel */}
        <div className="p-5 rounded-2xl border transition-all duration-200 bg-white dark:bg-[#0c1830] border-slate-200/90 dark:border-slate-800/90 shadow-xs hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Active Employees
            </span>
            <div className="h-9 w-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-base">
              🟢
            </div>
          </div>
          <div className="mt-3">
            <p className="text-3xl font-black tracking-tight text-emerald-600 dark:text-emerald-400">
              {summaryLoading ? "..." : summary.activeUsers}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Eligible for project assignments
            </p>
          </div>
        </div>

        {/* Inactive Personnel */}
        <div className="p-5 rounded-2xl border transition-all duration-200 bg-white dark:bg-[#0c1830] border-slate-200/90 dark:border-slate-800/90 shadow-xs hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              Inactive Accounts
            </span>
            <div className="h-9 w-9 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center text-base">
              ⏸️
            </div>
          </div>
          <div className="mt-3">
            <p className="text-3xl font-black tracking-tight text-amber-600 dark:text-amber-400">
              {summaryLoading ? "..." : summary.inactiveUsers}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Access temporarily restricted
            </p>
          </div>
        </div>

        {/* System Roles */}
        <div className="p-5 rounded-2xl border transition-all duration-200 bg-white dark:bg-[#0c1830] border-slate-200/90 dark:border-slate-800/90 shadow-xs hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400">
              Organizational Roles
            </span>
            <div className="h-9 w-9 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center text-base">
              🛡️
            </div>
          </div>
          <div className="mt-3">
            <p className="text-3xl font-black tracking-tight text-purple-600 dark:text-purple-400">
              {summaryLoading ? "..." : summary.rolesCount}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Role permissions enabled
            </p>
          </div>
        </div>
      </div>

      {/* Role Navigation Tabs & Search/Filter Toolbar */}
      <div className="p-4 sm:p-5 rounded-2xl border bg-white dark:bg-[#0c1830] border-slate-200/90 dark:border-slate-800/90 shadow-xs space-y-4">
        {/* Navigation Tabs */}
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 pb-3 flex-wrap gap-2">
          <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/70 rounded-xl">
            <button
              onClick={() => setActiveTab("ALL")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeTab === "ALL"
                  ? "bg-white dark:bg-[#0c1830] text-blue-600 dark:text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              All Staff
            </button>
            <button
              onClick={() => setActiveTab("PROJECT_MANAGER")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === "PROJECT_MANAGER"
                  ? "bg-blue-600 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <span>👔 Project Managers</span>
            </button>
            <button
              onClick={() => setActiveTab("SITE_ENGINEER")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === "SITE_ENGINEER"
                  ? "bg-amber-600 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <span>👷 Site Engineers</span>
            </button>
          </div>

          {isFiltered && (
            <button
              onClick={clearAllFilters}
              className="text-xs font-bold text-blue-600 dark:text-cyan-400 hover:underline px-2 py-1"
            >
              Reset Filters
            </button>
          )}
        </div>

        {/* Search & Select Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
          {/* Search by name, email, employeeId, phone */}
          <div className="lg:col-span-5 relative">
            <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </span>
            <input
              type="text"
              placeholder="Search by name, employee ID, email, or position..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-800 transition-all"
            />
          </div>

          {/* Role Filter */}
          <div className="lg:col-span-3">
            <select
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setActiveTab(e.target.value === "PROJECT_MANAGER" ? "PROJECT_MANAGER" : e.target.value === "SITE_ENGINEER" ? "SITE_ENGINEER" : "ALL");
                setPage(1);
              }}
              className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-800 transition-all"
            >
              <option value="">All Roles ▾</option>
              {Object.values(USER_ROLES).map((role) => (
                <option key={role} value={role}>
                  {ROLE_LABELS[role] || role}
                </option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div className="lg:col-span-2">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-800 transition-all"
            >
              <option value="">Account Status ▾</option>
              <option value="true">Active Only</option>
              <option value="false">Inactive Only</option>
            </select>
          </div>

          {/* Sort Column */}
          <div className="lg:col-span-2">
            <select
              value={`${sortBy}-${sortOrder}`}
              onChange={(e) => {
                const [sb, so] = e.target.value.split("-");
                setSortBy(sb);
                setSortOrder(so);
                setPage(1);
              }}
              className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-800 transition-all"
            >
              <option value="createdAt-desc">Newest First</option>
              <option value="createdAt-asc">Oldest First</option>
              <option value="fullName-asc">Name (A-Z)</option>
              <option value="fullName-desc">Name (Z-A)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Users Table Card */}
      <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0c1830] shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-16 text-center">
            <div className="inline-block w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
            <p className="mt-3 text-sm font-semibold text-slate-500 dark:text-slate-400">
              Loading employee database...
            </p>
          </div>
        ) : users.length === 0 ? (
          <div className="p-16 text-center">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-3xl mb-3">
              👥
            </div>
            <h4 className="text-base font-bold text-slate-900 dark:text-white">
              No employees found
            </h4>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
              {isFiltered
                ? "No employee records match your active search or filter criteria. Try resetting filters."
                : "No accounts exist yet. Click Register PM or Register Site Engineer to onboard personnel."}
            </p>
            {isFiltered && (
              <button
                onClick={clearAllFilters}
                className="mt-4 px-4 py-2 text-xs font-bold rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-cyan-400 hover:bg-blue-100 transition-colors"
              >
                Clear all filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200/80 dark:divide-slate-800">
              <thead className="bg-slate-50/80 dark:bg-slate-800/50">
                <tr>
                  <th className="px-6 py-4 text-left text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Employee / Staff
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Role & Position
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Contact & Address
                  </th>
                  <th className="px-6 py-4 text-center text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Assigned Projects
                  </th>
                  <th className="px-6 py-4 text-center text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-4 text-right text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800 bg-white dark:bg-[#0c1830]">
                {users.map((item) => {
                  const roleConfig = ROLE_CONFIGS[item.role?.name] || {
                    label: item.role?.name || "Staff",
                    badgeClass: "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300",
                    dotClass: "bg-slate-400",
                  };
                  const isCurrentGM = item.id === currentAuthUser?.id;
                  const projectCount = item.assignedProjectsCount ?? item.assignedProjects?.length ?? 0;

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      {/* Name & Employee ID with Avatar */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-full bg-gradient-to-tr from-blue-600 via-indigo-600 to-cyan-500 text-white font-extrabold flex items-center justify-center text-sm shadow-xs shrink-0 ring-2 ring-blue-500/20">
                            {item.profilePhotoUrl ? (
                              <img
                                src={item.profilePhotoUrl}
                                alt={item.fullName}
                                className="h-10 w-10 rounded-full object-cover"
                              />
                            ) : (
                              item.fullName?.charAt(0).toUpperCase() || "E"
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                                {item.fullName}
                              </span>
                              {isCurrentGM && (
                                <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded-md bg-blue-500/10 text-blue-600 dark:text-cyan-400 border border-blue-500/20">
                                  You
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className="inline-block px-1.5 py-0.2 rounded font-mono text-[11px] font-bold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                {item.employeeId || "EMP-NA"}
                              </span>
                              <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                {item.email}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Role & Job Position */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div>
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold border ${roleConfig.badgeClass}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${roleConfig.dotClass}`} />
                            {roleConfig.label}
                          </span>
                          <p className="text-xs font-medium text-slate-600 dark:text-slate-300 mt-1">
                            {item.jobPosition || (item.role?.name === "PROJECT_MANAGER" ? "Project Manager" : item.role?.name === "SITE_ENGINEER" ? "Site Engineer" : "Staff Member")}
                          </p>
                          {item.department && (
                            <p className="text-[11px] text-slate-400">
                              {item.department}
                            </p>
                          )}
                        </div>
                      </td>

                      {/* Phone & Address */}
                      <td className="px-6 py-4 whitespace-nowrap text-xs text-slate-600 dark:text-slate-300">
                        <div>
                          <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 block">
                            {item.phone || "—"}
                          </span>
                          <span className="text-[11px] text-slate-400 truncate block max-w-xs mt-0.5">
                            {item.address || "Location not specified"}
                          </span>
                        </div>
                      </td>

                      {/* Assigned Projects Count */}
                      <td className="px-6 py-4 whitespace-nowrap text-center">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-xl text-xs font-black ${
                            projectCount > 0
                              ? "bg-blue-50 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 border border-blue-200 dark:border-blue-800"
                              : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                          }`}
                        >
                          {projectCount} {projectCount === 1 ? "Project" : "Projects"}
                        </span>
                      </td>

                      {/* Account Status Badge */}
                      <td className="px-6 py-4 whitespace-nowrap text-center">
                        {item.isActive ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                            <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                            Inactive
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* View button */}
                          <button
                            onClick={() => handleOpenViewModal(item)}
                            title="View details"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/30 transition-colors"
                          >
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                            </svg>
                          </button>

                          {/* Edit button */}
                          <button
                            onClick={() => handleOpenEditModal(item)}
                            title="Edit user details"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 transition-colors"
                          >
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                          </button>

                          {/* Toggle status (Activate/Deactivate) */}
                          <button
                            onClick={() => handleOpenStatusModal(item)}
                            title={item.isActive ? "Deactivate user" : "Activate user"}
                            className={`p-1.5 rounded-lg transition-colors ${
                              item.isActive
                                ? "text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/30"
                                : "text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                            }`}
                          >
                            {item.isActive ? (
                              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 9v6m4-6v6m7-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                              </svg>
                            ) : (
                              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                              </svg>
                            )}
                          </button>

                          {/* Delete button (hidden for self) */}
                          {!isCurrentGM && (
                            <button
                              onClick={() => handleOpenDeleteModal(item)}
                              title="Delete user account"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                            >
                              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Bar */}
        {total > 0 && (
          <div className="px-6 py-4 border-t border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-50/50 dark:bg-slate-800/20">
            <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              Showing <span className="font-bold text-slate-700 dark:text-slate-200">{(page - 1) * limit + 1}</span> to{" "}
              <span className="font-bold text-slate-700 dark:text-slate-200">{Math.min(page * limit, total)}</span> of{" "}
              <span className="font-bold text-slate-700 dark:text-slate-200">{total}</span> employees
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="px-3 py-1.5 text-xs font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:pointer-events-none transition-colors"
              >
                Previous
              </button>

              <div className="px-3 py-1 text-xs font-extrabold text-blue-600 dark:text-cyan-400">
                Page {page} of {totalPages}
              </div>

              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="px-3 py-1.5 text-xs font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:pointer-events-none transition-colors"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* REGISTER / ADD EMPLOYEE MODAL                                             */}
      {/* ========================================================================= */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1830] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            {/* Modal Header */}
            <div className="p-6 border-b border-slate-100 dark:border-slate-800/80 bg-gradient-to-r from-blue-600/10 via-indigo-600/5 to-cyan-500/10 flex items-center justify-between">
              <div>
                <h3 className="text-xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
                  <span>Register Employee</span>
                  <span className={`text-xs px-2.5 py-0.5 rounded-full font-bold border ${selectedRoleConfig.badgeClass}`}>
                    {selectedRoleConfig.label}
                  </span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Assign credentials, job position, and temporary access key.
                </p>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-lg font-bold p-1"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <form onSubmit={handleSubmitCreate} className="p-6 overflow-y-auto space-y-4 flex-1">
              {formError && (
                <div className="p-3.5 rounded-xl text-xs font-semibold bg-rose-50 border border-rose-200 text-rose-700 dark:bg-rose-950/40 dark:border-rose-900 dark:text-rose-300">
                  {formError}
                </div>
              )}

              {/* Row 1: Full Name & Employee ID */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    Full Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Abebe Kebede"
                    value={formData.fullName}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    Employee ID <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. EMP-0012"
                    value={formData.employeeId}
                    onChange={(e) => setFormData({ ...formData, employeeId: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm font-mono font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-800"
                  />
                </div>
              </div>

              {/* Row 2: Email & Phone */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    Email Address <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="name@company.com"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    placeholder="+251 911 000000"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-800"
                  />
                </div>
              </div>

              {/* Row 3: Role & Job Position */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    System Role <span className="text-rose-500">*</span>
                  </label>
                  <select
                    required
                    value={formData.roleId}
                    onChange={(e) => {
                      const selectedRole = roles.find((r) => r.id === e.target.value || r.name === e.target.value);
                      const roleName = selectedRole?.name || e.target.value;
                      setFormData((prev) => ({
                        ...prev,
                        roleId: e.target.value,
                        jobPosition:
                          roleName === "PROJECT_MANAGER"
                            ? "Project Manager"
                            : roleName === "SITE_ENGINEER"
                            ? "Site Engineer"
                            : prev.jobPosition,
                        department:
                          roleName === "PROJECT_MANAGER"
                            ? "Project Management"
                            : roleName === "SITE_ENGINEER"
                            ? "Engineering & Operations"
                            : prev.department,
                      }));
                    }}
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-800"
                  >
                    {roles.length > 0 ? (
                      roles.map((r) => (
                        <option key={r.id} value={r.id}>
                          {ROLE_LABELS[r.name] || r.name}
                        </option>
                      ))
                    ) : (
                      Object.values(USER_ROLES).map((role) => (
                        <option key={role} value={role}>
                          {ROLE_LABELS[role]}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    Job Position / Title
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Lead Project Manager / Civil Engineer"
                    value={formData.jobPosition}
                    onChange={(e) => setFormData({ ...formData, jobPosition: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-800"
                  />
                </div>
              </div>

              {/* Row 4: Department & Address */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    Department
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Construction & Project Delivery"
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    Residential / Office Address
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Bole Subcity, Addis Ababa"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-800"
                  />
                </div>
              </div>

              {/* Assigned Project Site */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                  Assigned Project Site
                </label>
                <select
                  value={formData.assignedProjectId || ""}
                  onChange={(e) => setFormData({ ...formData, assignedProjectId: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-800 cursor-pointer"
                >
                  <option value="">-- No Initial Project (Unassigned) --</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      🏗️ {p.projectName} ({p.projectCode})
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Optional: Assign this user directly to a construction site project.
                </p>
              </div>

              {/* Temporary Password Configuration */}
              <div className="p-4 rounded-2xl border border-blue-100 dark:border-blue-900/40 bg-blue-50/40 dark:bg-blue-950/20 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black uppercase tracking-wider text-blue-900 dark:text-blue-300 flex items-center gap-1.5">
                    <span>🔑</span> Temporary Login Password
                  </label>
                  <button
                    type="button"
                    onClick={handleGeneratePassword}
                    className="text-xs font-bold text-blue-600 dark:text-cyan-400 hover:underline flex items-center gap-1"
                  >
                    <span>🎲 Generate New</span>
                  </button>
                </div>

                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    placeholder="Enter temporary password for employee"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm font-mono font-bold rounded-xl border border-blue-200 dark:border-blue-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white pr-16 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-xs font-bold text-blue-600 dark:text-cyan-400 hover:underline"
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>

                {/* Password change enforcement checkbox */}
                <label className="flex items-start gap-2.5 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={formData.mustChangePassword}
                    onChange={(e) =>
                      setFormData({ ...formData, mustChangePassword: e.target.checked })
                    }
                    className="w-4 h-4 mt-0.5 text-blue-600 rounded-md border-slate-300 focus:ring-blue-500"
                  />
                  <div>
                    <span className="text-xs font-bold text-slate-900 dark:text-white block">
                      Require password change on first login
                    </span>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Ensures the employee creates their own confidential personal password upon signing in.
                    </p>
                  </div>
                </label>
              </div>

              {/* Active Account Status Checkbox */}
              <label className="flex items-center gap-3 p-3 rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-slate-50/40 dark:bg-slate-800/30 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.isActive}
                  onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                  className="w-4 h-4 text-blue-600 rounded-md border-slate-300 focus:ring-blue-500"
                />
                <div>
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    Initial Status: Active
                  </span>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Only active employees can be assigned to construction projects.
                  </p>
                </div>
              </label>

              {/* Modal Actions */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800/80">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-md shadow-blue-600/30 transition-all disabled:opacity-50"
                >
                  {submitting ? "Registering Employee..." : "Register Employee"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* EDIT USER / EMPLOYEE MODAL                                                */}
      {/* ========================================================================= */}
      {showEditModal && selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1830] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800/80 bg-gradient-to-r from-indigo-600/10 to-blue-600/10 flex items-center justify-between">
              <div>
                <h3 className="text-xl font-black tracking-tight text-slate-900 dark:text-white">
                  Edit Employee Account
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Update personal details, employee ID, job position, or reset temporary password.
                </p>
              </div>
              <button
                onClick={() => setShowEditModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-lg font-bold p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitEdit} className="p-6 overflow-y-auto space-y-4 flex-1">
              {formError && (
                <div className="p-3.5 rounded-xl text-xs font-semibold bg-rose-50 border border-rose-200 text-rose-700 dark:bg-rose-950/40 dark:border-rose-900 dark:text-rose-300">
                  {formError}
                </div>
              )}

              {/* Row 1: Full Name & Employee ID */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    Full Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.fullName}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    Employee ID
                  </label>
                  <input
                    type="text"
                    value={formData.employeeId}
                    onChange={(e) => setFormData({ ...formData, employeeId: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm font-mono font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-800"
                  />
                </div>
              </div>

              {/* Row 2: Email & Phone */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    Email Address <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    placeholder="+251 911 000000"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-800"
                  />
                </div>
              </div>

              {/* Row 3: Role & Job Position */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    System Role <span className="text-rose-500">*</span>
                  </label>
                  <select
                    required
                    value={formData.roleId}
                    onChange={(e) => setFormData({ ...formData, roleId: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-800"
                  >
                    {roles.length > 0 ? (
                      roles.map((r) => (
                        <option key={r.id} value={r.id}>
                          {ROLE_LABELS[r.name] || r.name}
                        </option>
                      ))
                    ) : (
                      Object.values(USER_ROLES).map((role) => (
                        <option key={role} value={role}>
                          {ROLE_LABELS[role]}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    Job Position / Title
                  </label>
                  <input
                    type="text"
                    value={formData.jobPosition}
                    onChange={(e) => setFormData({ ...formData, jobPosition: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-800"
                  />
                </div>
              </div>

              {/* Row 4: Department & Address */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    Department
                  </label>
                  <input
                    type="text"
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    Address
                  </label>
                  <input
                    type="text"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-800"
                  />
                </div>
              </div>

              {/* Reset Password (Optional) */}
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/30 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Reset Temporary Password (Optional)
                  </label>
                  <button
                    type="button"
                    onClick={handleGeneratePassword}
                    className="text-xs font-bold text-blue-600 dark:text-cyan-400 hover:underline"
                  >
                    🎲 Generate
                  </button>
                </div>
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Leave blank to keep existing password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />

                {formData.password && (
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.mustChangePassword}
                      onChange={(e) => setFormData({ ...formData, mustChangePassword: e.target.checked })}
                      className="w-4 h-4 text-blue-600 rounded-md border-slate-300 focus:ring-blue-500"
                    />
                    <span className="text-xs text-slate-700 dark:text-slate-300 font-semibold">
                      Force user to update password on next login
                    </span>
                  </label>
                )}
              </div>

              {/* Account Status toggle */}
              <label className="flex items-center gap-3 p-3 rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-slate-50/40 dark:bg-slate-800/30 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.isActive}
                  onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                  className="w-4 h-4 text-blue-600 rounded-md border-slate-300 focus:ring-blue-500"
                />
                <div>
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    Account Enabled
                  </span>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {formData.isActive ? "Employee can sign in and be assigned to projects." : "Employee is blocked from signing in or project assignments."}
                  </p>
                </div>
              </label>

              {/* Modal Actions */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800/80">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-md shadow-blue-600/30 transition-all disabled:opacity-50"
                >
                  {submitting ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* VIEW USER DETAILS MODAL                                                   */}
      {/* ========================================================================= */}
      {showViewModal && selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1830] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            {/* Header */}
            <div className="p-6 border-b border-slate-100 dark:border-slate-800/80 bg-gradient-to-r from-blue-600/10 via-indigo-600/5 to-cyan-500/10 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="h-14 w-14 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white font-black flex items-center justify-center text-xl shadow-md ring-4 ring-blue-500/20">
                  {selectedUser.fullName?.charAt(0).toUpperCase() || "E"}
                </div>
                <div>
                  <h3 className="text-xl font-black tracking-tight text-slate-900 dark:text-white">
                    {selectedUser.fullName}
                  </h3>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                      {selectedUser.employeeId || "EMP-NA"}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {selectedUser.email}
                    </span>
                  </div>
                </div>
              </div>
              <button
                onClick={() => setShowViewModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-lg font-bold p-1"
              >
                ✕
              </button>
            </div>

            {/* Content Details */}
            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    Role & Authority
                  </span>
                  <span className="font-bold text-slate-800 dark:text-slate-200 text-sm mt-0.5 block">
                    {ROLE_CONFIGS[selectedUser.role?.name]?.label || selectedUser.role?.name}
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    Job Position
                  </span>
                  <span className="font-bold text-slate-800 dark:text-slate-200 text-sm mt-0.5 block">
                    {selectedUser.jobPosition || "Standard Employee"}
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    Department
                  </span>
                  <span className="font-bold text-slate-800 dark:text-slate-200 text-sm mt-0.5 block">
                    {selectedUser.department || "Operations"}
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    Contact Phone
                  </span>
                  <span className="font-mono font-bold text-slate-800 dark:text-slate-200 text-sm mt-0.5 block">
                    {selectedUser.phone || "—"}
                  </span>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  Residential / Office Address
                </span>
                <span className="font-semibold text-slate-800 dark:text-slate-200 text-xs mt-0.5 block">
                  {selectedUser.address || "Not recorded"}
                </span>
              </div>

              {/* Status & Assignment Summary */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    Account Status
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-bold text-xs mt-1">
                    <span className={`w-2 h-2 rounded-full ${selectedUser.isActive ? "bg-emerald-500 animate-pulse" : "bg-slate-400"}`} />
                    {selectedUser.isActive ? "Active (Can be assigned)" : "Inactive (Blocked)"}
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    Temporary Password Status
                  </span>
                  <span className="font-bold text-xs mt-1 block text-slate-700 dark:text-slate-300">
                    {selectedUser.mustChangePassword ? "⚠️ Update Required On Next Login" : "✓ Personal Password Active"}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-800/30 flex justify-end gap-2">
              <button
                onClick={() => {
                  setShowViewModal(false);
                  handleOpenEditModal(selectedUser);
                }}
                className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold shadow-xs hover:bg-blue-700 transition-colors"
              >
                Edit Account
              </button>
              <button
                onClick={() => setShowViewModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* STATUS TOGGLE CONFIRMATION MODAL                                          */}
      {/* ========================================================================= */}
      {showStatusConfirmModal && selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1830] shadow-2xl p-6 text-center">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/10 text-amber-600 flex items-center justify-center text-2xl mb-4">
              ⚠️
            </div>
            <h3 className="text-lg font-black text-slate-900 dark:text-white">
              {selectedUser.isActive ? "Deactivate Employee Account?" : "Activate Employee Account?"}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
              {selectedUser.isActive
                ? `Deactivating ${selectedUser.fullName} will prevent them from signing into the system and prevent them from being assigned to any new projects.`
                : `Activating ${selectedUser.fullName} will restore their system login rights and make them eligible for project assignments.`}
            </p>

            <div className="flex items-center justify-center gap-3 mt-6">
              <button
                type="button"
                onClick={() => setShowStatusConfirmModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmStatusToggle}
                className={`px-5 py-2 rounded-xl text-white text-xs font-bold shadow-md ${
                  selectedUser.isActive
                    ? "bg-amber-600 hover:bg-amber-700 shadow-amber-600/30"
                    : "bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/30"
                }`}
              >
                {submitting ? "Processing..." : selectedUser.isActive ? "Deactivate Account" : "Activate Account"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* DELETE CONFIRMATION MODAL                                                 */}
      {/* ========================================================================= */}
      {showDeleteConfirmModal && selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1830] shadow-2xl p-6 text-center">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-500/10 text-rose-600 flex items-center justify-center text-2xl mb-4">
              🗑️
            </div>
            <h3 className="text-lg font-black text-slate-900 dark:text-white">
              Delete Employee Record?
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
              Are you sure you want to delete <span className="font-bold text-slate-900 dark:text-white">{selectedUser.fullName}</span>? This action is permanent and cannot be undone.
            </p>

            <div className="flex items-center justify-center gap-3 mt-6">
              <button
                type="button"
                onClick={() => setShowDeleteConfirmModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmDelete}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md shadow-rose-600/30"
              >
                {submitting ? "Deleting..." : "Delete Permanently"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
