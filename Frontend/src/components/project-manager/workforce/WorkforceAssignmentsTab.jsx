import { useMemo, useState } from "react";
import { Pencil, Plus, Trash2, UserCheck, UserPlus, Users } from "lucide-react";

const tradeLabel = (value) =>
  String(value || "").toLowerCase().replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());

const formatDate = (value) => {
  if (!value) return "â€”";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "â€”" : date.toLocaleDateString();
};

export default function WorkforceAssignmentsTab({
  isDark,
  assignments = [],
  activities = [],
  employees = [],
  onAdd,
  onEdit,
  onRemove,
  onRequestFromHr,
}) {
  const [selectedActivityId, setSelectedActivityId] = useState("");
  const mutedText = isDark ? "text-slate-400" : "text-slate-500";
  const headClass = `text-[10px] font-black uppercase tracking-wide ${mutedText}`;

  const filteredAssignments = useMemo(() => {
    if (!selectedActivityId) return assignments;
    return assignments.filter((a) => a.activityId === selectedActivityId);
  }, [assignments, selectedActivityId]);

  const assignedEmployeeIdsForScope = useMemo(() => {
    const scope = selectedActivityId
      ? assignments.filter((a) => a.activityId === selectedActivityId)
      : assignments;
    return new Set(scope.map((a) => a.employeeId));
  }, [assignments, selectedActivityId]);

  const selectedActivity = useMemo(
    () => activities.find((a) => a.id === selectedActivityId) || null,
    [activities, selectedActivityId]
  );

  return (
    <div className="space-y-4">
      <div
        className={`rounded-2xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${
          isDark ? "bg-slate-900/60 border-slate-800" : "bg-slate-50 border-slate-200"
        }`}
      >
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
          <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">
            Select Activity
          </span>
          <select
            value={selectedActivityId}
            onChange={(event) => setSelectedActivityId(event.target.value)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-bold outline-none focus:ring-2 focus:ring-teal-500/30 ${
              isDark ? "bg-[#091426] border-slate-700 text-slate-100" : "bg-white border-slate-300 text-slate-900"
            }`}
          >
            <option value="">All activities ({assignments.length})</option>
            {activities.map((act) => (
              <option key={act.id} value={act.id}>
                {act.title}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onRequestFromHr?.(selectedActivityId)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border border-teal-300 dark:border-teal-800 text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40 shrink-0"
          >
            <UserPlus className="w-3.5 h-3.5" /> Request worker from HR
          </button>
          <button
            type="button"
            onClick={() => onAdd?.(selectedActivityId, "")}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold bg-teal-600 text-white hover:bg-teal-700 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" /> Assign worker
          </button>
        </div>
      </div>

      {/* Available workers on this project */}
      <div
        className={`rounded-2xl border overflow-hidden ${
          isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
        }`}
      >
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200/70 dark:border-slate-800">
          <div>
            <h2 className="text-sm font-black tracking-tight flex items-center gap-1.5">
              <Users className="w-4 h-4 text-teal-500" />
              Available workers on project ({employees.length})
            </h2>
            <p className={`text-[11px] font-semibold ${mutedText}`}>
              {selectedActivity
                ? `Active workers on this project â€” assign directly to "${selectedActivity.title}" or request more from HR.`
                : "Active workers registered on this project."}
            </p>
          </div>
        </div>

        {employees.length === 0 ? (
          <div className="p-8 text-center">
            <Users className={`w-6 h-6 mx-auto ${mutedText}`} />
            <p className="text-sm font-bold mt-2">No workers available on this project</p>
            <p className={`text-xs ${mutedText} mt-1`}>
              Request additional workers from HR so they can assign staff to this project.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className={`border-b ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                  <th className={`px-5 py-2.5 ${headClass}`}>Worker</th>
                  <th className={`px-3 py-2.5 ${headClass}`}>Trade</th>
                  <th className={`px-3 py-2.5 ${headClass}`}>Phone</th>
                  <th className={`px-3 py-2.5 ${headClass} text-right`}>Daily rate</th>
                  <th className={`px-3 py-2.5 ${headClass}`}>Status</th>
                  <th className={`px-5 py-2.5 ${headClass} text-right`}>Assign</th>
                </tr>
              </thead>
              <tbody>
                {employees.map((emp) => {
                  const alreadyAssigned = assignedEmployeeIdsForScope.has(emp.id);
                  return (
                    <tr
                      key={emp.id}
                      className={`border-b last:border-0 ${isDark ? "border-slate-800/70" : "border-slate-100"}`}
                    >
                      <td className="px-5 py-2.5">
                        <p className="text-xs font-bold">{emp.fullName}</p>
                        <p className={`text-[10px] font-mono ${mutedText}`}>{emp.employeeCode}</p>
                      </td>
                      <td className="px-3 py-2.5 text-xs font-semibold">{tradeLabel(emp.trade)}</td>
                      <td className="px-3 py-2.5 text-xs font-semibold">{emp.phone || "â€”"}</td>
                      <td className="px-3 py-2.5 text-right text-xs font-semibold tabular-nums">
                        {emp.dailyRate ? `${emp.dailyRate} ${emp.currency || "ETB"}` : "â€”"}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            alreadyAssigned
                              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                              : "bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300"
                          }`}
                        >
                          {alreadyAssigned ? "Assigned" : "Available"}
                        </span>
                      </td>
                      <td className="px-5 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => onAdd?.(selectedActivityId, emp.id)}
                          disabled={alreadyAssigned}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-40"
                        >
                          <Plus className="w-3 h-3" />
                          {selectedActivity ? "Assign to activity" : "Assign"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Current assignments */}
      <div
        className={`rounded-2xl border overflow-hidden ${
          isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
        }`}
      >
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200/70 dark:border-slate-800">
          <div>
            <h2 className="text-sm font-black tracking-tight">
              {selectedActivity ? `Assigned to: ${selectedActivity.title}` : "Worker assignments"}
            </h2>
            <p className={`text-[11px] font-semibold ${mutedText}`}>
              Approved workers assigned to {selectedActivity ? "this activity" : "this project or its activities"}.
            </p>
          </div>
        </div>

        {filteredAssignments.length === 0 ? (
          <div className="p-10 text-center">
            <UserCheck className={`w-6 h-6 mx-auto ${mutedText}`} />
            <p className="text-sm font-bold mt-2">No assignments yet</p>
            <p className={`text-xs ${mutedText} mt-1`}>
              Select an available worker above or click Assign worker.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className={`border-b ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                  <th className={`px-5 py-2.5 ${headClass}`}>Worker</th>
                  <th className={`px-3 py-2.5 ${headClass}`}>Trade</th>
                  <th className={`px-3 py-2.5 ${headClass}`}>Activity</th>
                  <th className={`px-3 py-2.5 ${headClass}`}>Period</th>
                  <th className={`px-3 py-2.5 ${headClass} text-right`}>Rate</th>
                  <th className={`px-5 py-2.5 ${headClass} text-right`}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredAssignments.map((row) => (
                  <tr
                    key={row.id}
                    className={`border-b last:border-0 ${isDark ? "border-slate-800/70" : "border-slate-100"}`}
                  >
                    <td className="px-5 py-3">
                      <p className="text-xs font-bold">{row.fullName}</p>
                      <p className={`text-[10px] font-mono ${mutedText}`}>{row.employeeCode}</p>
                    </td>
                    <td className="px-3 py-3 text-xs font-semibold">{tradeLabel(row.trade)}</td>
                    <td className="px-3 py-3 text-xs font-semibold">
                      {row.activityTitle || "Project-level"}
                    </td>
                    <td className="px-3 py-3 text-xs font-semibold">
                      {formatDate(row.startDate)} â†’ {formatDate(row.endDate)}
                    </td>
                    <td className="px-3 py-3 text-right text-xs font-semibold tabular-nums">
                      {row.dailyRate ? `${row.dailyRate} ETB` : "â€”"}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => onEdit(row)}
                          className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                          title="Edit assignment"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => onRemove(row)}
                          className="p-1.5 rounded-md text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          title="Remove assignment"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
