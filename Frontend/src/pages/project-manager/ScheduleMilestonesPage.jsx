import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Flag,
  LayoutGrid,
  List,
  Milestone,
  Plus,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { projectManagerService } from "../../services/projectManagerService.js";
import { invalidateQueryCache } from "../../lib/queryCache.js";
import {
  EmptyState,
  MILESTONE_STATUS_STYLES,
  fieldClass,
  label,
  surfaceClass,
} from "../../components/schedule/scheduleUi.jsx";
import { KpiCard, KpiGrid } from "../../components/WorkspaceKpiCard.jsx";
import MilestonesTable from "../../components/project-manager/schedule/MilestonesTable.jsx";
import MilestonesGrid from "../../components/project-manager/schedule/MilestonesGrid.jsx";
import MilestoneFormModal from "../../components/project-manager/schedule/MilestoneFormModal.jsx";
import MilestoneDetailModal from "../../components/project-manager/schedule/MilestoneDetailModal.jsx";
import ConfirmDeleteModal from "../../components/project-manager/schedule/ConfirmDeleteModal.jsx";
import Pagination, { usePagination } from "../../components/common/Pagination.jsx";

const MILESTONE_STATUS_OPTIONS = Object.keys(MILESTONE_STATUS_STYLES);

export default function ScheduleMilestonesPage() {
  const { isDark } = useTheme();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [milestones, setMilestones] = useState([]);
  const [projects, setProjects] = useState([]);
  const [engineers, setEngineers] = useState([]);

  const projectIdParam = searchParams.get("projectId") || "";
  const [projectFilter, setProjectFilter] = useState(projectIdParam || "ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  useEffect(() => {
    if (projectIdParam) setProjectFilter(projectIdParam);
  }, [projectIdParam]);
  const [search, setSearch] = useState("");
  const [view, setView] = useState("list");

  const [milestoneForm, setMilestoneForm] = useState(null);
  const [detailMilestone, setDetailMilestone] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  const notify = useCallback((type, message) => {
    setToast({ type, message });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3800);
  }, []);

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const load = useCallback(async ({ silent = false, force = false } = {}) => {
    if (!silent) {
      setLoading((prev) => (prev ? true : false));
      setRefreshing(true);
    }
    const [assigneeResponse, milestoneResponse] = await Promise.all([
      projectManagerService.getScheduleAssignees({}, { force }),
      projectManagerService.getScheduleMilestones({}, { force }),
    ]);

    if (assigneeResponse.success) {
      const data = assigneeResponse.data || {};
      setProjects(data.projects || []);
      setEngineers(data.engineers || []);
    }
    if (milestoneResponse.success) {
      setMilestones(milestoneResponse.data || []);
    }
    setLoadError(
      (!milestoneResponse.success && milestoneResponse.error) ||
        (!assigneeResponse.success && assigneeResponse.error) ||
        ""
    );
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    load({ silent: true });
  }, [load]);

  const handleMilestoneSaved = useCallback(
    (savedMilestone) => {
      if (!savedMilestone?.id) {
        load({ silent: true, force: true });
        return;
      }
      setMilestones((prev) => {
        const exists = prev.some((item) => item.id === savedMilestone.id);
        const next = exists
          ? prev.map((item) => (item.id === savedMilestone.id ? { ...item, ...savedMilestone } : item))
          : [...prev, savedMilestone];
        return [...next].sort((a, b) => String(a.dueDate || "").localeCompare(String(b.dueDate || "")));
      });
      setDetailMilestone((prev) => (prev?.id === savedMilestone.id ? { ...prev, ...savedMilestone } : prev));
      invalidateQueryCache("pm:dashboard");
    },
    [load]
  );

  const filteredMilestones = useMemo(() => {
    const query = search.trim().toLowerCase();
    return milestones.filter((milestone) => {
      if (projectFilter !== "ALL" && milestone.projectId !== projectFilter) return false;
      if (statusFilter !== "ALL" && milestone.status !== statusFilter) return false;
      if (!query) return true;
      return [
        milestone.milestoneName,
        milestone.description,
        milestone.project?.projectName,
        milestone.project?.projectCode,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query));
    });
  }, [milestones, projectFilter, statusFilter, search]);

  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalPages,
    paginatedItems: pagedMilestones,
  } = usePagination(filteredMilestones, {
    initialPageSize: 5,
    resetKey: `${projectFilter}|${statusFilter}|${search.trim()}`,
  });

  const goToActivities = (milestone) => {
    const params = new URLSearchParams();
    if (milestone?.projectId) params.set("projectId", milestone.projectId);
    if (milestone?.id) params.set("milestoneId", milestone.id);
    navigate(`/project-manager/activities${params.toString() ? `?${params.toString()}` : ""}`);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError("");
    const response = await projectManagerService.deleteMilestoneRecord(deleteTarget.id);
    setDeleting(false);
    if (response.success) {
      notify("success", "Milestone deleted.");
      const deletedId = deleteTarget.id;
      setMilestones((prev) => prev.filter((m) => m.id !== deletedId));
      setDeleteTarget(null);
      if (detailMilestone?.id === deletedId) setDetailMilestone(null);
      invalidateQueryCache("pm:dashboard");
    } else {
      setDeleteError(response.error || "Unable to delete the milestone.");
    }
  };

  const resetFilters = () => {
    setProjectFilter("ALL");
    setStatusFilter("ALL");
    setSearch("");
  };

  const hasFilters = projectFilter !== "ALL" || statusFilter !== "ALL" || search.trim();

  const completed = milestones.filter((milestone) => milestone.status === "COMPLETED").length;
  const behind = milestones.filter((milestone) => milestone.status === "BEHIND_SCHEDULE").length;
  const upcoming = milestones.filter((milestone) => milestone.status === "UPCOMING").length;

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Project Schedule
            </h1>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-300 border border-teal-200 dark:border-teal-900">
              Milestones
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Plan deliverables, track approved progress, and open the activities grouped under each milestone.
          </p>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            onClick={() => navigate("/project-manager/activities")}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold shadow-xs hover:bg-slate-50 dark:hover:bg-slate-700"
          >
            <ClipboardList className="w-4 h-4 text-teal-500" /> All activities
          </button>
          <button
            onClick={() => load({ force: true })}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold shadow-xs hover:bg-slate-50 dark:hover:bg-slate-700"
            title="Refresh schedule"
          >
            <RefreshCw className={`w-4 h-4 ${loading || refreshing ? "animate-spin" : ""}`} />
          </button>
          <button
            onClick={() => setMilestoneForm({ presetProjectId: projectFilter !== "ALL" ? projectFilter : "" })}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-teal-600 text-white hover:bg-teal-700 shadow-sm shadow-teal-600/30"
          >
            <Plus className="w-4 h-4" /> New milestone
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
      </div>

      <KpiGrid>
        <KpiCard
          icon={Milestone}
          label="Milestones"
          value={milestones.length}
          hint={`${completed} completed`}
          tone="blue"
        />
        <KpiCard
          icon={CheckCircle2}
          label="Upcoming"
          value={upcoming}
          hint="Not started yet"
          tone="emerald"
        />
        <KpiCard
          icon={Flag}
          label="Behind Schedule"
          value={behind}
          hint="Needs attention"
          tone="rose"
        />
        <KpiCard
          icon={ClipboardList}
          label="Activities"
          value={milestones.reduce((total, milestone) => total + (milestone.activitiesCount || 0), 0)}
          hint="Across all milestones"
          tone="amber"
        />
      </KpiGrid>

      {loadError && (
        <div className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          {loadError}
          <button onClick={() => load({ force: true })} className="ml-auto font-black underline">
            Retry
          </button>
        </div>
      )}

      <div className={`${surfaceClass(isDark)} overflow-hidden`}>
        <div className="flex flex-wrap items-center gap-2 p-3 border-b border-slate-200/70 dark:border-slate-800">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search milestones or projectsâ€¦"
              className={`${fieldClass(isDark)} !pl-8 !py-1.5 text-xs`}
            />
          </div>

          <select
            value={projectFilter}
            onChange={(event) => setProjectFilter(event.target.value)}
            className={`${fieldClass(isDark)} !w-auto min-w-[160px] !py-1.5 text-xs`}
          >
            <option value="ALL">All projects</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.projectCode ? `${project.projectCode} Â· ` : ""}
                {project.projectName}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className={`${fieldClass(isDark)} !w-auto !py-1.5 text-xs`}
          >
            <option value="ALL">All statuses</option>
            {MILESTONE_STATUS_OPTIONS.map((status) => (
              <option key={status} value={status}>
                {label(status)}
              </option>
            ))}
          </select>

          {hasFilters && (
            <button
              onClick={resetFilters}
              className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-bold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            >
              <X className="w-3.5 h-3.5" /> Clear
            </button>
          )}
        </div>

        <div className="p-3">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 text-slate-500">
              <div className="w-7 h-7 border-2 border-teal-600 border-t-transparent rounded-full animate-spin mb-2" />
              <span className="text-xs font-semibold">Loading milestonesâ€¦</span>
            </div>
          ) : filteredMilestones.length === 0 ? (
            <EmptyState
              isDark={isDark}
              icon={Milestone}
              title={hasFilters ? "No milestones match your filters" : "No milestones yet"}
              description={
                hasFilters
                  ? "Try clearing the search or status filter."
                  : "Create the first milestone to group and schedule site activities."
              }
              action={
                !hasFilters && (
                  <button
                    onClick={() => setMilestoneForm({ presetProjectId: "" })}
                    className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold bg-teal-600 text-white hover:bg-teal-700"
                  >
                    <Plus className="w-3.5 h-3.5" /> New milestone
                  </button>
                )
              }
            />
          ) : view === "grid" ? (
            <MilestonesGrid
              milestones={pagedMilestones}
              isDark={isDark}
              onView={setDetailMilestone}
              onEdit={(milestone) => setMilestoneForm({ milestone })}
              onDelete={(milestone) => {
                setDeleteError("");
                setDeleteTarget(milestone);
              }}
              onViewActivities={goToActivities}
            />
          ) : (
            <MilestonesTable
              milestones={pagedMilestones}
              isDark={isDark}
              onView={setDetailMilestone}
              onEdit={(milestone) => setMilestoneForm({ milestone })}
              onDelete={(milestone) => {
                setDeleteError("");
                setDeleteTarget(milestone);
              }}
              onViewActivities={goToActivities}
            />
          )}

          {!loading && filteredMilestones.length > 0 && (
            <div className="mt-3 border-t border-slate-200/70 dark:border-slate-800">
              <Pagination
                page={page}
                totalPages={totalPages}
                totalItems={filteredMilestones.length}
                pageSize={pageSize}
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
                itemLabel="milestones"
                isDark={isDark}
              />
            </div>
          )}
        </div>
      </div>

      {milestoneForm && (
        <MilestoneFormModal
          isDark={isDark}
          initial={milestoneForm.milestone || null}
          presetProjectId={milestoneForm.presetProjectId || ""}
          projects={projects}
          engineers={engineers}
          onClose={() => setMilestoneForm(null)}
          onSaved={handleMilestoneSaved}
          notify={notify}
        />
      )}

      {detailMilestone && (
        <MilestoneDetailModal
          milestone={detailMilestone}
          isDark={isDark}
          onClose={() => setDetailMilestone(null)}
          onEdit={(milestone) => {
            setDetailMilestone(null);
            setMilestoneForm({ milestone });
          }}
          onDelete={(milestone) => {
            setDeleteError("");
            setDeleteTarget(milestone);
          }}
          onViewActivities={goToActivities}
        />
      )}

      {deleteTarget && (
        <ConfirmDeleteModal
          isDark={isDark}
          title="Delete milestone"
          description={`Delete â€œ${deleteTarget.milestoneName}â€? Milestones with activities must have those activities removed first.`}
          confirmLabel="Delete milestone"
          busy={deleting}
          error={deleteError}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={confirmDelete}
        />
      )}

      {toast && (
        <div
          className={`fixed top-4 right-4 z-[80] flex items-center gap-2 px-3.5 py-2.5 rounded-xl border shadow-xl text-xs font-bold ${
            toast.type === "error"
              ? "bg-rose-600 border-rose-500 text-white"
              : "bg-emerald-600 border-emerald-500 text-white"
          }`}
        >
          {toast.type === "error" ? (
            <AlertTriangle className="w-4 h-4" />
          ) : (
            <CheckCircle2 className="w-4 h-4" />
          )}
          {toast.message}
        </div>
      )}
    </div>
  );
}
