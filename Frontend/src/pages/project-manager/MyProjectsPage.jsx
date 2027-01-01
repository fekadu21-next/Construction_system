import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Building2 } from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { projectManagerService } from "../../services/projectManagerService.js";
import ProjectStatusCards from "../../components/project-manager/projects/ProjectStatusCards.jsx";
import ProjectsToolbar from "../../components/project-manager/projects/ProjectsToolbar.jsx";
import ProjectsTable from "../../components/project-manager/projects/ProjectsTable.jsx";
import ProjectsGrid from "../../components/project-manager/projects/ProjectsGrid.jsx";
import ProjectDetailsModal from "../../components/project-manager/projects/ProjectDetailsModal.jsx";
import RequestSiteEngineerModal from "../../components/project-manager/projects/RequestSiteEngineerModal.jsx";
import SiteEngineerRequestsPanel from "../../components/project-manager/projects/SiteEngineerRequestsPanel.jsx";
import Pagination from "../../components/common/Pagination.jsx";

const EMPTY_COUNTS = { ALL: 0, PENDING: 0, APPROVED: 0, REJECTED: 0 };
const EMPTY_STATUS_COUNTS = { PLANNED: 0, IN_PROGRESS: 0, ON_HOLD: 0, COMPLETED: 0, CANCELLED: 0, DELAYED: 0 };

export default function MyProjectsPage() {
  const { isDark } = useTheme();

  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [staleAt, setStaleAt] = useState(null);
  const [totalProjects, setTotalProjects] = useState(0);
  const [statusCounts, setStatusCounts] = useState(EMPTY_STATUS_COUNTS);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [view, setView] = useState("list");

  const [selectedProject, setSelectedProject] = useState(null);
  const [requestProject, setRequestProject] = useState(null);

  const [requests, setRequests] = useState([]);
  const [requestCounts, setRequestCounts] = useState(EMPTY_COUNTS);
  const [requestsLoading, setRequestsLoading] = useState(true);
  const [requestStatusFilter, setRequestStatusFilter] = useState("ALL");
  const [submittingRequest, setSubmittingRequest] = useState(false);
  const [requestError, setRequestError] = useState("");

  const [toastMessage, setToastMessage] = useState("");
  const [updatingProjectId, setUpdatingProjectId] = useState(null);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 4000);
  };

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [statusFilter, debouncedSearch]);

  const loadProjects = useCallback(
    async ({ force = false, targetPage = page, targetLimit = pageSize } = {}) => {
      setLoading(true);
      setError("");
      try {
        const res = await projectManagerService.getProjects({
          page: targetPage,
          limit: targetLimit,
          search: debouncedSearch || undefined,
          status: statusFilter !== "ALL" ? statusFilter : undefined,
          force,
        });
        if (res.success) {
          const data = res.data || {};
          setProjects(data.projects || []);
          setTotalProjects(Number(data.total || 0));
          if (data.statusCounts) {
            setStatusCounts((prev) => ({ ...prev, ...data.statusCounts }));
          }
        } else {
          setError(res.error || "Unable to load your assigned projects.");
        }
      } catch {
        setError("Failed to load your assigned projects.");
      } finally {
        setLoading(false);
      }
    },
    [page, pageSize, debouncedSearch, statusFilter]
  );

  const loadRequests = useCallback(async () => {
    setRequestsLoading(true);
    try {
      const res = await projectManagerService.getSiteEngineerRequests({});
      if (res.success) {
        setRequests(res.data?.requests || []);
        setRequestCounts(res.data?.counts || EMPTY_COUNTS);
      }
    } catch {
      setToastMessage("Unable to sync site engineer requests.");
    } finally {
      setRequestsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const res = await projectManagerService.getSiteEngineerRequests({});
        if (!active) return;
        if (res.success) {
          setRequests(res.data?.requests || []);
          setRequestCounts(res.data?.counts || EMPTY_COUNTS);
        }
      } catch {
        if (active) setToastMessage("Unable to sync site engineer requests.");
      } finally {
        if (active) setRequestsLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleOnline = () => loadProjects({ force: true });
    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, [loadProjects]);

  const filteredProjects = projects;
  const totalStatusProjects = useMemo(
    () =>
      Object.entries(statusCounts).reduce(
        (sum, [key, value]) => (key === "DELAYED" ? sum : sum + Number(value || 0)),
        0
      ),
    [statusCounts]
  );
  const totalPages = Math.max(1, Math.ceil(totalProjects / pageSize));
  const allProjectsCount = Math.max(totalStatusProjects, totalProjects);

  const filteredRequests = useMemo(() => {
    if (requestStatusFilter === "ALL") return requests;
    return requests.filter((req) => req.status === requestStatusFilter);
  }, [requests, requestStatusFilter]);

  const handleViewProject = async (project) => {
    if (!project) return;
    setSelectedProject(project);
    try {
      const res = await projectManagerService.getProjectById(project.id);
      if (res?.success && res.data) {
        setSelectedProject(res.data);
      }
    } catch {
      // Keep showing the list payload if detail refresh fails.
    }
  };

  const handleOpenRequest = (project) => {
    setSelectedProject(null);
    setRequestError("");
    setRequestProject(project);
  };

  const handleSubmitRequest = async ({ numberOfEngineers, requiredSkills, reason }) => {
    if (!requestProject) return;
    setSubmittingRequest(true);
    setRequestError("");
    try {
      const res = await projectManagerService.createSiteEngineerRequest({
        projectId: requestProject.id,
        projectName: requestProject.projectName,
        projectCode: requestProject.projectCode,
        numberOfEngineers,
        requiredSkills,
        reason,
      });

      if (res.success) {
        showToast(res.message || "Request submitted to the General Manager.");
        setRequestProject(null);
        await loadRequests();
      } else {
        setRequestError(res.message || "Failed to submit request.");
      }
    } catch {
      setRequestError("Failed to submit request. Please try again.");
    } finally {
      setSubmittingRequest(false);
    }
  };

  const handleToggleHold = async (project) => {
    if (!project || updatingProjectId) return;
    const nextStatus = project.status === "ON_HOLD" ? "AUTO" : "ON_HOLD";
    setUpdatingProjectId(project.id);
    try {
      const res = await projectManagerService.updateProjectStatus(project.id, nextStatus);
      if (res.success) {
        showToast(res.message || "Project status updated.");
        await loadProjects({ force: true, targetPage: page, targetLimit: pageSize });
      } else {
        showToast(res.error || "Failed to update project status.");
      }
    } finally {
      setUpdatingProjectId(null);
    }
  };

  const resetFilters = () => {
    setStatusFilter("ALL");
    setSearch("");
    setPage(1);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 animate-in fade-in slide-in-from-bottom-3 duration-200">
          <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-slate-900 text-white shadow-2xl border border-slate-700 text-sm font-medium">
            <span className="text-emerald-400 font-bold">âœ“</span>
            <span>{toastMessage}</span>
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              My Projects
            </h1>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-cyan-300 border border-teal-200 dark:border-teal-800">
              {totalProjects} of {allProjectsCount} Projects
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Review project status, lead Site Engineer, timelines, milestones, progress, and expenditure.
          </p>
        </div>

        <Link
          to="/project-manager/dashboard"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold shadow-xs hover:bg-slate-50 dark:hover:bg-slate-700"
        >
          <span>â† Back to Overview</span>
        </Link>
      </div>

      {staleAt && (
        <div className="p-4 rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200 flex flex-wrap items-center justify-between gap-3 text-sm">
          <span className="text-xs font-semibold">
            Offline â€” showing the last saved projects from{" "}
            {new Date(staleAt).toLocaleString()}. Changes may be out of date.
          </span>
          <button
            type="button"
            onClick={() => loadProjects({ force: true })}
            className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
          >
            Try again
          </button>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 flex items-center justify-between text-sm">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => loadProjects({ force: true })}
            className="px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
          >
            Retry
          </button>
        </div>
      )}

      {/* Projects by Status (moved from overview) */}
      <section
        className={`p-6 rounded-2xl border ${
          isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-sm"
        }`}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Building2 className="w-5 h-5 text-teal-600 dark:text-cyan-400" />
            <span>Projects by Status</span>
            {statusFilter !== "ALL" && (
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-cyan-300">
                Filtered: {statusFilter.replace("_", " ")}
              </span>
            )}
          </h2>
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Total: {totalStatusProjects}
          </span>
        </div>

        <ProjectStatusCards
          statusCounts={statusCounts}
          activeStatus={statusFilter}
          onSelect={setStatusFilter}
        />
      </section>

      <ProjectsToolbar
        search={search}
        onSearch={setSearch}
        activeStatus={statusFilter}
        onClearFilters={resetFilters}
        filteredCount={totalProjects}
        totalCount={allProjectsCount}
        onRefresh={() => {
          loadProjects({ force: true, targetPage: page, targetLimit: pageSize });
          loadRequests();
        }}
        loading={loading}
        isDark={isDark}
        view={view}
        onViewToggle={setView}
      />

      {loading ? (
        <div className="text-center py-16 text-slate-500">
          <div className="w-7 h-7 border-2 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
          <span className="text-xs font-semibold">Loading projects...</span>
        </div>
      ) : view === "grid" ? (
        <ProjectsGrid
          projects={filteredProjects}
          onView={handleViewProject}
          onRequestEngineer={handleOpenRequest}
          onToggleHold={handleToggleHold}
          updatingProjectId={updatingProjectId}
          onResetFilters={resetFilters}
          isDark={isDark}
        />
      ) : (
        <ProjectsTable
          projects={filteredProjects}
          onView={handleViewProject}
          onRequestEngineer={handleOpenRequest}
          onToggleHold={handleToggleHold}
          updatingProjectId={updatingProjectId}
          onResetFilters={resetFilters}
          isDark={isDark}
        />
      )}

      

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

      <ProjectDetailsModal
        project={selectedProject}
        requests={requests}
        onClose={() => setSelectedProject(null)}
        onRequestEngineer={handleOpenRequest}
        isDark={isDark}
      />

      {requestProject && (
        <RequestSiteEngineerModal
          key={requestProject.id}
          project={requestProject}
          onClose={() => {
            setRequestProject(null);
            setRequestError("");
          }}
          onSubmit={handleSubmitRequest}
          submitting={submittingRequest}
          error={requestError}
          isDark={isDark}
        />
      )}
    </div>
  );
}
