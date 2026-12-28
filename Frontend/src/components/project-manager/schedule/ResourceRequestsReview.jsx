import { useEffect, useState } from "react";
import { AlertTriangle, Check, Loader2, X } from "lucide-react";
import { projectManagerService } from "../../../services/projectManagerService.js";

const STATUS_STYLES = {
  PENDING: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900",
  PARTIALLY_APPROVED:
    "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-900",
  APPROVED:
    "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900",
  REJECTED: "bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-900",
};

const TYPE_STYLES = {
  MATERIAL: "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300",
  WORKFORCE: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
  EQUIPMENT: "bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300",
};

const formatQty = (value) => Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });

const makeDrafts = (rows) => {
  const drafts = {};
  for (const request of rows || []) {
    if (request.status !== "PENDING") continue;
    drafts[request.id] = {
      note: "",
      quantities: Object.fromEntries(
        (request.items || []).map((item) => [item.id, String(item.requestedQuantity)])
      ),
    };
  }
  return drafts;
};

export default function ResourceRequestsReview({ activityId, isDark, notify, onChanged }) {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [drafts, setDrafts] = useState({});
  const [busyId, setBusyId] = useState("");

  useEffect(() => {
    let active = true;
    projectManagerService.getActivityResourceRequests(activityId).then((result) => {
      if (!active) return;
      if (result.success) {
        setRequests(result.data || []);
        setDrafts(makeDrafts(result.data));
        setError("");
      } else {
        setError(result.error);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [activityId]);

  const reload = async () => {
    const result = await projectManagerService.getActivityResourceRequests(activityId);
    if (result.success) {
      setRequests(result.data || []);
      setDrafts(makeDrafts(result.data));
      setError("");
    } else {
      setError(result.error);
    }
  };

  const updateDraft = (requestId, updater) => {
    setDrafts((current) => ({
      ...current,
      [requestId]: updater(current[requestId] || { note: "", quantities: {} }),
    }));
  };

  const decide = async (request, decision) => {
    const draft = drafts[request.id] || { note: "", quantities: {} };
    const note = draft.note?.trim() || "";
    if (decision === "REJECTED" && note.length < 3) {
      notify?.("error", "Enter a short reason for rejecting the request.");
      return;
    }

    setBusyId(request.id);
    const result = await projectManagerService.decideResourceRequest(request.id, {
      decision,
      reviewNotes: note || undefined,
      items:
        decision === "APPROVED"
          ? (request.items || []).map((item) => ({
              id: item.id,
              approvedQuantity: Number(draft.quantities?.[item.id] ?? item.requestedQuantity),
            }))
          : undefined,
    });
    setBusyId("");
    if (result.success) {
      await reload();
      notify?.(
        "success",
        decision === "APPROVED"
          ? "Resource request approved. Materials & equipment were sent to Procurement, and workforce to HR."
          : "Resource request rejected."
      );
      onChanged?.();
    } else {
      notify?.("error", result.error || "Unable to review the resource request.");
    }
  };

  if (loading && requests.length === 0) {
    return (
      <div className="flex items-center justify-center py-6 text-xs text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin mr-2" /> Loading resource requests...
      </div>
    );
  }

  if (error) {
    return <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">{error}</p>;
  }

  if (requests.length === 0) {
    return (
      <p className={`text-[11px] font-semibold ${isDark ? "text-slate-400" : "text-slate-500"}`}>
        No resource requests from the site engineer for this activity.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {requests.map((request) => {
        const draft = drafts[request.id];
        const pending = request.status === "PENDING";
        const busy = busyId === request.id;
        return (
          <div
            key={request.id}
            className={`rounded-xl border p-3 ${isDark ? "border-slate-800 bg-slate-900/30" : "border-slate-200 bg-white"}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-mono text-[11px] font-black text-slate-800 dark:text-slate-100">
                  {request.requestNumber}
                </p>
                <p className={`text-[10px] font-semibold ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                  {request.requestedByName || "Site Engineer"}
                  {request.createdAt ? ` · ${new Date(request.createdAt).toLocaleDateString()}` : ""}
                </p>
              </div>
              <span
                className={`px-2 py-0.5 rounded-full border text-[9px] font-black uppercase tracking-wide ${
                  STATUS_STYLES[request.status] || ""
                }`}
              >
                {request.status.replaceAll("_", " ")}
              </span>
            </div>

            <p className={`text-[11px] font-semibold mt-1.5 ${isDark ? "text-slate-300" : "text-slate-600"}`}>
              {request.reason}
            </p>

            <div className="mt-2 space-y-1.5">
              {(request.items || []).map((item) => (
                <div key={item.id} className="flex flex-wrap items-center gap-2">
                  <span className={`px-1.5 py-0.5 rounded text-[9px] font-black ${TYPE_STYLES[item.type] || ""}`}>
                    {item.type}
                  </span>
                  <p className="flex-1 min-w-0 text-[11px] font-bold truncate text-slate-700 dark:text-slate-200">
                    {item.resourceName}
                    <span className={`ml-1 font-semibold ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                      · requested {formatQty(item.requestedQuantity)} {item.unit}
                    </span>
                  </p>
                  {pending ? (
                    <label className="flex items-center gap-1 shrink-0">
                      <span className={`text-[9px] font-bold uppercase ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                        Approve
                      </span>
                      <input
                        type="number"
                        min="0"
                        max={item.requestedQuantity}
                        step={item.type === "MATERIAL" ? "0.01" : "1"}
                        value={draft?.quantities?.[item.id] ?? item.requestedQuantity}
                        onChange={(event) =>
                          updateDraft(request.id, (current) => ({
                            ...current,
                            quantities: { ...current.quantities, [item.id]: event.target.value },
                          }))
                        }
                        className={`w-20 rounded-lg border px-2 py-1 text-xs font-semibold outline-none focus:ring-2 focus:ring-blue-500/30 ${
                          isDark
                            ? "bg-[#0b172d] border-slate-700 text-slate-100"
                            : "bg-white border-slate-300 text-slate-900"
                        }`}
                        disabled={busy}
                      />
                      <span className={`text-[10px] font-semibold ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                        {item.unit}
                      </span>
                    </label>
                  ) : (
                    <span className="text-[10px] font-bold tabular-nums shrink-0 text-slate-600 dark:text-slate-300">
                      approved {item.approvedQuantity === null ? "—" : formatQty(item.approvedQuantity)}
                    </span>
                  )}
                </div>
              ))}
            </div>

            {pending && (
              <div className="flex flex-wrap items-center gap-2 mt-2.5">
                <input
                  type="text"
                  value={draft?.note || ""}
                  onChange={(event) =>
                    updateDraft(request.id, (current) => ({ ...current, note: event.target.value }))
                  }
                  placeholder="Review note (required to reject, optional to approve)"
                  className={`flex-1 min-w-[180px] rounded-lg border px-2.5 py-1.5 text-xs font-semibold outline-none focus:ring-2 focus:ring-blue-500/30 ${
                    isDark
                      ? "bg-[#0b172d] border-slate-700 text-slate-100"
                      : "bg-white border-slate-300 text-slate-900"
                  }`}
                  disabled={busy}
                />
                <button
                  onClick={() => decide(request, "APPROVED")}
                  disabled={busy}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  <Check className="w-3 h-3" /> Approve
                </button>
                <button
                  onClick={() => decide(request, "REJECTED")}
                  disabled={busy}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-60"
                >
                  <X className="w-3 h-3" /> Reject
                </button>
              </div>
            )}

            {request.reviewNotes && (
              <p className={`text-[10px] font-semibold mt-2 flex items-start gap-1 ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                <AlertTriangle className="w-3 h-3 mt-0.5" /> {request.reviewNotes}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
