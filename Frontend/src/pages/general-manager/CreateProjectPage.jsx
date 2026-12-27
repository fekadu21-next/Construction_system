import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { projectsApi } from "../../services/general-manager/projectsApi.js";
import { usersApi } from "../../services/general-manager/usersApi.js";
import { useLanguage } from "../../contexts/LanguageContext.jsx";
import { useTheme } from "../../contexts/ThemeContext.jsx";

const REGION_OPTIONS = [
  "Addis Ababa",
  "Afar",
  "Amhara",
  "Benishangul-Gumuz",
  "Central Ethiopia",
  "Dire Dawa",
  "Gambela",
  "Harari",
  "Oromia",
  "Sidama",
  "Somali",
  "Southern Ethiopia",
  "Southwest Ethiopia",
  "Tigray",
];

export default function CreateProjectPage() {
  const { t } = useLanguage();
  const { isDark } = useTheme();
  const navigate = useNavigate();

  const [projectManagers, setProjectManagers] = useState([]);
  const [supervisors, setSupervisors] = useState([]);
  const [siteEngineers, setSiteEngineers] = useState([]);
  const [selectedEngineers, setSelectedEngineers] = useState([]);
  const [assignmentNotes, setAssignmentNotes] = useState("");
  const [loadingStaff, setLoadingStaff] = useState(true);
  const [saving, setSaving] = useState(false);
  const [generatingCode, setGeneratingCode] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  const [formData, setFormData] = useState({
    projectName: "",
    projectCode: "",
    region: "",
    city: "",
    description: "",
    startDate: new Date().toISOString().split("T")[0],
    endDate: "",
    status: "PLANNED",
    budget: "",
    currency: "ETB",
    projectManagerId: "",
    supervisorId: "",
  });

  useEffect(() => {
    fetchStaff();
    generateCode();
  }, []);

  const fetchStaff = async () => {
    try {
      setLoadingStaff(true);
      const [pmRes, seRes, supRes] = await Promise.all([
        usersApi.getProjectManagers(),
        usersApi.getSiteEngineers(),
        usersApi.getSupervisors(),
      ]);

      if (pmRes.success) {
        setProjectManagers(pmRes.data || []);
      }
      if (seRes.success) {
        setSiteEngineers(seRes.data || []);
      }
      if (supRes.success) {
        setSupervisors(supRes.data || []);
      }
    } catch {
      console.warn("Could not load employee staff list");
    } finally {
      setLoadingStaff(false);
    }
  };

  const generateCode = async () => {
    try {
      setGeneratingCode(true);
      const res = await projectsApi.getNextProjectCode();
      if (res.success && res.data?.nextCode) {
        setFormData((prev) => ({ ...prev, projectCode: res.data.nextCode }));
      }
    } catch {
      setFormData((prev) => ({ ...prev, projectCode: `BM-PRJ-${Date.now().toString().slice(-4)}` }));
    } finally {
      setGeneratingCode(false);
    }
  };

  const handleToggleEngineer = (engineerId) => {
    setSelectedEngineers((prev) =>
      prev.includes(engineerId)
        ? prev.filter((id) => id !== engineerId)
        : [...prev, engineerId]
    );
  };

  const validate = () => {
    const errors = {};

    if (!formData.projectName.trim()) {
      errors.projectName = t("projectNameRequired") || "Project name is required";
    }

    if (!formData.projectCode.trim()) {
      errors.projectCode = t("projectCodeRequired") || "Project code is required";
    }

    if (!formData.region.trim()) {
      errors.region = t("regionRequired") || "Region is required";
    }

    if (!formData.city.trim()) {
      errors.city = t("cityRequired") || "City is required";
    }

    if (!formData.startDate) {
      errors.startDate = t("startDateRequired") || "Start date is required";
    }

    if (!formData.budget) {
      errors.budget = t("budgetRequired") || "Budget is required";
    } else if (isNaN(formData.budget) || parseFloat(formData.budget) <= 0) {
      errors.budget = t("budgetPositive") || "Budget must be greater than 0";
    }

    if (formData.endDate && formData.startDate) {
      if (new Date(formData.endDate) <= new Date(formData.startDate)) {
        errors.endDate = t("endDateAfterStart") || "End date must be after start date";
      }
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!validate()) return;

    setSaving(true);
    try {
      const payload = {
        ...formData,
        location: `${formData.region.trim()}, ${formData.city.trim()}`,
        budget: parseFloat(formData.budget),
        projectManagerId: formData.projectManagerId || null,
        supervisorId: formData.supervisorId || null,
        siteEngineerIds: selectedEngineers,
        assignmentNotes: assignmentNotes.trim() || undefined,
      };

      const res = await projectsApi.createProject(payload);
      if (res.success) {
        navigate("/general-manager/projects", { state: { message: "Project created and team assigned successfully!" } });
      } else {
        setError(res.error || "Unable to create project.");
      }
    } catch (err) {
      setError(err.message || "An unexpected error occurred while creating the project.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-16">
      {/* Breadcrumb & Navigation */}
      <div className="flex items-center justify-between">
        <div>
          <Link
            to="/general-manager/projects"
            className="text-xs font-semibold text-blue-600 dark:text-cyan-400 hover:underline flex items-center gap-1 mb-1"
          >
            ← {t("projectsNav")}
          </Link>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            {t("createProjectHeader")}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {t("createProjectSubheader")}
          </p>
        </div>
      </div>

      {/* Main Header Card */}
      <div className={`p-6 sm:p-8 rounded-2xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"} shadow-sm`}>
        <div className="flex items-start gap-4">
          <div className="h-12 w-12 rounded-xl bg-gradient-to-tr from-blue-600 to-cyan-500 text-white flex items-center justify-center text-2xl shadow-md shadow-blue-500/20 shrink-0">
            🏗️
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{t("createProjectTitle")}</h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Define project specifications and assign registered Project Manager, Site Supervisor & Site Engineers.
            </p>
          </div>
        </div>

        {error && (
          <div className="mt-6 p-4 rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-sm flex items-start gap-3">
            <span className="text-lg">⚠️</span>
            <div>
              <p className="font-bold">Error saving project</p>
              <p className="mt-0.5">{error}</p>
            </div>
          </div>
        )}
      </div>

      {/* Main Form Container */}
      <div
        className={`p-6 sm:p-8 rounded-2xl border ${
          isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
        }`}
      >
        <form onSubmit={handleSubmit} className="space-y-8">
          {/* SECTION 1 — BASIC INFORMATION */}
          <section className="space-y-4">
            <div className="border-b pb-2 border-slate-200 dark:border-slate-800">
              <h2 className="text-lg font-bold text-blue-600 dark:text-cyan-400 flex items-center gap-2">
                <span>01</span> {t("basicInfoSection")}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t("basicInfoSubheader")}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Project Name */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  {t("projectNameLabel")} <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder={t("projectNamePlaceholder")}
                  value={formData.projectName}
                  onChange={(e) => setFormData({ ...formData, projectName: e.target.value })}
                  className={`w-full px-4 py-2.5 rounded-xl border text-sm transition-all focus:outline-none focus:ring-2 focus:ring-blue-500/30 ${
                    fieldErrors.projectName
                      ? "border-red-500 bg-red-50/20"
                      : isDark
                      ? "bg-slate-900/80 border-slate-700 text-white"
                      : "bg-white border-slate-300 text-slate-900"
                  }`}
                />
                {fieldErrors.projectName && (
                  <p className="text-xs text-red-500 mt-1">{fieldErrors.projectName}</p>
                )}
              </div>

              {/* Project Code */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    {t("projectCodeLabel")} <span className="text-red-500">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={generateCode}
                    disabled={generatingCode}
                    className="text-xs font-semibold text-blue-600 dark:text-cyan-400 hover:underline flex items-center gap-1"
                  >
                    🔄 {generatingCode ? "..." : t("autoGenerateBtn")}
                  </button>
                </div>
                <input
                  type="text"
                  placeholder="e.g. PRJ-2025-001"
                  value={formData.projectCode}
                  onChange={(e) => setFormData({ ...formData, projectCode: e.target.value.toUpperCase() })}
                  className={`w-full px-4 py-2.5 rounded-xl border text-sm uppercase font-mono transition-all focus:outline-none focus:ring-2 focus:ring-blue-500/30 ${
                    fieldErrors.projectCode
                      ? "border-red-500 bg-red-50/20"
                      : isDark
                      ? "bg-slate-900/80 border-slate-700 text-white"
                      : "bg-white border-slate-300 text-slate-900"
                  }`}
                />
                {fieldErrors.projectCode && (
                  <p className="text-xs text-red-500 mt-1">{fieldErrors.projectCode}</p>
                )}
              </div>
            </div>

            {/* Location — Region & City */}
            <div
              className={`p-4 rounded-2xl border space-y-3 ${
                isDark ? "bg-slate-900/40 border-slate-800" : "bg-slate-50/70 border-slate-200"
              }`}
            >
              <div>
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  📍 {t("locationSection") || "Location"}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {t("locationSectionSubheader") || "Specify the region and city where the construction site is located."}
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Region */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    {t("regionLabel") || "Region"} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    list="create-project-regions"
                    placeholder={t("regionPlaceholder") || "Select or enter region"}
                    value={formData.region}
                    onChange={(e) => setFormData({ ...formData, region: e.target.value })}
                    className={`w-full px-4 py-2.5 rounded-xl border text-sm transition-all focus:outline-none focus:ring-2 focus:ring-blue-500/30 ${
                      fieldErrors.region
                        ? "border-red-500 bg-red-50/20"
                        : isDark
                        ? "bg-slate-900/80 border-slate-700 text-white"
                        : "bg-white border-slate-300 text-slate-900"
                    }`}
                  />
                  <datalist id="create-project-regions">
                    {REGION_OPTIONS.map((region) => (
                      <option key={region} value={region} />
                    ))}
                  </datalist>
                  {fieldErrors.region && (
                    <p className="text-xs text-red-500 mt-1">{fieldErrors.region}</p>
                  )}
                </div>

                {/* City */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    {t("cityLabel") || "City"} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder={t("cityPlaceholder") || "e.g. Bole"}
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    className={`w-full px-4 py-2.5 rounded-xl border text-sm transition-all focus:outline-none focus:ring-2 focus:ring-blue-500/30 ${
                      fieldErrors.city
                        ? "border-red-500 bg-red-50/20"
                        : isDark
                        ? "bg-slate-900/80 border-slate-700 text-white"
                        : "bg-white border-slate-300 text-slate-900"
                    }`}
                  />
                  {fieldErrors.city && (
                    <p className="text-xs text-red-500 mt-1">{fieldErrors.city}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Description */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                {t("descriptionLabel")}
              </label>
              <textarea
                rows={3}
                placeholder="Detailed scope of construction, building specifications, expected deliverables..."
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className={`w-full px-4 py-2.5 rounded-xl border text-sm transition-all focus:outline-none focus:ring-2 focus:ring-blue-500/30 ${
                  isDark ? "bg-slate-900/80 border-slate-700 text-white" : "bg-white border-slate-300 text-slate-900"
                }`}
              />
            </div>
          </section>

          {/* SECTION 2 — DATES & TIMELINE */}
          <section className="space-y-4">
            <div className="border-b pb-2 border-slate-200 dark:border-slate-800">
              <h2 className="text-lg font-bold text-blue-600 dark:text-cyan-400 flex items-center gap-2">
                <span>02</span> {t("timelineSection")}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t("timelineSubheader")}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Start Date */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  {t("startDateLabel")} <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  value={formData.startDate}
                  onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                  className={`w-full px-4 py-2.5 rounded-xl border text-sm transition-all focus:outline-none focus:ring-2 focus:ring-blue-500/30 ${
                    fieldErrors.startDate
                      ? "border-red-500 bg-red-50/20"
                      : isDark
                      ? "bg-slate-900/80 border-slate-700 text-white"
                      : "bg-white border-slate-300 text-slate-900"
                  }`}
                />
                {fieldErrors.startDate && (
                  <p className="text-xs text-red-500 mt-1">{fieldErrors.startDate}</p>
                )}
              </div>

              {/* End Date */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  {t("endDateLabel")}
                </label>
                <input
                  type="date"
                  value={formData.endDate}
                  onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                  className={`w-full px-4 py-2.5 rounded-xl border text-sm transition-all focus:outline-none focus:ring-2 focus:ring-blue-500/30 ${
                    fieldErrors.endDate
                      ? "border-red-500 bg-red-50/20"
                      : isDark
                      ? "bg-slate-900/80 border-slate-700 text-white"
                      : "bg-white border-slate-300 text-slate-900"
                  }`}
                />
                {fieldErrors.endDate && (
                  <p className="text-xs text-red-500 mt-1">{fieldErrors.endDate}</p>
                )}
              </div>
            </div>
          </section>

          {/* SECTION 3 — FINANCIAL & STATUS */}
          <section className="space-y-4">
            <div className="border-b pb-2 border-slate-200 dark:border-slate-800">
              <h2 className="text-lg font-bold text-blue-600 dark:text-cyan-400 flex items-center gap-2">
                <span>03</span> {t("financialSection")}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t("financialSubheader")}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* Budget */}
              <div className="md:col-span-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  {t("budgetLabel")} <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-2.5 text-slate-400 text-sm font-semibold">ETB</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    value={formData.budget}
                    onChange={(e) => setFormData({ ...formData, budget: e.target.value })}
                    className={`w-full pl-14 pr-4 py-2.5 rounded-xl border text-sm font-mono transition-all focus:outline-none focus:ring-2 focus:ring-blue-500/30 ${
                      fieldErrors.budget
                        ? "border-red-500 bg-red-50/20"
                        : isDark
                        ? "bg-slate-900/80 border-slate-700 text-white"
                        : "bg-white border-slate-300 text-slate-900"
                    }`}
                  />
                </div>
                {fieldErrors.budget && (
                  <p className="text-xs text-red-500 mt-1">{fieldErrors.budget}</p>
                )}
              </div>

              {/* Status */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  {t("initialStatusLabel")}
                </label>
                <select
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  className={`w-full px-4 py-2.5 rounded-xl border text-sm font-semibold transition-all focus:outline-none focus:ring-2 focus:ring-blue-500/30 ${
                    isDark ? "bg-slate-900/80 border-slate-700 text-white" : "bg-white border-slate-300 text-slate-900"
                  }`}
                >
                  <option value="PLANNED">{t("status_PLANNED")}</option>
                  <option value="IN_PROGRESS">{t("status_IN_PROGRESS")}</option>
                  <option value="ON_HOLD">{t("status_ON_HOLD")}</option>
                </select>
              </div>
            </div>
          </section>

          {/* SECTION 4 — PROJECT TEAM & STAFF ASSIGNMENTS */}
          <section className="space-y-5">
            <div className="border-b pb-2 border-slate-200 dark:border-slate-800">
              <h2 className="text-lg font-bold text-blue-600 dark:text-cyan-400 flex items-center gap-2">
                <span>04</span> Project Team & Staff Assignments
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Assign exactly one primary Project Manager, Site Supervisor, and one or more active Site Engineers.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Primary Project Manager Selection (Exactly ONE) */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Primary Project Manager (Single Assignee)
                </label>
                <select
                  value={formData.projectManagerId}
                  onChange={(e) => setFormData({ ...formData, projectManagerId: e.target.value })}
                  disabled={loadingStaff}
                  className={`w-full px-4 py-2.5 rounded-xl border text-sm transition-all focus:outline-none focus:ring-2 focus:ring-blue-500/30 ${
                    isDark ? "bg-slate-900/80 border-slate-700 text-white" : "bg-white border-slate-300 text-slate-900"
                  }`}
                >
                  <option value="">{t("unassignedOption")}</option>
                  {projectManagers.map((pm) => (
                    <option key={pm.id} value={pm.id}>
                      👔 {pm.fullName} ({pm.employeeId || "EMP"} - {pm.email}) — Managing {pm.assignedProjectsCount ?? pm.assignedProjects?.length ?? 0} projects
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Responsible for milestone tracking and budget compliance.
                </p>
              </div>

              {/* Site Supervisor Selection (Single Assignee) */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Site Supervisor (Single Assignee)
                </label>
                <select
                  value={formData.supervisorId}
                  onChange={(e) => setFormData({ ...formData, supervisorId: e.target.value })}
                  disabled={loadingStaff}
                  className={`w-full px-4 py-2.5 rounded-xl border text-sm transition-all focus:outline-none focus:ring-2 focus:ring-blue-500/30 ${
                    isDark ? "bg-slate-900/80 border-slate-700 text-white" : "bg-white border-slate-300 text-slate-900"
                  }`}
                >
                  <option value="">{t("unassignedOption")}</option>
                  {supervisors.map((s) => (
                    <option key={s.id} value={s.id}>
                      🦺 {s.fullName} ({s.email})
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Responsible for on-site daily attendance, laborer muster, and shift reports.
                </p>
              </div>
            </div>

            {/* Site Engineers Selection (MULTIPLE) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Site Engineers (Multiple Assignees Supported)
                </label>
                <span className="text-xs font-bold text-blue-600 dark:text-cyan-400">
                  {selectedEngineers.length} Selected
                </span>
              </div>

              {loadingStaff ? (
                <p className="text-xs text-slate-400">Loading active engineers...</p>
              ) : siteEngineers.length === 0 ? (
                <div className="p-4 rounded-xl border border-dashed text-xs text-slate-500 text-center">
                  No active Site Engineers registered yet. You can register engineers in the Employee Management module.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 max-h-56 overflow-y-auto">
                  {siteEngineers.map((se) => {
                    const isSelected = selectedEngineers.includes(se.id);
                    return (
                      <div
                        key={se.id}
                        onClick={() => handleToggleEngineer(se.id)}
                        className={`cursor-pointer p-3 rounded-xl border transition-all flex items-center justify-between ${
                          isSelected
                            ? "bg-blue-50/80 dark:bg-blue-950/40 border-blue-300 dark:border-blue-700 shadow-xs"
                            : "bg-white dark:bg-slate-800/60 border-slate-200/80 dark:border-slate-700/80 hover:border-slate-300"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => {}} // handled by parent div
                            className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500 shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              {se.fullName}
                            </p>
                            <p className="text-[10px] font-mono text-slate-400 truncate">
                              {se.employeeId || "EMP-SE"} • {se.email}
                            </p>
                          </div>
                        </div>

                        <span className="text-[10px] px-2 py-0.5 rounded-full font-bold shrink-0 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                          {se.assignedProjectsCount ?? 0} active
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Assignment Notes */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                Staff Assignment Notes (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g. Initial engineering and project launch team assignment"
                value={assignmentNotes}
                onChange={(e) => setAssignmentNotes(e.target.value)}
                className={`w-full px-4 py-2 rounded-xl border text-xs sm:text-sm transition-all focus:outline-none focus:ring-2 focus:ring-blue-500/30 ${
                  isDark ? "bg-slate-900/80 border-slate-700 text-white" : "bg-white border-slate-300 text-slate-900"
                }`}
              />
            </div>
          </section>

          {/* Submit Actions */}
          <div className="pt-6 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => navigate("/general-manager/projects")}
              disabled={saving}
              className="px-5 py-2.5 text-sm font-semibold rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {t("cancelBtn")}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 text-sm font-bold rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-lg shadow-blue-500/25 transition-all transform active:scale-95 disabled:opacity-50"
            >
              {saving ? t("saving") : "Create Project & Assign Team"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
