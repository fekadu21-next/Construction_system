import { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  Building2,
  Plus,
  RefreshCw,
  Search,
  CheckCircle2,
  AlertTriangle,
  Zap,
  Users,
  Eye,
  Edit3,
  Archive,
  Trash2,
  MapPin,
  Calendar,
  Wallet,
  ChevronDown,
  Check,
  LayoutGrid,
  List,
  UserCheck,
  X,
  FolderKanban,
} from "lucide-react";
import { projectsApi } from "../../services/general-manager/projectsApi.js";
import { usersApi } from "../../services/general-manager/usersApi.js";
import { useLanguage } from "../../contexts/LanguageContext.jsx";
import { useTheme } from "../../contexts/ThemeContext.jsx";

const AI_PROJECT_TYPES = [
  { value: "Residential buildings", label: "Residential Buildings", hint: "Apartments, villas, housing complexes" },
  { value: "Commercial buildings", label: "Commercial Buildings", hint: "Offices, malls, hotels, mixed-use towers" },
  { value: "Public and government buildings", label: "Public & Government Buildings", hint: "Ministries, municipal halls, courts" },
  { value: "Schools", label: "Schools & Academic", hint: "Primary/secondary schools, universities, libraries" },
  { value: "Hospitals and health centres", label: "Hospitals & Health Centres", hint: "Hospitals, clinics, health centres" },
  { value: "Road construction", label: "Road Construction", hint: "Highways, asphalt roads, bridges, terminals" },
  { value: "Water supply and sanitation", label: "Water Supply & Sanitation", hint: "Pipelines, reservoirs, dams, drainage" },
];

const ETHIOPIA_REGIONS_CITIES = {
  "Addis Ababa": ["Addis Ababa"],
  "Dire Dawa": ["Dire Dawa"],
  "Oromia": [
    "Adama", "Bishoftu", "Jimma", "Shashamane", "Nekemte", "Ambo",
    "Sebeta", "Robe", "Asella", "Chiro", "Metu", "Mojo",
    "Ziway (Batu)", "Woliso", "Burayu", "Sululta", "Gimbi", "Dembi Dolo",
  ],
  "Amhara": [
    "Bahir Dar", "Gondar", "Dessie", "Debre Berhan", "Kombolcha",
    "Debre Markos", "Woldia", "Debre Tabor", "Kemise", "Injibara",
    "Finote Selam", "Lalibela", "Sekota",
  ],
  "Tigray": [
    "Mekelle", "Adigrat", "Axum", "Shire (Inda Selassie)", "Adwa",
    "Alamata", "Humera", "Maychew", "Wukro",
  ],
  "Sidama": ["Hawassa", "Yirgalem", "Aleta Wondo", "Daye", "Bona"],
  "Somali": ["Jigjiga", "Gode", "Kebri Dehar", "Degehabur", "Warder", "Shinile", "Moyale"],
  "Afar": ["Semera", "Logiya", "Asaita", "Awash", "Dubti", "Abala"],
  "Benishangul-Gumuz": ["Asosa", "Gilgel Beles", "Metekel", "Kamashi"],
  "Gambella": ["Gambella", "Itang", "Abobo", "Pugnido"],
  "Harari": ["Harar"],
  "Central Ethiopia": ["Hosaena", "Wolkite", "Worabe", "Durame", "Halaba Kulito", "Butajira"],
  "South Ethiopia": ["Wolaita Sodo", "Arba Minch", "Dilla", "Jinka", "Sawla", "Karat (Konso)"],
  "South West Ethiopia Peoples' Region": ["Bonga", "Mizan Teferi", "Tepi", "Tercha", "Maji"],
};

const ETHIOPIA_REGIONS = Object.keys(ETHIOPIA_REGIONS_CITIES);

function ModernSelect({
  value,
  options = [],
  onChange,
  placeholder = "Select option",
  searchPlaceholder = "Search...",
  icon: Icon,
  isDark,
  searchable = true,
  allowCustom = false,
  customActionLabel = "Write custom city...",
  onCustomSelect,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const selected = options.find((opt) => opt.value === value);
  const filtered = query.trim()
    ? options.filter((opt) =>
        `${opt.label} ${opt.hint || ""}`.toLowerCase().includes(query.trim().toLowerCase())
      )
    : options;

  const exactMatch = options.some((opt) => opt.label.toLowerCase() === query.trim().toLowerCase());

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-left text-sm transition-all cursor-pointer ${
          open
            ? "ring-2 ring-blue-500/40 border-blue-500"
            : isDark
            ? "border-slate-700 hover:border-slate-600"
            : "border-slate-200 hover:border-slate-300"
        } ${isDark ? "bg-[#0d1c33] text-white" : "bg-white text-slate-900"}`}
      >
        <div className="flex items-center gap-2 min-w-0">
          {Icon && <Icon className="w-4 h-4 text-blue-500 dark:text-cyan-400 shrink-0" />}
          <span className={`truncate font-semibold ${!selected ? "text-slate-400 font-normal" : ""}`}>
            {selected ? selected.label : placeholder}
          </span>
        </div>
        <ChevronDown className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${open ? "rotate-180 text-blue-500" : ""}`} />
      </button>

      {open && (
        <div
          className={`absolute left-0 right-0 mt-1.5 z-50 rounded-2xl border shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 ${
            isDark ? "bg-[#0b182e]/95 border-slate-700 text-slate-100 backdrop-blur-xl" : "bg-white/95 border-slate-200 text-slate-900 backdrop-blur-xl"
          }`}
        >
          {searchable && (
            <div className={`p-2 border-b ${isDark ? "border-slate-800" : "border-slate-100"}`}>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  className={`w-full pl-8 pr-3 py-1.5 rounded-lg text-xs outline-none ${
                    isDark ? "bg-[#081224] text-white placeholder-slate-500" : "bg-slate-50 text-slate-900 placeholder-slate-400"
                  }`}
                />
              </div>
            </div>
          )}

          <div className="max-h-56 overflow-y-auto p-1.5 space-y-0.5">
            {filtered.length === 0 ? (
              <div className="px-3 py-3 text-center text-xs text-slate-400">
                No matches found
              </div>
            ) : (
              filtered.map((opt) => {
                const isActive = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                      setQuery("");
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left text-xs transition-colors cursor-pointer ${
                      isActive
                        ? "bg-blue-600 text-white"
                        : isDark
                        ? "hover:bg-slate-800/80 text-slate-200"
                        : "hover:bg-blue-50 text-slate-800"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-bold truncate">{opt.label}</div>
                      {opt.hint && (
                        <div className={`text-[10px] truncate ${isActive ? "text-blue-100" : "text-slate-400"}`}>
                          {opt.hint}
                        </div>
                      )}
                    </div>
                    {isActive && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                );
              })
            )}
          </div>

          {allowCustom && (
            <div className={`p-1.5 border-t ${isDark ? "border-slate-800 bg-[#081224]/70" : "border-slate-100 bg-slate-50/80"}`}>
              <button
                type="button"
                onClick={() => {
                  const typed = !exactMatch && query.trim() ? query.trim() : "";
                  onCustomSelect?.(typed);
                  setOpen(false);
                  setQuery("");
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-blue-600 dark:text-cyan-400 hover:bg-blue-500/10 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {!exactMatch && query.trim() ? `Use "${query.trim()}" as custom city` : customActionLabel}
                </span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ProjectFilterPopover({ label, value, options, onChange, icon: Icon, isDark }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const ref = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const selected = options.find((o) => o.value === value);
  const filteredOpts = options.filter((o) =>
    o.label.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
          value !== ""
            ? "bg-[#2563eb]/10 border-[#2563eb]/40 text-[#2563eb]"
            : isDark
            ? "bg-slate-900/90 border-slate-800 text-slate-200 hover:border-slate-700"
            : "bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300"
        }`}
      >
        <span className="flex items-center gap-2 min-w-0">
          {Icon && <Icon className="w-3.5 h-3.5 shrink-0 opacity-80" />}
          <span className="truncate">{selected ? selected.label : label}</span>
        </span>
        <ChevronDown className={`w-3.5 h-3.5 shrink-0 opacity-60 transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div
          className={`absolute left-0 mt-2 w-full min-w-[230px] rounded-2xl border backdrop-blur-xl shadow-2xl z-40 overflow-hidden ${
            isDark ? "bg-slate-950/95 border-slate-800" : "bg-white/95 border-slate-200"
          }`}
        >
          {options.length > 6 && (
            <div className="p-2 border-b border-slate-200/70 dark:border-slate-800">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  autoFocus
                  placeholder="Search..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className={`w-full pl-8 pr-3 py-1.5 rounded-xl text-xs focus:outline-none ${
                    isDark ? "bg-slate-900 text-white placeholder-slate-500" : "bg-slate-100 text-slate-900"
                  }`}
                />
              </div>
            </div>
          )}
          <div className="max-h-60 overflow-y-auto p-1.5 space-y-0.5">
            {filteredOpts.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value || "__ALL__"}
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                    setQuery("");
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-left transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-[#2563eb] text-white"
                      : isDark
                      ? "hover:bg-slate-800 text-slate-200"
                      : "hover:bg-slate-100 text-slate-700"
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

let _cachedProjectsState = null;

export default function ProjectsPage({ defaultOpenCreate = false }) {
  const { t } = useLanguage();
  const { isDark } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  // Data states
  const [projects, setProjects] = useState(_cachedProjectsState?.projects || []);
  const [projectManagers, setProjectManagers] = useState(_cachedProjectsState?.projectManagers || []);
  const [siteEngineers, setSiteEngineers] = useState(_cachedProjectsState?.siteEngineers || []);
  const [metrics, setMetrics] = useState(
    _cachedProjectsState?.metrics || {
      totalProjects: 0,
      inProgress: 0,
      completed: 0,
      unassigned: 0,
      planned: 0,
      onHold: 0,
      cancelled: 0,
    }
  );

  // UI & loading states
  const [viewMode, setViewMode] = useState("cards");
  const [loading, setLoading] = useState(!_cachedProjectsState);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState(location.state?.message || "");

  // Filters & Pagination
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [managerFilter, setManagerFilter] = useState("");
  const [startDateFrom, setStartDateFrom] = useState("");
  const [startDateTo, setStartDateTo] = useState("");
  const [sortBy, setSortBy] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState("desc");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(9);
  const [total, setTotal] = useState(0);

  // Modals & Drawers
  const [showCreateModal, setShowCreateModal] = useState(defaultOpenCreate);
  const [viewingProject, setViewingProject] = useState(null);
  const [viewTab, setViewTab] = useState("OVERVIEW"); // "OVERVIEW", "HISTORY", "REQUESTS"
  const [projectDetailsLoading, setProjectDetailsLoading] = useState(false);
  const [projectStaffRequests, setProjectStaffRequests] = useState([]);
  const [reviewingRequest, setReviewingRequest] = useState(null); // { request, decision: "APPROVED" | "REJECTED", notes: "" }

  const [editingProject, setEditingProject] = useState(null);
  const [assigningProject, setAssigningProject] = useState(null);
  const [archivingProject, setArchivingProject] = useState(null);
  const [deletingProject, setDeletingProject] = useState(null);

  // Form states
  const [formData, setFormData] = useState({
    projectName: "",
    projectCode: "",
    projectType: "Commercial buildings",
    region: "Addis Ababa",
    city: "Addis Ababa",
    customCity: "",
    description: "",
    location: "",
    startDate: "",
    endDate: "",
    budget: "",
    currency: "ETB",
    status: "PLANNED",
    projectManagerId: "",
    supervisorId: "",
    siteEngineerIds: [],
    assignmentNotes: "",
  });
  const [formErrors, setFormErrors] = useState({});
  const [formSubmitting, setFormSubmitting] = useState(false);

  // Team Assignment Modal state
  const [assignManagerId, setAssignManagerId] = useState("");
  const [assignSupervisorId, setAssignSupervisorId] = useState("");
  const [supervisors, setSupervisors] = useState(_cachedProjectsState?.supervisors || []);
  const [assignEngineerIds, setAssignEngineerIds] = useState([]);
  const [assignmentNotes, setAssignmentNotes] = useState("");
  const [modalEngineerSearch, setModalEngineerSearch] = useState("");

  const handleToggleModalEngineer = (engineerId) => {
    setFormData((prev) => {
      const current = prev.siteEngineerIds || [];
      const updated = current.includes(engineerId)
        ? current.filter((id) => id !== engineerId)
        : [...current, engineerId];
      return { ...prev, siteEngineerIds: updated };
    });
  };

  const handleSelectAllModalEngineers = () => {
    const allIds = siteEngineers.map((se) => se.id);
    setFormData((prev) => ({ ...prev, siteEngineerIds: allIds }));
  };

  const handleClearAllModalEngineers = () => {
    setFormData((prev) => ({ ...prev, siteEngineerIds: [] }));
  };

  // Status configuration with theme badges
  const STATUS_CONFIG = {
    PLANNED: {
      labelKey: "status_PLANNED",
      badgeClass: "bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300 border-blue-200 dark:border-blue-800",
      dotClass: "bg-blue-500",
      icon: "📋",
    },
    IN_PROGRESS: {
      labelKey: "status_IN_PROGRESS",
      badgeClass: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800",
      dotClass: "bg-emerald-500 animate-pulse",
      icon: "⚡",
    },
    ON_HOLD: {
      labelKey: "status_ON_HOLD",
      badgeClass: "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border-amber-200 dark:border-amber-800",
      dotClass: "bg-amber-500",
      icon: "⏸️",
    },
    COMPLETED: {
      labelKey: "status_COMPLETED",
      badgeClass: "bg-purple-100 text-purple-800 dark:bg-purple-950/70 dark:text-purple-300 border-purple-200 dark:border-purple-800",
      dotClass: "bg-purple-500",
      icon: "✅",
    },
    CANCELLED: {
      labelKey: "status_CANCELLED",
      badgeClass: "bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300 border-rose-200 dark:border-rose-800",
      dotClass: "bg-rose-500",
      icon: "🛑",
    },
  };

  useEffect(() => {
    if (!_cachedProjectsState?.projectManagers?.length) {
      fetchStaff();
    }
  }, []);

  useEffect(() => {
    fetchProjects();
  }, [page, limit, search, statusFilter, managerFilter, startDateFrom, startDateTo, sortBy, sortOrder]);

  const fetchStaff = async () => {
    try {
      const [pmRes, seRes, supRes] = await Promise.all([
        usersApi.getProjectManagers(),
        usersApi.getSiteEngineers(),
        usersApi.getSupervisors(),
      ]);
      const nextPM = pmRes.success ? pmRes.data || [] : projectManagers;
      const nextSE = seRes.success ? seRes.data || [] : siteEngineers;
      const nextSup = supRes.success ? supRes.data || [] : supervisors;
      if (pmRes.success) setProjectManagers(nextPM);
      if (seRes.success) setSiteEngineers(nextSE);
      if (supRes.success) setSupervisors(nextSup);
      _cachedProjectsState = {
        ...(_cachedProjectsState || {}),
        projectManagers: nextPM,
        siteEngineers: nextSE,
        supervisors: nextSup,
      };
    } catch {
      console.warn("Could not load employee staff list");
    }
  };

  const fetchProjects = async () => {
    try {
      if (!_cachedProjectsState?.projects?.length) setLoading(true);
      setError("");

      const params = {
        page,
        limit,
        search,
        status: statusFilter,
        managerId: managerFilter,
        startDateFrom,
        startDateTo,
        sortBy,
        sortOrder,
      };

      const result = await projectsApi.getProjects(params);

      if (result.success && result.data) {
        const nextProjects = result.data.projects || [];
        const nextTotal = result.data.total || 0;
        const nextMetrics = result.data.metrics || metrics;
        setProjects(nextProjects);
        setTotal(nextTotal);
        if (result.data.metrics) setMetrics(nextMetrics);
        _cachedProjectsState = {
          ...(_cachedProjectsState || {}),
          projects: nextProjects,
          total: nextTotal,
          metrics: nextMetrics,
        };
      } else if (!_cachedProjectsState?.projects?.length) {
        setError(result.error || "Unable to fetch projects");
      }
    } catch (err) {
      if (!_cachedProjectsState?.projects?.length) {
        setError("Failed to communicate with project service.");
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleManualRefresh = () => {
    setRefreshing(true);
    fetchProjects();
    fetchStaff();
  };

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("");
    setManagerFilter("");
    setStartDateFrom("");
    setStartDateTo("");
    setPage(1);
  };

  // Open Create Modal
  const openCreateModal = async () => {
    setFormErrors({});
    let generatedCode = "";
    try {
      const res = await projectsApi.getNextProjectCode();
      if (res.success && res.data?.nextCode) {
        generatedCode = res.data.nextCode;
      }
    } catch {
      generatedCode = `BM-PRJ-${Date.now().toString().slice(-4)}`;
    }

    setFormData({
      projectName: "",
      projectCode: generatedCode,
      projectType: "Commercial buildings",
      region: "Addis Ababa",
      city: "Addis Ababa",
      customCity: "",
      location: "Addis Ababa, Addis Ababa",
      description: "",
      startDate: new Date().toISOString().split("T")[0],
      endDate: "",
      budget: "",
      currency: "ETB",
      status: "PLANNED",
      projectManagerId: "",
      supervisorId: "",
      siteEngineerIds: [],
      assignmentNotes: "",
    });
    setEditingProject(null);
    setShowCreateModal(true);
  };

  // Open Edit Modal
  const openEditModal = (project) => {
    setFormErrors({});
    setEditingProject(project);

    // Extract active site engineers if available
    const activeEngineers = (project.siteEngineers || []).map((se) => se.id);
    const regionVal = project.region && ETHIOPIA_REGIONS_CITIES[project.region] ? project.region : "Addis Ababa";
    const regionCities = ETHIOPIA_REGIONS_CITIES[regionVal] || [];
    const cityVal = project.city || "";
    const isListedCity = regionCities.includes(cityVal);

    setFormData({
      projectName: project.projectName || "",
      projectCode: project.projectCode || "",
      projectType: project.projectType || "Commercial buildings",
      region: regionVal,
      city: cityVal ? (isListedCity ? cityVal : "__CUSTOM__") : regionCities[0] || "__CUSTOM__",
      customCity: cityVal && !isListedCity ? cityVal : "",
      location: project.location || "",
      description: project.description || "",
      startDate: project.startDate ? project.startDate.split("T")[0] : "",
      endDate: project.endDate ? project.endDate.split("T")[0] : "",
      budget: project.budget !== undefined ? project.budget.toString() : "",
      currency: project.currency || "ETB",
      status: project.status || "PLANNED",
      projectManagerId: project.projectManagerId || "",
      supervisorId: project.supervisorId || "",
      siteEngineerIds: activeEngineers,
      assignmentNotes: "",
    });
    setShowCreateModal(true);
  };

  // Open Team Assignment Modal
  const openAssignModal = async (project) => {
    setAssigningProject(project);
    setAssignManagerId(project.projectManagerId || "");
    setAssignSupervisorId(project.supervisorId || "");
    const activeSEs = (project.siteEngineers || []).map((se) => se.id);
    setAssignEngineerIds(activeSEs);
    setAssignmentNotes("");

    // Fetch full assignment details to be exact
    try {
      const res = await projectsApi.getProjectAssignments(project.id);
      if (res.success && res.data) {
        if (res.data.projectManager) {
          setAssignManagerId(res.data.projectManager.id);
        }
        if (Array.isArray(res.data.siteEngineers)) {
          setAssignEngineerIds(res.data.siteEngineers.map((se) => se.id));
        }
      }
    } catch (e) {
      console.warn("Could not load fresh assignment data", e);
    }
  };

  const handleToggleEngineerInAssignModal = (engineerId) => {
    setAssignEngineerIds((prev) =>
      prev.includes(engineerId)
        ? prev.filter((id) => id !== engineerId)
        : [...prev, engineerId]
    );
  };

  const handleTeamAssignSubmit = async (e) => {
    e.preventDefault();
    if (!assigningProject) return;

    setFormSubmitting(true);
    try {
      const payload = {
        projectManagerId: assignManagerId || null,
        siteEngineerIds: assignEngineerIds,
        notes: assignmentNotes.trim() || undefined,
      };

      const promises = [projectsApi.assignStaff(assigningProject.id, payload)];
      if (assignSupervisorId !== (assigningProject.supervisorId || "")) {
        promises.push(projectsApi.assignSupervisor(assigningProject.id, assignSupervisorId || null));
      }

      const results = await Promise.all(promises);
      const failed = results.find((r) => !r.success);
      const res = failed || results[0];
      if (res.success) {
        setSuccessMessage("Project team assignments updated successfully.");
        setAssigningProject(null);
        fetchProjects();

        // If viewing drawer is open for this project, refresh it
        if (viewingProject && viewingProject.id === assigningProject.id) {
          openViewDrawer(res.data || assigningProject);
        }
      } else {
        setError(res.error || "Failed to update team assignments.");
      }
    } catch (err) {
      setError("An unexpected error occurred during staff assignment.");
    } finally {
      setFormSubmitting(false);
    }
  };

  // Open Project Details Drawer
  const openViewDrawer = async (project) => {
    setViewingProject(project);
    setViewTab("OVERVIEW");
    setProjectDetailsLoading(true);
    try {
      const [projRes, reqRes] = await Promise.all([
        projectsApi.getProjectById(project.id),
        projectsApi.getStaffRequests(project.id),
      ]);

      if (projRes.success && projRes.data) {
        setViewingProject(projRes.data);
      }
      if (reqRes.success && Array.isArray(reqRes.data)) {
        setProjectStaffRequests(reqRes.data);
      }
    } catch (e) {
      console.warn("Could not load full project details", e);
    } finally {
      setProjectDetailsLoading(false);
    }
  };

  // Review Staff Request (Approve / Reject)
  const handleReviewStaffRequest = async (requestId, status, notes) => {
    if (!viewingProject) return;
    try {
      const res = await projectsApi.reviewStaffRequest(viewingProject.id, requestId, {
        status,
        reviewNotes: notes,
      });

      if (res.success) {
        setSuccessMessage(`Staff request ${status.toLowerCase()} successfully.`);
        setReviewingRequest(null);

        // Refresh requests and project
        const reqRes = await projectsApi.getStaffRequests(viewingProject.id);
        if (reqRes.success) setProjectStaffRequests(reqRes.data || []);
      } else {
        setError(res.error || "Failed to review staff request.");
      }
    } catch (e) {
      setError("An error occurred while reviewing the staff request.");
    }
  };

  // Form Validation
  const validateForm = () => {
    const errs = {};
    if (!formData.projectName.trim()) errs.projectName = "Project name is required.";
    if (!formData.projectCode.trim()) errs.projectCode = "Project code is required.";
    if (!formData.projectType) errs.projectType = "Project type is required for AI cost prediction.";
    if (!formData.region) errs.region = "Region is required.";
    const resolvedCity = formData.city === "__CUSTOM__" ? formData.customCity.trim() : formData.city;
    if (!resolvedCity) errs.city = "City / town is required.";
    if (!formData.startDate) errs.startDate = "Planned start date is required.";
    if (!formData.endDate) errs.endDate = "Planned end date is required for AI duration modeling.";
    if (formData.endDate && formData.startDate && new Date(formData.endDate) < new Date(formData.startDate)) {
      errs.endDate = "End date must be on or after the start date.";
    }
    if (!formData.budget || isNaN(parseFloat(formData.budget)) || parseFloat(formData.budget) <= 0) {
      errs.budget = "Please enter a valid positive approved budget amount.";
    }
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  // Handle Create or Edit Submit
  const handleSaveProject = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setFormSubmitting(true);
    setError("");

    try {
      const resolvedCity = (formData.city === "__CUSTOM__" ? formData.customCity : formData.city).trim();
      const composedLocation = formData.location.trim() || `${resolvedCity}, ${formData.region}`;
      const payload = {
        ...formData,
        city: resolvedCity,
        location: composedLocation,
        budget: parseFloat(formData.budget),
        projectManagerId: formData.projectManagerId || null,
        supervisorId: formData.supervisorId || null,
        siteEngineerIds: formData.siteEngineerIds || [],
        assignmentNotes: formData.assignmentNotes ? formData.assignmentNotes.trim() : undefined,
      };

      let res;
      if (editingProject) {
        res = await projectsApi.updateProject(editingProject.id, payload);
      } else {
        res = await projectsApi.createProject(payload);
      }

      if (res.success) {
        setSuccessMessage(editingProject ? "Project updated successfully!" : "Project created and team assigned successfully!");
        setShowCreateModal(false);
        setEditingProject(null);
        fetchProjects();
      } else {
        setError(res.error || "Failed to save project.");
      }
    } catch (err) {
      setError(err.message || "An error occurred while saving project.");
    } finally {
      setFormSubmitting(false);
    }
  };

  // Handle Archive
  const handleArchiveConfirm = async () => {
    if (!archivingProject) return;
    try {
      const res = await projectsApi.archiveProject(archivingProject.id);
      if (res.success) {
        setSuccessMessage(`Project "${archivingProject.projectName}" archived successfully.`);
        setArchivingProject(null);
        fetchProjects();
      } else {
        setError(res.error || "Failed to archive project.");
      }
    } catch {
      setError("An unexpected error occurred while archiving project.");
    }
  };

  // Handle Delete
  const handleDeleteConfirm = async () => {
    if (!deletingProject) return;
    try {
      const res = await projectsApi.deleteProject(deletingProject.id);
      if (res.success) {
        setSuccessMessage(`Project "${deletingProject.projectName}" deleted successfully.`);
        setDeletingProject(null);
        fetchProjects();
      } else {
        setError(res.error || "Failed to delete project.");
      }
    } catch {
      setError("An unexpected error occurred while deleting project.");
    }
  };

  // Sort handler
  const handleSort = (column) => {
    if (sortBy === column) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortBy(column);
      setSortOrder("asc");
    }
    setPage(1);
  };

  const totalPages = Math.ceil(total / limit) || 1;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Header Area */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-black tracking-tight">{t("projectsTitle")}</h1>
            <span className="text-xs font-black px-2.5 py-0.5 rounded-full bg-[#2563eb]/15 text-[#2563eb] border border-[#2563eb]/30">
              {total} {t("projectsWord")}
            </span>
          </div>
          <p className="mt-1 text-xs font-medium text-slate-400">
            Create, configure, and assign primary Project Managers, Site Engineers, and Supervisors
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={handleManualRefresh}
            disabled={refreshing || loading}
            className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
              isDark
                ? "bg-slate-900/90 hover:bg-slate-800 border-slate-800 text-slate-200"
                : "bg-white hover:bg-slate-50 border-slate-200 text-slate-700 shadow-sm"
            }`}
            title={t("refreshBtn")}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          <button
            onClick={openCreateModal}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#2563eb] hover:bg-blue-500 text-white text-xs font-bold shadow-md shadow-blue-600/20 transition-all active:scale-95 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t("createProjectBtn")}</span>
          </button>
        </div>
      </div>

      {/* Success alert */}
      {successMessage && (
        <div className="p-4 rounded-2xl border border-[#16a34a]/30 bg-[#16a34a]/10 text-[#16a34a] text-xs flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span className="font-bold">{successMessage}</span>
          </div>
          <button onClick={() => setSuccessMessage("")} className="p-1 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Error alert */}
      {error && (
        <div className="p-4 rounded-2xl border border-rose-500/30 bg-rose-500/10 text-rose-500 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span className="font-bold">{error}</span>
          </div>
          <button onClick={() => setError("")} className="p-1 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div
          onClick={() => { setStatusFilter(""); setManagerFilter(""); setPage(1); }}
          className={`relative overflow-hidden cursor-pointer p-5 rounded-3xl border transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${
            isDark ? "bg-slate-900/75 border-slate-800" : "bg-white border-slate-200 shadow-sm"
          } ${statusFilter === "" && managerFilter === "" ? "ring-2 ring-[#2563eb]" : ""}`}
        >
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#2563eb] via-[#2daebf] to-transparent" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">
              {t("totalProjects")}
            </span>
            <span className="p-2 rounded-xl bg-[#2563eb]/15 text-[#2563eb]">
              <FolderKanban className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black tracking-tight tabular-nums">{metrics.totalProjects}</span>
            <span className="text-xs text-slate-400">{t("countFromDb")}</span>
          </div>
        </div>

        <div
          onClick={() => { setStatusFilter("IN_PROGRESS"); setManagerFilter(""); setPage(1); }}
          className={`relative overflow-hidden cursor-pointer p-5 rounded-3xl border transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${
            isDark ? "bg-slate-900/75 border-slate-800" : "bg-white border-slate-200 shadow-sm"
          } ${statusFilter === "IN_PROGRESS" ? "ring-2 ring-[#2daebf]" : ""}`}
        >
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#2daebf] via-[#2563eb] to-transparent" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-[#2daebf]">
              {t("inProgress")}
            </span>
            <span className="p-2 rounded-xl bg-[#2daebf]/15 text-[#2daebf]">
              <Zap className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black tracking-tight text-[#2daebf] tabular-nums">
              {metrics.inProgress}
            </span>
            <span className="text-xs text-slate-400">{t("activeConstruction")}</span>
          </div>
        </div>

        <div
          onClick={() => { setStatusFilter("COMPLETED"); setManagerFilter(""); setPage(1); }}
          className={`relative overflow-hidden cursor-pointer p-5 rounded-3xl border transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${
            isDark ? "bg-slate-900/75 border-slate-800" : "bg-white border-slate-200 shadow-sm"
          } ${statusFilter === "COMPLETED" ? "ring-2 ring-[#16a34a]" : ""}`}
        >
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#16a34a] via-[#22c55e] to-transparent" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-[#16a34a]">
              {t("completed")}
            </span>
            <span className="p-2 rounded-xl bg-[#16a34a]/15 text-[#16a34a]">
              <CheckCircle2 className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black tracking-tight text-[#16a34a] tabular-nums">
              {metrics.completed}
            </span>
            <span className="text-xs text-slate-400">{t("completedProjects")}</span>
          </div>
        </div>

        <div
          onClick={() => { setManagerFilter("unassigned"); setStatusFilter(""); setPage(1); }}
          className={`relative overflow-hidden cursor-pointer p-5 rounded-3xl border transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${
            isDark ? "bg-slate-900/75 border-slate-800" : "bg-white border-slate-200 shadow-sm"
          } ${managerFilter === "unassigned" ? "ring-2 ring-[#ff5c00]" : ""}`}
        >
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#ff5c00] via-amber-500 to-transparent" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-[#ff5c00]">
              {t("unassigned")}
            </span>
            <span className="p-2 rounded-xl bg-[#ff5c00]/15 text-[#ff5c00]">
              <AlertTriangle className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black tracking-tight text-[#ff5c00] tabular-nums">
              {metrics.unassigned}
            </span>
            <span className="text-xs text-slate-400">{t("noProjectManager")}</span>
          </div>
        </div>
      </div>

      {/* Filters & View Switcher */}
      <div
        className={`p-5 rounded-3xl border ${
          isDark ? "bg-slate-900/75 border-slate-800" : "bg-white border-slate-200 shadow-sm"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-400">
              {t("filtersLabel")}
            </h3>
            {(search || statusFilter || managerFilter || startDateFrom || startDateTo) && (
              <button
                onClick={clearFilters}
                className="text-xs font-bold text-[#ff5c00] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" /> {t("clearFilters")}
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
            <button
              type="button"
              onClick={() => setViewMode("cards")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                viewMode === "cards"
                  ? "bg-[#2563eb] text-white"
                  : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Cards</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                viewMode === "table"
                  ? "bg-[#2563eb] text-white"
                  : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Table</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder={t("searchPlaceholder")}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className={`w-full pl-10 pr-3.5 py-2.5 rounded-xl border text-xs font-medium transition-all focus:outline-none focus:border-[#2563eb] ${
                isDark
                  ? "bg-slate-950 border-slate-800 text-white placeholder-slate-500"
                  : "bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400"
              }`}
            />
          </div>

          <ProjectFilterPopover
            label={t("allStatus")}
            value={statusFilter}
            icon={Zap}
            isDark={isDark}
            onChange={(val) => {
              setStatusFilter(val);
              setPage(1);
            }}
            options={[
              { value: "", label: t("allStatus") },
              { value: "PLANNED", label: t("status_PLANNED") },
              { value: "IN_PROGRESS", label: t("status_IN_PROGRESS") },
              { value: "ON_HOLD", label: t("status_ON_HOLD") },
              { value: "COMPLETED", label: t("status_COMPLETED") },
              { value: "CANCELLED", label: t("status_CANCELLED") },
            ]}
          />

          <ProjectFilterPopover
            label={t("allManagers")}
            value={managerFilter}
            icon={UserCheck}
            isDark={isDark}
            onChange={(val) => {
              setManagerFilter(val);
              setPage(1);
            }}
            options={[
              { value: "", label: t("allManagers") },
              { value: "unassigned", label: t("unassignedOption") },
              ...projectManagers.map((pm) => ({ value: pm.id, label: pm.fullName })),
            ]}
          />

          <input
            type="date"
            value={startDateFrom}
            onChange={(e) => {
              setStartDateFrom(e.target.value);
              setPage(1);
            }}
            className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-medium transition-all focus:outline-none focus:border-[#2563eb] ${
              isDark
                ? "bg-slate-950 border-slate-800 text-white"
                : "bg-slate-50 border-slate-200 text-slate-900"
            }`}
          />
        </div>
      </div>

      {/* Executive Cards View */}
      {viewMode === "cards" && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {loading ? (
            [1, 2, 3].map((i) => (
              <div key={i} className="h-60 rounded-3xl bg-slate-200/60 dark:bg-slate-800/60 animate-pulse" />
            ))
          ) : projects.length === 0 ? (
            <div className={`col-span-full py-14 rounded-3xl border text-center ${isDark ? "bg-slate-900/75 border-slate-800" : "bg-white border-slate-200"}`}>
              <Building2 className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <p className="text-sm font-bold">{t("noProjectsFound")}</p>
            </div>
          ) : (
            projects.map((project) => {
              const statusConf = STATUS_CONFIG[project.status] || STATUS_CONFIG.PLANNED;
              const formattedBudget = `${project.currency || "ETB"} ${parseFloat(project.budget || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
              const startDateStr = project.startDate ? new Date(project.startDate).toLocaleDateString() : "—";
              const endDateStr = project.endDate ? new Date(project.endDate).toLocaleDateString() : "Open";
              const activeEngineers = project.siteEngineers || [];

              return (
                <div
                  key={project.id}
                  className={`group relative overflow-hidden rounded-3xl border p-5 flex flex-col justify-between gap-4 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${
                    isDark ? "bg-slate-900/75 border-slate-800" : "bg-white border-slate-200 shadow-sm"
                  }`}
                >
                  <div
                    className={`absolute top-0 left-0 right-0 h-1 ${
                      project.status === "COMPLETED"
                        ? "bg-[#16a34a]"
                        : project.status === "IN_PROGRESS"
                        ? "bg-[#2daebf]"
                        : project.status === "ON_HOLD"
                        ? "bg-[#ff5c00]"
                        : "bg-[#2563eb]"
                    }`}
                  />

                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-[10px] font-black tracking-wider text-[#2563eb]">
                          {project.projectCode}
                        </span>
                        <h3
                          onClick={() => openViewDrawer(project)}
                          className="text-base font-black truncate mt-0.5 cursor-pointer hover:text-[#2563eb] transition-colors"
                        >
                          {project.projectName}
                        </h3>
                      </div>
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black shrink-0 ${statusConf.badge || "bg-blue-500/15 text-[#2563eb]"}`}>
                        {t(`status_${project.status}`) || project.status}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
                      <span className="flex items-center gap-1 truncate">
                        <MapPin className="w-3.5 h-3.5 text-[#2daebf] shrink-0" />
                        <span className="truncate">{project.location || "Main Site"}</span>
                      </span>
                      <span className="flex items-center gap-1 shrink-0">
                        <Wallet className="w-3.5 h-3.5 text-[#16a34a]" />
                        <span className="font-bold text-slate-600 dark:text-slate-200">{formattedBudget}</span>
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                      <Calendar className="w-3.5 h-3.5 shrink-0" />
                      <span>{startDateStr} → {endDateStr}</span>
                    </div>

                    <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-400">Project Manager:</span>
                        {project.projectManager ? (
                          <span className="font-bold truncate">{project.projectManager.fullName}</span>
                        ) : (
                          <button
                            onClick={() => openAssignModal(project)}
                            className="text-[11px] font-bold text-[#ff5c00] hover:underline cursor-pointer"
                          >
                            Assign PM
                          </button>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-400">Site Engineers:</span>
                        <span className="font-bold">{activeEngineers.length} assigned</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-400">Supervisor:</span>
                        <span className="font-bold truncate">
                          {project.siteSupervisor ? project.siteSupervisor.fullName : "Unassigned"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-end gap-1.5">
                    <button
                      onClick={() => openViewDrawer(project)}
                      className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-white hover:bg-[#2563eb] hover:border-[#2563eb] transition-colors cursor-pointer"
                      title={t("viewAction")}
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => openAssignModal(project)}
                      className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-white hover:bg-[#2daebf] hover:border-[#2daebf] transition-colors cursor-pointer"
                      title="Manage Project Team"
                    >
                      <Users className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => openEditModal(project)}
                      className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-white hover:bg-[#16a34a] hover:border-[#16a34a] transition-colors cursor-pointer"
                      title={t("editAction")}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setArchivingProject(project)}
                      className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-white hover:bg-[#ff5c00] hover:border-[#ff5c00] transition-colors cursor-pointer"
                      title={t("archiveAction")}
                    >
                      <Archive className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setDeletingProject(project)}
                      className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-white hover:bg-rose-600 hover:border-rose-600 transition-colors cursor-pointer"
                      title={t("deleteAction")}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Projects Table */}
      <div
        className={`${viewMode === "table" ? "block" : "hidden"} rounded-3xl border overflow-hidden ${
          isDark ? "bg-slate-900/75 border-slate-800" : "bg-white border-slate-200 shadow-sm"
        }`}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr
                className={`border-b text-slate-500 dark:text-slate-400 ${
                  isDark ? "bg-slate-900/70 border-slate-800" : "bg-slate-50/80 border-slate-200"
                }`}
              >
                <th
                  onClick={() => handleSort("projectName")}
                  className="px-6 py-4 text-xs font-bold uppercase tracking-wider cursor-pointer hover:text-blue-600 transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>{t("tableProject")}</span>
                    {sortBy === "projectName" && <span>{sortOrder === "asc" ? "▲" : "▼"}</span>}
                  </div>
                </th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider">
                  Location
                </th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider">
                  {t("tableTimeline")}
                </th>
                <th
                  onClick={() => handleSort("budget")}
                  className="px-6 py-4 text-xs font-bold uppercase tracking-wider cursor-pointer hover:text-blue-600 transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>{t("tableBudget")}</span>
                    {sortBy === "budget" && <span>{sortOrder === "asc" ? "▲" : "▼"}</span>}
                  </div>
                </th>
                <th
                  onClick={() => handleSort("status")}
                  className="px-6 py-4 text-xs font-bold uppercase tracking-wider cursor-pointer hover:text-blue-600 transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>{t("tableStatus")}</span>
                    {sortBy === "status" && <span>{sortOrder === "asc" ? "▲" : "▼"}</span>}
                  </div>
                </th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider">
                  Primary PM & Site Engineers
                </th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider">
                  Site Supervisor
                </th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-right">
                  {t("tableActions")}
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-slate-500">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <div className="w-8 h-8 rounded-full border-2 border-blue-600 border-t-transparent animate-spin" />
                      <p className="text-sm font-medium">{t("loadingProjects")}</p>
                    </div>
                  </td>
                </tr>
              ) : projects.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-slate-500">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <span className="text-3xl">🏗️</span>
                      <p className="text-base font-bold text-slate-700 dark:text-slate-300">
                        {t("noProjectsFound")}
                      </p>
                      <button
                        onClick={openCreateModal}
                        className="mt-2 text-xs font-bold text-blue-600 dark:text-cyan-400 hover:underline"
                      >
                        + {t("createProjectBtn")}
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                projects.map((project) => {
                  const statusConf = STATUS_CONFIG[project.status] || STATUS_CONFIG.PLANNED;
                  const formattedBudget = `${project.currency || "ETB"} ${parseFloat(project.budget || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

                  const startDateStr = project.startDate ? new Date(project.startDate).toLocaleDateString() : "—";
                  const endDateStr = project.endDate ? new Date(project.endDate).toLocaleDateString() : "Open";
                  const activeEngineers = project.siteEngineers || [];

                  return (
                    <tr
                      key={project.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      {/* Project Name and Code */}
                      <td className="px-6 py-4">
                        <div>
                          <button
                            onClick={() => openViewDrawer(project)}
                            className="font-bold text-slate-900 dark:text-white hover:text-blue-600 dark:hover:text-cyan-400 transition-colors text-left"
                          >
                            {project.projectName}
                          </button>
                          <div className="flex items-center gap-1.5 mt-1">
                            <span className="font-mono text-xs px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 font-bold">
                              {project.projectCode}
                            </span>
                            {project.description && (
                              <span className="text-xs text-slate-400 truncate max-w-[180px]">
                                · {project.description}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Location */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                          <span className="text-sm text-red-500">📍</span>
                          <span className="text-xs font-medium">{project.location}</span>
                        </div>
                      </td>

                      {/* Timeline */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                          {startDateStr}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          to {endDateStr}
                        </div>
                      </td>

                      {/* Budget */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="font-mono font-bold text-sm text-slate-900 dark:text-slate-100">
                          {formattedBudget}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${statusConf.badgeClass}`}
                        >
                          <span className={`w-2 h-2 rounded-full ${statusConf.dotClass}`} />
                          <span>{t(statusConf.labelKey)}</span>
                        </span>
                      </td>

                      {/* Assigned Staff (PM & Site Engineers) */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="space-y-1">
                          {/* Primary PM */}
                          {project.projectManager ? (
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs">👔</span>
                              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate max-w-[130px]">
                                {project.projectManager.fullName}
                              </span>
                            </div>
                          ) : (
                            <span className="inline-block text-[11px] font-bold text-amber-600 dark:text-amber-400">
                              ⚠️ No Project Manager
                            </span>
                          )}

                          {/* Site Engineers Pill */}
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs">👷</span>
                            {activeEngineers.length > 0 ? (
                              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                {activeEngineers.length} {activeEngineers.length === 1 ? "Site Engineer" : "Site Engineers"}
                              </span>
                            ) : (
                              <span className="text-[11px] text-slate-400 italic">
                                No engineers assigned
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Site Supervisor */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        {project.supervisor ? (
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-amber-600 to-orange-600 text-white font-bold flex items-center justify-center text-xs shrink-0">
                              {project.supervisor.fullName?.charAt(0).toUpperCase()}
                            </div>
                            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[140px]">
                              {project.supervisor.fullName}
                            </span>
                          </div>
                        ) : (
                          <button
                            onClick={() => openAssignModal(project)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold text-amber-700 bg-amber-50 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-200 dark:border-amber-800 hover:bg-amber-100 transition-colors"
                          >
                            <span>⚠️</span>
                            <span>{t("unassigned")}</span>
                          </button>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {/* View details */}
                          <button
                            onClick={() => openViewDrawer(project)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-[#2563eb] hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                            title={t("viewAction")}
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          {/* Manage Team Assignments */}
                          <button
                            onClick={() => openAssignModal(project)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-[#2daebf] hover:bg-cyan-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                            title="Manage Project Team"
                          >
                            <Users className="w-4 h-4" />
                          </button>

                          {/* Edit */}
                          <button
                            onClick={() => openEditModal(project)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-[#16a34a] hover:bg-emerald-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                            title={t("editAction")}
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>

                          {/* Archive */}
                          <button
                            onClick={() => setArchivingProject(project)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-[#ff5c00] hover:bg-orange-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                            title={t("archiveAction")}
                          >
                            <Archive className="w-4 h-4" />
                          </button>

                          {/* Delete */}
                          <button
                            onClick={() => setDeletingProject(project)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                            title={t("deleteAction")}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination (Shared for Cards & Table Views) */}
      <div
        className={`px-6 py-4 rounded-2xl border flex flex-col sm:flex-row items-center justify-between gap-4 ${
          isDark ? "border-slate-800 bg-slate-900/75" : "border-slate-200 bg-white shadow-sm"
        }`}
      >
        <div className="text-xs text-slate-500 dark:text-slate-400">
          {t("showingResults")}{" "}
          <span className="font-bold text-slate-700 dark:text-slate-200">
            {total === 0 ? 0 : (page - 1) * limit + 1}
          </span>{" "}
          {t("to")}{" "}
          <span className="font-bold text-slate-700 dark:text-slate-200">
            {Math.min(page * limit, total)}
          </span>{" "}
          {t("of")}{" "}
          <span className="font-bold text-slate-700 dark:text-slate-200">{total}</span>{" "}
          {t("projectsWord")}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className={`px-4 py-2 rounded-xl border text-xs font-bold disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer ${
              isDark ? "border-slate-700 text-slate-200 hover:bg-slate-800" : "border-slate-200 text-slate-700 hover:bg-slate-100"
            }`}
          >
            ← {t("previous")}
          </button>
          <span className="text-xs font-black px-2.5 py-1 tabular-nums">
            {page} / {totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className="px-4 py-2 rounded-xl bg-[#2563eb] hover:bg-blue-500 text-white text-xs font-bold disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            {t("next")} →
          </button>
        </div>
      </div>

      {/* ========================================================
          CREATE & EDIT PROJECT MODAL
      ========================================================= */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={() => { setShowCreateModal(false); setEditingProject(null); }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-3xl rounded-3xl border shadow-2xl p-6 sm:p-7 my-8 max-h-[90vh] overflow-y-auto animate-in zoom-in-95 duration-200 ${
              isDark ? "bg-[#0d1c33] border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <div className="flex items-center justify-between border-b pb-4 border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-blue-500/20">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-black tracking-tight">
                    {editingProject ? t("editProjectTitle") : t("createProjectTitle")}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Project details, Ethiopian location &amp; AI cost model parameters
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => { setShowCreateModal(false); setEditingProject(null); }}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProject} className="mt-5 space-y-5">
              {/* Section 1: Identity, Type & Ethiopian Location */}
              <div className={`rounded-2xl border p-4 space-y-4 ${isDark ? "bg-[#091526]/70 border-slate-800" : "bg-slate-50/70 border-slate-200/80"}`}>
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-extrabold text-blue-600 dark:text-cyan-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5" /> 01. Project Details &amp; Location
                  </h3>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/10 text-indigo-600 dark:text-indigo-300">
                    <Zap className="w-3 h-3" /> AI Prediction Ready
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold mb-1">
                      {t("projectNameLabel")} <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Commercial Plaza Tower Phase 1"
                      value={formData.projectName}
                      onChange={(e) => setFormData({ ...formData, projectName: e.target.value })}
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none focus:ring-2 focus:ring-blue-500 transition-all ${
                        isDark ? "bg-[#0d1c33] border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
                      }`}
                    />
                    {formErrors.projectName && <p className="text-xs text-rose-500 mt-1 font-semibold">{formErrors.projectName}</p>}
                  </div>

                  <div>
                    <label className="block text-xs font-bold mb-1">
                      {t("projectCodeLabel")} <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.projectCode}
                      onChange={(e) => setFormData({ ...formData, projectCode: e.target.value.toUpperCase() })}
                      className={`w-full px-3.5 py-2.5 rounded-xl border font-mono text-sm uppercase outline-none focus:ring-2 focus:ring-blue-500 ${
                        isDark ? "bg-[#0d1c33] border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
                      }`}
                    />
                    {formErrors.projectCode && <p className="text-xs text-rose-500 mt-1 font-semibold">{formErrors.projectCode}</p>}
                  </div>

                  <div>
                    <label className="block text-xs font-bold mb-1">
                      Project Type (AI Model) <span className="text-rose-500">*</span>
                    </label>
                    <ModernSelect
                      value={formData.projectType}
                      options={AI_PROJECT_TYPES}
                      onChange={(val) => setFormData({ ...formData, projectType: val })}
                      placeholder="Select project type..."
                      searchPlaceholder="Search 7 AI project types..."
                      icon={FolderKanban}
                      isDark={isDark}
                    />
                    {formErrors.projectType && <p className="text-xs text-rose-500 mt-1 font-semibold">{formErrors.projectType}</p>}
                  </div>

                  <div>
                    <label className="block text-xs font-bold mb-1">
                      Region (Ethiopia) <span className="text-rose-500">*</span>
                    </label>
                    <ModernSelect
                      value={formData.region}
                      options={ETHIOPIA_REGIONS.map((reg) => ({
                        value: reg,
                        label: reg,
                        hint: `${(ETHIOPIA_REGIONS_CITIES[reg] || []).length} listed cities`,
                      }))}
                      onChange={(nextRegion) => {
                        const cities = ETHIOPIA_REGIONS_CITIES[nextRegion] || [];
                        const nextCity = cities[0] || "__CUSTOM__";
                        setFormData({
                          ...formData,
                          region: nextRegion,
                          city: nextCity,
                          customCity: "",
                          location: nextCity !== "__CUSTOM__" ? `${nextCity}, ${nextRegion}` : "",
                        });
                      }}
                      placeholder="Select Ethiopian region..."
                      searchPlaceholder="Search region..."
                      icon={MapPin}
                      isDark={isDark}
                    />
                    {formErrors.region && <p className="text-xs text-rose-500 mt-1 font-semibold">{formErrors.region}</p>}
                  </div>

                  <div>
                    <label className="block text-xs font-bold mb-1">
                      City / Zone Town <span className="text-rose-500">*</span>
                    </label>
                    <ModernSelect
                      value={formData.city}
                      options={[
                        ...(ETHIOPIA_REGIONS_CITIES[formData.region] || []).map((c) => ({
                          value: c,
                          label: c,
                          hint: formData.region,
                        })),
                        ...(formData.city === "__CUSTOM__"
                          ? [{ value: "__CUSTOM__", label: formData.customCity.trim() ? `Custom: ${formData.customCity.trim()}` : "Custom city (type below)", hint: formData.region }]
                          : []),
                      ]}
                      onChange={(val) => {
                        setFormData({
                          ...formData,
                          city: val,
                          customCity: val === "__CUSTOM__" ? formData.customCity : "",
                          location: val !== "__CUSTOM__" ? `${val}, ${formData.region}` : formData.location,
                        });
                      }}
                      allowCustom
                      customActionLabel="Not listed? Write custom city..."
                      onCustomSelect={(typed) => {
                        setFormData({
                          ...formData,
                          city: "__CUSTOM__",
                          customCity: typed,
                          location: typed ? `${typed}, ${formData.region}` : "",
                        });
                      }}
                      placeholder="Select or write city..."
                      searchPlaceholder={`Search cities in ${formData.region}...`}
                      icon={Building2}
                      isDark={isDark}
                    />
                    {formErrors.city && <p className="text-xs text-rose-500 mt-1 font-semibold">{formErrors.city}</p>}
                  </div>

                  {formData.city === "__CUSTOM__" && (
                    <div className="md:col-span-2">
                      <label className="block text-xs font-bold mb-1">
                        Custom City / Town Name <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        placeholder={`Enter city or town in ${formData.region}...`}
                        value={formData.customCity}
                        onChange={(e) => setFormData({
                          ...formData,
                          customCity: e.target.value,
                          location: e.target.value.trim() ? `${e.target.value.trim()}, ${formData.region}` : "",
                        })}
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
                          isDark ? "bg-[#0d1c33] border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
                        }`}
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Section 2: Schedule & Status */}
              <div className={`rounded-2xl border p-4 space-y-3.5 ${isDark ? "bg-[#091526]/70 border-slate-800" : "bg-slate-50/70 border-slate-200/80"}`}>
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-extrabold text-blue-600 dark:text-cyan-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" /> 02. Timeline &amp; Status
                  </h3>
                  {formData.startDate && formData.endDate && new Date(formData.endDate) >= new Date(formData.startDate) && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-blue-500/10 text-blue-600 dark:text-cyan-400">
                      {Math.max(1, Math.round((new Date(formData.endDate) - new Date(formData.startDate)) / 86400000))} days planned
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold mb-1">
                      {t("startDateLabel")} <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="date"
                      value={formData.startDate}
                      onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                      className={`w-full px-3.5 py-2 rounded-xl border text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
                        isDark ? "bg-[#0d1c33] border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
                      }`}
                    />
                    {formErrors.startDate && <p className="text-xs text-rose-500 mt-1 font-semibold">{formErrors.startDate}</p>}
                  </div>

                  <div>
                    <label className="block text-xs font-bold mb-1">
                      {t("endDateLabel")} <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="date"
                      value={formData.endDate}
                      min={formData.startDate}
                      onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                      className={`w-full px-3.5 py-2 rounded-xl border text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
                        isDark ? "bg-[#0d1c33] border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
                      }`}
                    />
                    {formErrors.endDate && <p className="text-xs text-rose-500 mt-1 font-semibold">{formErrors.endDate}</p>}
                  </div>

                  <div>
                    <label className="block text-xs font-bold mb-1">
                      {t("initialStatusLabel")}
                    </label>
                    <ModernSelect
                      value={formData.status}
                      searchable={false}
                      options={[
                        { value: "PLANNED", label: t("status_PLANNED") },
                        { value: "IN_PROGRESS", label: t("status_IN_PROGRESS") },
                        { value: "ON_HOLD", label: t("status_ON_HOLD") },
                        { value: "COMPLETED", label: t("status_COMPLETED") },
                        { value: "CANCELLED", label: t("status_CANCELLED") },
                      ]}
                      onChange={(val) => setFormData({ ...formData, status: val })}
                      isDark={isDark}
                    />
                  </div>
                </div>
              </div>

              {/* Section 3: Budget */}
              <div className="border-t pt-5 border-slate-200 dark:border-slate-800">
                <h3 className="text-sm font-bold text-blue-600 dark:text-cyan-400 uppercase tracking-wider mb-3">
                  03. Approved Budget
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      {t("budgetLabel")} <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                        {formData.currency}
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="2500000.00"
                        value={formData.budget}
                        onChange={(e) => setFormData({ ...formData, budget: e.target.value })}
                        className="w-full pl-14 pr-4 py-2 rounded-xl border text-sm font-mono font-bold dark:bg-slate-900 dark:border-slate-700 focus:ring-2 focus:ring-blue-500/30 outline-none"
                      />
                    </div>
                    {formErrors.budget && <p className="text-xs text-red-500 mt-1">{formErrors.budget}</p>}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      {t("currencyLabel")}
                    </label>
                    <ModernSelect
                      value={formData.currency}
                      searchable={false}
                      options={[
                        { value: "ETB", label: "ETB (Birr)" },
                        { value: "USD", label: "USD ($)" },
                        { value: "EUR", label: "EUR (€)" },
                        { value: "GBP", label: "GBP (£)" },
                      ]}
                      onChange={(val) => setFormData({ ...formData, currency: val })}
                      icon={Wallet}
                      isDark={isDark}
                    />
                  </div>
                </div>
              </div>

              {/* Section 4: Primary PM Assignment */}
              <div className="border-t pt-5 border-slate-200 dark:border-slate-800">
                <h3 className="text-sm font-bold text-blue-600 dark:text-cyan-400 uppercase tracking-wider mb-3">
                  04. Primary Project Manager
                </h3>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Designated Project Manager (Single)
                  </label>
                  <ModernSelect
                    value={formData.projectManagerId}
                    options={[
                      { value: "", label: t("unassignedOption") },
                      ...projectManagers.map((pm) => ({
                        value: pm.id,
                        label: pm.fullName,
                        hint: `${pm.employeeId || "EMP"} · ${pm.email}`,
                      })),
                    ]}
                    onChange={(val) => setFormData({ ...formData, projectManagerId: val })}
                    placeholder={t("unassignedOption")}
                    searchPlaceholder="Search project manager..."
                    icon={UserCheck}
                    isDark={isDark}
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Each project requires a designated primary Project Manager for milestone tracking and budget compliance.
                  </p>
                </div>

                <div className="mt-4">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Site Supervisor
                  </label>
                  <ModernSelect
                    value={formData.supervisorId}
                    options={[
                      { value: "", label: t("unassignedOption") },
                      ...supervisors.map((s) => ({
                        value: s.id,
                        label: s.fullName,
                        hint: s.email,
                      })),
                    ]}
                    onChange={(val) => setFormData({ ...formData, supervisorId: val })}
                    placeholder={t("unassignedOption")}
                    searchPlaceholder="Search site supervisor..."
                    icon={Users}
                    isDark={isDark}
                  />
                  <p className="text-[11px] text-slate-400 mt-1">Responsible for field workforce attendance, task logs, and daily materials.</p>
                </div>
              </div>

              {/* Section 5: Site Engineers (Assign One or More) */}
              <div className="border-t pt-5 border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-blue-600 dark:text-cyan-400 uppercase tracking-wider flex items-center gap-2">
                      <span>05.</span> Site Engineers (Assign One or More)
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Select field execution engineers to monitor on-site work and daily construction activities.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-cyan-300 border border-blue-200 dark:border-blue-800">
                      {(formData.siteEngineerIds || []).length} Selected
                    </span>
                    {siteEngineers.length > 0 && (
                      <div className="flex items-center gap-1.5 text-xs">
                        <button
                          type="button"
                          onClick={handleSelectAllModalEngineers}
                          className="font-bold text-blue-600 dark:text-cyan-400 hover:underline px-1 py-0.5"
                        >
                          Select All
                        </button>
                        <span className="text-slate-300 dark:text-slate-600">|</span>
                        <button
                          type="button"
                          onClick={handleClearAllModalEngineers}
                          className="font-bold text-slate-500 hover:text-rose-500 px-1 py-0.5"
                        >
                          Clear
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Search Filter for Engineers */}
                {siteEngineers.length > 3 && (
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="Search engineers by name, email, or employee code..."
                      value={modalEngineerSearch}
                      onChange={(e) => setModalEngineerSearch(e.target.value)}
                      className="w-full pl-8 pr-7 py-1.5 rounded-xl border text-xs dark:bg-slate-900 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:ring-1 focus:ring-blue-500 outline-none"
                    />
                    <span className="absolute left-2.5 top-2 text-slate-400 text-xs">&#128269;</span>
                    {modalEngineerSearch && (
                      <button
                        type="button"
                        onClick={() => setModalEngineerSearch("")}
                        className="absolute right-2.5 top-1.5 text-xs text-slate-400 hover:text-slate-600 font-bold"
                      >
                        &#10005;
                      </button>
                    )}
                  </div>
                )}

                {/* Site Engineers Grid */}
                {siteEngineers.length === 0 ? (
                  <div className="p-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center text-xs text-slate-400">
                    No active Site Engineers registered yet. You can register engineers in the Employee Management module.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-52 overflow-y-auto p-1">
                    {siteEngineers
                      .filter((se) => {
                        if (!modalEngineerSearch.trim()) return true;
                        const q = modalEngineerSearch.toLowerCase();
                        return (
                          se.fullName?.toLowerCase().includes(q) ||
                          se.email?.toLowerCase().includes(q) ||
                          se.employeeId?.toLowerCase().includes(q)
                        );
                      })
                      .map((se) => {
                        const isSelected = (formData.siteEngineerIds || []).includes(se.id);
                        return (
                          <div
                            key={se.id}
                            onClick={() => handleToggleModalEngineer(se.id)}
                            className={"cursor-pointer p-2.5 rounded-xl border transition-all flex items-center justify-between gap-2 select-none " + (
                              isSelected
                                ? "bg-blue-50/80 dark:bg-blue-950/40 border-blue-400 dark:border-blue-700 shadow-xs"
                                : "bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
                            )}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => {}}
                                className="w-4 h-4 text-blue-600 rounded border-slate-300 dark:border-slate-700 focus:ring-blue-500 shrink-0 pointer-events-none"
                              />
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                  {se.fullName}
                                </p>
                                <p className="text-[10px] font-mono text-slate-400 truncate">
                                  {se.employeeId || "EMP"} &bull; {se.email}
                                </p>
                              </div>
                            </div>
                            <span className="text-[10px] px-2 py-0.5 rounded-full font-bold shrink-0 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                              {se.assignedProjectsCount ?? 0} active
                            </span>
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>

              {/* Modal footer */}
              <div className="border-t pt-5 border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => { setShowCreateModal(false); setEditingProject(null); }}
                  className="px-4 py-2 rounded-xl border text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  {t("cancelBtn")}
                </button>
                <button
                  type="submit"
                  disabled={formSubmitting}
                  className="px-6 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-md transition-all disabled:opacity-50"
                >
                  {formSubmitting ? t("saving") : editingProject ? t("saveChangesBtn") : t("submitCreateBtn")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================
          VIEW PROJECT DETAILS DRAWER / MODAL
      ========================================================= */}
      {viewingProject && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div
            className={`w-full max-w-3xl rounded-2xl border shadow-2xl p-6 sm:p-8 my-8 max-h-[92vh] overflow-y-auto ${
              isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            {/* Header */}
            <div className="flex items-start justify-between border-b pb-4 border-slate-200 dark:border-slate-800">
              <div>
                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-blue-500/15 text-blue-600 dark:text-cyan-300 border border-blue-500/30">
                  {viewingProject.projectCode}
                </span>
                <h2 className="text-2xl font-extrabold mt-1.5">{viewingProject.projectName}</h2>
                <p className="text-xs text-slate-400 flex items-center gap-1 mt-1">
                  <span>📍 {viewingProject.location}</span>
                </p>
              </div>
              <button
                onClick={() => setViewingProject(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xl font-bold p-1"
              >
                ✕
              </button>
            </div>

            {/* Navigation Tabs in Drawer */}
            <div className="flex items-center gap-2 mt-4 border-b border-slate-200 dark:border-slate-800 pb-2">
              <button
                onClick={() => setViewTab("OVERVIEW")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  viewTab === "OVERVIEW"
                    ? "bg-blue-600 text-white shadow-xs"
                    : "text-slate-500 hover:text-slate-800 dark:hover:text-white"
                }`}
              >
                Overview & Team
              </button>
              <button
                onClick={() => setViewTab("HISTORY")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  viewTab === "HISTORY"
                    ? "bg-blue-600 text-white shadow-xs"
                    : "text-slate-500 hover:text-slate-800 dark:hover:text-white"
                }`}
              >
                Assignment History
              </button>
              <button
                onClick={() => setViewTab("REQUESTS")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                  viewTab === "REQUESTS"
                    ? "bg-blue-600 text-white shadow-xs"
                    : "text-slate-500 hover:text-slate-800 dark:hover:text-white"
                }`}
              >
                <span>Site Engineer Requests</span>
                {projectStaffRequests.filter((r) => r.status === "PENDING").length > 0 && (
                  <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                )}
              </button>
            </div>

            {/* TAB 1: OVERVIEW & TEAM */}
            {viewTab === "OVERVIEW" && (
              <div className="mt-5 space-y-5">
                {/* Status and Budget */}
                <div className="grid grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                  <div>
                    <span className="text-xs font-semibold text-slate-500 uppercase">Status</span>
                    <div className="mt-1">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                        {viewingProject.status}
                      </span>
                    </div>
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-slate-500 uppercase">Approved Budget</span>
                    <div className="mt-1 font-mono text-base font-black">
                      {viewingProject.currency || "ETB"} {parseFloat(viewingProject.budget || 0).toLocaleString()}
                    </div>
                  </div>
                </div>

                {/* Primary Project Manager Card */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Primary Project Manager
                    </h4>
                    <button
                      onClick={() => {
                        const proj = viewingProject;
                        setViewingProject(null);
                        openAssignModal(proj);
                      }}
                      className="text-xs font-bold text-blue-600 dark:text-cyan-400 hover:underline"
                    >
                      Manage Assignments →
                    </button>
                  </div>

                  {viewingProject.projectManager ? (
                    <div className="flex items-center gap-3 p-4 rounded-xl border border-blue-200/70 dark:border-blue-900/50 bg-blue-50/30 dark:bg-blue-950/20">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 text-white font-bold flex items-center justify-center text-sm shadow-xs">
                        {viewingProject.projectManager.fullName?.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-bold truncate">{viewingProject.projectManager.fullName}</p>
                          <span className="font-mono text-[11px] font-bold px-1.5 py-0.2 rounded bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200">
                            {viewingProject.projectManager.employeeId || "EMP-PM"}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5">{viewingProject.projectManager.email}</p>
                      </div>
                    </div>
                  ) : (
                    <div className="p-4 rounded-xl border border-dashed border-amber-300 bg-amber-50/50 dark:bg-amber-950/20 text-xs text-amber-700 dark:text-amber-400 flex items-center justify-between">
                      <span>⚠️ No primary Project Manager assigned</span>
                      <button
                        onClick={() => {
                          const proj = viewingProject;
                          setViewingProject(null);
                          openAssignModal(proj);
                        }}
                        className="px-2.5 py-1 rounded bg-amber-500 text-white text-xs font-bold hover:bg-amber-600"
                      >
                        Assign Manager
                      </button>
                    </div>
                  )}
                </div>

                {/* Assigned Site Engineers List */}
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Assigned Site Engineers ({(viewingProject.siteEngineers || []).length})
                  </h4>

                  {(viewingProject.siteEngineers || []).length === 0 ? (
                    <div className="p-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-400 text-center">
                      No Site Engineers currently assigned to this project.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {(viewingProject.siteEngineers || []).map((se) => (
                        <div
                          key={se.id}
                          className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40"
                        >
                          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-amber-500 to-orange-500 text-white font-bold flex items-center justify-center text-xs">
                            {se.fullName?.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold truncate">{se.fullName}</p>
                            <span className="font-mono text-[10px] text-slate-400 block truncate">
                              {se.employeeId || "EMP-SE"} • {se.phone || se.email}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Site Supervisor Details */}
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Site Supervisor
                  </h4>
                  {viewingProject.supervisor ? (
                    <div className="flex items-center gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-amber-600 to-orange-600 text-white font-bold flex items-center justify-center text-sm">
                        {viewingProject.supervisor.fullName?.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="text-sm font-bold">{viewingProject.supervisor.fullName}</p>
                        <p className="text-xs text-slate-400">{viewingProject.supervisor.email}</p>
                      </div>
                      <button
                        onClick={() => {
                          const proj = viewingProject;
                          setViewingProject(null);
                          openAssignModal(proj);
                        }}
                        className="ml-auto text-xs font-bold text-amber-600 dark:text-amber-400 hover:underline"
                      >
                        {t("assignAction")}
                      </button>
                    </div>
                  ) : (
                    <div className="p-4 rounded-xl border border-dashed border-amber-300 dark:border-amber-800/80 bg-amber-50/50 dark:bg-amber-950/20 flex items-center justify-between">
                      <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400 text-xs font-semibold">
                        <span>⚠️</span> No Site Supervisor Assigned
                      </div>
                      <button
                        onClick={() => {
                          const proj = viewingProject;
                          setViewingProject(null);
                          openAssignModal(proj);
                        }}
                        className="px-3 py-1 text-xs font-bold rounded-lg bg-amber-500 text-white hover:bg-amber-600 transition-colors"
                      >
                        {t("assignAction")}
                      </button>
                    </div>
                  )}
                </div>

                {/* Scope & Description */}
                {viewingProject.description && (
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                      Description & Scope
                    </h4>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-900/50 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
                      {viewingProject.description}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: ASSIGNMENT HISTORY */}
            {viewTab === "HISTORY" && (
              <div className="mt-5 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Full Personnel Assignment Log
                </h4>

                {(!viewingProject.assignmentHistory || viewingProject.assignmentHistory.length === 0) ? (
                  <p className="text-xs text-slate-400 p-4 border rounded-xl text-center">
                    No historical assignments recorded yet.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {viewingProject.assignmentHistory.map((item) => (
                      <div
                        key={item.id}
                        className={`p-3.5 rounded-xl border text-xs flex items-center justify-between ${
                          item.status === "ACTIVE"
                            ? "border-emerald-200 bg-emerald-50/40 dark:border-emerald-900 dark:bg-emerald-950/20"
                            : "border-slate-200 bg-slate-50/40 dark:border-slate-800 dark:bg-slate-900/20"
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 dark:text-white">
                              {item.user?.fullName}
                            </span>
                            <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800">
                              {item.user?.employeeId || item.role}
                            </span>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                item.status === "ACTIVE"
                                  ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200"
                                  : "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                              }`}
                            >
                              {item.status}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-1">
                            Assigned on {new Date(item.assignedAt).toLocaleString()}
                            {item.unassignedAt && ` · Removed on ${new Date(item.unassignedAt).toLocaleString()}`}
                          </p>
                          {item.notes && (
                            <p className="text-[11px] text-slate-400 italic mt-0.5">
                              Note: {item.notes}
                            </p>
                          )}
                        </div>

                        <span className="text-[11px] font-bold text-slate-400">
                          {item.role === "PROJECT_MANAGER" ? "👔 PM" : "👷 SE"}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: PM SITE ENGINEER REQUESTS */}
            {viewTab === "REQUESTS" && (
              <div className="mt-5 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Project Manager Requests for Additional Site Engineers
                </h4>

                {projectStaffRequests.length === 0 ? (
                  <p className="text-xs text-slate-400 p-6 border rounded-xl text-center">
                    No Site Engineer requests submitted for this project.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {projectStaffRequests.map((req) => (
                      <div
                        key={req.id}
                        className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 text-xs space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 dark:text-white">
                              Requested {req.numberOfEngineers} Site Engineer(s)
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                req.urgency === "CRITICAL"
                                  ? "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300"
                                  : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                              }`}
                            >
                              {req.urgency} Urgency
                            </span>
                          </div>
                          <span
                            className={`px-2.5 py-0.5 rounded-full font-bold text-[10px] ${
                              req.status === "APPROVED"
                                ? "bg-emerald-100 text-emerald-800"
                                : req.status === "REJECTED"
                                ? "bg-rose-100 text-rose-800"
                                : "bg-blue-100 text-blue-800"
                            }`}
                          >
                            {req.status}
                          </span>
                        </div>

                        <p className="text-slate-600 dark:text-slate-300">
                          <span className="font-semibold text-slate-500">Reason:</span> {req.reason}
                        </p>

                        <div className="text-[11px] text-slate-400 flex items-center justify-between pt-1 border-t border-slate-200/60 dark:border-slate-800">
                          <span>By: {req.requestedBy?.fullName} on {new Date(req.createdAt).toLocaleDateString()}</span>
                          {req.reviewNotes && <span>Note: {req.reviewNotes}</span>}
                        </div>

                        {req.status === "PENDING" && (
                          <div className="flex items-center justify-end gap-2 pt-2">
                            <button
                              onClick={() => setReviewingRequest({ request: req, decision: "REJECTED", notes: "" })}
                              className="px-3 py-1 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-bold"
                            >
                              Reject
                            </button>
                            <button
                              onClick={() => setReviewingRequest({ request: req, decision: "APPROVED", notes: "" })}
                              className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs"
                            >
                              Approve Request
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Drawer Actions */}
            <div className="mt-8 flex justify-end gap-2.5 border-t pt-4 border-slate-200 dark:border-slate-800">
              <button
                onClick={() => {
                  const p = viewingProject;
                  setViewingProject(null);
                  openAssignModal(p);
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-purple-600 text-white hover:bg-purple-700 transition-colors shadow-xs"
              >
                👥 Manage Team
              </button>
              <button
                onClick={() => {
                  const p = viewingProject;
                  setViewingProject(null);
                  openEditModal(p);
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 transition-colors"
              >
                ✏️ {t("editAction")}
              </button>
              <button
                onClick={() => setViewingProject(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold border hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          MANAGE PROJECT TEAM ASSIGNMENTS MODAL
      ========================================================= */}
      {assigningProject && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div
            className={`w-full max-w-lg rounded-2xl border shadow-2xl p-6 ${
              isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <h3 className="text-lg font-bold flex items-center gap-2">
              <span>👥</span> Manage Project Team Assignments
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Project: <span className="font-bold text-slate-700 dark:text-slate-200">{assigningProject.projectName}</span> ({assigningProject.projectCode})
            </p>

            <form onSubmit={handleTeamAssignSubmit} className="mt-5 space-y-4">
              {/* Primary PM Selection */}
              <div>
                <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">
                  Primary Project Manager (Exactly ONE)
                </label>
                <select
                  value={assignManagerId}
                  onChange={(e) => setAssignManagerId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border text-sm dark:bg-slate-900 dark:border-slate-700 focus:ring-2 focus:ring-blue-500/30 outline-none"
                >
                  <option value="">{t("unassignedOption")}</option>
                  {projectManagers.map((pm) => (
                    <option key={pm.id} value={pm.id}>
                      👔 {pm.fullName} ({pm.employeeId || "EMP"} - {pm.email})
                    </option>
                  ))}
                </select>
              </div>

              {/* Site Supervisor Selection */}
              <div>
                <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">
                  Site Supervisor
                </label>
                <select
                  value={assignSupervisorId}
                  onChange={(e) => setAssignSupervisorId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border text-sm dark:bg-slate-900 dark:border-slate-700 focus:ring-2 focus:ring-blue-500/30 outline-none"
                >
                  <option value="">{t("unassignedOption")}</option>
                  {supervisors.map((s) => (
                    <option key={s.id} value={s.id}>
                      🦺 {s.fullName} ({s.email})
                    </option>
                  ))}
                </select>
              </div>

              {/* Multiple Site Engineers Selection */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold uppercase text-slate-400">
                    Assign Site Engineers ({assignEngineerIds.length} Selected)
                  </label>
                </div>

                <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 max-h-48 overflow-y-auto space-y-2">
                  {siteEngineers.map((se) => {
                    const isSelected = assignEngineerIds.includes(se.id);
                    return (
                      <div
                        key={se.id}
                        onClick={() => handleToggleEngineerInAssignModal(se.id)}
                        className={`cursor-pointer p-2.5 rounded-lg border text-xs flex items-center justify-between transition-all ${
                          isSelected
                            ? "bg-blue-50 dark:bg-blue-950/40 border-blue-300 dark:border-blue-700 font-bold"
                            : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-slate-300"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => {}}
                            className="w-4 h-4 text-blue-600 rounded border-slate-300"
                          />
                          <span>{se.fullName} ({se.employeeId || "EMP-SE"})</span>
                        </div>
                        <span className="text-[10px] text-slate-400">
                          {se.assignedProjectsCount ?? 0} projects
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Assignment Notes */}
              <div>
                <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">
                  Assignment Note / Reason (Logged to history)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Added additional site engineers per project requirement"
                  value={assignmentNotes}
                  onChange={(e) => setAssignmentNotes(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border text-xs sm:text-sm dark:bg-slate-900 dark:border-slate-700 outline-none"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setAssigningProject(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  {t("cancelBtn")}
                </button>
                <button
                  type="submit"
                  disabled={formSubmitting}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white transition-all shadow-sm"
                >
                  {formSubmitting ? t("saving") : "Save Team Assignments"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* REVIEW STAFF REQUEST CONFIRMATION MODAL */}
      {reviewingRequest && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div
            className={`w-full max-w-md rounded-2xl border shadow-2xl p-6 ${
              isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <h3 className="text-base font-bold">
              {reviewingRequest.decision === "APPROVED" ? "Approve Site Engineer Request" : "Reject Site Engineer Request"}
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              {reviewingRequest.decision === "APPROVED"
                ? "Approval confirms the request. You can now assign additional engineers using the Team Assignment tool."
                : "Provide a reason for rejecting the request so the Project Manager is informed."}
            </p>

            <div className="mt-4">
              <label className="block text-xs font-bold uppercase text-slate-400 mb-1">
                Review Notes / Justification
              </label>
              <textarea
                rows={3}
                placeholder="Add comments or instructions for the Project Manager..."
                value={reviewingRequest.notes}
                onChange={(e) => setReviewingRequest({ ...reviewingRequest, notes: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border text-xs dark:bg-slate-900 dark:border-slate-700 outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 mt-4 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                onClick={() => setReviewingRequest(null)}
                className="px-3.5 py-1.5 rounded-xl border text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={() => handleReviewStaffRequest(reviewingRequest.request.id, reviewingRequest.decision, reviewingRequest.notes)}
                className={`px-4 py-1.5 rounded-xl text-white text-xs font-bold shadow-xs ${
                  reviewingRequest.decision === "APPROVED" ? "bg-emerald-600 hover:bg-emerald-700" : "bg-rose-600 hover:bg-rose-700"
                }`}
              >
                Confirm {reviewingRequest.decision}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRM ARCHIVE MODAL */}
      {archivingProject && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div
            className={`w-full max-w-md rounded-2xl border shadow-2xl p-6 ${
              isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <div className="flex items-center gap-3 text-amber-500 text-2xl">
              <span>📦</span>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {t("confirmArchiveTitle")}
              </h3>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-3 leading-relaxed">
              {t("confirmArchiveMsg")}
            </p>
            <p className="text-xs font-bold text-slate-500 mt-2">
              Project: {archivingProject.projectName} ({archivingProject.projectCode})
            </p>

            <div className="flex justify-end gap-2.5 mt-6 pt-4 border-t border-slate-200 dark:border-slate-800">
              <button
                onClick={() => setArchivingProject(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold border hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {t("cancelBtn")}
              </button>
              <button
                onClick={handleArchiveConfirm}
                className="px-5 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white transition-all shadow-sm"
              >
                {t("archiveAction")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRM DELETE MODAL */}
      {deletingProject && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div
            className={`w-full max-w-md rounded-2xl border shadow-2xl p-6 ${
              isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            <div className="flex items-center gap-3 text-rose-500 text-2xl">
              <span>🗑️</span>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {t("confirmDeleteTitle")}
              </h3>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-3 leading-relaxed">
              {t("confirmDeleteMsg")}
            </p>
            <p className="text-xs font-bold text-slate-500 mt-2">
              Project: {deletingProject.projectName} ({deletingProject.projectCode})
            </p>

            <div className="flex justify-end gap-2.5 mt-6 pt-4 border-t border-slate-200 dark:border-slate-800">
              <button
                onClick={() => setDeletingProject(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold border hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {t("cancelBtn")}
              </button>
              <button
                onClick={handleDeleteConfirm}
                className="px-5 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white transition-all shadow-sm"
              >
                {t("deleteAction")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
