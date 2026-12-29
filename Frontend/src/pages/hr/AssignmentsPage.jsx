import { useState, useEffect, useMemo, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { hrApi } from "../../services/hr/hrApi.js";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import RegisterSystemUserModal from "../../components/hr/RegisterSystemUserModal.jsx";
import {
  Briefcase, HardHat, Shield, Building2, Layers, Search, Filter,
  Plus, CheckCircle2, AlertCircle, Calendar, Users, ArrowRightLeft,
  XCircle, RefreshCw, X, Eye, Clock, MapPin, UserPlus, Check,
  ChevronRight, Phone, Mail, UserCheck
} from "lucide-react";

/* ══════════════════════════════════════════════════════════════════
   CONSTANTS & ROLE DEFINITIONS
══════════════════════════════════════════════════════════════════ */

const HR_CREATABLE_ROLES = [
  {
    role: "PROJECT_MANAGER",
    label: "Project Manager",
    color: "text-blue-500",
    bg: "bg-blue-500/10",
    border: "border-blue-500/30",
    desc: "Oversees site execution, milestones & site schedule deliverables",
    multi: false,
    policyText: "Single project assignment (one active project scope per PM)",
  },
  {
    role: "SITE_ENGINEER",
    label: "Site Engineer",
    color: "text-amber-500",
    bg: "bg-amber-500/10",
    border: "border-amber-500/30",
    desc: "Directs site technical engineering, quality compliance & specs",
    multi: false,
    policyText: "Single project assignment (one active project per Site Engineer)",
  },
  {
    role: "SUPERVISOR",
    label: "Supervisor",
    color: "text-teal-500",
    bg: "bg-teal-500/10",
    border: "border-teal-500/30",
    desc: "Supervises physical trade crews, daily attendance & site shifts",
    multi: false,
    policyText: "Single project assignment (one site supervisor per project)",
  },
  {
    role: "ACCOUNTANT",
    label: "Accountant",
    color: "text-indigo-500",
    bg: "bg-indigo-500/10",
    border: "border-indigo-500/30",
    desc: "Manages financial ledgers, subcontractor payouts & payroll",
    multi: true,
    policyText: "Multi-project assignment (Accountants can manage two or more projects)",
  },
  {
    role: "PROCUREMENT_OFFICER",
    label: "Procurement Officer",
    color: "text-rose-500",
    bg: "bg-rose-500/10",
    border: "border-rose-500/30",
    desc: "Procures raw building materials & manages site vendor delivery",
    multi: false,
    policyText: "Single project assignment (one primary project scope)",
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

/* ══════════════════════════════════════════════════════════════════
   MAIN COMPONENT: ASSIGNMENTS PAGE (FULL WIDTH, 2 SECTIONS)
══════════════════════════════════════════════════════════════════ */

export default function AssignmentsPage() {
  const { isDark } = useTheme();
  const [searchParams, setSearchParams] = useSearchParams();

  // Active Section: "workers" | "system-users" | "accountants" | "requests"
  const [activeSection, setActiveSection] = useState(() =>
    searchParams.get("section") === "requests" ? "requests" : "workers"
  );

  // Shared master data
  const [projects, setProjects] = useState([]);
  const [loadingMaster, setLoadingMaster] = useState(true);
  const [statusMsg, setStatusMsg] = useState({ text: "", type: "" });

  // ─────────────────────────────────────────────────────────────
  // 1. WORKERS ASSIGNMENT STATE
  // ─────────────────────────────────────────────────────────────
  const [workerAssignments, setWorkerAssignments] = useState([]);
  const [unassignedWorkers, setUnassignedWorkers] = useState([]);
  const [wLoading, setWLoading] = useState(true);
  const [wStatusFilter, setWStatusFilter] = useState("ACTIVE"); // "ACTIVE" | "COMPLETED" | "ALL"
  const [wProjectFilter, setWProjectFilter] = useState("ALL");
  const [wSearch, setWSearch] = useState("");
  const [wMetrics, setWMetrics] = useState({ totalAssignments: 0, activeAssignments: 0, unassignedWorkers: 0 });

  // Worker Modals
  const [assignWorkerModal, setAssignWorkerModal] = useState(false);
  const [transferModal, setTransferModal] = useState({ open: false, assignment: null });
  const [endModal, setEndModal] = useState({ open: false, assignment: null });
  const [historyModal, setHistoryModal] = useState({ open: false, worker: null, history: [] });

  // Worker Form States
  const [workerSearchInModal, setWorkerSearchInModal] = useState("");
  const [activeRequestContext, setActiveRequestContext] = useState(null);
  const [createWorkerForm, setCreateWorkerForm] = useState({
    workerIds: [],
    projectId: "",
    jobRole: "",
    workTeam: "Structure Crew",
    startDate: new Date().toISOString().split("T")[0],
    endDate: "",
    notes: "",
  });

  const [transferForm, setTransferForm] = useState({
    toProjectId: "",
    effectiveDate: new Date().toISOString().split("T")[0],
    jobRole: "",
    workTeam: "Structure Crew",
    reason: "",
  });

  const [endForm, setEndForm] = useState({
    actualEndDate: new Date().toISOString().split("T")[0],
    reason: "Site milestone completed",
  });

  const [wSubmitting, setWSubmitting] = useState(false);

  // ─────────────────────────────────────────────────────────────
  // 2. SYSTEM USERS ASSIGNMENT STATE
  // ─────────────────────────────────────────────────────────────
  const [sysUsers, setSysUsers] = useState([]);
  const [uLoading, setULoading] = useState(true);
  const [uSearch, setUSearch] = useState("");
  const [uRoleFilter, setURoleFilter] = useState("");
  const [uAssignFilter, setUAssignFilter] = useState("ALL"); // "ALL" | "UNASSIGNED" | "ASSIGNED"

  // System User Assign Modal
  const [showRegisterUserModal, setShowRegisterUserModal] = useState(false);
  const [assignUserModal, setAssignUserModal] = useState({ open: false, user: null });
  const [selectedUserForModal, setSelectedUserForModal] = useState("");
  const [modalSelectedProjectIds, setModalSelectedProjectIds] = useState([]);
  const [uSubmitting, setUSubmitting] = useState(false);

  // System User Transfer Modal
  const [transferUserModal, setTransferUserModal] = useState({ open: false, user: null });
  const [transferUserForm, setTransferUserForm] = useState({
    toProjectId: "",
    effectiveDate: new Date().toISOString().split("T")[0],
    reason: "",
  });

  // ─────────────────────────────────────────────────────────────
  // 3. ACCOUNTANT PROJECT ASSIGNMENT STATE
  // ─────────────────────────────────────────────────────────────
  const [accData, setAccData] = useState({ accountants: [], projects: [], history: [] });
  const [accLoading, setAccLoading] = useState(false);
  const [accSubmitting, setAccSubmitting] = useState(false);
  const [selectedAccountantId, setSelectedAccountantId] = useState("");
  const [accSelectedProjectIds, setAccSelectedProjectIds] = useState([]);
  const [accAssignNotes, setAccAssignNotes] = useState("");
  const [reassignModal, setReassignModal] = useState({ open: false, project: null, accountantId: "", notes: "" });

  // ─────────────────────────────────────────────────────────────
  // 4. PM-APPROVED WORKFORCE RESOURCE REQUESTS STATE
  // ─────────────────────────────────────────────────────────────
  const [workforceRequests, setWorkforceRequests] = useState([]);
  const [reqLoading, setReqLoading] = useState(false);

  /* ─────────────────────────────────────────────────────────────
     DATA LOADERS
  ───────────────────────────────────────────────────────────── */
  useEffect(() => {
    loadInitialData();
  }, []);

  useEffect(() => {
    if (activeSection === "workers") {
      loadWorkerAssignments();
      loadAvailableWorkers();
    } else if (activeSection === "accountants") {
      loadAccountantAssignments();
    } else if (activeSection === "requests") {
      loadWorkforceRequests();
    } else {
      loadSystemUsers();
    }
  }, [activeSection, wStatusFilter, wProjectFilter, wSearch]);

  useEffect(() => {
    if (searchParams.get("section") === "requests") {
      setActiveSection("requests");
    }
  }, [searchParams]);

  const loadInitialData = async () => {
    setLoadingMaster(true);
    try {
      const projRes = await hrApi.getProjects();
      if (projRes.success && projRes.data) {
        const list = Array.isArray(projRes.data) ? projRes.data : (projRes.data.projects || []);
        setProjects(list);
      }
      await Promise.all([
        loadWorkerAssignments(),
        loadAvailableWorkers(),
        loadSystemUsers(),
        loadAccountantAssignments(),
        loadWorkforceRequests(),
      ]);
    } catch {
      console.warn("Initial load failed");
    } finally {
      setLoadingMaster(false);
    }
  };

  const loadWorkerAssignments = async () => {
    setWLoading(true);
    try {
      const res = await hrApi.getAssignments({
        status: wStatusFilter,
        projectId: wProjectFilter,
        search: wSearch,
        limit: 100,
      });
      if (res.success && res.data) {
        setWorkerAssignments(res.data.assignments || []);
        if (res.data.metrics) setWMetrics(res.data.metrics);
      }
    } catch {
      console.warn("Failed to load worker assignments");
    } finally {
      setWLoading(false);
    }
  };

  const loadAvailableWorkers = async () => {
    try {
      const res = await hrApi.getAvailableWorkers();
      if (res.success && res.data) {
        const list = Array.isArray(res.data) ? res.data : (res.data.workers || []);
        setUnassignedWorkers(list);
      }
    } catch {
      console.warn("Failed to load available unassigned workers");
    }
  };

  const loadSystemUsers = async () => {
    setULoading(true);
    try {
      const res = await hrApi.getSystemUsers();
      if (res.success && res.data) {
        const raw = Array.isArray(res.data) ? res.data : (res.data.users || []);
        // Strictly filter to the 5 operational roles and deduplicate
        const userMap = new Map();
        raw.forEach((u) => {
          if (!u || !u.id) return;
          const rawRole = (u.role || "").toUpperCase();
          const normRole = rawRole === "SUPERVISER" ? "SUPERVISOR" : rawRole;
          if (ROLE_META[normRole]) {
            userMap.set(u.id, { ...u, role: normRole });
          }
        });
        setSysUsers(Array.from(userMap.values()));
      }
    } catch {
      console.warn("Failed to load system users");
    } finally {
      setULoading(false);
    }
  };

  const loadAccountantAssignments = async () => {
    setAccLoading(true);
    try {
      const res = await hrApi.getAccountantAssignments();
      if (res.success && res.data) {
        setAccData({
          accountants: res.data.accountants || [],
          projects: res.data.projects || [],
          history: res.data.history || [],
        });
      }
    } catch {
      console.warn("Failed to load accountant assignments");
    } finally {
      setAccLoading(false);
    }
  };

  const loadWorkforceRequests = async (forceRefresh = false) => {
    setReqLoading(true);
    try {
      const res = await hrApi.getApprovedResourceRequests(forceRefresh);
      if (res.success) {
        setWorkforceRequests(res.data || []);
      }
    } catch {
      console.warn("Failed to load PM-approved workforce requests");
    } finally {
      setReqLoading(false);
    }
  };

  const handleAssignFromRequest = (req) => {
    const normalizedTradeSearch = String(req.resourceName || "")
      .trim()
      .replace(/s$/i, "");
    setActiveRequestContext({
      requestNumber: req.requestNumber,
      resourceName: req.resourceName,
      approvedQuantity: req.approvedQuantity,
      projectName: req.projectName,
      activityTitle: req.activityTitle,
    });
    setWorkerSearchInModal(normalizedTradeSearch);
    setCreateWorkerForm({
      workerIds: [],
      projectId: req.projectId || "",
      jobRole: req.resourceName || "",
      workTeam: req.activityTitle || "Structure Crew",
      startDate: new Date().toISOString().split("T")[0],
      endDate: "",
      notes: `Approved request ${req.requestNumber}${req.activityTitle ? ` (${req.activityTitle})` : ""}`,
    });
    if (searchParams.get("section") === "requests") {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.delete("section");
        return next;
      }, { replace: true });
    }
    setActiveSection("workers");
    setAssignWorkerModal(true);
  };

  const handleSelectAccountantForAssign = (accId) => {
    setSelectedAccountantId(accId);
    const acc = accData.accountants.find((a) => a.id === accId);
    setAccSelectedProjectIds((acc?.assignedProjects || []).map((p) => p.id));
  };

  const toggleAccProject = (projectId) => {
    setAccSelectedProjectIds((prev) =>
      prev.includes(projectId) ? prev.filter((id) => id !== projectId) : [...prev, projectId]
    );
  };

  const handleSaveAccountantProjects = async (e) => {
    e.preventDefault();
    if (!selectedAccountantId) {
      setStatusMsg({ text: "Please select an Accountant first.", type: "error" });
      return;
    }
    setAccSubmitting(true);
    setStatusMsg({ text: "", type: "" });
    try {
      const res = await hrApi.assignAccountantProjects({
        accountantId: selectedAccountantId,
        projectIds: accSelectedProjectIds,
        notes: accAssignNotes.trim() || null,
      });
      if (res.success) {
        setStatusMsg({
          text: "Accountant project assignments updated successfully.",
          type: "success",
        });
        setAccAssignNotes("");
        await Promise.all([loadAccountantAssignments(), loadSystemUsers()]);
      } else {
        setStatusMsg({ text: res.error || "Failed to update accountant assignments", type: "error" });
      }
    } catch (err) {
      setStatusMsg({ text: err.message || "Failed to update accountant assignments", type: "error" });
    } finally {
      setAccSubmitting(false);
    }
  };

  const handleReassignProjectAccountant = async (e) => {
    e.preventDefault();
    if (!reassignModal.project) return;
    setAccSubmitting(true);
    setStatusMsg({ text: "", type: "" });
    try {
      const res = await hrApi.reassignProjectAccountant({
        projectId: reassignModal.project.id,
        accountantId: reassignModal.accountantId || null,
        notes: reassignModal.notes.trim() || null,
      });
      if (res.success) {
        setStatusMsg({
          text: `Accountant assignment updated for "${reassignModal.project.projectName}".`,
          type: "success",
        });
        setReassignModal({ open: false, project: null, accountantId: "", notes: "" });
        await Promise.all([loadAccountantAssignments(), loadSystemUsers()]);
      } else {
        setStatusMsg({ text: res.error || "Failed to reassign project accountant", type: "error" });
      }
    } catch (err) {
      setStatusMsg({ text: err.message || "Failed to reassign project accountant", type: "error" });
    } finally {
      setAccSubmitting(false);
    }
  };

  /* ─────────────────────────────────────────────────────────────
     WORKER ASSIGNMENT HANDLERS
  ───────────────────────────────────────────────────────────── */
  const filteredAvailableWorkers = useMemo(() => {
    const q = workerSearchInModal.trim().toLowerCase().replace(/_/g, " ");
    if (!q) return unassignedWorkers;
    return unassignedWorkers.filter(
      (w) =>
        (w.fullName || "").toLowerCase().includes(q) ||
        (w.employeeCode || "").toLowerCase().includes(q) ||
        (w.trade || "").toLowerCase().replace(/_/g, " ").includes(q)
    );
  }, [unassignedWorkers, workerSearchInModal]);

  const toggleWorkerSelection = (workerId) => {
    setCreateWorkerForm((prev) => {
      const exists = prev.workerIds.includes(workerId);
      const nextIds = exists
        ? prev.workerIds.filter((id) => id !== workerId)
        : [...prev.workerIds, workerId];
      return { ...prev, workerIds: nextIds };
    });
  };

  const selectAllFilteredWorkers = () => {
    const visibleIds = filteredAvailableWorkers.map((w) => w.id);
    setCreateWorkerForm((prev) => ({
      ...prev,
      workerIds: Array.from(new Set([...prev.workerIds, ...visibleIds])),
    }));
  };

  const deselectAllWorkers = () => {
    setCreateWorkerForm((prev) => ({ ...prev, workerIds: [] }));
  };

  const handleCreateWorkerAssignment = async (e) => {
    e.preventDefault();
    if (!createWorkerForm.workerIds.length) {
      setStatusMsg({ text: "Please select at least one available unassigned worker.", type: "error" });
      return;
    }
    if (!createWorkerForm.projectId) {
      setStatusMsg({ text: "Please select a target construction project.", type: "error" });
      return;
    }

    setWSubmitting(true);
    setStatusMsg({ text: "", type: "" });
    try {
      const selectedCount = createWorkerForm.workerIds.length;
      const res = await hrApi.assignWorker({
        employeeIds: createWorkerForm.workerIds,
        projectId: createWorkerForm.projectId,
        jobRole: createWorkerForm.jobRole || undefined,
        workTeam: createWorkerForm.workTeam || undefined,
        notes: createWorkerForm.notes || undefined,
        requestNumber: activeRequestContext?.requestNumber || undefined,
      });

      if (res.success) {
        const deployedCount = res.data?.count || selectedCount;
        setStatusMsg({
          text:
            deployedCount > 1
              ? `${deployedCount} workers deployed to construction site project successfully.`
              : "Worker deployed to construction site project successfully.",
          type: "success",
        });
        setAssignWorkerModal(false);
        setActiveRequestContext(null);
        setWorkerSearchInModal("");
        setCreateWorkerForm({
          workerIds: [],
          projectId: "",
          jobRole: "",
          workTeam: "Structure Crew",
          startDate: new Date().toISOString().split("T")[0],
          endDate: "",
          notes: "",
        });
        await Promise.all([loadWorkerAssignments(), loadAvailableWorkers(), loadWorkforceRequests(true)]);
      } else {
        setStatusMsg({ text: res.error || "Failed to assign worker(s)", type: "error" });
      }
    } catch (err) {
      setStatusMsg({ text: err.message || "Failed to assign worker(s)", type: "error" });
    } finally {
      setWSubmitting(false);
    }
  };

  const handleTransferWorker = async (e) => {
    e.preventDefault();
    if (!transferForm.toProjectId) {
      setStatusMsg({ text: "Please select a destination project site.", type: "error" });
      return;
    }

    setWSubmitting(true);
    try {
      const res = await hrApi.transferWorker({
        employeeId: transferModal.assignment.employeeId,
        toProjectId: transferForm.toProjectId,
        effectiveDate: transferForm.effectiveDate,
        jobRole: transferForm.jobRole || transferModal.assignment.jobRole,
        workTeam: transferForm.workTeam,
        reason: transferForm.reason,
      });

      if (res.success) {
        setStatusMsg({ text: "Worker transferred to new site. Previous assignment archived to history.", type: "success" });
        setTransferModal({ open: false, assignment: null });
        await loadWorkerAssignments();
        await loadAvailableWorkers();
      } else {
        setStatusMsg({ text: res.error || "Transfer failed", type: "error" });
      }
    } catch (err) {
      setStatusMsg({ text: err.message || "Transfer failed", type: "error" });
    } finally {
      setWSubmitting(false);
    }
  };

  const handleEndWorkerAssignment = async (e) => {
    e.preventDefault();
    setWSubmitting(true);
    try {
      const res = await hrApi.endAssignment(endModal.assignment.id, {
        actualEndDate: endForm.actualEndDate,
        reason: endForm.reason,
      });

      if (res.success) {
        setStatusMsg({ text: "Worker assignment closed. Worker is now unassigned & available for new projects.", type: "success" });
        setEndModal({ open: false, assignment: null });
        await loadWorkerAssignments();
        await loadAvailableWorkers();
      } else {
        setStatusMsg({ text: res.error || "Failed to end assignment", type: "error" });
      }
    } catch (err) {
      setStatusMsg({ text: err.message || "Failed to end assignment", type: "error" });
    } finally {
      setWSubmitting(false);
    }
  };

  const openHistoryModal = async (assignment) => {
    try {
      const res = await hrApi.getWorkerAssignments(assignment.employeeId);
      setHistoryModal({
        open: true,
        worker: { name: assignment.workerName, code: assignment.workerCode, trade: assignment.workerTrade },
        history: res.success ? (res.data.assignments || res.data || []) : [],
      });
    } catch {
      setStatusMsg({ text: "Failed to load worker assignment history", type: "error" });
    }
  };

  /* ─────────────────────────────────────────────────────────────
     SYSTEM USERS ASSIGNMENT HANDLERS
  ───────────────────────────────────────────────────────────── */
  // Unassigned system users (strictly 0 assigned projects)
  const unassignedSysUsers = useMemo(() => {
    return sysUsers.filter((u) => !u.assignedProjects || u.assignedProjects.length === 0);
  }, [sysUsers]);

  // Open modal from top button: pre-select first unassigned user
  const openAssignUserModalFromButton = () => {
    const firstUnassigned = unassignedSysUsers[0] || null;
    setSelectedUserForModal(firstUnassigned?.id || "");
    setModalSelectedProjectIds([]);
    setAssignUserModal({ open: true, user: firstUnassigned });
  };

  // When changing the user dropdown inside the modal
  const handleModalUserChange = (userId) => {
    setSelectedUserForModal(userId);
    const targetUser = unassignedSysUsers.find((u) => u.id === userId) || sysUsers.find((u) => u.id === userId);
    setAssignUserModal((prev) => ({ ...prev, user: targetUser }));
    setModalSelectedProjectIds(targetUser ? (targetUser.assignedProjects || []).map((p) => p.id) : []);
  };

  // Toggle project in selection
  const toggleProjectForUser = (projId) => {
    const user = assignUserModal.user || sysUsers.find((u) => u.id === selectedUserForModal);
    const meta = user ? getRoleMeta(user.role) : null;
    const isMulti = meta?.multi ?? false;

    if (isMulti) {
      // Accountant: multiple projects toggle
      setModalSelectedProjectIds((prev) =>
        prev.includes(projId) ? prev.filter((id) => id !== projId) : [...prev, projId]
      );
    } else {
      // Single project: PM, Site Engineer, Supervisor, Procurement Officer
      setModalSelectedProjectIds((prev) => (prev.includes(projId) ? [] : [projId]));
    }
  };

  // Save system user project assignments
  const handleSaveUserAssignment = async (e) => {
    e.preventDefault();
    if (!selectedUserForModal) {
      setStatusMsg({ text: "Please select an unassigned system user to assign.", type: "error" });
      return;
    }
    if (modalSelectedProjectIds.length === 0) {
      setStatusMsg({ text: "Please select at least one target project for this user.", type: "error" });
      return;
    }

    setUSubmitting(true);
    setStatusMsg({ text: "", type: "" });
    try {
      const res = await hrApi.assignProjectsToSystemUser(selectedUserForModal, modalSelectedProjectIds);
      if (res.success) {
        const u = assignUserModal.user || sysUsers.find((x) => x.id === selectedUserForModal);
        setStatusMsg({ text: `Project assignments updated successfully for ${u?.fullName || "user"}.`, type: "success" });
        setAssignUserModal({ open: false, user: null });
        await loadSystemUsers();
      } else {
        setStatusMsg({ text: res.error || "Failed to update project assignment", type: "error" });
      }
    } catch (err) {
      setStatusMsg({ text: err.message || "Failed to update project assignment", type: "error" });
    } finally {
      setUSubmitting(false);
    }
  };

  // Transfer System User to another project
  const handleTransferUser = async (e) => {
    e.preventDefault();
    if (!transferUserForm.toProjectId) {
      setStatusMsg({ text: "Please select a destination project site.", type: "error" });
      return;
    }
    setUSubmitting(true);
    setStatusMsg({ text: "", type: "" });
    try {
      const u = transferUserModal.user;
      const targetProjectId = transferUserForm.toProjectId;
      const res = await hrApi.assignProjectsToSystemUser(u.id, [targetProjectId]);
      if (res.success) {
        setStatusMsg({
          text: `System user ${u.fullName} transferred to destination project successfully.`,
          type: "success",
        });
        setTransferUserModal({ open: false, user: null });
        await loadSystemUsers();
      } else {
        setStatusMsg({ text: res.error || "Failed to transfer system user", type: "error" });
      }
    } catch (err) {
      setStatusMsg({ text: err.message || "Failed to transfer system user", type: "error" });
    } finally {
      setUSubmitting(false);
    }
  };

  // Quick 1-click unassign for a system user
  const handleQuickUnassignUser = async (user) => {
    if (!window.confirm(`Are you sure you want to remove all project assignments for ${user.fullName}?`)) return;
    try {
      const res = await hrApi.assignProjectsToSystemUser(user.id, []);
      if (res.success) {
        setStatusMsg({ text: `All projects unassigned for ${user.fullName}.`, type: "success" });
        await loadSystemUsers();
      } else {
        setStatusMsg({ text: res.error || "Failed to unassign user", type: "error" });
      }
    } catch {
      setStatusMsg({ text: "Failed to unassign user", type: "error" });
    }
  };

  /* ─────────────────────────────────────────────────────────────
     FILTERED SYSTEM USERS
  ───────────────────────────────────────────────────────────── */
  const filteredSysUsers = useMemo(() => {
    let list = sysUsers;
    if (uSearch.trim()) {
      const q = uSearch.toLowerCase();
      list = list.filter(
        (u) =>
          u.fullName?.toLowerCase().includes(q) ||
          u.email?.toLowerCase().includes(q) ||
          u.phone?.includes(q) ||
          (u.assignedProjects || []).some((p) => p.projectName?.toLowerCase().includes(q))
      );
    }
    if (uRoleFilter) {
      list = list.filter((u) => u.role === uRoleFilter);
    }
    if (uAssignFilter === "ASSIGNED") {
      list = list.filter((u) => (u.assignedProjects || []).length > 0);
    } else if (uAssignFilter === "UNASSIGNED") {
      list = list.filter((u) => !u.assignedProjects || u.assignedProjects.length === 0);
    }
    return list;
  }, [sysUsers, uSearch, uRoleFilter, uAssignFilter]);

  // Selected user meta inside the assignment modal
  const activeModalUser = assignUserModal.user || sysUsers.find((u) => u.id === selectedUserForModal);
  const activeModalUserMeta = activeModalUser ? getRoleMeta(activeModalUser.role) : null;

  return (
    <div className="w-full space-y-6">

      {/* ── Section Switcher ── */}
      <div className="w-full flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
        <div className={`p-1.5 rounded-2xl border flex items-center gap-1.5 ${isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-xs"
          }`}>
          <button
            type="button"
            onClick={() => setActiveSection("workers")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${activeSection === "workers"
                ? "bg-[#2563eb] text-white shadow-md shadow-blue-600/25"
                : isDark ? "text-slate-400 hover:text-white" : "text-slate-600 hover:text-slate-900"
              }`}
          >
            <HardHat className="w-4 h-4" />
            <span>Site Workers</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${activeSection === "workers"
                ? "bg-white/20 text-white"
                : isDark ? "bg-slate-800 text-slate-300" : "bg-slate-100 text-slate-600"
              }`}>
              {wMetrics.activeAssignments}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection("system-users")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${activeSection === "system-users"
                ? "bg-[#2daebf] text-white shadow-md shadow-cyan-600/25"
                : isDark ? "text-slate-400 hover:text-white" : "text-slate-600 hover:text-slate-900"
              }`}
          >
            <Shield className="w-4 h-4" />
            <span>System Users</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${activeSection === "system-users"
                ? "bg-white/20 text-white"
                : isDark ? "bg-slate-800 text-slate-300" : "bg-slate-100 text-slate-600"
              }`}>
              {sysUsers.filter((u) => (u.assignedProjects || []).length > 0).length} / {sysUsers.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection("accountants")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${activeSection === "accountants"
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/25"
                : isDark ? "text-slate-400 hover:text-white" : "text-slate-600 hover:text-slate-900"
              }`}
          >
            <Briefcase className="w-4 h-4" />
            <span>Accountant Assignments</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${activeSection === "accountants"
                ? "bg-white/20 text-white"
                : isDark ? "bg-slate-800 text-slate-300" : "bg-slate-100 text-slate-600"
              }`}>
              {accData.projects.filter((p) => p.accountant).length} / {accData.projects.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection("requests")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${activeSection === "requests"
                ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/25"
                : isDark ? "text-slate-400 hover:text-white" : "text-slate-600 hover:text-slate-900"
              }`}
          >
            <Users className="w-4 h-4" />
            <span>Workforce Requests</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${activeSection === "requests"
                ? "bg-white/20 text-white"
                : isDark ? "bg-slate-800 text-slate-300" : "bg-slate-100 text-slate-600"
              }`}>
              {workforceRequests.length}
            </span>
          </button>
        </div>
      </div>

      {/* Global Notifications */}
      {statusMsg.text && (
        <div
          className={`p-4 rounded-2xl border text-xs sm:text-sm font-semibold flex items-center justify-between shadow-sm animate-in fade-in ${statusMsg.type === "success"
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
              : "bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400"
            }`}
        >
          <div className="flex items-center gap-2">
            {statusMsg.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{statusMsg.text}</span>
          </div>
          <button onClick={() => setStatusMsg({ text: "", type: "" })} className="p-1 hover:opacity-75">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          SECTION 1: SITE WORKERS ASSIGNMENT
      ══════════════════════════════════════════════════════════════ */}
      {activeSection === "workers" && (
        <div className="w-full space-y-5">
          {/* Summary Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className={`p-4 rounded-2xl border ${isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Deployed Workers</span>
                <Users className="w-4 h-4 text-blue-500" />
              </div>
              <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">{wMetrics.activeAssignments}</p>
              <p className="text-[10px] text-slate-500 mt-0.5">Currently active on construction site projects</p>
            </div>

            <div className={`p-4 rounded-2xl border ${isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-purple-400">Available Unassigned Workers</span>
                <HardHat className="w-4 h-4 text-purple-500" />
              </div>
              <p className="text-2xl font-black text-purple-600 dark:text-purple-400 mt-1">{unassignedWorkers.length}</p>
              <p className="text-[10px] text-slate-500 mt-0.5">Ready for project deployment</p>
            </div>

            <div className={`p-4 rounded-2xl border ${isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">Active Site Projects</span>
                <Building2 className="w-4 h-4 text-emerald-500" />
              </div>
              <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">{projects.length}</p>
              <p className="text-[10px] text-slate-500 mt-0.5">Destinations for worker deployment</p>
            </div>
          </div>

          {/* Controls Bar: Search, Filters & "Assign Worker" Button */}
          <div className={`p-4 rounded-2xl border flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 ${isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-sm"
            }`}>
            <div className="flex flex-1 flex-col sm:flex-row items-stretch sm:items-center gap-3">
              {/* Search */}
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search by worker name, code, trade, or project..."
                  value={wSearch}
                  onChange={(e) => setWSearch(e.target.value)}
                  className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${isDark ? "bg-slate-800/80 border-slate-700 text-white placeholder-slate-500" : "bg-slate-50 border-slate-200 text-slate-900"
                    }`}
                />
              </div>

              {/* Status Filter */}
              <select
                value={wStatusFilter}
                onChange={(e) => setWStatusFilter(e.target.value)}
                className={`px-3 py-2.5 rounded-xl border text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${isDark ? "bg-slate-800/80 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"
                  }`}
              >
                <option value="ACTIVE">Active Deployments Only</option>
                <option value="COMPLETED">Completed / Closed</option>
                <option value="ALL">All Assignment History</option>
              </select>

              {/* Project Filter */}
              <select
                value={wProjectFilter}
                onChange={(e) => setWProjectFilter(e.target.value)}
                className={`px-3 py-2.5 rounded-xl border text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${isDark ? "bg-slate-800/80 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"
                  }`}
              >
                <option value="ALL">All Construction Projects</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.projectName} {p.projectCode ? `(${p.projectCode})` : ""}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => { loadWorkerAssignments(); loadAvailableWorkers(); }}
                className={`p-2.5 rounded-xl border transition-all ${isDark ? "bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700" : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                  }`}
                title="Refresh worker assignments"
              >
                <RefreshCw className={`w-4 h-4 ${wLoading ? "animate-spin text-blue-500" : ""}`} />
              </button>

              <button
                type="button"
                onClick={() => {
                setActiveRequestContext(null);
                setWorkerSearchInModal("");
                if (searchParams.get("section") === "requests") {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.delete("section");
        return next;
      }, { replace: true });
    }
    setActiveSection("workers");
    setAssignWorkerModal(true);
              }}
                className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 dark:bg-slate-700 dark:hover:bg-slate-600 text-white text-xs sm:text-sm font-medium shadow-xs transition-all cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>Assign Worker</span>
              </button>
            </div>
          </div>

          {/* Workers Assignment Table */}
          <div className={`rounded-2xl border overflow-hidden ${isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
            {wLoading ? (
              <div className="py-20 flex flex-col items-center justify-center gap-3">
                <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                <p className="text-xs font-semibold text-slate-400">Loading worker assignments...</p>
              </div>
            ) : workerAssignments.length === 0 ? (
              <div className="py-20 text-center text-slate-400">
                <HardHat className="w-10 h-10 mx-auto mb-2 opacity-30" />
                <p className="text-sm font-semibold">No worker assignments match your current filters</p>
                <p className="text-xs text-slate-500 mt-1">Click "Assign Worker to Project" above to deploy an available worker.</p>
              </div>
            ) : (
              <div className="overflow-x-auto w-full">
                <table className="w-full text-left text-sm border-collapse min-w-[750px]">
                  <thead>
                    <tr className={`border-b text-[11px] font-bold uppercase tracking-wider ${isDark ? "border-slate-800 bg-slate-900/60 text-slate-400" : "border-slate-100 bg-slate-50/70 text-slate-500"
                      }`}>
                      <th className="py-3 px-4">Worker &amp; Code</th>
                      <th className="py-3 px-4">Trade / Specialization</th>
                      <th className="py-3 px-4">Assigned Project Site</th>
                      <th className="py-3 px-4">Work Team &amp; Role</th>
                      <th className="py-3 px-4">Start Date</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${isDark ? "divide-slate-800/80" : "divide-slate-100"}`}>
                    {workerAssignments.map((a) => (
                      <tr key={a.id} className={`transition-colors ${isDark ? "hover:bg-slate-800/40" : "hover:bg-slate-50/80"}`}>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-sm">
                              {a.workerName?.charAt(0) || "W"}
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold text-slate-900 dark:text-slate-100 truncate">{a.workerName}</p>
                              <p className="text-[11px] font-mono text-slate-400">{a.workerCode || "—"}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 font-semibold text-xs text-slate-700 dark:text-slate-300">
                          {a.workerTrade}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400">
                            <Building2 className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate max-w-[170px]">{a.projectName}</span>
                          </div>
                          {a.projectLocation && (
                            <p className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                              <MapPin className="w-2.5 h-2.5" />
                              <span className="truncate max-w-[150px]">{a.projectLocation}</span>
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-xs font-medium text-slate-800 dark:text-slate-200 block">
                            {a.workTeam || "Main Team"}
                          </span>
                          <span className="text-[10px] text-slate-400">{a.jobRole || a.workerTrade}</span>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                          {a.startDate ? new Date(a.startDate).toLocaleDateString() : "—"}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${a.status === "ACTIVE"
                              ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                              : "bg-slate-500/10 text-slate-400 border-slate-500/20"
                            }`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${a.status === "ACTIVE" ? "bg-emerald-500" : "bg-slate-400"}`} />
                            {a.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {a.status === "ACTIVE" && (
                              <>
                                <button
                                  onClick={() => {
                                    setTransferModal({ open: true, assignment: a });
                                    setTransferForm({
                                      toProjectId: "",
                                      effectiveDate: new Date().toISOString().split("T")[0],
                                      jobRole: a.jobRole || a.workerTrade,
                                      workTeam: a.workTeam || "Structure Crew",
                                      reason: "",
                                    });
                                  }}
                                  className="flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 hover:bg-amber-500/20 transition-all"
                                  title="Transfer to another site project"
                                >
                                  <ArrowRightLeft className="w-3.5 h-3.5" />
                                  <span>Transfer</span>
                                </button>
                                <button
                                  onClick={() => {
                                    setEndModal({ open: true, assignment: a });
                                    setEndForm({
                                      actualEndDate: new Date().toISOString().split("T")[0],
                                      reason: "Site milestone completed",
                                    });
                                  }}
                                  className="flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 hover:bg-rose-500/20 transition-all"
                                  title="End site assignment"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                  <span>End</span>
                                </button>
                              </>
                            )}
                            <button
                              onClick={() => openHistoryModal(a)}
                              className={`p-1.5 rounded-lg border text-xs transition-all ${isDark ? "bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700" : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                                }`}
                              title="View assignment audit history"
                            >
                              <Clock className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          SECTION 4: PM-APPROVED WORKFORCE REQUESTS
      ══════════════════════════════════════════════════════════════ */}
      {activeSection === "requests" && (
        <div className="w-full space-y-5">
          <div className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                PM-Approved Workforce Requests
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Workforce requests submitted by Site Engineers and approved by Project Managers for HR staffing &amp; deployment.
              </p>
            </div>
            <button
              type="button"
              onClick={() => loadWorkforceRequests(true)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold ${
                isDark ? "bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700" : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
              }`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${reqLoading ? "animate-spin text-emerald-500" : ""}`} />
              <span>Refresh</span>
            </button>
          </div>

          <div className={`rounded-2xl border overflow-hidden ${isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
            {reqLoading ? (
              <div className="py-16 flex flex-col items-center justify-center gap-3">
                <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
                <p className="text-xs font-semibold text-slate-400">Loading workforce requests...</p>
              </div>
            ) : workforceRequests.length === 0 ? (
              <div className="py-16 text-center text-slate-400">
                <Users className="w-10 h-10 mx-auto mb-2 opacity-30" />
                <p className="text-sm font-semibold">No PM-approved workforce requests yet</p>
                <p className="text-xs text-slate-500 mt-1">
                  Approved workforce requests from Project Managers will appear here automatically.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto w-full">
                <table className="w-full text-left text-xs border-collapse min-w-[820px]">
                  <thead>
                    <tr className={`border-b text-[11px] font-bold uppercase tracking-wider ${isDark ? "border-slate-800 bg-slate-900/60 text-slate-400" : "border-slate-100 bg-slate-50/70 text-slate-500"}`}>
                      <th className="py-3 px-4">Request</th>
                      <th className="py-3 px-4">Project / Activity</th>
                      <th className="py-3 px-4">Trade / Workers Approved</th>
                      <th className="py-3 px-4">Requested / Approved By</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Approved On</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${isDark ? "divide-slate-800/80" : "divide-slate-100"}`}>
                    {workforceRequests.map((req) => (
                      <tr key={req.itemId} className={`transition-colors ${isDark ? "hover:bg-slate-800/40" : "hover:bg-slate-50/80"}`}>
                        <td className="py-3 px-4">
                          <p className="font-mono font-bold text-slate-900 dark:text-white">{req.requestNumber}</p>
                          {req.reason && <p className="text-[11px] text-slate-400 mt-0.5 max-w-[200px] truncate">{req.reason}</p>}
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-bold text-blue-600 dark:text-blue-400">{req.projectName}</p>
                          <p className="text-[11px] text-slate-500 mt-0.5">{req.activityTitle || "General site activity"}</p>
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-bold text-slate-900 dark:text-white">{req.resourceName}</p>
                          <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                            {req.approvedQuantity} {req.unit || "workers"} approved
                            {req.requestedQuantity !== req.approvedQuantity ? ` (of ${req.requestedQuantity} requested)` : ""}
                          </p>
                        </td>
                        <td className="py-3 px-4">
                          <p className="text-slate-700 dark:text-slate-300 font-semibold">SE: {req.requestedByName || "Site Engineer"}</p>
                          <p className="text-[11px] text-slate-400">PM: {req.reviewedByName || "Project Manager"}</p>
                        </td>
                        <td className="py-3 px-4">
                          {req.hrStatus === "APPROVED" ? (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20">
                              APPROVED
                            </span>
                          ) : req.hrStatus === "PARTIALLY_ASSIGNED" ? (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20">
                              PARTIAL ({req.assignedQuantity}/{req.approvedQuantity})
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20">
                              PENDING
                            </span>
                          )}
                          {req.reviewNotes && (
                            <p className="text-[10px] text-slate-400 mt-1 max-w-[160px] truncate">{req.reviewNotes}</p>
                          )}
                        </td>
                        <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                          {req.reviewedAt ? new Date(req.reviewedAt).toLocaleDateString() : "—"}
                        </td>
                        <td className="py-3 px-4 text-right">
                          {req.hrStatus === "APPROVED" ? (
                            <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-xs font-bold">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Assigned</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleAssignFromRequest(req)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-xs"
                            >
                              <UserPlus className="w-3.5 h-3.5" />
                              <span>Assign Worker</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          SECTION 2: SYSTEM USERS PROJECT ASSIGNMENT
      ══════════════════════════════════════════════════════════════ */}
      {activeSection === "system-users" && (
        <div className="w-full space-y-5">
          {/* Policy Overview Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {HR_CREATABLE_ROLES.map((r) => {
              const count = sysUsers.filter((u) => u.role === r.role).length;
              const assignedCount = sysUsers.filter((u) => u.role === r.role && (u.assignedProjects || []).length > 0).length;
              return (
                <div
                  key={r.role}
                  className={`p-3.5 rounded-2xl border transition-all ${isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-sm"
                    }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className={`text-[11px] font-bold ${r.color}`}>{r.label}</span>
                    <span className={`text-[10px] font-black px-1.5 py-0.5 rounded-md ${r.bg} ${r.color}`}>
                      {assignedCount}/{count}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1 leading-tight line-clamp-2">{r.desc}</p>
                  <span className={`text-[9px] font-bold mt-2 inline-block px-1.5 py-0.5 rounded ${r.multi
                      ? "bg-indigo-500/15 text-indigo-400 border border-indigo-500/30"
                      : "bg-slate-500/10 text-slate-400 border border-slate-500/20"
                    }`}>
                    {r.multi ? "Multi-Project Allowed" : "Single Project Scope"}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Controls Bar: Search, Filters & "Assign System User" Button */}
          <div className={`p-4 rounded-2xl border flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 ${isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-sm"
            }`}>
            <div className="flex flex-1 flex-col sm:flex-row items-stretch sm:items-center gap-3">
              {/* Search */}
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search system staff by name, email, phone or project..."
                  value={uSearch}
                  onChange={(e) => setUSearch(e.target.value)}
                  className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 ${isDark ? "bg-slate-800/80 border-slate-700 text-white placeholder-slate-500" : "bg-slate-50 border-slate-200 text-slate-900"
                    }`}
                />
              </div>

              {/* Role Filter */}
              <select
                value={uRoleFilter}
                onChange={(e) => setURoleFilter(e.target.value)}
                className={`px-3 py-2.5 rounded-xl border text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 ${isDark ? "bg-slate-800/80 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"
                  }`}
              >
                <option value="">All Operational Roles</option>
                {HR_CREATABLE_ROLES.map((r) => (
                  <option key={r.role} value={r.role}>{r.label}</option>
                ))}
              </select>

              {/* Assignment Status Filter */}
              <select
                value={uAssignFilter}
                onChange={(e) => setUAssignFilter(e.target.value)}
                className={`px-3 py-2.5 rounded-xl border text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 ${isDark ? "bg-slate-800/80 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"
                  }`}
              >
                <option value="ALL">All Staff</option>
                <option value="UNASSIGNED">Unassigned Only (Needs Project)</option>
                <option value="ASSIGNED">Assigned Staff</option>
              </select>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={loadSystemUsers}
                className={`p-2.5 rounded-xl border transition-all ${isDark ? "bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700" : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                  }`}
                title="Refresh system users"
              >
                <RefreshCw className={`w-4 h-4 ${uLoading ? "animate-spin text-teal-500" : ""}`} />
              </button>

              <button
                type="button"
                onClick={openAssignUserModalFromButton}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs sm:text-sm font-bold shadow-md shadow-teal-600/25 transition-all hover:scale-[1.02]"
              >
                <Layers className="w-4 h-4" />
                <span>Assign System User</span>
              </button>
            </div>
          </div>

          {/* System Users Assignment Table */}
          <div className={`rounded-2xl border overflow-hidden ${isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
            {uLoading ? (
              <div className="py-20 flex flex-col items-center justify-center gap-3">
                <div className="w-8 h-8 border-2 border-teal-500 border-t-transparent rounded-full animate-spin" />
                <p className="text-xs font-semibold text-slate-400">Loading system users...</p>
              </div>
            ) : filteredSysUsers.length === 0 ? (
              <div className="py-20 text-center text-slate-400">
                <Shield className="w-10 h-10 mx-auto mb-2 opacity-30" />
                <p className="text-sm font-semibold">No system staff users match your current filters</p>
                <p className="text-xs text-slate-500 mt-1">Adjust filters or assign project scopes using the button above.</p>
              </div>
            ) : (
              <div className="overflow-x-auto w-full">
                <table className="w-full text-left text-sm border-collapse min-w-[700px]">
                  <thead>
                    <tr className={`border-b text-[11px] font-bold uppercase tracking-wider ${isDark ? "border-slate-800 bg-slate-900/60 text-slate-400" : "border-slate-100 bg-slate-50/70 text-slate-500"
                      }`}>
                      <th className="py-3 px-4">Staff Member</th>
                      <th className="py-3 px-4">Role &amp; Policy</th>
                      <th className="py-3 px-4">Assigned Project(s)</th>
                      <th className="py-3 px-4">Phone</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${isDark ? "divide-slate-800/80" : "divide-slate-100"}`}>
                    {filteredSysUsers.map((u) => {
                      const meta = getRoleMeta(u.role);
                      const assigned = u.assignedProjects || [];
                      const isAssigned = assigned.length > 0;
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
                          <td className="py-3 px-4 align-middle">
                            <div className="flex items-center gap-1.5 whitespace-nowrap">
                              {isAssigned ? (
                                <span
                                  key={assigned[0].id}
                                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border inline-flex items-center gap-1 max-w-[190px] truncate ${isDark ? "bg-slate-800 border-slate-700 text-slate-300" : "bg-slate-50 border-slate-200 text-slate-700"
                                    }`}
                                  title={assigned.map((p) => `${p.projectName}${p.projectCode ? ` (${p.projectCode})` : ""}`).join(", ")}
                                >
                                  <Building2 className="w-3 h-3 text-blue-500 shrink-0" />
                                  <span className="truncate">{assigned[0].projectName}</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-xs text-amber-500 dark:text-amber-400 font-semibold bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20 whitespace-nowrap">
                                  <AlertCircle className="w-3 h-3 shrink-0" />
                                  Unassigned (No Project)
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-4 align-middle text-xs font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                            {u.phone || "—"}
                          </td>
                          <td className="py-3 px-4 align-middle">
                            <span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${isAssigned
                                ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                                : "bg-amber-500/10 text-amber-500 border-amber-500/20"
                              }`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${isAssigned ? "bg-emerald-500" : "bg-amber-500"}`} />
                              {isAssigned ? "Assigned" : "Available"}
                            </span>
                          </td>
                          <td className="py-3 px-4 align-middle text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {/* Assign action for unassigned system users */}
                              {!isAssigned && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedUserForModal(u.id);
                                    setModalSelectedProjectIds([]);
                                    setAssignUserModal({ open: true, user: u });
                                  }}
                                  className="flex items-center gap-1 py-1.5 px-2.5 rounded-lg text-xs font-bold bg-teal-500/10 hover:bg-teal-500/20 text-teal-600 dark:text-teal-400 border border-teal-500/20 transition-all"
                                  title="Assign to project"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                  <span>Assign</span>
                                </button>
                              )}

                              {/* Transfer action for assigned system users */}
                              {isAssigned && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setTransferUserModal({ open: true, user: u });
                                    setTransferUserForm({
                                      toProjectId: "",
                                      effectiveDate: new Date().toISOString().split("T")[0],
                                      reason: "",
                                    });
                                  }}
                                  className="flex items-center gap-1 py-1.5 px-2.5 rounded-lg text-xs font-bold bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/20 transition-all"
                                  title="Transfer user to another project"
                                >
                                  <ArrowRightLeft className="w-3.5 h-3.5" />
                                  <span>Transfer</span>
                                </button>
                              )}

                              {/* Unassign button */}
                              {isAssigned && (
                                <button
                                  type="button"
                                  onClick={() => handleQuickUnassignUser(u)}
                                  className="p-1.5 rounded-lg border border-rose-500/20 text-rose-500 hover:bg-rose-500/10 transition-all text-xs"
                                  title="Unassign from all projects"
                                >
                                  <X className="w-3.5 h-3.5" />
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
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          SECTION 3: ACCOUNTANT PROJECT ASSIGNMENTS & HISTORY
      ══════════════════════════════════════════════════════════════ */}
      {activeSection === "accountants" && (
        <div className="w-full space-y-6">
          {/* Assign Multiple Projects to an Accountant */}
          <div className={`p-5 rounded-2xl border ${isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">Assign Projects to Accountant</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  One Accountant can manage two or more active projects, while each project has one active responsible Accountant. Selecting a project owned by another Accountant will reassign it and record history.
                </p>
              </div>
              <button
                type="button"
                onClick={loadAccountantAssignments}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold ${isDark ? "border-slate-700 text-slate-300 hover:bg-slate-800" : "border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${accLoading ? "animate-spin" : ""}`} />
                <span>Refresh</span>
              </button>
            </div>

            <form onSubmit={handleSaveAccountantProjects} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Select Accountant *
                  </label>
                  <select
                    value={selectedAccountantId}
                    onChange={(e) => handleSelectAccountantForAssign(e.target.value)}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${isDark ? "bg-slate-800/80 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
                      }`}
                  >
                    <option value="">-- Select an Accountant --</option>
                    {accData.accountants.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.fullName} ({acc.email}) — {(acc.assignedProjects || []).length} project(s)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Assignment / Reassignment Notes
                  </label>
                  <input
                    type="text"
                    value={accAssignNotes}
                    onChange={(e) => setAccAssignNotes(e.target.value)}
                    placeholder="Optional reason or handover note..."
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${isDark ? "bg-slate-800/80 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
                      }`}
                  />
                </div>
              </div>

              {selectedAccountantId && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-400">
                      Select Projects ({accSelectedProjectIds.length} selected)
                    </label>
                    {accSelectedProjectIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setAccSelectedProjectIds([])}
                        className="text-[11px] font-semibold text-rose-500 hover:underline"
                      >
                        Clear All
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-64 overflow-y-auto p-1">
                    {accData.projects.map((p) => {
                      const checked = accSelectedProjectIds.includes(p.id);
                      const otherOwner = p.accountant && p.accountant.id !== selectedAccountantId ? p.accountant : null;
                      return (
                        <label
                          key={p.id}
                          className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-all ${checked
                              ? "border-indigo-500 bg-indigo-500/10"
                              : isDark
                                ? "border-slate-700/70 bg-slate-800/40 hover:border-slate-600"
                                : "border-slate-200 bg-slate-50/70 hover:border-slate-300"
                            }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleAccProject(p.id)}
                            className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{p.projectName}</p>
                            <p className="text-[11px] text-slate-500 truncate">{p.projectCode} • {p.location}</p>
                            {otherOwner && (
                              <p className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 mt-1">
                                Currently: {otherOwner.fullName} {checked ? "(will reassign)" : ""}
                              </p>
                            )}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                  <div className="mt-4 flex justify-end">
                    <button
                      type="submit"
                      disabled={accSubmitting}
                      className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm disabled:opacity-50"
                    >
                      {accSubmitting ? "Saving..." : "Save Accountant Assignments"}
                    </button>
                  </div>
                </div>
              )}
            </form>
          </div>

          {/* Project-by-Project Responsible Accountant */}
          <div className={`rounded-2xl border overflow-hidden ${isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Project Responsible Accountants (1 Active Accountant per Project)</h3>
              <span className="text-xs text-slate-500">{accData.projects.length} projects</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className={`border-b ${isDark ? "border-slate-800 bg-slate-900/40 text-slate-400" : "border-slate-200 bg-slate-50 text-slate-500"}`}>
                    <th className="py-3 px-4 font-bold uppercase">Project</th>
                    <th className="py-3 px-4 font-bold uppercase">Code</th>
                    <th className="py-3 px-4 font-bold uppercase">Status</th>
                    <th className="py-3 px-4 font-bold uppercase">Responsible Accountant</th>
                    <th className="py-3 px-4 font-bold uppercase">Assigned Date</th>
                    <th className="py-3 px-4 font-bold uppercase text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {accData.projects.map((p) => (
                    <tr key={p.id} className={isDark ? "hover:bg-slate-800/30" : "hover:bg-slate-50"}>
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">{p.projectName}</td>
                      <td className="py-3 px-4 text-slate-500 font-mono">{p.projectCode}</td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-500/10 text-slate-600 dark:text-slate-300">
                          {p.status}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        {p.accountant ? (
                          <div>
                            <p className="font-semibold text-indigo-600 dark:text-indigo-400">{p.accountant.fullName}</p>
                            <p className="text-[11px] text-slate-500">{p.accountant.email}</p>
                          </div>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-600">
                            Unassigned
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-500">
                        {p.assignedAt ? new Date(p.assignedAt).toLocaleDateString() : "—"}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            setReassignModal({
                              open: true,
                              project: p,
                              accountantId: p.accountant?.id || "",
                              notes: "",
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 hover:bg-indigo-500/20 font-semibold"
                        >
                          <ArrowRightLeft className="w-3.5 h-3.5" />
                          <span>{p.accountant ? "Reassign" : "Assign"}</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Assignment History */}
          <div className={`rounded-2xl border overflow-hidden ${isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Accountant Assignment History</h3>
              <span className="text-xs text-slate-500">{accData.history.length} records</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className={`border-b ${isDark ? "border-slate-800 bg-slate-900/40 text-slate-400" : "border-slate-200 bg-slate-50 text-slate-500"}`}>
                    <th className="py-3 px-4 font-bold uppercase">Project</th>
                    <th className="py-3 px-4 font-bold uppercase">Accountant</th>
                    <th className="py-3 px-4 font-bold uppercase">Status</th>
                    <th className="py-3 px-4 font-bold uppercase">Assigned</th>
                    <th className="py-3 px-4 font-bold uppercase">Unassigned</th>
                    <th className="py-3 px-4 font-bold uppercase">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {accData.history.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500">
                        No accountant assignment history recorded yet.
                      </td>
                    </tr>
                  ) : (
                    accData.history.map((h) => (
                      <tr key={h.id} className={isDark ? "hover:bg-slate-800/30" : "hover:bg-slate-50"}>
                        <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                          {h.project?.projectName || "—"}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300">
                          {h.user?.fullName || "—"}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${h.status === "ACTIVE"
                                ? "bg-emerald-500/10 text-emerald-600"
                                : "bg-slate-500/10 text-slate-500"
                              }`}
                          >
                            {h.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-500">
                          {h.assignedAt ? new Date(h.assignedAt).toLocaleDateString() : "—"}
                          {h.assignedBy?.fullName ? ` (${h.assignedBy.fullName})` : ""}
                        </td>
                        <td className="py-3 px-4 text-slate-500">
                          {h.unassignedAt ? new Date(h.unassignedAt).toLocaleDateString() : "—"}
                          {h.unassignedBy?.fullName ? ` (${h.unassignedBy.fullName})` : ""}
                        </td>
                        <td className="py-3 px-4 text-slate-500 max-w-xs truncate">{h.notes || "—"}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Reassign Project Accountant Modal */}
      {reassignModal.open && reassignModal.project && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className={`w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden ${isDark ? "bg-[#0b172d] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"
            }`}>
            <div className="px-5 py-4 border-b border-slate-700/40 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base">Assign / Reassign Accountant</h3>
                <p className="text-xs text-slate-400">{reassignModal.project.projectName}</p>
              </div>
              <button
                type="button"
                onClick={() => setReassignModal({ open: false, project: null, accountantId: "", notes: "" })}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleReassignProjectAccountant} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Responsible Accountant
                </label>
                <select
                  value={reassignModal.accountantId}
                  onChange={(e) => setReassignModal((prev) => ({ ...prev, accountantId: e.target.value }))}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm ${isDark ? "bg-slate-800/80 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
                    }`}
                >
                  <option value="">-- Unassign Project Accountant --</option>
                  {accData.accountants.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.fullName} ({acc.email})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Reassignment Notes
                </label>
                <input
                  type="text"
                  value={reassignModal.notes}
                  onChange={(e) => setReassignModal((prev) => ({ ...prev, notes: e.target.value }))}
                  placeholder="Reason for assignment or reassignment..."
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm ${isDark ? "bg-slate-800/80 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
                    }`}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReassignModal({ open: false, project: null, accountantId: "", notes: "" })}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={accSubmitting}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold disabled:opacity-50"
                >
                  {accSubmitting ? "Saving..." : "Confirm Assignment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          MODAL 1: ASSIGN WORKER(S) TO PROJECT (MULTI-SELECT AVAILABLE WORKERS)
      ══════════════════════════════════════════════════════════════ */}
      {assignWorkerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className={`w-full max-w-2xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[92vh] ${isDark ? "bg-[#0b172d] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"
            }`}>
            {/* Header */}
            <div className="px-5 py-4 border-b border-slate-700/40 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-blue-600/10 text-blue-500 border border-blue-500/20">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base">Assign Workers to Project</h3>
                  <p className="text-xs text-slate-400">Select one or more available unassigned workers and deploy them to an active construction site</p>
                </div>
              </div>
              <button
                onClick={() => {
                  setAssignWorkerModal(false);
                  setActiveRequestContext(null);
                }}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleCreateWorkerAssignment} className="p-5 space-y-4 overflow-y-auto flex-1 text-xs">
              {activeRequestContext && (
                <div className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2 ${
                  isDark ? "bg-blue-500/10 border-blue-500/30 text-blue-300" : "bg-blue-50 border-blue-200 text-blue-800"
                }`}>
                  <div>
                    <p className="font-bold">
                      Fulfilling {activeRequestContext.requestNumber} · {activeRequestContext.resourceName} ({activeRequestContext.approvedQuantity} approved)
                    </p>
                    <p className="text-[11px] opacity-80">
                      {activeRequestContext.projectName}{activeRequestContext.activityTitle ? ` · ${activeRequestContext.activityTitle}` : ""}
                    </p>
                  </div>
                  {workerSearchInModal && (
                    <button
                      type="button"
                      onClick={() => setWorkerSearchInModal("")}
                      className="text-[11px] font-bold underline"
                    >
                      Show all available trades
                    </button>
                  )}
                </div>
              )}
              {/* 1. Multi-Select Available Workers */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Select Available Workers ({unassignedWorkers.length} available) <span className="text-rose-500">*</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-500 border border-blue-500/30">
                      {createWorkerForm.workerIds.length} selected
                    </span>
                    <button
                      type="button"
                      onClick={selectAllFilteredWorkers}
                      disabled={filteredAvailableWorkers.length === 0}
                      className="text-[11px] font-bold px-2.5 py-1 rounded-lg border border-blue-500/30 bg-blue-500/10 text-blue-500 hover:bg-blue-500/20 disabled:opacity-40 transition-colors"
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      onClick={deselectAllWorkers}
                      disabled={createWorkerForm.workerIds.length === 0}
                      className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border disabled:opacity-40 transition-colors ${
                        isDark ? "border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700" : "border-slate-200 bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      Deselect All
                    </button>
                  </div>
                </div>

                {/* Search Available Workers */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={workerSearchInModal}
                    onChange={(e) => setWorkerSearchInModal(e.target.value)}
                    placeholder="Search available workers by name, code, or trade..."
                    className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                      isDark ? "bg-slate-800/80 border-slate-700 text-white placeholder-slate-500" : "bg-slate-50 border-slate-200 text-slate-900"
                    }`}
                  />
                </div>

                {/* Scrollable Checkbox List */}
                <div className={`rounded-xl border max-h-56 overflow-y-auto divide-y ${
                  isDark ? "border-slate-800 bg-slate-900/40 divide-slate-800/70" : "border-slate-200 bg-slate-50/50 divide-slate-200/70"
                }`}>
                  {unassignedWorkers.length === 0 ? (
                    <div className="p-4 text-center text-amber-500 text-xs">
                      All workers are currently deployed! Register new workers under the Workers tab first.
                    </div>
                  ) : filteredAvailableWorkers.length === 0 ? (
                    <div className="p-4 text-center text-slate-400 text-xs">
                      No available workers match "{workerSearchInModal}".
                    </div>
                  ) : (
                    filteredAvailableWorkers.map((w) => {
                      const isSelected = createWorkerForm.workerIds.includes(w.id);
                      return (
                        <label
                          key={w.id}
                          className={`flex items-center justify-between gap-3 px-3.5 py-2.5 cursor-pointer transition-colors ${
                            isSelected
                              ? isDark
                                ? "bg-blue-500/15"
                                : "bg-blue-50"
                              : isDark
                              ? "hover:bg-slate-800/60"
                              : "hover:bg-white"
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleWorkerSelection(w.id)}
                              className="w-4 h-4 rounded border-slate-400 text-blue-600 focus:ring-blue-500 shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-bold text-slate-900 dark:text-white truncate">
                                  {w.fullName}
                                </span>
                                <span className="text-[11px] font-mono text-slate-400">
                                  ({w.employeeCode || "No Code"})
                                </span>
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-500/10 text-slate-500 dark:text-slate-300 border border-slate-500/20">
                              {w.trade || "GENERAL"}
                            </span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-500 dark:text-indigo-400 border border-indigo-500/20">
                              {w.employmentType || "DAILY_LABORER"}
                            </span>
                          </div>
                        </label>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Target Project */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Destination Project Site <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={createWorkerForm.projectId}
                  onChange={(e) => setCreateWorkerForm({ ...createWorkerForm, projectId: e.target.value })}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${isDark ? "bg-slate-800/80 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
                    }`}
                >
                  <option value="">-- Choose target construction site --</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.projectName} {p.projectCode ? `(${p.projectCode})` : ""} — {p.location || "Site"}
                    </option>
                  ))}
                </select>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Deployment Notes
                </label>
                <textarea
                  rows={2}
                  value={createWorkerForm.notes}
                  onChange={(e) => setCreateWorkerForm({ ...createWorkerForm, notes: e.target.value })}
                  placeholder="e.g. Assigned to 4th floor concrete pouring shift"
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${isDark ? "bg-slate-800/80 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
                    }`}
                />
              </div>

              {/* Footer */}
              <div className="pt-3 border-t border-slate-700/40 flex items-center justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setAssignWorkerModal(false)}
                  className={`px-4 py-2.5 rounded-xl border text-xs font-semibold ${isDark ? "bg-slate-800 border-slate-700 text-slate-300" : "bg-slate-100 border-slate-200 text-slate-700"
                    }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    wSubmitting ||
                    unassignedWorkers.length === 0 ||
                    createWorkerForm.workerIds.length === 0 ||
                    !createWorkerForm.projectId
                  }
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-md shadow-blue-600/25 transition-all disabled:opacity-50"
                >
                  {wSubmitting
                    ? "Deploying..."
                    : `Deploy Workers to Site${createWorkerForm.workerIds.length > 0 ? ` (${createWorkerForm.workerIds.length})` : ""}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          MODAL 2: ASSIGN SYSTEM USER (ONLY UNASSIGNED IN DROPDOWN)
      ══════════════════════════════════════════════════════════════ */}
      {assignUserModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className={`w-full max-w-lg rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[90vh] ${isDark ? "bg-[#0b172d] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"
            }`}>
            {/* Header */}
            <div className="px-5 py-4 border-b border-slate-700/40 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-teal-600/10 text-teal-500 border border-teal-500/20">
                  <Layers className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base">Assign System User</h3>
                  <p className="text-xs text-slate-400">Assign project scope to unassigned administrative staff accounts</p>
                </div>
              </div>
              <button onClick={() => setAssignUserModal({ open: false, user: null })} className="p-1.5 rounded-lg text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSaveUserAssignment} className="p-5 space-y-4 overflow-y-auto flex-1 text-xs">
              {/* User Selection: ONLY UNASSIGNED USERS IN THE DROPDOWN */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Select Unassigned Staff User <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={selectedUserForModal}
                  onChange={(e) => handleModalUserChange(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 ${isDark ? "bg-slate-800/80 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
                    }`}
                >
                  <option value="">-- Choose unassigned staff ({unassignedSysUsers.length} available) --</option>
                  {unassignedSysUsers.length === 0 ? (
                    <option value="" disabled>All system users are currently assigned to projects</option>
                  ) : (
                    unassignedSysUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.fullName} — {getRoleMeta(u.role).label} [Unassigned]
                      </option>
                    ))
                  )}
                </select>
                {unassignedSysUsers.length === 0 && (
                  <p className="text-[11px] text-amber-500 mt-1">
                    All system users are already assigned to active projects. To reassign a user, use the "Transfer" button in the table.
                  </p>
                )}
              </div>

              {/* Role Policy Banner */}
              {activeModalUser && activeModalUserMeta && (
                <div className={`p-3.5 rounded-xl border flex items-center justify-between ${activeModalUserMeta.bg} ${activeModalUserMeta.border}`}>
                  <div className="flex items-center gap-2">
                    <Shield className={`w-4 h-4 shrink-0 ${activeModalUserMeta.color}`} />
                    <div>
                      <p className={`font-bold text-xs ${activeModalUserMeta.color}`}>
                        {activeModalUser.fullName} ({activeModalUserMeta.label})
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">{activeModalUserMeta.policyText}</p>
                    </div>
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${activeModalUserMeta.multi
                      ? "bg-indigo-500/20 text-indigo-400 border border-indigo-500/30"
                      : "bg-slate-500/20 text-slate-400 border border-slate-500/30"
                    }`}>
                    {activeModalUserMeta.multi ? "Multi-Project" : "Single Only"}
                  </span>
                </div>
              )}

              {/* Project Selection List */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Select Target Project{activeModalUserMeta?.multi ? "s" : ""} <span className="text-rose-500">*</span>
                  </label>
                  <span className="text-[11px] font-bold text-teal-500">
                    {modalSelectedProjectIds.length} project{modalSelectedProjectIds.length !== 1 ? "s" : ""} selected
                  </span>
                </div>

                <div className={`p-2 rounded-xl border max-h-56 overflow-y-auto space-y-1.5 ${isDark ? "bg-slate-900/40 border-slate-800" : "bg-slate-50 border-slate-200"
                  }`}>
                  {projects.length === 0 ? (
                    <p className="text-xs text-slate-400 p-3 text-center">No projects available.</p>
                  ) : (
                    projects.map((p) => {
                      const isSelected = modalSelectedProjectIds.includes(p.id);
                      return (
                        <div
                          key={p.id}
                          onClick={() => toggleProjectForUser(p.id)}
                          className={`p-2.5 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${isSelected
                              ? isDark
                                ? "bg-teal-500/15 border-teal-500/40 text-teal-300"
                                : "bg-teal-50 border-teal-300 text-teal-800"
                              : isDark
                                ? "bg-slate-800/40 border-slate-700/60 hover:bg-slate-800 text-slate-300"
                                : "bg-white border-slate-200 hover:bg-slate-100 text-slate-700"
                            }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 ${isSelected ? "bg-teal-600 border-teal-600 text-white" : "border-slate-500"
                              }`}>
                              {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold text-xs truncate">{p.projectName}</p>
                              <p className="text-[10px] text-slate-400">{p.projectCode || "No code"} · {p.location || "Site"}</p>
                            </div>
                          </div>
                          {isSelected && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-teal-500/20 text-teal-400 shrink-0">
                              Selected
                            </span>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Footer */}
              <div className="pt-3 border-t border-slate-700/40 flex items-center justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setAssignUserModal({ open: false, user: null })}
                  className={`px-4 py-2.5 rounded-xl border text-xs font-semibold ${isDark ? "bg-slate-800 border-slate-700 text-slate-300" : "bg-slate-100 border-slate-200 text-slate-700"
                    }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uSubmitting || !selectedUserForModal || unassignedSysUsers.length === 0}
                  className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs shadow-md shadow-teal-600/25 transition-all disabled:opacity-50"
                >
                  {uSubmitting ? "Saving Assignments..." : "Save Project Assignments"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          MODAL 3: TRANSFER SYSTEM USER (NEW FEATURE)
      ══════════════════════════════════════════════════════════════ */}
      {transferUserModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className={`w-full max-w-md rounded-2xl border shadow-2xl p-6 space-y-4 ${isDark ? "bg-[#0b172d] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"
            }`}>
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base flex items-center gap-2 text-amber-500">
                <ArrowRightLeft className="w-5 h-5" />
                <span>Transfer System User to Site</span>
              </h3>
              <button
                type="button"
                onClick={() => setTransferUserModal({ open: false, user: null })}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className={`p-3 rounded-xl border text-xs ${isDark ? "bg-slate-800/40 border-slate-700" : "bg-slate-50 border-slate-200"
              }`}>
              <p className="font-bold text-sm text-slate-900 dark:text-white">
                {transferUserModal.user?.fullName}
              </p>
              <p className="text-slate-400 mt-0.5">
                Role: <span className="font-semibold text-teal-400">{getRoleMeta(transferUserModal.user?.role).label}</span>
              </p>
              <div className="mt-2 text-[11px] text-slate-400">
                <span>Current Project Scope: </span>
                <span className="font-semibold text-blue-400">
                  {(transferUserModal.user?.assignedProjects || []).map((p) => p.projectName).join(", ") || "None"}
                </span>
              </div>
            </div>

            <form onSubmit={handleTransferUser} className="space-y-3 text-xs">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Destination Project Site <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={transferUserForm.toProjectId}
                  onChange={(e) => setTransferUserForm({ ...transferUserForm, toProjectId: e.target.value })}
                  className={`w-full px-3 py-2.5 rounded-xl border text-sm ${isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
                    }`}
                >
                  <option value="">-- Choose destination project site --</option>
                  {projects
                    .filter((p) => !(transferUserModal.user?.assignedProjects || []).some((ap) => ap.id === p.id))
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.projectName} {p.projectCode ? `(${p.projectCode})` : ""} — {p.location || "Site"}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Effective Transfer Date <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={transferUserForm.effectiveDate}
                  onChange={(e) => setTransferUserForm({ ...transferUserForm, effectiveDate: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
                    }`}
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Transfer Justification / Reason
                </label>
                <textarea
                  rows={2}
                  value={transferUserForm.reason}
                  onChange={(e) => setTransferUserForm({ ...transferUserForm, reason: e.target.value })}
                  placeholder="e.g. Reassigned to manage new project construction phase"
                  className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
                    }`}
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTransferUserModal({ open: false, user: null })}
                  className="px-4 py-2 rounded-xl border text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uSubmitting}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs"
                >
                  {uSubmitting ? "Transferring..." : "Confirm Transfer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          MODAL 4: TRANSFER WORKER MODAL
      ══════════════════════════════════════════════════════════════ */}
      {transferModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className={`w-full max-w-md rounded-2xl border shadow-2xl p-6 space-y-4 ${isDark ? "bg-[#0b172d] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"
            }`}>
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base flex items-center gap-2">
                <ArrowRightLeft className="w-4 h-4 text-amber-500" />
                <span>Transfer Worker to Another Site</span>
              </h3>
              <button onClick={() => setTransferModal({ open: false, assignment: null })} className="p-1 text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-400">
              Transferring <span className="font-bold text-white">{transferModal.assignment?.workerName}</span> from{" "}
              <span className="font-bold text-blue-400">{transferModal.assignment?.projectName}</span>
            </p>

            <form onSubmit={handleTransferWorker} className="space-y-3 text-xs">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Destination Project Site <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={transferForm.toProjectId}
                  onChange={(e) => setTransferForm({ ...transferForm, toProjectId: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
                    }`}
                >
                  <option value="">-- Choose destination site --</option>
                  {projects
                    .filter((p) => p.id !== transferModal.assignment?.projectId)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.projectName} {p.projectCode ? `(${p.projectCode})` : ""}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Effective Date <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={transferForm.effectiveDate}
                  onChange={(e) => setTransferForm({ ...transferForm, effectiveDate: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
                    }`}
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Transfer Justification / Reason
                </label>
                <textarea
                  rows={2}
                  value={transferForm.reason}
                  onChange={(e) => setTransferForm({ ...transferForm, reason: e.target.value })}
                  placeholder="e.g. Critical shuttering milestone started at destination site"
                  className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
                    }`}
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTransferModal({ open: false, assignment: null })}
                  className="px-4 py-2 rounded-xl border text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={wSubmitting}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs"
                >
                  {wSubmitting ? "Transferring..." : "Confirm Transfer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          MODAL 5: END WORKER ASSIGNMENT MODAL
      ══════════════════════════════════════════════════════════════ */}
      {endModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className={`w-full max-w-md rounded-2xl border shadow-2xl p-6 space-y-4 ${isDark ? "bg-[#0b172d] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"
            }`}>
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base flex items-center gap-2 text-rose-500">
                <XCircle className="w-5 h-5" />
                <span>End Site Assignment</span>
              </h3>
              <button onClick={() => setEndModal({ open: false, assignment: null })} className="p-1 text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-400">
              End deployment of <span className="font-bold text-white">{endModal.assignment?.workerName}</span> on{" "}
              <span className="font-bold text-blue-400">{endModal.assignment?.projectName}</span>. Worker will be released back to the unassigned availability pool.
            </p>

            <form onSubmit={handleEndWorkerAssignment} className="space-y-3 text-xs">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                  End Date <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={endForm.actualEndDate}
                  onChange={(e) => setEndForm({ ...endForm, actualEndDate: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
                    }`}
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Completion Reason / Notes
                </label>
                <textarea
                  rows={2}
                  value={endForm.reason}
                  onChange={(e) => setEndForm({ ...endForm, reason: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl border text-sm ${isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
                    }`}
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEndModal({ open: false, assignment: null })}
                  className="px-4 py-2 rounded-xl border text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={wSubmitting}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs"
                >
                  {wSubmitting ? "Closing..." : "Close Assignment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          MODAL 6: ASSIGNMENT HISTORY MODAL
      ══════════════════════════════════════════════════════════════ */}
      {historyModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className={`w-full max-w-lg rounded-2xl border shadow-2xl p-6 space-y-4 max-h-[85vh] flex flex-col ${isDark ? "bg-[#0b172d] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"
            }`}>
            <div className="flex items-center justify-between shrink-0">
              <h3 className="font-bold text-base flex items-center gap-2">
                <Clock className="w-5 h-5 text-blue-500" />
                <span>Assignment History: {historyModal.worker?.name}</span>
              </h3>
              <button onClick={() => setHistoryModal({ open: false, worker: null, history: [] })} className="p-1 text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-y-auto flex-1 space-y-2.5 text-xs">
              {historyModal.history.length === 0 ? (
                <p className="text-slate-400 p-4 text-center">No past assignment records found.</p>
              ) : (
                historyModal.history.map((h, i) => (
                  <div key={i} className={`p-3 rounded-xl border ${isDark ? "bg-slate-800/40 border-slate-700/60" : "bg-slate-50 border-slate-200"}`}>
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900 dark:text-white">
                        {h.project?.projectName || h.projectName || "Project"}
                      </span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${h.status === "ACTIVE" ? "bg-emerald-500/20 text-emerald-400" : "bg-slate-500/20 text-slate-400"
                        }`}>
                        {h.status}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">Role: {h.jobRole || "Worker"} · Team: {h.workTeam || "Main Team"}</p>
                    <p className="text-[10px] text-slate-500 mt-1">
                      {h.startDate ? new Date(h.startDate).toLocaleDateString() : ""} – {h.endDate ? new Date(h.endDate).toLocaleDateString() : "Present"}
                    </p>
                  </div>
                ))
              )}
            </div>

            <div className="pt-2 flex justify-end shrink-0">
              <button
                onClick={() => setHistoryModal({ open: false, worker: null, history: [] })}
                className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <RegisterSystemUserModal
        open={showRegisterUserModal}
        onClose={() => setShowRegisterUserModal(false)}
        projects={projects}
        isDark={isDark}
        onRegistered={(created) => {
          setStatusMsg({
            text: `System user "${created?.fullName || ""}" registered (${created?.employeeCode || ""}) with activation invitation.`,
            type: "success",
          });
          loadSystemUsers();
          loadWorkerAssignments();
        }}
      />

    </div>
  );
}
