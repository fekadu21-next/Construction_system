import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CalendarRange,
  ClipboardList,
  Hammer,
  RefreshCw,
  Users,
} from "lucide-react";
import { projectManagerService } from "../../../services/projectManagerService.js";
import {
  EmptyState,
  fieldClass,
  formatDate,
  label,
  surfaceClass,
} from "../../schedule/scheduleUi.jsx";

const PERIODS = ["DAILY", "WEEKLY", "MONTHLY"];

function StatChip({ icon: Icon, value, caption, tone = "blue" }) {
  const tones = {
    blue: "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/40 dark:text-teal-300 dark:border-teal-900",
    emerald:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900",
    rose: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900",
    amber:
      "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900",
  };
  return (
    <div className={`rounded-xl border px-3 py-2.5 ${tones[tone]}`}>
      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide opacity-80">
        <Icon className="w-3.5 h-3.5" />
        {caption}
      </div>
      <p className="text-lg font-black leading-tight mt-0.5 tabular-nums">{value}</p>
    </div>
  );
}

export default function WorkReportsPanel({
  isDark,
  projectId = "",
  projects = [],
  initialPeriod = "DAILY",
  lockPeriod = false,
  fetchReports = projectManagerService.getScheduleWorkReports,
}) {
  const [periodType, setPeriodType] = useState(initialPeriod);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [localProjectId, setLocalProjectId] = useState(projectId || "");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const activeProjectId = projectId || localProjectId;

  const load = useCallback(async () => {
    const response = await fetchReports({
      periodType,
      projectId: activeProjectId || undefined,
      from: from || undefined,
      to: to || undefined,
    });
    if (response.success) {
      setData(response.data);
      setError("");
    } else {
      setError(response.error || "Unable to load work reports.");
    }
    setLoading(false);
  }, [fetchReports, periodType, activeProjectId, from, to]);

  useEffect(() => {
    let active = true;
    (async () => {
      const response = await fetchReports({
        periodType,
        projectId: activeProjectId || undefined,
        from: from || undefined,
        to: to || undefined,
      });
      if (!active) return;
      if (response.success) {
        setData(response.data);
        setError("");
      } else {
        setError(response.error || "Unable to load work reports.");
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [fetchReports, periodType, activeProjectId, from, to]);

  const totals = data?.totals;
  const reports = data?.reports || [];
  const showEngineer = reports.some((report) =>
    (report.entries || []).some((entry) => entry.engineer)
  );

  return (
    <div className="space-y-4">
      <div className={`p-3 ${surfaceClass(isDark)}`}>
        <div className="flex flex-wrap items-center gap-2">
          {!lockPeriod && (
            <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
              {PERIODS.map((period) => (
                <button
                  key={period}
                  onClick={() => {
                    setLoading(true);
                    setPeriodType(period);
                  }}
                  className={`px-3 py-1.5 text-[11px] font-bold ${
                    periodType === period
                      ? "bg-teal-600 text-white"
                      : "text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  {label(period)}
                </button>
              ))}
            </div>
          )}

          {!projectId && projects.length > 0 && (
            <select
              value={localProjectId}
              onChange={(event) => {
                setLoading(true);
                setLocalProjectId(event.target.value);
              }}
              className={`${fieldClass(isDark)} !w-auto min-w-[170px] !py-1.5 text-xs`}
            >
              <option value="">All projects</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.projectCode ? `${project.projectCode} Â· ` : ""}
                  {project.projectName}
                </option>
              ))}
            </select>
          )}

          <div className="flex items-center gap-1.5">
            <input
              type="date"
              value={from}
              onChange={(event) => {
                setLoading(true);
                setFrom(event.target.value);
              }}
              className={`${fieldClass(isDark)} !w-auto !py-1.5 text-xs`}
              aria-label="From date"
            />
            <span className="text-xs text-slate-400">â†’</span>
            <input
              type="date"
              value={to}
              onChange={(event) => {
                setLoading(true);
                setTo(event.target.value);
              }}
              className={`${fieldClass(isDark)} !w-auto !py-1.5 text-xs`}
              aria-label="To date"
            />
            {(from || to) && (
              <button
                onClick={() => {
                  setLoading(true);
                  setFrom("");
                  setTo("");
                }}
                className="text-[11px] font-bold text-slate-500 hover:text-slate-700 dark:hover:text-slate-200"
              >
                Clear
              </button>
            )}
          </div>

          <button
            onClick={() => {
              setLoading(true);
              load();
            }}
            className="ml-auto inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {totals && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <StatChip icon={ClipboardList} caption="Approved logs" value={totals.logs} />
          <StatChip icon={Users} caption="Worker-days" value={totals.workers} tone="emerald" />
          <StatChip
            icon={Hammer}
            caption="Quantity"
            value={
              totals.quantityByUnit.length
                ? totals.quantityByUnit.map((item) => `${item.total} ${item.unit}`).join(" Â· ")
                : "â€”"
            }
            tone="amber"
          />
          <StatChip icon={AlertTriangle} caption="Blockers" value={totals.blockers} tone="rose" />
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-12 text-slate-500">
          <div className="w-6 h-6 border-2 border-teal-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : reports.length === 0 ? (
        <EmptyState
          isDark={isDark}
          icon={CalendarRange}
          title="No approved work reports yet"
          description="Reports are built from work logs approved by the Project Manager in the selected period."
        />
      ) : (
        <div className="space-y-3">
          {reports.map((report) => (
            <div key={`${report.project?.id}-${report.periodStart}`} className={`p-4 ${surfaceClass(isDark)}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    {report.project?.projectName || "Project"}
                    {report.project?.projectCode && (
                      <span className="ml-2 text-[10px] font-bold text-slate-500">{report.project.projectCode}</span>
                    )}
                  </h4>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                    {formatDate(report.periodStart)} â†’ {formatDate(report.periodEnd)} Â· {report.activityCount} activities Â·{" "}
                    {report.workersTotal} workers
                  </p>
                </div>
                <div className="flex flex-wrap gap-1">
                  {report.quantityByUnit.map((item) => (
                    <span
                      key={item.unit}
                      className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
                    >
                      {item.total} {item.unit}
                    </span>
                  ))}
                </div>
              </div>

              {report.notes.length > 0 && (
                <div className="mt-2.5 space-y-1.5">
                  {report.notes.map((note) => (
                    <div
                      key={note.id}
                      className={`rounded-lg px-2.5 py-2 text-[11px] ${
                        isDark ? "bg-slate-800/60 text-slate-300" : "bg-slate-50 text-slate-600"
                      }`}
                    >
                      <span className="font-bold text-slate-700 dark:text-slate-200">
                        {note.engineer?.fullName || "Site Engineer"} note:
                      </span>{" "}
                      {note.notes}
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-[11px]">
                  <thead>
                    <tr className="text-slate-400 uppercase text-[9px] tracking-wide">
                      <th className="py-1.5 pr-3 font-bold">Date</th>
                      <th className="py-1.5 pr-3 font-bold">Activity</th>
                      {showEngineer && <th className="py-1.5 pr-3 font-bold">Engineer</th>}
                      <th className="py-1.5 pr-3 font-bold text-right">Done</th>
                      <th className="py-1.5 pr-3 font-bold text-right">Workers</th>
                      <th className="py-1.5 font-bold">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {report.entries.map((entry) => (
                      <tr key={entry.id} className="align-top">
                        <td className="py-1.5 pr-3 whitespace-nowrap font-semibold text-slate-600 dark:text-slate-300">
                          {formatDate(entry.workDate)}
                        </td>
                        <td className="py-1.5 pr-3 font-semibold text-slate-800 dark:text-slate-100">
                          {entry.activity?.title}
                        </td>
                        {showEngineer && (
                          <td className="py-1.5 pr-3 text-slate-600 dark:text-slate-300">
                            {entry.engineer?.fullName || "â€”"}
                          </td>
                        )}
                        <td className="py-1.5 pr-3 text-right font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                          {entry.quantity != null ? `${entry.quantity} ${entry.unit}` : `${entry.reportedPercent ?? 0}%`}
                        </td>
                        <td className="py-1.5 pr-3 text-right text-slate-600 dark:text-slate-300">
                          {entry.workersCount ?? 0}
                        </td>
                        <td className="py-1.5 text-slate-500 dark:text-slate-400">
                          <p>{entry.description}</p>
                          {entry.problemsDelays && (
                            <p className="text-rose-500 font-semibold mt-0.5">âš  {entry.problemsDelays}</p>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
