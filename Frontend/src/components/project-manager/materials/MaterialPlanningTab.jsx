import { useNavigate } from "react-router-dom";
import { ArrowUpRight, Link2, PackagePlus, Pencil, Trash2 } from "lucide-react";

const qty = (value, unit) =>
  `${Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}${unit ? ` ${unit}` : ""}`;

function Panel({ isDark, className = "", children }) {
  return (
    <div
      className={`rounded-2xl border ${
        isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
      } ${className}`}
    >
      {children}
    </div>
  );
}

export default function MaterialPlanningTab({ isDark, planning, allocations, requests, onAdd, onRevise, onLink, onArchive }) {
  const navigate = useNavigate();
  const activityRequests = (requests || []).filter((request) => request.activityId);
  const mutedText = isDark ? "text-slate-400" : "text-slate-500";
  const headClass = `text-[10px] font-black uppercase tracking-wide ${mutedText}`;

  return (
    <div className="space-y-5">
      {activityRequests.length > 0 && (
        <Panel isDark={isDark} className="p-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <h3 className="text-xs font-black uppercase tracking-wide text-slate-400">Additional requests awaiting review</h3>
              <p className={`text-[11px] font-semibold ${mutedText} mt-0.5`}>
                Review and approve quantities from the activity, where allocations are updated automatically.
              </p>
            </div>
            <span className="px-2 py-1 rounded-full bg-amber-500 text-white text-[10px] font-black">
              {activityRequests.length} pending
            </span>
          </div>
          <div className="mt-3 space-y-1.5">
            {activityRequests.map((request) => (
              <div
                key={request.id}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2 ${
                  isDark ? "border-slate-700" : "border-slate-200"
                }`}
              >
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold truncate">
                    {request.requestNumber} · {request.activityTitle || "Activity"}
                  </p>
                  <p className={`text-[10px] font-semibold ${mutedText} truncate`}>
                    {request.requestedByName || "Site Engineer"} · {request.items?.length || 0} item
                    {(request.items?.length || 0) === 1 ? "" : "s"}
                  </p>
                </div>
                <button
                  onClick={() => navigate(`/project-manager/activities?activityId=${request.activityId}`)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-blue-600 text-white hover:bg-blue-700"
                >
                  Review <ArrowUpRight className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </Panel>
      )}

      <Panel isDark={isDark}>
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200/70 dark:border-slate-800">
          <div>
            <h2 className="text-sm font-black tracking-tight">Project material plan</h2>
            <p className={`text-[11px] font-semibold ${mutedText}`}>
              Planned quantities per material. Allocations to activities cannot exceed the plan.
            </p>
          </div>
          <button
            onClick={onAdd}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 shrink-0"
          >
            <PackagePlus className="w-3.5 h-3.5" /> Add planned material
          </button>
        </div>

        {planning.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-bold">No planned materials yet</p>
            <p className={`text-xs ${mutedText} mt-1`}>
              Add each material with its quantity and unit, then allocate them to activities.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className={`border-b ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                  <th className={`px-5 py-2.5 ${headClass}`}>Material</th>
                  <th className={`px-3 py-2.5 ${headClass} text-right`}>Planned</th>
                  <th className={`px-3 py-2.5 ${headClass} text-right`}>Allocated</th>
                  <th className={`px-3 py-2.5 ${headClass} text-right`}>Additional</th>
                  <th className={`px-3 py-2.5 ${headClass} text-right`}>Unallocated</th>
                  <th className={`px-5 py-2.5 ${headClass} text-right`}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {planning.map((line) => {
                  const committed = Number(line.allocatedQuantity) + Number(line.approvedAdditionalQuantity);
                  const pct = line.plannedQuantity > 0 ? Math.min(100, (committed / line.plannedQuantity) * 100) : 0;
                  return (
                    <tr
                      key={line.id}
                      className={`border-b last:border-0 ${isDark ? "border-slate-800/70" : "border-slate-100"}`}
                    >
                      <td className="px-5 py-3">
                        <p className="text-xs font-bold">{line.materialName}</p>
                        <p className={`text-[10px] font-semibold ${mutedText}`}>
                          {line.materialCode || "No catalogue code"}
                          {line.version > 1 ? ` · v${line.version}` : ""}
                        </p>
                        {!line.linked && (
                          <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[9px] font-black uppercase">
                            Not linked
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right text-xs font-bold tabular-nums">
                        {qty(line.plannedQuantity, line.unit)}
                      </td>
                      <td className="px-3 py-3 text-right text-xs font-semibold tabular-nums">
                        {qty(line.allocatedQuantity, line.unit)}
                      </td>
                      <td className="px-3 py-3 text-right text-xs font-semibold tabular-nums">
                        {qty(line.approvedAdditionalQuantity, line.unit)}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <p className="text-xs font-bold tabular-nums">{qty(line.unallocatedQuantity, line.unit)}</p>
                        <div className={`h-1.5 w-20 ml-auto rounded-full overflow-hidden mt-1 ${isDark ? "bg-slate-800" : "bg-slate-100"}`}>
                          <div className="h-full bg-blue-600" style={{ width: `${pct}%` }} />
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center justify-end gap-1">
                          {!line.linked && (
                            <button
                              onClick={() => onLink(line)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-bold border border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                            >
                              <Link2 className="w-3 h-3" /> Link
                            </button>
                          )}
                          <button
                            onClick={() => onRevise(line)}
                            className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                            title="Revise planned quantity"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onArchive(line)}
                            className="p-1.5 rounded-md text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            title="Remove from plan"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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
      </Panel>

      <Panel isDark={isDark}>
        <div className="px-5 py-4 border-b border-slate-200/70 dark:border-slate-800">
          <h2 className="text-sm font-black tracking-tight">Activity allocations</h2>
          <p className={`text-[11px] font-semibold ${mutedText}`}>
            Quantities committed to activities, including approved additional requests.
          </p>
        </div>
        {allocations.length === 0 ? (
          <p className={`p-6 text-xs font-semibold ${mutedText}`}>
            No materials have been allocated to activities yet. Open an activity to allocate from the plan.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className={`border-b ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                  <th className={`px-5 py-2.5 ${headClass}`}>Activity</th>
                  <th className={`px-3 py-2.5 ${headClass}`}>Material</th>
                  <th className={`px-3 py-2.5 ${headClass} text-right`}>Allocated</th>
                  <th className={`px-3 py-2.5 ${headClass} text-right`}>Additional</th>
                  <th className={`px-5 py-2.5 ${headClass} text-right`}>Total</th>
                </tr>
              </thead>
              <tbody>
                {allocations.map((row) => (
                  <tr key={row.id} className={`border-b last:border-0 ${isDark ? "border-slate-800/70" : "border-slate-100"}`}>
                    <td className="px-5 py-2.5 text-xs font-bold">{row.activityTitle}</td>
                    <td className="px-3 py-2.5 text-xs font-semibold">
                      {row.materialName}
                      <span className={`ml-1 text-[10px] ${mutedText}`}>{row.materialCode}</span>
                    </td>
                    <td className="px-3 py-2.5 text-right text-xs tabular-nums">{qty(row.plannedQuantity, row.unit)}</td>
                    <td className="px-3 py-2.5 text-right text-xs tabular-nums">
                      {qty(row.approvedAdditionalQuantity, row.unit)}
                    </td>
                    <td className="px-5 py-2.5 text-right text-xs font-bold tabular-nums">{qty(row.totalApproved, row.unit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
