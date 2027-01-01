import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Clock,
  Crown,
  Eye,
  Layers,
  MessageSquare,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { projectManagerService } from "../../services/projectManagerService.js";
import {
  ACTIVITY_STATUS_STYLES,
  Badge,
  EmptyState,
  PRIORITY_STYLES,
  ProgressBar,
  fieldClass,
  formatDate,
  label,
  surfaceClass,
} from "../../components/schedule/scheduleUi.jsx";
import ActivityFormModal from "../../components/project-manager/schedule/ActivityFormModal.jsx";
import ActivityDrawer from "../../components/project-manager/schedule/ActivityDrawer.jsx";
import ConfirmDeleteModal from "../../components/project-manager/schedule/ConfirmDeleteModal.jsx";
import { KpiCard, KpiGrid } from "../../components/WorkspaceKpiCard.jsx";
import Pagination, { usePagination } from "../../components/common/Pagination.jsx";

const ACTIVITY_STATUS_OPTIONS = Object.keys(ACTIVITY_STATUS_STYLES);

const RESOURCE_TYPE_LABELS = { MATERIAL: "Material", WORKFORCE: "Workforce", EQUIPMENT: "Equipment" };

export default function ActivitiesPage() {
  const { isDark } = useTheme();
  const [searchParams] = useSearchParams();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [projects, setProjects] = useState([]);
  const [engineers, setEngineers] = useState([]);
  const [milestones, setMilestones] = useState([]);
  const [activities, setActivities] = useState([]);
  const [pendingResourceRequests, setPendingResourceRequests] = useState([]);

  const projectIdParam = searchParams.get("projectId") || "";
  const milestoneIdParam = searchParams.get("milestoneId") || "";
  const engineerIdParam = searchParams.get("engineerId") || "";
  const [projectFilter, setProjectFilter] = useState(projectIdParam || "ALL");
  const [engineerFilter, setEngineerFilter] = useState(engineerIdParam);
  const [milestoneFilter, setMilestoneFilter] = useState(milestoneIdParam);
  const [statusFilter, setStatusFilter] = useState(searchParams.get("status") || "ALL");
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (projectIdParam) setProjectFilter(projectIdParam);
    if (milestoneIdParam) setMilestoneFilter(milestoneIdParam);
    if (engineerIdParam) setEngineerFilter(engineerIdParam);
  }, [projectIdParam, milestoneIdParam, engineerIdParam]);

  const [activityForm, setActivityForm] = useState(null);
  const [openActivityId, setOpenActivityId] = useState(searchParams.get("activityId") || "");
  const [drawerTab, setDrawerTab] = useState(searchParams.get("tab") === "materials" ? "materials" : "overview");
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

  const load = useCallback(async () => {
    setLoading(true);
    const [assigneeResponse, milestoneResponse, activityResponse, resourceResponse] = await Promise.all([
      projectManagerService.getScheduleAssignees(),
      projectManagerService.getScheduleMilestones(),
      projectManagerService.getScheduleActivities(),
      projectManagerService.getPendingResourceRequests(),
    ]);

    if (assigneeResponse.success) {
      setProjects(assigneeResponse.data?.projects || []);
      setEngineers(assigneeResponse.data?.engineers || []);
    }
    if (milestoneResponse.success) setMilestones(milestoneResponse.data || []);
    if (activityResponse.success) setActivities(activityResponse.data || []);
    if (resourceResponse.success) setPendingResourceRequests(resourceResponse.data || []);

    setLoadError(
      (!activityResponse.success && activityResponse.error) ||
        (!milestoneResponse.success && milestoneResponse.error) ||
        (!assigneeResponse.success && assigneeResponse.error) ||
        ""
    );
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filteredActivities = useMemo(() => {
    const query = search.trim().toLowerCase();
    return activities.filter((activity) => {
      if (projectFilter !== "ALL" && activity.projectId !== projectFilter) return false;
      if (engineerFilter && !(activity.assignees || []).some((a) => a.siteEngineerId === engineerFilter)) return false;
      if (milestoneFilter && activity.milestoneId !== milestoneFilter) return false;
      if (statusFilter !== "ALL" && activity.status !== statusFilter) return false;
      if (!query) return true;
      return [
        activity.title,
        activity.description,
        activity.project?.projectName,
        activity.project?.projectCode,
        activity.milestone?.milestoneName,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query));
    });
  }, [activities, projectFilter, engineerFilter, milestoneFilter, statusFilter, search]);

  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalPages,
    paginatedItems: pagedActivities,
  } = usePagination(filteredActivities, {
    initialPageSize: 5,
    resetKey: `${projectFilter}|${engineerFilter}|${milestoneFilter}|${statusFilter}|${search.trim()}`,
  });

  const milestoneOptions = useMemo(
    () =>
      projectFilter === "ALL"
        ? milestones
        : milestones.filter((milestone) => milestone.projectId === projectFilter),
    [milestones, projectFilter]
  );

  const pendingReviewCount = useMemo(
    () => activities.reduce((total, activity) => total + (activity.pendingLogsCount || 0), 0),
    [activities]
  );

  const clarificationCount = useMemo(
    () => activities.reduce((total, activity) => total + (activity.pendingClarificationsCount || 0), 0),
    [activities]
  );

  const resetFilters = () => {
    setProjectFilter("ALL");
    setEngineerFilter("");
    setMilestoneFilter("");
    setStatusFilter("ALL");
    setSearch("");
  };

  const openActivity = (activityId, tab = "overview") => {
    setDrawerTab(tab);
    setOpenActivityId(activityId);
  };

  const handleSaved = (savedActivity) => {
    if (savedActivity?.id) {
      setActivities((prev) => {
        const exists = prev.some((activity) => activity.id === savedActivity.id);
        return exists
          ? prev.map((activity) => (activity.id === savedActivity.id ? { ...activity, ...savedActivity } : activity))
          : [savedActivity, ...prev];
      });
      if (openActivityId === savedActivity.id) setDrawerTab("overview");
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError("");
    const response = await projectManagerService.deleteScheduleActivity(deleteTarget.id);
    setDeleting(false);
    if (response.success) {
      notify("success", "Activity deleted.");
      setActivities((prev) => prev.filter((activity) => activity.id !== deleteTarget.id));
      if (openActivityId === deleteTarget.id) setOpenActivityId("");
      setDeleteTarget(null);
    } else {
      setDeleteError(response.error || "Unable to delete the activity.");
    }
  };

  const hasFilters =
    projectFilter !== "ALL" || engineerFilter || milestoneFilter || statusFilter !== "ALL" || search.trim();

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Activities
            </h1>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-300 border border-teal-200 dark:border-teal-900">
              {activities.length} total
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Assign site work, review daily logs, and answer Site Engineer clarifications.
          </p>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            onClick={load}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold shadow-xs hover:bg-slate-50 dark:hover:bg-slate-700"
            title="Refresh activities"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
          <button
            onClick={() =>
              setActivityForm({
                presetProjectId: projectFilter !== "ALL" ? projectFilter : "",
                presetMilestoneId: milestoneFilter || "",
              })
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-teal-600 text-white hover:bg-teal-700 shadow-sm shadow-teal-600/30"
          >
            <Plus className="w-4 h-4" /> New activity
          </button>
        </div>
      </div>

      {loadError && (
        <div className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          {loadError}
          <button onClick={load} className="ml-auto font-black underline">
            Retry
          </button>
        </div>
      )}

      <KpiGrid>
        <KpiCard
          icon={ClipboardList}
          label="Total Activities"
          value={activities.length}
          hint="All sites"
          tone="blue"
        />
        <KpiCard
          icon={Clock}
          label="In Progress"
          value={activities.filter((a) => a.status === "IN_PROGRESS").length}
          hint="Active"
          tone="emerald"
        />
        <KpiCard
          icon={AlertTriangle}
          label="Pending Logs"
          value={pendingReviewCount}
          hint={pendingReviewCount > 0 ? "Needs review" : "Clear"}
          tone={pendingReviewCount > 0 ? "amber" : "slate"}
        />
        <KpiCard
          icon={CheckCircle2}
          label="Completed"
          value={activities.filter((a) => a.status === "COMPLETED").length}
          hint="Verified"
          tone="violet"
        />
      </KpiGrid>

      {pendingResourceRequests.length > 0 && (
        <div className="rounded-2xl border border-teal-200 dark:border-teal-900 bg-teal-50/70 dark:bg-teal-950/20 overflow-hidden">
          <div className="flex items-center gap-2 px-3.5 py-2.5 border-b border-teal-200/70 dark:border-teal-900/70">
            <Layers className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
            <p className="text-[11px] font-bold text-teal-800 dark:text-teal-200">
              {pendingResourceRequests.length} resource request
              {pendingResourceRequests.length > 1 ? "s" : ""} awaiting your review.
            </p>
          </div>
          <div className="divide-y divide-teal-200/60 dark:divide-teal-900/60">
            {pendingResourceRequests.map((request) => {
              const types = [...new Set((request.items || []).map((item) => RESOURCE_TYPE_LABELS[item.type] || item.type))];
              return (
                <div key={request.id} className="flex flex-wrap items-center gap-2 px-3.5 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-bold text-slate-800 dark:text-slate-100 truncate">
                      {request.requestNumber} Â· {request.activityTitle || "Activity"}
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">
                      {request.requestedByName} Â· {types.join(", ")} Â·{" "}
                      {request.createdAt ? new Date(request.createdAt).toLocaleDateString() : ""}
                    </p>
                  </div>
                  <button
                    onClick={() => openActivity(request.activityId, "materials")}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-600 text-white text-[10px] font-bold hover:bg-teal-700"
                  >
                    Review
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {(pendingReviewCount > 0 || clarificationCount > 0) && (
        <div className="grid sm:grid-cols-2 gap-2.5">
          {pendingReviewCount > 0 && (
            <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 px-3.5 py-2.5 flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                {pendingReviewCount} work log{pendingReviewCount > 1 ? "s" : ""} awaiting your review.
              </p>
            </div>
          )}
          {clarificationCount > 0 && (
            <div className="rounded-xl border border-teal-200 dark:border-teal-900 bg-teal-50 dark:bg-teal-950/30 px-3.5 py-2.5 flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
              <p className="text-[11px] font-semibold text-teal-700 dark:text-teal-300">
                {clarificationCount} clarification request{clarificationCount > 1 ? "s" : ""} need a response.
              </p>
            </div>
          )}
        </div>
      )}

      <div className={`${surfaceClass(isDark)} overflow-hidden`}>
        <div className="flex flex-wrap items-center gap-2 p-3 border-b border-slate-200/70 dark:border-slate-800">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search activities, projects or milestonesâ€¦"
              className={`${fieldClass(isDark)} !pl-8 !py-1.5 text-xs`}
            />
          </div>

          <select
            value={projectFilter}
            onChange={(event) => {
              setProjectFilter(event.target.value);
              setMilestoneFilter("");
            }}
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
            value={engineerFilter}
            onChange={(event) => setEngineerFilter(event.target.value)}
            className={`${fieldClass(isDark)} !w-auto min-w-[170px] !py-1.5 text-xs`}
          >
            <option value="">All engineers</option>
            {engineers.map((engineer) => (
              <option key={engineer.id} value={engineer.id}>
                {engineer.fullName}
              </option>
            ))}
          </select>

          <select
            value={milestoneFilter}
            onChange={(event) => setMilestoneFilter(event.target.value)}
            className={`${fieldClass(isDark)} !w-auto min-w-[170px] !py-1.5 text-xs`}
          >
            <option value="">All milestones</option>
            {milestoneOptions.map((milestone) => (
              <option key={milestone.id} value={milestone.id}>
                {milestone.milestoneName}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className={`${fieldClass(isDark)} !w-auto !py-1.5 text-xs`}
          >
            <option value="ALL">All statuses</option>
            {ACTIVITY_STATUS_OPTIONS.map((status) => (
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
              <span className="text-xs font-semibold">Loading activitiesâ€¦</span>
            </div>
          ) : filteredActivities.length === 0 ? (
            <EmptyState
              isDark={isDark}
              icon={ClipboardList}
              title={hasFilters ? "No activities match your filters" : "No activities yet"}
              description={
                hasFilters
                  ? "Try clearing the search or status filter."
                  : "Create an activity under a milestone to assign work to Site Engineers."
              }
              action={
                !hasFilters && (
                  <button
                    onClick={() => setActivityForm({ presetProjectId: "", presetMilestoneId: "" })}
                    className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold bg-teal-600 text-white hover:bg-teal-700"
                  >
                    <Plus className="w-3.5 h-3.5" /> New activity
                  </button>
                )
              }
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left min-w-[1040px]">
                <thead className={isDark ? "bg-slate-900/60" : "bg-slate-50/80"}>
                  <tr className="text-[9px] uppercase tracking-wide text-slate-400">
                    <th className="py-2.5 px-3 font-black">Activity</th>
                    <th className="py-2.5 px-3 font-black">Project / Milestone</th>
                    <th className="py-2.5 px-3 font-black">Site team</th>
                    <th className="py-2.5 px-3 font-black">Schedule</th>
                    <th className="py-2.5 px-3 font-black w-40">Progress</th>
                    <th className="py-2.5 px-3 font-black">Status</th>
                    <th className="py-2.5 px-3 font-black text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {pagedActivities.map((activity) => {
                    const team = (activity.assignees || []).filter((assignee) => assignee.siteEngineer?.fullName);
                    const teamSize = team.length;
                    const editable = !["COMPLETED", "CANCELLED"].includes(activity.status);
                    const clarify = activity.pendingClarificationsCount || 0;
                    return (
                      <tr
                        key={activity.id}
                        onClick={() => openActivity(activity.id)}
                        className="cursor-pointer hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-2.5 px-3 max-w-[260px]">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                              {activity.title}
                            </p>
                            {activity.pendingLogsCount > 0 && (
                              <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-white text-[9px] font-black">
                                {activity.pendingLogsCount} logs
                              </span>
                            )}
                            {clarify > 0 && (
                              <span className="px-1.5 py-0.2 rounded-full bg-teal-600 text-white text-[9px] font-black">
                                {clarify} Q
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <Badge className={PRIORITY_STYLES[activity.priority] || ""}>
                              {label(activity.priority)}
                            </Badge>
                            {activity.isMeasurable ? (
                              <span className="text-[10px] font-semibold text-slate-400">
                                {activity.plannedQuantity} {activity.quantityUnit || ""}
                              </span>
                            ) : (
                              <span className="text-[10px] font-semibold text-slate-400">By % reported</span>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 max-w-[220px]">
                          <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 truncate">
                            {activity.project?.projectName}
                          </p>
                          <p className="text-[10px] text-slate-400 truncate">
                            {activity.milestone?.milestoneName}
                          </p>
                        </td>
                        <td className="py-2.5 px-3">
                          {teamSize === 0 ? (
                            <span className="text-[10px] font-semibold text-slate-400">Unassigned</span>
                          ) : (
                            <div className="space-y-1 min-w-[160px]">
                              {team.map((assignee) => (
                                <div key={assignee.siteEngineerId || assignee.siteEngineer?.id} className="flex items-center gap-1.5">
                                  {assignee.isLead ? (
                                    <Crown className="w-3 h-3 text-amber-500 shrink-0" />
                                  ) : (
                                    <span className="w-1.5 h-1.5 rounded-full bg-teal-500 shrink-0 ml-0.5" />
                                  )}
                                  <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 truncate max-w-[160px]">
                                    {assignee.siteEngineer.fullName}
                                  </span>
                                  {assignee.isLead && (
                                    <span className="text-[9px] font-bold text-amber-600 dark:text-amber-400">Lead</span>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <p className="text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                            {formatDate(activity.plannedStartDate)} â†’ {formatDate(activity.plannedEndDate)}
                          </p>
                          {activity.isOverdue && (
                            <p className="text-[10px] font-bold text-rose-500">Overdue</p>
                          )}
                          {!activity.dependenciesReady && activity.dependencies?.length > 0 && (
                            <p className="text-[10px] font-bold text-amber-600 dark:text-amber-400">
                              Waiting on {activity.dependencies.length} dependenc
                              {activity.dependencies.length > 1 ? "ies" : "y"}
                            </p>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          <ProgressBar
                            value={activity.progressPercent}
                            tone={
                              activity.status === "COMPLETED"
                                ? "emerald"
                                : activity.isOverdue
                                ? "rose"
                                : "blue"
                            }
                          />
                        </td>
                        <td className="py-2.5 px-3">
                          <Badge className={ACTIVITY_STATUS_STYLES[activity.status] || ""}>
                            {label(activity.status)}
                          </Badge>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={(event) => {
                                event.stopPropagation();
                                openActivity(activity.id);
                              }}
                              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700"
                              title="View activity"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            {editable && (
                              <button
                                onClick={(event) => {
                                  event.stopPropagation();
                                  setActivityForm({ activity });
                                }}
                                className="p-1.5 rounded-lg text-teal-600 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40"
                                title="Edit activity"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              onClick={(event) => {
                                event.stopPropagation();
                                setDeleteError("");
                                setDeleteTarget(activity);
                              }}
                              className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                              title="Delete activity"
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
          )}

          {!loading && filteredActivities.length > 0 && (
            <div className="mt-3 border-t border-slate-200/70 dark:border-slate-800">
              <Pagination
                page={page}
                totalPages={totalPages}
                totalItems={filteredActivities.length}
                pageSize={pageSize}
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
                itemLabel="activities"
                isDark={isDark}
              />
            </div>
          )}
        </div>
      </div>

      {activityForm && (
        <ActivityFormModal
          isDark={isDark}
          initial={activityForm.activity || null}
          presetProjectId={activityForm.presetProjectId || ""}
          presetMilestoneId={activityForm.presetMilestoneId || ""}
          projects={projects}
          milestones={milestones}
          activities={activities}
          onClose={() => setActivityForm(null)}
          onSaved={handleSaved}
          notify={notify}
        />
      )}

      {openActivityId && (
        <ActivityDrawer
          key={openActivityId}
          isDark={isDark}
          activityId={openActivityId}
          initialActivity={activities.find((item) => item.id === openActivityId) || null}
          initialTab={drawerTab}
          onClose={() => setOpenActivityId("")}
          onEdit={(activity) => setActivityForm({ activity })}
          onDelete={(activity) => {
            setDeleteError("");
            setDeleteTarget(activity);
          }}
          onChanged={load}
          notify={notify}
        />
      )}

      {deleteTarget && (
        <ConfirmDeleteModal
          isDark={isDark}
          title="Delete activity"
          description={`Delete â€œ${deleteTarget.title}â€? Activities with dependencies, approved work logs, or completed status cannot be deleted. Consider cancelling instead.`}
          confirmLabel="Delete activity"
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
