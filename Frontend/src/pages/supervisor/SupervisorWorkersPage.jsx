import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { supervisorApi } from "../../services/supervisor/supervisorApi.js";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { useTheme } from "../../contexts/ThemeContext.jsx";

export default function SupervisorWorkersPage() {
  const { user } = useAuth();
  const { isDark } = useTheme();
  const [searchParams, setSearchParams] = useSearchParams();

  // Active Section Tab: "assigned" (Section A) | "temporary" (Section B)
  const initialTab = searchParams.get("tab") === "temporary" ? "temporary" : "assigned";
  const [activeSection, setActiveSection] = useState(initialTab);

  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [workers, setWorkers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState({ text: "", type: "" });

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [tradeFilter, setTradeFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Registration Modal State
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [editingWorker, setEditingWorker] = useState(null); // When editing returned temporary worker
  const [submitting, setSubmitting] = useState(false);

  // Read-only Modals for Section A
  const [detailsWorker, setDetailsWorker] = useState(null);
  const [assignmentWorker, setAssignmentWorker] = useState(null);
  const [attendanceHistoryWorker, setAttendanceHistoryWorker] = useState(null);
  const [workerAttendanceHistory, setWorkerAttendanceHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    fullName: "",
    phone: "",
    trade: "GENERAL_LABORER",
    registrationDate: new Date().toISOString().split("T")[0],
    notes: "",
    nationalId: "",
    emergencyContactName: "",
    emergencyContactPhone: "",
    workTeam: "Main Team",
    dailyRate: 400,
  });

  const trades = [
    { value: "GENERAL_LABORER", label: "General Laborer" },
    { value: "CARPENTER", label: "Carpenter" },
    { value: "MASON", label: "Mason" },
    { value: "STEEL_FIXER", label: "Steel Fixer" },
    { value: "ELECTRICIAN", label: "Electrician" },
    { value: "PLUMBER", label: "Plumber" },
    { value: "PAINTER", label: "Painter" },
    { value: "WELDER", label: "Welder" },
    { value: "SCAFFOLDER", label: "Scaffolder" },
    { value: "HEAVY_OPERATOR", label: "Heavy Equipment Operator" },
    { value: "SITE_HELPER", label: "Site Helper" },
  ];

  useEffect(() => {
    loadProjects();
  }, []);

  useEffect(() => {
    if (searchParams.get("action") === "register" || searchParams.get("tab") === "temporary") {
      setActiveSection("temporary");
      if (searchParams.get("action") === "register") {
        setShowRegisterModal(true);
      }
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
        // Exclude supervisors from worker list
        const laborers = (res.data.workers || []).filter(
          (w) => w.trade !== "SUPERVISOR" && w.trade !== "SUPERVISER"
        );
        setWorkers(laborers);
      } else {
        setStatusMsg({ text: res.error, type: "error" });
      }
    } catch {
      setStatusMsg({ text: "Failed to load site workers", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  // Section A: Official Assigned Workers (Active or On Leave)
  const assignedWorkers = workers.filter((w) =>
    ["ACTIVE", "ON_LEAVE"].includes((w.status || "").toUpperCase())
  );

  // Section B: Temporary Worker Registrations submitted on site
  const temporaryWorkers = workers.filter((w) =>
    ["PENDING_APPROVAL", "PENDING", "RETURNED", "REJECTED", "DRAFT"].includes(
      (w.status || "").toUpperCase()
    ) || w.employmentType === "DAILY_LABORER"
  );

  const selectedProject = projects.find((p) => p.id === selectedProjectId) || projects[0];

  const handleOpenRegister = (workerToEdit = null) => {
    if (workerToEdit) {
      setEditingWorker(workerToEdit);
      setFormData({
        fullName: workerToEdit.fullName || "",
        phone: workerToEdit.phone || "",
        trade: workerToEdit.trade || "GENERAL_LABORER",
        registrationDate: new Date().toISOString().split("T")[0],
        notes: workerToEdit.notes || "",
        nationalId: workerToEdit.nationalId || "",
        emergencyContactName: workerToEdit.emergencyContactName || "",
        emergencyContactPhone: workerToEdit.emergencyContactPhone || "",
        workTeam: workerToEdit.workTeam || "Main Team",
        dailyRate: workerToEdit.dailyRate || 400,
      });
    } else {
      setEditingWorker(null);
      setFormData({
        fullName: "",
        phone: "",
        trade: "GENERAL_LABORER",
        registrationDate: new Date().toISOString().split("T")[0],
        notes: "",
        nationalId: "",
        emergencyContactName: "",
        emergencyContactPhone: "",
        workTeam: "Main Team",
        dailyRate: 400,
      });
    }
    setShowRegisterModal(true);
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    if (!formData.fullName.trim()) {
      setStatusMsg({ text: "Worker full name is required", type: "error" });
      return;
    }
    if (!selectedProjectId) {
      setStatusMsg({ text: "Please select an assigned project site", type: "error" });
      return;
    }

    // Duplicate check prevention
    const trimmedName = formData.fullName.trim().toLowerCase();
    const trimmedPhone = (formData.phone || "").trim();
    const isDuplicate = workers.some(
      (w) =>
        (!editingWorker || w.id !== editingWorker.id) &&
        (w.fullName.toLowerCase() === trimmedName ||
          (trimmedPhone && w.phone && w.phone.trim() === trimmedPhone))
    );

    if (isDuplicate && !editingWorker) {
      if (
        !window.confirm(
          `A worker named "${formData.fullName}" or with phone "${formData.phone}" is already recorded on this site roster. Do you want to continue registration?`
        )
      ) {
        return;
      }
    }

    setSubmitting(true);
    setStatusMsg({ text: "", type: "" });

    try {
      if (editingWorker) {
        // Resubmit returned temporary worker
        const res = await supervisorApi.updateDailyWorker(editingWorker.id, {
          ...formData,
          projectId: selectedProjectId,
        });
        if (res.success) {
          setStatusMsg({
            text: `✓ Worker ${res.data.fullName} (${res.data.employeeCode}) corrected and resubmitted to HR for authorization.`,
            type: "success",
          });
          setShowRegisterModal(false);
          setEditingWorker(null);
          await loadWorkers(selectedProjectId);
        } else {
          setStatusMsg({ text: res.error, type: "error" });
        }
      } else {
        // Register new temporary daily worker
        const res = await supervisorApi.addDailyWorker(selectedProjectId, {
          ...formData,
          projectId: selectedProjectId,
        });
        if (res.success) {
          setStatusMsg({
            text: `✓ Worker ${res.data.fullName} (${res.data.employeeCode}) registered with status "Pending". Submitted to HR Manager for authorization.`,
            type: "success",
          });
          setShowRegisterModal(false);
          await loadWorkers(selectedProjectId);
        } else {
          setStatusMsg({ text: res.error, type: "error" });
        }
      }
    } catch (err) {
      setStatusMsg({ text: err.message || "Failed to submit temporary worker", type: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleViewAttendanceHistory = async (worker) => {
    setAttendanceHistoryWorker(worker);
    setLoadingHistory(true);
    setWorkerAttendanceHistory([]);
    try {
      const res = await supervisorApi.getAttendanceHistory({
        projectId: selectedProjectId,
        search: worker.fullName,
        limit: 10,
      });
      if (res.success && res.data.records) {
        setWorkerAttendanceHistory(res.data.records);
      }
    } catch {
      console.warn("Could not load worker attendance history");
    } finally {
      setLoadingHistory(false);
    }
  };

  const formatTradeName = (val) => {
    const match = trades.find((t) => t.value === val);
    if (match) return match.label;
    return val?.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) || "Laborer";
  };

  const filteredAssignedWorkers = assignedWorkers.filter((w) => {
    const matchesSearch =
      w.fullName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      w.employeeCode?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      w.phone?.includes(searchQuery);
    const matchesTrade = tradeFilter === "ALL" || w.trade === tradeFilter;
    const matchesStatus = statusFilter === "ALL" || w.status === statusFilter;
    return matchesSearch && matchesTrade && matchesStatus;
  });

  const filteredTemporaryWorkers = temporaryWorkers.filter((w) => {
    const matchesSearch =
      w.fullName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      w.employeeCode?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      w.phone?.includes(searchQuery);
    const matchesTrade = tradeFilter === "ALL" || w.trade === tradeFilter;
    const matchesStatus = statusFilter === "ALL" || w.status === statusFilter;
    return matchesSearch && matchesTrade && matchesStatus;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Page Header */}
      <div
        className={`p-6 sm:p-7 rounded-2xl border transition-all ${
          isDark ? "bg-[#0b172d]/90 border-slate-800 shadow-sm" : "bg-white border-slate-200 shadow-xs"
        }`}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider bg-blue-500/10 text-blue-600 dark:text-cyan-400 border border-blue-500/20">
                Site Workforce Hub
              </span>
              <span className="text-xs text-slate-400 font-medium">
                • Assigned Site Supervision
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white mt-1">
              My Site Workers
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-2xl leading-relaxed">
              View authorized workers assigned to your construction site and register temporary laborers for HR authorization.
            </p>
          </div>

          {/* Project Site Selector (Locked or filtered to supervisor's sites) */}
          <div className="flex items-center gap-3">
            {projects.length > 1 ? (
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase text-slate-400">Site:</span>
                <select
                  value={selectedProjectId}
                  onChange={(e) => setSelectedProjectId(e.target.value)}
                  className={`text-xs font-bold rounded-xl px-3 py-2 border focus:ring-2 focus:ring-blue-500 focus:outline-none ${
                    isDark ? "bg-slate-800 border-slate-700 text-slate-100" : "bg-slate-50 border-slate-300 text-slate-800"
                  }`}
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.projectName} ({p.projectCode})
                    </option>
                  ))}
                </select>
              </div>
            ) : selectedProject ? (
              <div className="px-3 py-1.5 rounded-xl border border-blue-500/20 bg-blue-500/5 text-xs font-bold text-slate-700 dark:text-slate-200">
                🏗️ Site: <span className="text-blue-600 dark:text-cyan-400">{selectedProject.projectName}</span>
              </div>
            ) : null}

            <button
              onClick={() => handleOpenRegister(null)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs uppercase tracking-wider shadow-md shadow-amber-500/20 transition-all hover:scale-[1.02]"
            >
              <span>+</span>
              <span>Register Temp Worker</span>
            </button>
          </div>
        </div>

        {/* Section Navigation Tabs: Section A vs Section B */}
        <div className="flex items-center gap-2 mt-6 border-b border-slate-200 dark:border-slate-800">
          <button
            onClick={() => setActiveSection("assigned")}
            className={`flex items-center gap-2 px-4 py-2.5 border-b-2 font-bold text-xs uppercase tracking-wider transition-all ${
              activeSection === "assigned"
                ? "border-blue-600 text-blue-600 dark:text-cyan-400"
                : "border-transparent text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            }`}
          >
            <span>👷‍♂️ Section A: Assigned Workers</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                activeSection === "assigned"
                  ? "bg-blue-600 text-white"
                  : "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
              }`}
            >
              {assignedWorkers.length}
            </span>
          </button>

          <button
            onClick={() => setActiveSection("temporary")}
            className={`flex items-center gap-2 px-4 py-2.5 border-b-2 font-bold text-xs uppercase tracking-wider transition-all ${
              activeSection === "temporary"
                ? "border-amber-500 text-amber-500"
                : "border-transparent text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            }`}
          >
            <span>📋 Section B: Temporary Worker Registration</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                activeSection === "temporary"
                  ? "bg-amber-500 text-slate-950"
                  : "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
              }`}
            >
              {temporaryWorkers.length}
            </span>
          </button>
        </div>
      </div>

      {statusMsg.text && (
        <div
          className={`p-4 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-between shadow-xs ${
            statusMsg.type === "success"
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-500"
              : "bg-rose-500/10 border-rose-500/30 text-rose-500"
          }`}
        >
          <span>{statusMsg.text}</span>
          <button onClick={() => setStatusMsg({ text: "", type: "" })} className="ml-4 font-bold text-xs hover:opacity-80">
            ✕
          </button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div
        className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          isDark ? "bg-[#0b172d]/80 border-slate-800" : "bg-white border-slate-200 shadow-xs"
        }`}
      >
        <div className="relative flex-1 max-w-md">
          <input
            type="text"
            placeholder="Search by worker name, code, phone..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className={`w-full pl-9 pr-4 py-2 rounded-xl text-xs border focus:ring-2 focus:ring-blue-500 focus:outline-none ${
              isDark ? "bg-slate-800/80 border-slate-700 text-slate-100 placeholder-slate-500" : "bg-slate-50 border-slate-200 text-slate-900"
            }`}
          />
          <span className="absolute left-3 top-2.5 text-slate-400 text-xs">🔍</span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={tradeFilter}
            onChange={(e) => setTradeFilter(e.target.value)}
            className={`text-xs font-semibold rounded-xl px-3 py-2 border focus:ring-2 focus:ring-blue-500 focus:outline-none ${
              isDark ? "bg-slate-800/80 border-slate-700 text-slate-100" : "bg-slate-50 border-slate-200 text-slate-800"
            }`}
          >
            <option value="ALL">All Skills & Trades</option>
            {trades.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={`text-xs font-semibold rounded-xl px-3 py-2 border focus:ring-2 focus:ring-blue-500 focus:outline-none ${
              isDark ? "bg-slate-800/80 border-slate-700 text-slate-100" : "bg-slate-50 border-slate-200 text-slate-800"
            }`}
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="PENDING_APPROVAL">Pending Approval</option>
            <option value="RETURNED">Returned for Correction</option>
            <option value="ON_LEAVE">On Leave</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </div>
      </div>

      {/* SECTION A: ASSIGNED WORKERS */}
      {activeSection === "assigned" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <span>Official Site Workers</span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-cyan-400 border border-blue-500/20 font-bold">
                  {filteredAssignedWorkers.length} Workers
                </span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Official company workers assigned to this site by HR. Read-only records with attendance tracking.
              </p>
            </div>
            <span className="text-xs text-slate-400 italic hidden sm:inline">
              🔒 Read-only official records
            </span>
          </div>

          <div
            className={`rounded-2xl border overflow-hidden ${
              isDark ? "bg-[#0b172d]/80 border-slate-800" : "bg-white border-slate-200 shadow-xs"
            }`}
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-slate-400 uppercase tracking-wider text-[10px] font-bold">
                    <th className="py-3 px-4">Worker ID & Name</th>
                    <th className="py-3 px-4">Skill / Occupation</th>
                    <th className="py-3 px-4">Worker Type</th>
                    <th className="py-3 px-4">Assignment Status</th>
                    <th className="py-3 px-4">Contact Phone</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {loading ? (
                    <tr>
                      <td colSpan="6" className="py-12 text-center text-slate-400">
                        <div className="flex items-center justify-center gap-2">
                          <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                          <span>Loading site workers...</span>
                        </div>
                      </td>
                    </tr>
                  ) : filteredAssignedWorkers.length > 0 ? (
                    filteredAssignedWorkers.map((w) => (
                      <tr
                        key={w.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                      >
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-blue-500/10 text-blue-500 font-bold flex items-center justify-center text-xs shrink-0">
                              {w.fullName?.charAt(0) || "W"}
                            </div>
                            <div>
                              <div className="font-bold text-slate-900 dark:text-slate-100">
                                {w.fullName}
                              </div>
                              <span className="font-mono text-[10px] text-slate-400">
                                {w.employeeCode}
                              </span>
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-4 font-semibold text-slate-700 dark:text-slate-300">
                          {formatTradeName(w.trade)}
                        </td>

                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                              w.employmentType === "PERMANENT"
                                ? "bg-indigo-500/10 text-indigo-500 border border-indigo-500/20"
                                : "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20"
                            }`}
                          >
                            {w.employmentType || "PERMANENT"}
                          </span>
                        </td>

                        <td className="py-3 px-4">
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            <span>Assigned (Active)</span>
                          </span>
                        </td>

                        <td className="py-3 px-4 text-slate-500 font-mono">
                          {w.phone || "—"}
                        </td>

                        {/* Actions: View Details, View Attendance History, View Assignment */}
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => setDetailsWorker(w)}
                              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-200 transition-colors"
                              title="View Details"
                            >
                              Details
                            </button>

                            <button
                              onClick={() => handleViewAttendanceHistory(w)}
                              className="px-2.5 py-1 rounded-lg border border-blue-500/30 bg-blue-500/5 hover:bg-blue-500/15 text-[11px] font-bold text-blue-600 dark:text-cyan-400 transition-colors"
                              title="View Attendance History"
                            >
                              Attendance
                            </button>

                            <button
                              onClick={() => setAssignmentWorker(w)}
                              className="px-2.5 py-1 rounded-lg border border-amber-500/30 bg-amber-500/5 hover:bg-amber-500/15 text-[11px] font-bold text-amber-600 dark:text-amber-400 transition-colors"
                              title="View Assignment"
                            >
                              Assignment
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="6" className="py-12 text-center text-slate-400">
                        No assigned site workers match the search criteria.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SECTION B: TEMPORARY WORKER REGISTRATION */}
      {activeSection === "temporary" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <span>Temporary Worker Registrations</span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 font-bold">
                  {filteredTemporaryWorkers.length} Submitted
                </span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Register daily laborers on site. Submitted requests await HR approval before becoming authorized for daily attendance.
              </p>
            </div>

            <button
              onClick={() => handleOpenRegister(null)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs uppercase tracking-wider shadow-md shadow-amber-500/20 transition-all hover:scale-[1.02] shrink-0"
            >
              <span>+</span>
              <span>Register Temporary Worker</span>
            </button>
          </div>

          {/* Workflow Rules Banner */}
          <div className="p-4 rounded-2xl border border-amber-500/20 bg-amber-500/5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            <span className="font-bold text-amber-600 dark:text-amber-400 block mb-1">
              📋 Approval Rules for Temporary Laborers:
            </span>
            <ul className="list-disc list-inside space-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              <li><strong>Pending:</strong> Awaiting HR review. Not eligible for normal daily attendance recording.</li>
              <li><strong>Approved:</strong> Authorized by HR Manager. Appears automatically in your eligible attendance list.</li>
              <li><strong>Returned for Correction:</strong> Requires revision. Click <em>"Edit & Resubmit"</em> to update details.</li>
              <li><strong>Rejected:</strong> Dismissed by HR with audit note. Archived from active roster.</li>
            </ul>
          </div>

          {/* Temporary Workers Table */}
          <div
            className={`rounded-2xl border overflow-hidden ${
              isDark ? "bg-[#0b172d]/80 border-slate-800" : "bg-white border-slate-200 shadow-xs"
            }`}
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-slate-400 uppercase tracking-wider text-[10px] font-bold">
                    <th className="py-3 px-4">Worker Name & Code</th>
                    <th className="py-3 px-4">Skill / Occupation</th>
                    <th className="py-3 px-4">Contact Phone</th>
                    <th className="py-3 px-4">Site / Project</th>
                    <th className="py-3 px-4">Registration Date</th>
                    <th className="py-3 px-4">Approval Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {loading ? (
                    <tr>
                      <td colSpan="7" className="py-12 text-center text-slate-400">
                        <div className="flex items-center justify-center gap-2">
                          <div className="w-4 h-4 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
                          <span>Loading temporary registrations...</span>
                        </div>
                      </td>
                    </tr>
                  ) : filteredTemporaryWorkers.length > 0 ? (
                    filteredTemporaryWorkers.map((w) => {
                      const status = (w.status || "").toUpperCase();
                      const isPending = ["PENDING_APPROVAL", "PENDING", "DRAFT"].includes(status);
                      const isReturned = status === "RETURNED";
                      const isApproved = status === "ACTIVE" || status === "APPROVED";
                      const isRejected = status === "REJECTED";

                      return (
                        <tr
                          key={w.id}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                        >
                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-900 dark:text-slate-100">
                              {w.fullName}
                            </div>
                            <span className="font-mono text-[10px] text-slate-400">
                              {w.employeeCode}
                            </span>
                          </td>

                          <td className="py-3 px-4 font-semibold text-slate-700 dark:text-slate-300">
                            {formatTradeName(w.trade)}
                          </td>

                          <td className="py-3 px-4 text-slate-500 font-mono">
                            {w.phone || "—"}
                          </td>

                          <td className="py-3 px-4">
                            <span className="text-slate-700 dark:text-slate-300 font-medium">
                              {selectedProject?.projectName || "Assigned Site"}
                            </span>
                          </td>

                          <td className="py-3 px-4 text-slate-400 text-[11px]">
                            {w.createdAt ? new Date(w.createdAt).toLocaleDateString() : "Today"}
                          </td>

                          <td className="py-3 px-4">
                            {isPending && (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-500 border border-amber-500/20">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                                <span>Pending HR</span>
                              </span>
                            )}
                            {isReturned && (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-500 border border-rose-500/20">
                                <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                                <span>Returned for Correction</span>
                              </span>
                            )}
                            {isApproved && (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                <span>Approved (Eligible)</span>
                              </span>
                            )}
                            {isRejected && (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-500/10 text-slate-400 border border-slate-500/20">
                                <span>Rejected</span>
                              </span>
                            )}
                          </td>

                          {/* Actions: Edit & Resubmit if Returned */}
                          <td className="py-3 px-4 text-right">
                            {isReturned ? (
                              <button
                                onClick={() => handleOpenRegister(w)}
                                className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-[11px] shadow-sm transition-all hover:scale-[1.02]"
                              >
                                Edit & Resubmit
                              </button>
                            ) : isPending ? (
                              <button
                                onClick={() => handleOpenRegister(w)}
                                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-200 transition-colors"
                              >
                                Edit Details
                              </button>
                            ) : (
                              <button
                                onClick={() => setDetailsWorker(w)}
                                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-200 transition-colors"
                              >
                                View Record
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan="7" className="py-12 text-center text-slate-400">
                        No temporary worker registrations submitted yet. Click "+ Register Temporary Worker" to add a daily laborer.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 1: REGISTER TEMPORARY WORKER / EDIT & RESUBMIT */}
      {showRegisterModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
          <div
            className={`w-full max-w-lg rounded-2xl border p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150 ${
              isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-lg font-black tracking-tight">
                  {editingWorker ? "Edit & Resubmit Temporary Worker" : "Register Temporary Daily Worker"}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Direct site registration for {selectedProject?.projectName || "Assigned Site"}
                </p>
              </div>
              <button
                onClick={() => {
                  setShowRegisterModal(false);
                  setEditingWorker(null);
                }}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-lg font-bold"
              >
                ✕
              </button>
            </div>

            {editingWorker?.status === "RETURNED" && (
              <div className="mt-4 p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-xs text-rose-500 font-medium">
                <strong>HR Correction Notice:</strong> Worker request was returned for more details. Please verify the name, contact, and skill before resubmitting.
              </div>
            )}

            <form onSubmit={handleRegisterSubmit} className="space-y-4 mt-4 text-xs">
              <div>
                <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Abebe Bekele Tadesse"
                  value={formData.fullName}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                  className={`w-full px-3.5 py-2 rounded-xl border font-medium focus:ring-2 focus:ring-amber-500 focus:outline-none ${
                    isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-300 text-slate-900"
                  }`}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Phone Number <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="e.g. 0911234567"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className={`w-full px-3.5 py-2 rounded-xl border font-medium focus:ring-2 focus:ring-amber-500 focus:outline-none ${
                      isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-300 text-slate-900"
                    }`}
                  />
                </div>

                <div>
                  <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Skill / Occupation <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={formData.trade}
                    onChange={(e) => setFormData({ ...formData, trade: e.target.value })}
                    className={`w-full px-3.5 py-2 rounded-xl border font-semibold focus:ring-2 focus:ring-amber-500 focus:outline-none ${
                      isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-300 text-slate-900"
                    }`}
                  >
                    {trades.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Assigned Project/Site: Locked to Supervisor's site */}
              <div>
                <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Assigned Construction Site (Auto-Selected)
                </label>
                <div
                  className={`w-full px-3.5 py-2 rounded-xl border font-bold flex items-center justify-between text-xs ${
                    isDark ? "bg-slate-800/50 border-slate-700 text-slate-300" : "bg-slate-100 border-slate-300 text-slate-700"
                  }`}
                >
                  <span>🏗️ {selectedProject?.projectName || "Current Assigned Site"}</span>
                  <span className="font-mono text-[10px] text-amber-500 font-bold">
                    {selectedProject?.projectCode || "N/A"}
                  </span>
                </div>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  Locked: Supervisors can only register workers for their assigned site.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Registration Date
                  </label>
                  <input
                    type="date"
                    value={formData.registrationDate}
                    onChange={(e) => setFormData({ ...formData, registrationDate: e.target.value })}
                    className={`w-full px-3.5 py-2 rounded-xl border font-medium focus:ring-2 focus:ring-amber-500 focus:outline-none ${
                      isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-300 text-slate-900"
                    }`}
                  />
                </div>

                <div>
                  <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
                    National ID / Kebele ID (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="ID Number"
                    value={formData.nationalId}
                    onChange={(e) => setFormData({ ...formData, nationalId: e.target.value })}
                    className={`w-full px-3.5 py-2 rounded-xl border font-medium focus:ring-2 focus:ring-amber-500 focus:outline-none ${
                      isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-300 text-slate-900"
                    }`}
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Site Notes & Justification
                </label>
                <textarea
                  rows="2"
                  placeholder="e.g. Added for concrete pouring shift or temporary scaffolding requirement..."
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  className={`w-full px-3.5 py-2 rounded-xl border font-medium focus:ring-2 focus:ring-amber-500 focus:outline-none ${
                    isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-300 text-slate-900"
                  }`}
                />
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowRegisterModal(false);
                    setEditingWorker(null);
                  }}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 font-bold text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs uppercase tracking-wider shadow-md shadow-amber-500/20 disabled:opacity-50"
                >
                  {submitting ? "Submitting to HR..." : editingWorker ? "Resubmit to HR" : "Submit to HR"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: VIEW DETAILS (Read-only for Supervisor) */}
      {detailsWorker && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
          <div
            className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl ${
              isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-blue-500/10 text-blue-500 font-extrabold flex items-center justify-center text-sm">
                  {detailsWorker.fullName?.charAt(0) || "W"}
                </div>
                <div>
                  <h3 className="text-base font-extrabold leading-tight">{detailsWorker.fullName}</h3>
                  <span className="font-mono text-xs text-slate-400">{detailsWorker.employeeCode}</span>
                </div>
              </div>
              <button onClick={() => setDetailsWorker(null)} className="text-slate-400 hover:text-white font-bold">
                ✕
              </button>
            </div>

            <div className="space-y-3 mt-4 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400 font-bold uppercase">Skill / Trade:</span>
                <span className="font-bold">{formatTradeName(detailsWorker.trade)}</span>
              </div>

              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400 font-bold uppercase">Worker Type:</span>
                <span className="font-bold">{detailsWorker.employmentType || "PERMANENT"}</span>
              </div>

              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400 font-bold uppercase">Employment Status:</span>
                <span className="font-bold text-emerald-500">{detailsWorker.status || "ACTIVE"}</span>
              </div>

              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400 font-bold uppercase">Contact Phone:</span>
                <span className="font-mono font-bold">{detailsWorker.phone || "—"}</span>
              </div>

              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400 font-bold uppercase">Assigned Site:</span>
                <span className="font-bold">{selectedProject?.projectName || "Current Site"}</span>
              </div>

              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400 font-bold uppercase">Work Team:</span>
                <span className="font-bold">{detailsWorker.workTeam || "Main Team"}</span>
              </div>

              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400 font-bold uppercase">Emergency Contact:</span>
                <span className="font-bold">{detailsWorker.emergencyContactName || "Not Provided"}</span>
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                onClick={() => setDetailsWorker(null)}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: VIEW ASSIGNMENT (Read-only for Supervisor) */}
      {assignmentWorker && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
          <div
            className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl ${
              isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-base font-extrabold">Project Site Assignment</h3>
                <p className="text-xs text-slate-400 mt-0.5">{assignmentWorker.fullName}</p>
              </div>
              <button onClick={() => setAssignmentWorker(null)} className="text-slate-400 hover:text-white font-bold">
                ✕
              </button>
            </div>

            <div className="space-y-3 mt-4 text-xs">
              <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/20">
                <span className="text-[11px] font-bold uppercase text-blue-500 block mb-1">
                  Active Site Assignment
                </span>
                <p className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                  {selectedProject?.projectName || "Construction Site"}
                </p>
                <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                  Code: {selectedProject?.projectCode || "N/A"} • Location: {selectedProject?.location || "Site"}
                </p>
              </div>

              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400 font-bold uppercase">Role on Site:</span>
                <span className="font-bold">{formatTradeName(assignmentWorker.trade)}</span>
              </div>

              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400 font-bold uppercase">Assignment Status:</span>
                <span className="font-bold text-emerald-500">Authorized & Active</span>
              </div>

              <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800/40 text-[11px] text-slate-500 dark:text-slate-400">
                ℹ️ Official project assignments are governed exclusively by the HR Department. Supervisors cannot reassign workers to other projects.
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                onClick={() => setAssignmentWorker(null)}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: VIEW ATTENDANCE HISTORY (For Selected Worker) */}
      {attendanceHistoryWorker && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
          <div
            className={`w-full max-w-xl rounded-2xl border p-6 shadow-2xl ${
              isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-base font-extrabold">Attendance History on Site</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {attendanceHistoryWorker.fullName} ({attendanceHistoryWorker.employeeCode})
                </p>
              </div>
              <button onClick={() => setAttendanceHistoryWorker(null)} className="text-slate-400 hover:text-white font-bold">
                ✕
              </button>
            </div>

            <div className="mt-4 max-h-72 overflow-y-auto space-y-2">
              {loadingHistory ? (
                <div className="py-8 text-center text-xs text-slate-400">Loading attendance records...</div>
              ) : workerAttendanceHistory.length > 0 ? (
                workerAttendanceHistory.map((rec) => (
                  <div
                    key={rec.id}
                    className={`p-3 rounded-xl border flex items-center justify-between text-xs ${
                      isDark ? "bg-slate-800/40 border-slate-700/60" : "bg-slate-50 border-slate-200/80"
                    }`}
                  >
                    <div>
                      <span className="font-bold text-slate-900 dark:text-slate-100 block">
                        {rec.date ? new Date(rec.date).toLocaleDateString() : "Date"}
                      </span>
                      <span className="text-[11px] text-slate-400 font-mono">
                        In: {rec.checkInTime || "—"} • Out: {rec.checkOutTime || "—"} ({rec.workHours || 8} hrs)
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                          rec.status === "PRESENT"
                            ? "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20"
                            : rec.status === "LATE"
                            ? "bg-amber-500/10 text-amber-500 border border-amber-500/20"
                            : "bg-rose-500/10 text-rose-500 border border-rose-500/20"
                        }`}
                      >
                        {rec.status}
                      </span>
                      <span className="text-[10px] text-slate-400 font-semibold">
                        {rec.approvalStatus}
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-8 text-center text-xs text-slate-400">
                  No previous attendance records found for this worker on this site.
                </div>
              )}
            </div>

            <div className="mt-6 flex justify-end">
              <button
                onClick={() => setAttendanceHistoryWorker(null)}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
