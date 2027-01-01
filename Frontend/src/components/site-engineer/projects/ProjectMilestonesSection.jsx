import { useEffect, useState } from "react";
import {
  CalendarDays,
  Eye,
  Flag,
  Loader2,
  User,
} from "lucide-react";
import { siteEngineerService } from "../../../services/siteEngineerService.js";
import Pagination from "../../common/Pagination.jsx";
import {
  MILESTONE_STATUS_STYLES,
  ProgressBar,
  Badge,
  EmptyState,
  label,
  formatDate,
} from "../../schedule/scheduleUi.jsx";

const ASSIGNMENT_FILTERS = [
  { key: "ALL", label: "All milestones" },
  { key: "ME", label: "Assigned to me" },
  { key: "OTHERS", label: "Assigned to others" },
];

export default function ProjectMilestonesSection({
  isDark,
  refreshKey = 0,
  onViewProject,
  projectId = "ALL",
  onProjectIdChange = () => {},
}) {
  const [milestones, setMilestones] = useState([]);
  const [projects, setProjects] = useState([]);
  const [counts, setCounts] = useState({ ALL: 0, ME: 0, OTHERS: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [assignment, setAssignment] = useState("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [assignment, projectId]);

  useEffect(() => {
    let active = true;

    const load = async () => {
      setLoading(true);
      const result = await siteEngineerService.getProjectMilestones({
        page,
        limit: pageSize,
        assignment,
        ...(projectId !== "ALL" ? { projectId } : {}),
        ...(refreshKey ? { refreshKey } : {}),
      });

      if (!active) return;

      if (result.success) {
        const data = result.data || {};
        setMilestones(data.milestones || []);
        setProjects(data.projects || []);
        setCounts(data.counts || { ALL: 0, ME: 0, OTHERS: 0 });
        setTotal(Number(data.total || 0));
        setTotalPages(Math.max(1, Number(data.totalPages || 1)));
        setError("");
      } else {
        setError(result.error || "Unable to load project milestones.");
      }
      setLoading(false);
    };

    load();
    return () => {
      active = false;
    };
  }, [assignment, projectId, page, pageSize, refreshKey]);

  return (
    <section
      className={`rounded-2xl border overflow-hidden ${
        isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-sm"
      }`}
    >
      <div className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Flag className="w-5 h-5 text-teal-600 dark:text-cyan-400" />
              <span>Project Milestones</span>
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-cyan-300">
                {counts.ALL ?? total}
              </span>
            </h2>
            
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {ASSIGNMENT_FILTERS.map((item) => {
                const active = assignment === item.key;
                const count = counts[item.key] ?? 0;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setAssignment(item.key)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                      active
                        ? "bg-gradient-to-r from-teal-600 to-teal-500 text-white shadow-sm shadow-teal-600/30"
                        : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    }`}
                  >
                    {item.label}
                    <span
                      className={`ml-1.5 text-[10px] ${
                        active ? "text-white/80" : "text-slate-400"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            <select
              value={projectId}
              onChange={(event) => onProjectIdChange(event.target.value)}
              className={`rounded-xl border px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-teal-500/30 ${
                isDark
                  ? "bg-slate-800 border-slate-700 text-slate-100"
                  : "bg-slate-50 border-slate-200 text-slate-700"
              }`}
              aria-label="Filter milestones by project"
            >
              <option value="ALL">All projects</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.projectCode} - {project.projectName}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-10 text-slate-500 text-sm">
            <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading milestones...
          </div>
        ) : error ? (
          <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-sm text-rose-700 dark:text-rose-300">
            {error}
          </div>
        ) : milestones.length === 0 ? (
          <EmptyState
            icon={Flag}
            title="No milestones match"
            description="Try another assignment filter or project."
            isDark={isDark}
          />
        ) : (
          <>
            <div className={`rounded-xl border overflow-hidden ${isDark ? "border-slate-800" : "border-slate-200/80"}`}>
              <div className="overflow-x-auto [scrollbar-width:thin]">
                <table className="w-full text-left text-xs min-w-[960px]">
                  <thead
                    className={`text-[10px] font-bold uppercase tracking-wider ${
                      isDark ? "bg-slate-900/60 text-slate-400" : "bg-slate-50 text-slate-500"
                    } border-b border-slate-200 dark:border-slate-800`}
                  >
                    <tr>
                      <th className="px-4 py-3">Milestone</th>
                      <th className="px-4 py-3">Project</th>
                      <th className="px-4 py-3">Assigned Engineer</th>
                      <th className="px-4 py-3">Due Date</th>
                      <th className="px-4 py-3">Progress</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {milestones.map((milestone) => (
                      <tr
                        key={milestone.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="px-4 py-3.5 align-top max-w-[260px]">
                          <p className="font-bold text-slate-900 dark:text-white line-clamp-1">
                            {milestone.milestoneName}
                          </p>
                          {milestone.description ? (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                              {milestone.description}
                            </p>
                          ) : null}
                          <p className="text-[10px] text-slate-400 mt-1">
                            {milestone.completedActivitiesCount ?? 0}/{milestone.activitiesCount ?? 0} activities completed
                          </p>
                        </td>
                        <td className="px-4 py-3.5 align-top max-w-[200px]">
                          <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                            {milestone.project?.projectCode || "—"}
                          </span>
                          <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 mt-1 truncate">
                            {milestone.project?.projectName || "Unknown project"}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          {milestone.isAssignedToMe ? (
                            <div className="space-y-1">
                              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-700 dark:text-teal-300">
                                <User className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate max-w-[150px]">
                                  {milestone.assignedEngineer?.fullName || "Me"}
                                </span>
                              </span>
                              <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-300">
                                Assigned to me
                              </span>
                            </div>
                          ) : milestone.assignedEngineer?.fullName ? (
                            <div className="space-y-1">
                              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                                <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                <span className="truncate max-w-[150px]">
                                  {milestone.assignedEngineer.fullName}
                                </span>
                              </span>
                              <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                                Assigned to another engineer
                              </span>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400 italic">Unassigned</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 align-top whitespace-nowrap">
                          <p className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1">
                            <CalendarDays className="w-3.5 h-3.5 text-slate-400" />
                            {formatDate(milestone.dueDate)}
                          </p>
                          {milestone.isOverdue && (
                            <p className="text-[10px] font-bold text-rose-500 mt-0.5">Overdue</p>
                          )}
                        </td>
                        <td className="px-4 py-3.5 align-top min-w-[130px]">
                          <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                            <span className="text-slate-900 dark:text-white">
                              {milestone.progressPercent ?? 0}%
                            </span>
                          </div>
                          <ProgressBar
                            value={milestone.progressPercent}
                            tone={
                              milestone.status === "COMPLETED"
                                ? "emerald"
                                : milestone.status === "BEHIND_SCHEDULE" || milestone.isOverdue
                                ? "rose"
                                : "blue"
                            }
                          />
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          <Badge className={MILESTONE_STATUS_STYLES[milestone.status] || ""}>
                            {label(milestone.status)}
                          </Badge>
                        </td>
                        <td className="px-4 py-3.5 align-top text-right">
                          <div className="flex items-center justify-end gap-1.5 flex-wrap">
                            {onViewProject && (
                              <button
                                type="button"
                                onClick={() => onViewProject(milestone.project)}
                                title="View project details"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-teal-500/30 text-teal-600 dark:text-cyan-400 hover:bg-teal-50 dark:hover:bg-teal-950/40 text-[11px] font-bold transition-all whitespace-nowrap"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Project</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <Pagination
              page={page}
              totalPages={totalPages}
              totalItems={total}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={(nextSize) => {
                setPageSize(nextSize);
                setPage(1);
              }}
              itemLabel="milestones"
              isDark={isDark}
            />
          </>
        )}
      </div>
    </section>
  );
}
