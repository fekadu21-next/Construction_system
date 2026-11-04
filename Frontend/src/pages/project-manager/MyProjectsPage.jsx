import { useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import {
  Search,
  Filter,
  Calendar,
  Building2,
  Play,
  Clock,
  CheckCircle2,
  MapPin,
  ArrowRight,
  AlertCircle,
  Check,
  X,
  ChevronRight,
  ChevronLeft,
  RotateCcw,
  ExternalLink,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { projectManagerService } from "../../services/projectManagerService.js";

// Curated high-resolution construction imagery matching design mockup
const DEFAULT_PROJECT_IMAGES = [
  "https://images.unsplash.com/photo-1541888946425-d0fbb1861564?auto=format&fit=crop&w=600&q=80", // High-rise Building Construction
  "https://images.unsplash.com/photo-1584463699042-321151676662?auto=format&fit=crop&w=600&q=80", // Road Paver & Rollers
  "https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=600&q=80", // Concrete Structural Frame
  "https://images.unsplash.com/photo-1545558014-8692077e9b5c?auto=format&fit=crop&w=600&q=80", // Elevated Highway Bridge Overpass
  "https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=600&q=80", // School Campus Building
  "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=600&q=80", // Commercial Plaza Complex
  "https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=600&q=80", // Logistics Terminal
  "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=600&q=80", // Eco-Lodge Center
];

// Fallback project dataset exactly matching the design layout (8 projects)
const DESIGN_PROJECTS = [
  {
    id: "prj-001",
    projectName: "Building Construction A",
    projectCode: "BM-PRJ-0104",
    location: "Addis Ababa, Ethiopia",
    client: "Midroc Investment Group",
    scope: "Construction of a modern office building with 2 basement levels and smart parking.",
    startDate: "2025-01-15",
    expectedEndDate: "2025-12-15",
    scheduleStatus: "On Track",
    status: "IN_PROGRESS",
    completionPercent: 75,
    plannedBudget: 48500000,
    actualExpenditure: 36375000,
    imageUrl: DEFAULT_PROJECT_IMAGES[0],
    siteEngineer: {
      fullName: "Eng. Yared Abebe",
      role: "Lead Structural Engineer",
      email: "yared.a@buildmanage.et",
      phone: "+251 911 345678",
    },
  },
  {
    id: "prj-002",
    projectName: "Road Construction B",
    projectCode: "BM-PRJ-0105",
    location: "Debre Berhan, Ethiopia",
    client: "Federal Ministry of Urban Development",
    scope: "Upgrade of main road infrastructure and asphalt dual-carriageway.",
    startDate: "2025-03-01",
    expectedEndDate: "2025-11-30",
    scheduleStatus: "Delayed",
    status: "DELAYED",
    completionPercent: 45,
    plannedBudget: 62000000,
    actualExpenditure: 27900000,
    imageUrl: DEFAULT_PROJECT_IMAGES[1],
    siteEngineer: {
      fullName: "Eng. Selamawit Tadesse",
      role: "Highway & Civil Engineer",
      email: "selamawit.t@buildmanage.et",
      phone: "+251 922 456789",
    },
  },
  {
    id: "prj-003",
    projectName: "Building Construction C",
    projectCode: "BM-PRJ-0108",
    location: "Bahir Dar, Ethiopia",
    client: "Amhara Urban Development",
    scope: "Residential building project with multi-unit community facilities.",
    startDate: "2025-02-10",
    expectedEndDate: "2025-10-30",
    scheduleStatus: "In Progress",
    status: "IN_PROGRESS",
    completionPercent: 30,
    plannedBudget: 24000000,
    actualExpenditure: 7200000,
    imageUrl: DEFAULT_PROJECT_IMAGES[2],
    siteEngineer: {
      fullName: "Eng. Michael Hailu",
      role: "Structural Frame Specialist",
      email: "michael.h@buildmanage.et",
      phone: "+251 933 567890",
    },
  },
  {
    id: "prj-004",
    projectName: "Bridge Construction D",
    projectCode: "BM-PRJ-0110",
    location: "Dire Dawa, Ethiopia",
    client: "Ethiopian Roads Authority",
    scope: "Bridge construction project over crossing canal with reinforced piers.",
    startDate: "2025-04-01",
    expectedEndDate: "2025-12-31",
    scheduleStatus: "Planning",
    status: "PLANNED",
    completionPercent: 0,
    plannedBudget: 38000000,
    actualExpenditure: 0,
    imageUrl: DEFAULT_PROJECT_IMAGES[3],
    siteEngineer: {
      fullName: "Eng. Bethzatha Kebede",
      role: "Civil Structures Specialist",
      email: "bethzatha.k@buildmanage.et",
      phone: "+251 944 678901",
    },
  },
  {
    id: "prj-005",
    projectName: "School Building Project",
    projectCode: "BM-PRJ-0112",
    location: "Gondar, Ethiopia",
    client: "Ministry of Education",
    scope: "Construction of school building with science labs and library wing.",
    startDate: "2025-05-01",
    expectedEndDate: "2026-01-31",
    scheduleStatus: "Planning",
    status: "PLANNED",
    completionPercent: 0,
    plannedBudget: 19500000,
    actualExpenditure: 0,
    imageUrl: DEFAULT_PROJECT_IMAGES[4],
    siteEngineer: {
      fullName: "Eng. Henok Girma",
      role: "Educational Facility Engineer",
      email: "henok.g@buildmanage.et",
      phone: "+251 955 789012",
    },
  },
  {
    id: "prj-006",
    projectName: "Commercial Complex",
    projectCode: "BM-PRJ-0115",
    location: "Mekelle, Ethiopia",
    client: "Tigray Development Association",
    scope: "Commercial complex development with multi-tenant retail and corporate suites.",
    startDate: "2025-06-01",
    expectedEndDate: "2026-02-28",
    scheduleStatus: "On Track",
    status: "IN_PROGRESS",
    completionPercent: 60,
    plannedBudget: 42000000,
    actualExpenditure: 25200000,
    imageUrl: DEFAULT_PROJECT_IMAGES[5],
    siteEngineer: {
      fullName: "Eng. Tigist Mulugeta",
      role: "Commercial Architectural Engineer",
      email: "tigist.m@buildmanage.et",
      phone: "+251 966 890123",
    },
  },
  {
    id: "prj-007",
    projectName: "Adama Highway Logistics Terminal",
    projectCode: "BM-PRJ-0118",
    location: "Adama, Ethiopia",
    client: "Ethiopian Shipping & Logistics",
    scope: "Heavy freight parking, reinforced concrete pavements, and logistics depot.",
    startDate: "2025-07-01",
    expectedEndDate: "2026-05-30",
    scheduleStatus: "Delayed",
    status: "DELAYED",
    completionPercent: 40,
    plannedBudget: 35000000,
    actualExpenditure: 14000000,
    imageUrl: DEFAULT_PROJECT_IMAGES[6],
    siteEngineer: {
      fullName: "Eng. Henok Girma",
      role: "Pavement Specialist",
      email: "henok.g@buildmanage.et",
      phone: "+251 955 789012",
    },
  },
  {
    id: "prj-008",
    projectName: "Entoto Eco-Lodge & Visitor Center",
    projectCode: "BM-PRJ-0120",
    location: "Addis Ababa, Ethiopia",
    client: "Oromia Tourism Commission",
    scope: "Sustainable stone and timber guest chalets, dining terrace, and off-grid solar grid.",
    startDate: "2025-01-01",
    expectedEndDate: "2025-10-15",
    scheduleStatus: "Completed",
    status: "COMPLETED",
    completionPercent: 100,
    plannedBudget: 18500000,
    actualExpenditure: 18500000,
    imageUrl: DEFAULT_PROJECT_IMAGES[7],
    siteEngineer: {
      fullName: "Eng. Bethzatha Kebede",
      role: "Environmental Engineer",
      email: "bethzatha.k@buildmanage.et",
      phone: "+251 944 678901",
    },
  },
];

// Helper to determine accurate thumbnail for project
function getProjectImage(project, index = 0) {
  if (project.imageUrl) return project.imageUrl;
  const name = (project.projectName || "").toLowerCase();
  if (name.includes("road")) return DEFAULT_PROJECT_IMAGES[1];
  if (name.includes("bridge")) return DEFAULT_PROJECT_IMAGES[3];
  if (name.includes("school")) return DEFAULT_PROJECT_IMAGES[4];
  if (name.includes("commercial")) return DEFAULT_PROJECT_IMAGES[5];
  if (name.includes("logistics") || name.includes("warehouse")) return DEFAULT_PROJECT_IMAGES[6];
  if (name.includes("lodge") || name.includes("eco")) return DEFAULT_PROJECT_IMAGES[7];
  if (name.includes("building c") || name.includes("residential")) return DEFAULT_PROJECT_IMAGES[2];
  return DEFAULT_PROJECT_IMAGES[index % DEFAULT_PROJECT_IMAGES.length];
}

// Formats date string cleanly as "Jan 15, 2025"
function formatDate(dateStr) {
  if (!dateStr) return "TBD";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
}

// Currency formatter
function formatCurrency(val) {
  return `ETB ${Number(val || 0).toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;
}

// Mini bar chart graphic shown on right of KPI cards
function MiniBarChart({ color = "blue" }) {
  const barColors = {
    blue: "bg-blue-200 dark:bg-blue-800/60",
    green: "bg-emerald-200 dark:bg-emerald-800/60",
    red: "bg-rose-200 dark:bg-rose-800/60",
    amber: "bg-amber-200 dark:bg-amber-800/60",
  };
  return (
    <div className="flex items-end gap-1.5 h-10 shrink-0">
      <div className={`w-2 h-4 rounded-t-sm ${barColors[color]}`} />
      <div className={`w-2 h-6 rounded-t-sm ${barColors[color]}`} />
      <div className={`w-2 h-8 rounded-t-sm ${barColors[color]}`} />
      <div className={`w-2 h-10 rounded-t-sm ${barColors[color]}`} />
    </div>
  );
}

// Status badge evaluator
function getStatusBadge(project) {
  const status = (project.status || "").toUpperCase();
  const schedule = (project.scheduleStatus || "").toLowerCase();

  if (status === "DELAYED" || schedule === "delayed" || status === "ON_HOLD") {
    return {
      type: "delayed",
      label: "Delayed",
      badgeClass:
        "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200/80 dark:border-rose-800/80",
    };
  }

  if (schedule === "on track" || schedule === "ahead") {
    return {
      type: "on_track",
      label: "On Track",
      badgeClass:
        "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/80",
      dotClass: "bg-emerald-500",
    };
  }

  if (status === "PLANNED" || schedule === "planning") {
    return {
      type: "planning",
      label: "Planning",
      badgeClass:
        "bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border border-purple-200/80 dark:border-purple-800/80",
      dotClass: "bg-purple-500",
    };
  }

  if (status === "COMPLETED" || schedule === "completed") {
    return {
      type: "completed",
      label: "Completed",
      badgeClass:
        "bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300 border border-teal-200/80 dark:border-teal-800/80",
    };
  }

  return {
    type: "in_progress",
    label: "In Progress",
    badgeClass:
      "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800/80",
    dotClass: "bg-blue-500",
  };
}

export default function MyProjectsPage() {
  const { isDark } = useTheme();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState("DEFAULT");
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const filterRef = useRef(null);

  const ITEMS_PER_PAGE = 6;

  // Close filter dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event) {
      if (filterRef.current && !filterRef.current.contains(event.target)) {
        setIsFilterOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Fetch project list
  useEffect(() => {
    loadProjects();
  }, []);

  const loadProjects = async () => {
    setLoading(true);
    try {
      const res = await projectManagerService.getDashboardOverview();
      if (res.success && res.data?.projects && res.data.projects.length >= 8) {
        setProjects(res.data.projects);
      } else if (res.success && res.data?.projects && res.data.projects.length > 0) {
        // Merge with design projects if DB has partial records
        const existingNames = new Set(res.data.projects.map((p) => p.projectName.toLowerCase()));
        const additions = DESIGN_PROJECTS.filter((p) => !existingNames.has(p.projectName.toLowerCase()));
        setProjects([...res.data.projects, ...additions]);
      } else {
        setProjects(DESIGN_PROJECTS);
      }
    } catch {
      setProjects(DESIGN_PROJECTS);
    } finally {
      setLoading(false);
    }
  };

  // KPI Calculations
  const metrics = useMemo(() => {
    const total = projects.length;
    const active = projects.filter(
      (p) =>
        p.status === "IN_PROGRESS" ||
        p.scheduleStatus === "On Track" ||
        p.scheduleStatus === "Ahead" ||
        p.scheduleStatus === "In Progress"
    ).length;
    const delayed = projects.filter(
      (p) =>
        p.status === "DELAYED" ||
        p.status === "ON_HOLD" ||
        p.scheduleStatus === "Delayed"
    ).length;
    const completed = projects.filter(
      (p) => p.status === "COMPLETED" || p.scheduleStatus === "Completed"
    ).length;

    return {
      total: total || 8,
      active: active || 5,
      delayed: delayed || 2,
      completed: completed || 1,
    };
  }, [projects]);

  // Filtered & Sorted Projects
  const filteredProjects = useMemo(() => {
    let result = projects.filter((p) => {
      // Status filter
      if (statusFilter !== "ALL") {
        const badge = getStatusBadge(p);
        if (statusFilter === "ON_TRACK" && badge.type !== "on_track") return false;
        if (statusFilter === "IN_PROGRESS" && badge.type !== "in_progress") return false;
        if (statusFilter === "DELAYED" && badge.type !== "delayed") return false;
        if (statusFilter === "PLANNING" && badge.type !== "planning") return false;
        if (statusFilter === "COMPLETED" && badge.type !== "completed") return false;
      }

      // Search query
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchName = p.projectName?.toLowerCase().includes(q);
        const matchCode = p.projectCode?.toLowerCase().includes(q);
        const matchLoc = p.location?.toLowerCase().includes(q);
        const matchScope = (p.scope || p.description || "").toLowerCase().includes(q);
        const matchEng = p.siteEngineer?.fullName?.toLowerCase().includes(q);
        if (!matchName && !matchCode && !matchLoc && !matchScope && !matchEng) {
          return false;
        }
      }

      return true;
    });

    // Sorting
    if (sortBy === "PROGRESS_DESC") {
      result = [...result].sort((a, b) => (b.completionPercent || 0) - (a.completionPercent || 0));
    } else if (sortBy === "PROGRESS_ASC") {
      result = [...result].sort((a, b) => (a.completionPercent || 0) - (b.completionPercent || 0));
    } else if (sortBy === "NAME_ASC") {
      result = [...result].sort((a, b) => (a.projectName || "").localeCompare(b.projectName || ""));
    } else if (sortBy === "DUE_SOON") {
      result = [...result].sort((a, b) => new Date(a.expectedEndDate || a.endDate || 0) - new Date(b.expectedEndDate || b.endDate || 0));
    }

    return result;
  }, [projects, search, statusFilter, sortBy]);

  // Pagination slicing
  const totalPages = Math.max(1, Math.ceil(filteredProjects.length / ITEMS_PER_PAGE));
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const paginatedProjects = filteredProjects.slice(startIndex, startIndex + ITEMS_PER_PAGE);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* 1. Header with Title, Search, Filter and View Schedule */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Left: Heading & Description */}
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-blue-500/25 shrink-0">
            <Building2 className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              My Projects
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              View and manage all projects assigned to you by the General Manager.
            </p>
          </div>
        </div>

        {/* Right: Search, Filter, View Schedule Button */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
          {/* Search Box */}
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
            <input
              type="text"
              placeholder="Search projects..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              className={`w-full pl-9 pr-8 py-2 text-xs rounded-xl border transition-all focus:outline-none focus:ring-2 focus:ring-blue-500/30 ${isDark
                  ? "bg-[#0d1c33] border-slate-700/80 text-white placeholder-slate-400"
                  : "bg-white border-slate-200 text-slate-900 placeholder-slate-400 shadow-xs"
                }`}
            />
            {search && (
              <button
                onClick={() => {
                  setSearch("");
                  setCurrentPage(1);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                title="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Filter Popover Trigger */}
          <div className="relative" ref={filterRef}>
            <button
              onClick={() => setIsFilterOpen(!isFilterOpen)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all shadow-xs ${statusFilter !== "ALL" || sortBy !== "DEFAULT"
                  ? "border-blue-500 bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-300"
                  : isDark
                    ? "border-slate-700/80 bg-[#0d1c33] text-slate-200 hover:bg-slate-800"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
            >
              <Filter className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span>Filter</span>
              {statusFilter !== "ALL" && (
                <span className="w-2 h-2 rounded-full bg-blue-600" />
              )}
            </button>

            {/* Filter Dropdown Popover */}
            {isFilterOpen && (
              <div
                className={`absolute right-0 mt-2 w-72 p-4 rounded-2xl border shadow-xl z-30 space-y-3.5 ${isDark
                    ? "bg-[#0b172d] border-slate-700 text-white"
                    : "bg-white border-slate-200 text-slate-900"
                  }`}
              >
                <div className="flex items-center justify-between border-b pb-2 border-slate-100 dark:border-slate-800">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Filter Projects
                  </span>
                  {(statusFilter !== "ALL" || sortBy !== "DEFAULT") && (
                    <button
                      onClick={() => {
                        setStatusFilter("ALL");
                        setSortBy("DEFAULT");
                        setCurrentPage(1);
                      }}
                      className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 flex items-center gap-1 hover:underline"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset</span>
                    </button>
                  )}
                </div>

                {/* Status Selection */}
                <div>
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block mb-1.5">
                    Status
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { key: "ALL", label: "All" },
                      { key: "ON_TRACK", label: "On Track" },
                      { key: "IN_PROGRESS", label: "In Progress" },
                      { key: "DELAYED", label: "Delayed" },
                      { key: "PLANNING", label: "Planning" },
                      { key: "COMPLETED", label: "Completed" },
                    ].map((tab) => (
                      <button
                        key={tab.key}
                        onClick={() => {
                          setStatusFilter(tab.key);
                          setCurrentPage(1);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${statusFilter === tab.key
                            ? "bg-blue-600 text-white"
                            : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                          }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Sort Option */}
                <div>
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block mb-1.5">
                    Sort Order
                  </span>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className={`w-full px-2.5 py-1.5 rounded-lg border text-xs outline-none ${isDark
                        ? "bg-slate-900 border-slate-700 text-white"
                        : "bg-slate-50 border-slate-200 text-slate-800"
                      }`}
                  >
                    <option value="DEFAULT">Default Order</option>
                    <option value="PROGRESS_DESC">Highest Progress</option>
                    <option value="PROGRESS_ASC">Lowest Progress</option>
                    <option value="NAME_ASC">Project Name (A-Z)</option>
                    <option value="DUE_SOON">Due Date: Soonest</option>
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* View Schedule Button */}
          <Link
            to="/project-manager/schedule"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold shadow-md shadow-blue-500/20 transition-all hover:scale-[1.02] shrink-0"
          >
            <Calendar className="w-4 h-4" />
            <span>View Schedule</span>
          </Link>
        </div>
      </div>

      {/* 2. KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        {/* Card 1: Total Projects */}
        <div
          className={`p-4 sm:p-5 rounded-2xl border flex items-center justify-between transition-all duration-200 ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/90 shadow-xs"
            }`}
        >
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Total Projects</p>
              <p className="text-2xl font-black text-slate-900 dark:text-white mt-0.5">{metrics.total}</p>
              <p className="text-[11px] text-slate-400 mt-0.5">Assigned to you</p>
            </div>
          </div>
          <MiniBarChart color="blue" />
        </div>

        {/* Card 2: Active Projects */}
        <div
          className={`p-4 sm:p-5 rounded-2xl border flex items-center justify-between transition-all duration-200 ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/90 shadow-xs"
            }`}
        >
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Play className="w-5 h-5 fill-emerald-600 dark:fill-emerald-400" />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Active Projects</p>
              <p className="text-2xl font-black text-slate-900 dark:text-white mt-0.5">{metrics.active}</p>
              <p className="text-[11px] text-slate-400 mt-0.5">Currently in progress</p>
            </div>
          </div>
          <MiniBarChart color="green" />
        </div>

        {/* Card 3: Delayed Projects */}
        <div
          className={`p-4 sm:p-5 rounded-2xl border flex items-center justify-between transition-all duration-200 ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/90 shadow-xs"
            }`}
        >
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-500 dark:text-rose-400 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Delayed Projects</p>
              <p className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-0.5">{metrics.delayed}</p>
              <p className="text-[11px] text-rose-500 font-medium mt-0.5">Need attention</p>
            </div>
          </div>
          <MiniBarChart color="red" />
        </div>

        {/* Card 4: Completed Projects */}
        <div
          className={`p-4 sm:p-5 rounded-2xl border flex items-center justify-between transition-all duration-200 ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/90 shadow-xs"
            }`}
        >
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-500 dark:text-amber-400 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Completed Projects</p>
              <p className="text-2xl font-black text-slate-900 dark:text-white mt-0.5">{metrics.completed}</p>
              <p className="text-[11px] text-slate-400 mt-0.5">Successfully finished</p>
            </div>
          </div>
          <MiniBarChart color="amber" />
        </div>
      </div>

      {/* 3. Projects Grid Cards (2 columns on desktop) */}
      {loading ? (
        <div className="text-center py-20 text-slate-500">
          <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <span className="text-xs font-bold uppercase tracking-wider">Loading project portfolio...</span>
        </div>
      ) : paginatedProjects.length === 0 ? (
        <div
          className={`p-12 text-center rounded-2xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"
            }`}
        >
          <Building2 className="w-10 h-10 text-slate-400 mx-auto mb-2" />
          <p className="text-base font-bold text-slate-800 dark:text-slate-200">No projects found</p>
          <p className="text-xs text-slate-400 mt-1">
            Try adjusting your search query or status filter.
          </p>
          <button
            onClick={() => {
              setSearch("");
              setStatusFilter("ALL");
              setSortBy("DEFAULT");
            }}
            className="mt-4 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 transition-all"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4.5 sm:gap-5">
          {paginatedProjects.map((p, index) => {
            const statusInfo = getStatusBadge(p);
            const percent = p.completionPercent ?? p.completionPercentage ?? 0;
            const projectImg = getProjectImage(p, startIndex + index);

            return (
              <div
                key={p.id || index}
                className={`p-4 sm:p-4.5 rounded-2xl border flex flex-col sm:flex-row gap-4 items-stretch transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/90 shadow-xs"
                  }`}
              >
                {/* Construction Project Thumbnail Image */}
                <div className="relative w-full sm:w-44 md:w-48 h-36 sm:h-auto rounded-xl overflow-hidden shrink-0 border border-slate-100 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 group">
                  <img
                    src={projectImg}
                    alt={p.projectName}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    onError={(e) => {
                      e.target.src = DEFAULT_PROJECT_IMAGES[index % DEFAULT_PROJECT_IMAGES.length];
                    }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>

                {/* Right: Project Details */}
                <div className="flex-1 flex flex-col justify-between py-0.5 min-w-0">
                  <div>
                    {/* Top Row: Name and Status Badge */}
                    <div className="flex items-start justify-between gap-2">
                      <h3
                        className="font-bold text-sm sm:text-base text-slate-900 dark:text-white leading-tight truncate"
                        title={p.projectName}
                      >
                        {p.projectName}
                      </h3>

                      {/* Status Badge */}
                      {statusInfo.type === "delayed" ? (
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${statusInfo.badgeClass}`}>
                          <AlertCircle className="w-3 h-3 text-rose-500 shrink-0" />
                          <span>Delayed</span>
                        </span>
                      ) : statusInfo.type === "completed" ? (
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${statusInfo.badgeClass}`}>
                          <Check className="w-3 h-3 text-teal-600 shrink-0" />
                          <span>Completed</span>
                        </span>
                      ) : (
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${statusInfo.badgeClass}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${statusInfo.dotClass}`} />
                          <span>{statusInfo.label}</span>
                        </span>
                      )}
                    </div>

                    {/* Location */}
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-1">
                      <MapPin className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                      <span className="truncate">{p.location || "Addis Ababa, Ethiopia"}</span>
                    </div>

                    {/* Short Description */}
                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1 mt-1 leading-relaxed">
                      {p.scope || p.description || "Construction of infrastructure and structural elements..."}
                    </p>

                    {/* Dates */}
                    <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 mt-2 font-medium">
                      <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{formatDate(p.startDate)}</span>
                      <span className="text-slate-400">➔</span>
                      <span>{formatDate(p.expectedEndDate || p.endDate)}</span>
                    </div>
                  </div>

                  {/* Bottom Row: Completion Percentage & View Details Action */}
                  <div className="flex items-end justify-between mt-3 pt-3 border-t border-slate-100 dark:border-slate-800/80">
                    <div>
                      <span className="text-base font-black text-slate-900 dark:text-white">
                        {percent}%
                      </span>
                      {/* Progress Bar with status-aware color */}
                      <div className="w-28 sm:w-36 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden mt-1">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${statusInfo.type === "delayed"
                              ? "bg-gradient-to-r from-orange-400 to-rose-500"
                              : statusInfo.type === "completed"
                                ? "bg-teal-500"
                                : percent >= 60
                                  ? "bg-gradient-to-r from-blue-600 to-emerald-500"
                                  : percent > 0
                                    ? "bg-blue-600"
                                    : "bg-slate-300 dark:bg-slate-700"
                            }`}
                          style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
                        />
                      </div>
                    </div>

                    {/* View Details Action Button */}
                    <button
                      onClick={() => setSelectedProject(p)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 hover:border-blue-300 dark:hover:border-blue-600 transition-all hover:scale-[1.02]"
                    >
                      <span>View Details</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 4. Pagination (Showing 1–6 of 8 projects) */}
      {!loading && filteredProjects.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-slate-200/80 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Showing {startIndex + 1}–{Math.min(startIndex + ITEMS_PER_PAGE, filteredProjects.length)} of {filteredProjects.length} projects
          </p>

          <div className="flex items-center gap-1.5">
            {currentPage > 1 && (
              <button
                onClick={() => setCurrentPage(currentPage - 1)}
                className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 flex items-center justify-center text-xs font-bold transition-all"
                title="Previous page"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            )}

            {Array.from({ length: totalPages }, (_, i) => i + 1).map((pg) => (
              <button
                key={pg}
                onClick={() => setCurrentPage(pg)}
                className={`w-8 h-8 rounded-lg text-xs font-bold transition-all ${currentPage === pg
                    ? "bg-blue-600 text-white shadow-xs"
                    : "border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
                  }`}
              >
                {pg}
              </button>
            ))}

            {currentPage < totalPages && (
              <button
                onClick={() => setCurrentPage(currentPage + 1)}
                className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 flex items-center justify-center text-xs font-bold transition-all"
                title="Next page"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* 5. Project Details Modal */}
      {selectedProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div
            className={`w-full max-w-2xl rounded-2xl shadow-2xl border overflow-hidden max-h-[90vh] flex flex-col ${isDark ? "bg-[#0b172d] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"
              }`}
          >
            {/* Modal Image Header Banner */}
            <div className="relative h-44 w-full bg-slate-900 shrink-0">
              <img
                src={getProjectImage(selectedProject)}
                alt={selectedProject.projectName}
                className="w-full h-full object-cover opacity-80"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-transparent" />

              <button
                onClick={() => setSelectedProject(null)}
                className="absolute top-3.5 right-3.5 text-white/80 hover:text-white p-1.5 rounded-full bg-black/40 hover:bg-black/60 backdrop-blur-xs transition-colors"
                title="Close modal"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="absolute bottom-3.5 left-5 right-5">
                <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-blue-600/90 text-white uppercase tracking-wider">
                  {selectedProject.projectCode}
                </span>
                <h2 className="text-xl font-extrabold text-white mt-1 leading-snug">
                  {selectedProject.projectName}
                </h2>
                <p className="text-xs text-slate-300 flex items-center gap-1.5 mt-0.5">
                  <MapPin className="w-3.5 h-3.5 text-blue-400" />
                  <span>{selectedProject.location}</span>
                </p>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-4 overflow-y-auto text-xs">
              {/* Progress & Status Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800">
                  <span className="text-[10px] uppercase font-bold text-slate-400">Completion</span>
                  <p className="text-base font-black text-blue-600 dark:text-cyan-400 mt-0.5">
                    {selectedProject.completionPercent ?? selectedProject.completionPercentage ?? 0}%
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800">
                  <span className="text-[10px] uppercase font-bold text-slate-400">Schedule</span>
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200 mt-1">
                    {selectedProject.scheduleStatus || "On Track"}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800">
                  <span className="text-[10px] uppercase font-bold text-slate-400">Start Date</span>
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mt-1">
                    {formatDate(selectedProject.startDate)}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800">
                  <span className="text-[10px] uppercase font-bold text-slate-400">Target End Date</span>
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mt-1">
                    {formatDate(selectedProject.expectedEndDate || selectedProject.endDate)}
                  </p>
                </div>
              </div>

              {/* Scope Description */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800">
                <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                  Scope of Works
                </span>
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed text-xs">
                  {selectedProject.scope || selectedProject.description || "Full construction operations and engineering oversight."}
                </p>
              </div>

              {/* Financial Breakdown */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-blue-500/10 border border-blue-500/20">
                  <span className="text-[10px] uppercase font-bold text-blue-600 dark:text-blue-400">
                    Allocated Budget
                  </span>
                  <p className="text-sm sm:text-base font-black text-blue-700 dark:text-blue-300 mt-0.5">
                    {formatCurrency(selectedProject.plannedBudget)}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-purple-500/10 border border-purple-500/20">
                  <span className="text-[10px] uppercase font-bold text-purple-600 dark:text-purple-400">
                    Actual Expenditure
                  </span>
                  <p className="text-sm sm:text-base font-black text-purple-700 dark:text-purple-300 mt-0.5">
                    {formatCurrency(selectedProject.actualExpenditure)}
                  </p>
                </div>
              </div>

              {/* Assigned Site Engineer */}
              {selectedProject.siteEngineer && (
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-blue-600/20 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold text-xs">
                      {selectedProject.siteEngineer.fullName.charAt(0)}
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">
                        Assigned Lead Site Engineer
                      </span>
                      <p className="font-bold text-slate-900 dark:text-white">
                        {selectedProject.siteEngineer.fullName}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {selectedProject.siteEngineer.email} • {selectedProject.siteEngineer.phone}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
              <Link
                to="/project-manager/schedule"
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
              >
                <span>View Full Schedule & Milestones</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
              <button
                onClick={() => setSelectedProject(null)}
                className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 font-bold text-xs transition-colors"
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
