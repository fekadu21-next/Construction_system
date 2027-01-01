import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Building2,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  Eye,
  Flag,
  LayoutGrid,
  List,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
  Users,
  X,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { siteEngineerService } from "../../services/siteEngineerService.js";
import { getProjectSiteEngineers } from "../../utils/pmHelpers.js";
import Pagination from "../../components/common/Pagination.jsx";
import ProjectMilestonesSection from "../../components/site-engineer/projects/ProjectMilestonesSection.jsx";
import { KpiCard, KpiGrid } from "../../components/WorkspaceKpiCard.jsx";
import {
  ACTIVITY_STATUS_STYLES,
  ProgressBar,
  Badge,
  EmptyState,
  label,
  formatDate,
} from "../../components/schedule/scheduleUi.jsx";

const PROJECT_STATUS_STYLES = {
  PLANNED:
    "bg-sky-100 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800",
  IN_PROGRESS:
    "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
  ON_HOLD:
    "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
  COMPLETED:
    "bg-teal-100 text-teal-700 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800",
  CANCELLED:
    "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800",
};

const projectProgress = (project) => {
  const milestones = project.milestones || [];
  if (!milestones.length) return project.status === "COMPLETED" ? 100 : 0;
  return Math.round(
    milestones.reduce((total, milestone) => total + Number(milestone.progressPercent || 0), 0) /
      milestones.length
  );
};

function ProjectDetailsModal({ project, onClose, isDark }) {
  const progress = projectProgress(project);
  const activities = project.activities || [];
  const engineers = getProjectSiteEngineers(project);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={onClose} />
      <div
        className={`relative w-full max-w-2xl rounded-2xl border shadow-2xl max-h-[85vh] overflow-y-auto ${
          isDark ? "bg-[#0d1c33] border-slate-700" : "bg-white border-slate-200"
        }`}
      >
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-200/70 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Badge className={PROJECT_STATUS_STYLES[project.status]}>{label(project.status)}</Badge>
              <span className="text-[10px] font-bold text-slate-500">{project.projectCode}</span>
            </div>
            <h2 className="text-lg font-black text-slate-900 dark:text-white">{project.projectName}</h2>
            <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
              <MapPin className="w-3 h-3" /> {project.location}
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {project.description && <p className="text-sm text-slate-600 dark:text-slate-300">{project.description}</p>}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Progress</p>
              <ProgressBar value={progress} tone="emerald" className="mt-1.5" />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Start</p>
              <p className="font-bold text-slate-800 dark:text-slate-100 mt-1">{formatDate(project.startDate)}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">End</p>
              <p className="font-bold text-slate-800 dark:text-slate-100 mt-1">{formatDate(project.endDate)}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Manager</p>
              <p className="font-bold text-slate-800 dark:text-slate-100 mt-1 truncate">
                {project.projectManager?.fullName || "Ã¢â‚¬â€"}
              </p>
            </div>
          </div>

          <div>
            <p className="text-xs font-bold text-slate-700 dark:text-slate-200 mb-2 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" /> Site team
            </p>
            {engineers.length === 0 ? (
              <span className="text-xs text-slate-500">No team members recorded.</span>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {engineers.map((member) => (
                  <div
                    key={member.id || member.email || member.fullName}
                    className={`rounded-lg border px-2.5 py-2 text-[11px] ${
                      member.isLead
                        ? "border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/30"
                        : isDark
                        ? "border-slate-700 bg-slate-800/60"
                        : "border-slate-200 bg-slate-50"
                    }`}
                  >
                    <p className="font-bold text-slate-800 dark:text-slate-100">
                      {member.fullName}
                      {member.isLead ? " - Lead" : ""}
                    </p>
                    {member.specialty && (
                      <p className="text-[10px] text-slate-500">{member.specialty}</p>
                    )}
                    {member.email && <p className="text-[10px] text-slate-500 truncate">{member.email}</p>}
                    {member.phone && member.phone !== "—" && (
                      <p className="text-[10px] text-slate-500">{member.phone}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <p className="text-xs font-bold text-slate-700 dark:text-slate-200 mb-2 flex items-center gap-1.5">
              <CalendarDays className="w-3.5 h-3.5" /> Milestones
            </p>
            {(project.milestones || []).length === 0 ? (
              <p className="text-xs text-slate-500">No milestones planned.</p>
            ) : (
              <div className="space-y-1.5">
                {project.milestones.map((milestone) => (
                  <div key={milestone.id} className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-slate-600 dark:text-slate-300 truncate">{milestone.milestoneName}</span>
                    <span className="text-slate-500 shrink-0">
                      {formatDate(milestone.dueDate)} Ã‚Â· {milestone.progressPercent ?? 0}%
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <p className="text-xs font-bold text-slate-700 dark:text-slate-200 mb-2 flex items-center gap-1.5">
              <ClipboardList className="w-3.5 h-3.5" /> My activities on this project
            </p>
            {activities.length === 0 ? (
              <p className="text-xs text-slate-500">No activities assigned to you yet.</p>
            ) : (
              <div className="space-y-1.5">
                {activities.map((activity) => (
                  <div key={activity.id} className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-slate-600 dark:text-slate-300 truncate">{activity.title}</span>
                    <Badge className={ACTIVITY_STATUS_STYLES[activity.status]}>{label(activity.status)}</Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-4 border-t border-slate-200/70 dark:border-slate-800 sticky bottom-0 bg-inherit">
          <Link
            to={`/site-engineer/activities?projectId=${project.id}`}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold"
          >
            View activities <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function MyProjectsPage() {
  const { isDark } = useTheme();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedProject, setSelectedProject] = useState(null);
  const [view, setView] = useState("list");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [totalProjects, setTotalProjects] = useState(0);
  const [statusCounts, setStatusCounts] = useState({ ALL: 0, PLANNED: 0, IN_PROGRESS: 0, ON_HOLD: 0, COMPLETED: 0, CANCELLED: 0 });
  const [milestonesRefreshKey, setMilestonesRefreshKey] = useState(0);
  const [milestoneProjectFilter, setMilestoneProjectFilter] = useState("ALL");
  const [milestoneCount, setMilestoneCount] = useState(0);
  const milestonesSectionRef = useRef(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [statusFilter, debouncedSearch]);

  const load = useCallback(async () => {
    setLoading(true);
    const result = await siteEngineerService.getProjects({
      page,
      limit: pageSize,
      search: debouncedSearch || undefined,
      status: statusFilter !== "ALL" ? statusFilter : undefined,
    });
    if (result.success) {
      const data = result.data || {};
      setProjects(data.projects || []);
      setTotalProjects(Number(data.total || 0));
      if (data.statusCounts) {
        setStatusCounts((prev) => ({ ...prev, ...data.statusCounts }));
      }
      setMilestoneCount(Number(data.assignedMilestonesCount || 0));
      setError("");
    } else {
      setError(result.error || "Unable to load projects.");
    }
    setLoading(false);
  }, [page, pageSize, debouncedSearch, statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const handleViewProject = async (project) => {
    if (!project) return;
    setSelectedProject(project);
    try {
      const result = await siteEngineerService.getProjectById(project.id);
      if (result?.success && result.data) {
        setSelectedProject(result.data);
      }
    } catch {
      // Keep the list payload if detail fetch fails.
    }
  };

  const handleViewProjectMilestones = (project) => {
    setMilestoneProjectFilter(project.id);
    requestAnimationFrame(() => {
      milestonesSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  const filtered = projects;
  const totalPages = Math.max(1, Math.ceil(totalProjects / pageSize));

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            My Projects
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Sites where you are assigned. Open a project to see its activities and log site work.
          </p>
        </div>
        <button
          onClick={() => {
            load();
            setMilestonesRefreshKey((key) => key + 1);
          }}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold ${
            isDark
              ? "border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
        </button>
        <button
          type="button"
          onClick={() => setView(view === "list" ? "grid" : "list")}
          aria-pressed={view === "grid"}
          title={`Switch to ${view === "list" ? "grid" : "list"} view`}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold transition-colors ${
            view === "grid"
              ? isDark
                ? "border-teal-600 bg-teal-600 text-white"
                : "border-teal-200 bg-teal-100 text-teal-700"
              : isDark
                ? "border-slate-700 text-slate-300 hover:bg-slate-700"
                : "border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
          }`}
        >
          {view === "grid" ? (
            <>
              <List className="w-3.5 h-3.5" />
              <span>List</span>
            </>
          ) : (
            <>
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Grid</span>
            </>
          )}
        </button>
      </div>

      <KpiGrid>
        <KpiCard
          icon={Building2}
          label="Total Projects"
          value={totalProjects}
          hint="Assigned"
          tone="blue"
        />
        <KpiCard
          icon={Clock}
          label="In Progress"
          value={statusCounts.IN_PROGRESS || 0}
          hint="Active sites"
          tone="emerald"
        />
        <KpiCard
          icon={CheckCircle2}
          label="Completed"
          value={statusCounts.COMPLETED || 0}
          hint="Finished"
          tone="violet"
        />
        <KpiCard
          icon={Flag}
          label="Owning Milestones"
          value={milestoneCount}
          hint="Assigned to me"
          tone="amber"
        />
      </KpiGrid>

      <div className={`p-4 rounded-2xl border space-y-3 ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {["ALL", "IN_PROGRESS", "PLANNED", "ON_HOLD", "COMPLETED"].map((status) => (
              <button
                key={status}
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                  statusFilter === status
                    ? "bg-gradient-to-r from-teal-600 to-teal-600 text-white shadow-sm shadow-teal-600/30"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                {status === "ALL" ? "All" : label(status)}
                <span className={`ml-1.5 text-[10px] ${statusFilter === status ? "text-white/80" : "text-slate-400"}`}>
                  {status === "ALL" ? (statusCounts.ALL || totalProjects) : (statusCounts[status] || 0)}
                </span>
              </button>
            ))}
          </div>
          <div className="relative w-full md:w-72">
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, code, location..."
              className={`w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border focus:outline-none focus:ring-1 focus:ring-teal-500 ${
                isDark
                  ? "bg-slate-800 border-slate-700 text-slate-100"
                  : "bg-slate-50 border-slate-200 text-slate-800"
              }`}
            />
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16 text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading projects...
          </div>
        ) : error ? (
          <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-sm text-rose-700 dark:text-rose-300">
            {error}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Building2}
            title="No projects match"
            description="Try a different status filter or search term."
            isDark={isDark}
          />
        ) : view === "grid" ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {filtered.map((project) => {
              const team = getProjectSiteEngineers(project);
              const lead = team.find((member) => member.isLead) || team[0];
              const progress = projectProgress(project);
              return (
                <div
                  key={project.id}
                  className="flex flex-col rounded-xl border p-3.5 transition-colors hover:border-teal-400/60 dark:hover:border-cyan-500/60 group"
                  style={{
                    borderColor: isDark ? "rgba(148, 163, 184, 0.15)" : "rgba(226, 232, 240, 0.6)",
                  }}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span
                      className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 whitespace-nowrap"
                    >
                      {project.projectCode}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleViewProject(project)}
                      title="View details"
                      className="p-1.5 rounded-lg border border-transparent text-slate-400 hover:text-teal-600 dark:hover:text-cyan-400 hover:bg-teal-50 dark:hover:bg-teal-950/40 transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleViewProject(project)}
                    className="flex flex-col gap-1 text-left w-full"
                  >
                    <p className="font-bold text-slate-800 dark:text-slate-100 line-clamp-2 group-hover:text-teal-600 dark:group-hover:text-cyan-400 transition-colors">
                      {project.projectName}
                    </p>
                    <p className="text-[10px] text-slate-500 mt-0.5 line-clamp-1">
                      PM: {project.projectManager?.fullName || "Ã¢â‚¬â€"}
                    </p>
                    <div className="flex items-center gap-1 text-[10px] text-slate-500 mt-0.5">
                      <MapPin className="w-3 h-3 shrink-0" />
                      <span className="line-clamp-1">{project.location}</span>
                    </div>
                  </button>

                  <div className="mt-2 space-y-1">
                    <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                      <span>Site team</span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {lead?.fullName || "—"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                      <span>Timeline</span>
                      <span className="font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {formatDate(project.startDate)} Ã¢â€ â€™ {formatDate(project.endDate)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-2">
                    <div className="flex items-center justify-between text-xs font-bold mb-1">
                      <span className="text-slate-900 dark:text-white">{progress}%</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-teal-600"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>

                  <div className="mt-2">
                    <Badge
                      className={PROJECT_STATUS_STYLES[project.status]}
                    >
                      {label(project.status)}
                    </Badge>
                  </div>

                  <div className="mt-3 flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/50">
                    <button
                      type="button"
                      onClick={() => handleViewProject(project)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-teal-500/30 text-teal-600 dark:text-cyan-400 hover:bg-teal-50 dark:hover:bg-teal-950/40 text-[11px] font-bold transition-all"
                    >
                      <Eye className="w-3 h-3" />
                      <span>View</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleViewProjectMilestones(project)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-[11px] font-bold transition-all"
                    >
                      <Flag className="w-3 h-3" />
                      <span>Milestones</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="overflow-x-auto -mx-1">
            <table className="w-full text-left text-xs min-w-[980px]">
              <thead>
                <tr className="text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <th className="py-2.5 px-2 font-bold">Code</th>
                  <th className="py-2.5 px-2 font-bold">Project</th>
                  <th className="py-2.5 px-2 font-bold">Location</th>
                  <th className="py-2.5 px-2 font-bold">Site team</th>
                  <th className="py-2.5 px-2 font-bold">Timeline</th>
                  <th className="py-2.5 px-2 font-bold w-36">Progress</th>
                  <th className="py-2.5 px-2 font-bold">Status</th>
                  <th className="py-2.5 px-2 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((project) => {
                  const team = getProjectSiteEngineers(project);
                  const lead = team.find((member) => member.isLead) || team[0];
                  return (
                    <tr
                      key={project.id}
                      className="border-b border-slate-100 dark:border-slate-800/70 hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                    >
                      <td className="py-3 px-2 font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                        {project.projectCode}
                      </td>
                      <td className="py-3 px-2">
                        <p className="font-bold text-slate-800 dark:text-slate-100 line-clamp-1">{project.projectName}</p>
                        <p className="text-[10px] text-slate-500 mt-0.5">
                          PM: {project.projectManager?.fullName || "Ã¢â‚¬â€"}
                        </p>
                      </td>
                      <td className="py-3 px-2 text-slate-600 dark:text-slate-300">
                        <span className="inline-flex items-center gap-1 line-clamp-1">
                          <MapPin className="w-3 h-3 text-slate-400 shrink-0" /> {project.location}
                        </span>
                      </td>
                      <td className="py-3 px-2 text-slate-600 dark:text-slate-300">
                        <p className="font-semibold line-clamp-1">{lead?.fullName || "—"}</p>
                        <p className="text-[10px] text-slate-500">
                          {lead?.isLead ? "Lead" : "Engineer"} Ã‚Â· {team.length} member{team.length === 1 ? "" : "s"}
                        </p>
                      </td>
                      <td className="py-3 px-2 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {formatDate(project.startDate)} Ã¢â€ â€™ {formatDate(project.endDate)}
                      </td>
                      <td className="py-3 px-2">
                        <ProgressBar value={projectProgress(project)} tone="emerald" />
                      </td>
                      <td className="py-3 px-2">
                        <Badge className={PROJECT_STATUS_STYLES[project.status]}>{label(project.status)}</Badge>
                      </td>
                      <td className="py-3 px-2">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleViewProject(project)}
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                            title="View details"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleViewProjectMilestones(project)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-[11px] font-bold whitespace-nowrap"
                          >
                            <Flag className="w-3 h-3" /> Milestones
                          </button>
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

      {!loading && totalProjects > 0 && (
        <div className={`rounded-2xl border px-3 ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}>
          <Pagination
            page={page}
            totalPages={totalPages}
            totalItems={totalProjects}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={(nextSize) => {
              setPageSize(nextSize);
              setPage(1);
            }}
            itemLabel="projects"
            isDark={isDark}
          />
        </div>
      )}

      <div ref={milestonesSectionRef}>
        <ProjectMilestonesSection
          isDark={isDark}
          refreshKey={milestonesRefreshKey}
          onViewProject={handleViewProject}
          projectId={milestoneProjectFilter}
          onProjectIdChange={setMilestoneProjectFilter}
        />
      </div>

      {selectedProject && (
        <ProjectDetailsModal project={selectedProject} onClose={() => setSelectedProject(null)} isDark={isDark} />
      )}
    </div>
  );
}
