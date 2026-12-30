import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ClipboardCheck,
  RefreshCw,
  ThumbsUp,
  Undo2,
  X,
} from "lucide-react";
import { projectManagerService } from "../../../services/projectManagerService.js";
import {
  EmptyState,
  LOG_STATUS_STYLES,
  Badge,
  formatDate,
  surfaceClass,
} from "../../schedule/scheduleUi.jsx";
import ReasonPromptModal from "./ReasonPromptModal.jsx";

export default function ReviewQueueDrawer({ isDark, onClose, onChanged, notify }) {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [returning, setReturning] = useState(null);

  const load = useCallback(async () => {
    const response = await projectManagerService.getScheduleWorkLogs({ status: "PENDING_REVIEW" });
    if (response.success) {
      setLogs(response.data || []);
      setError("");
    } else {
      setError(response.error || "Unable to load the review queue.");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const response = await projectManagerService.getScheduleWorkLogs({ status: "PENDING_REVIEW" });
      if (!active) return;
      if (response.success) {
        setLogs(response.data || []);
        setError("");
      } else {
        setError(response.error || "Unable to load the review queue.");
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  const review = async (log, decision, notes) => {
    setBusyId(log.id);
    const response = await projectManagerService.reviewScheduleWorkLog(log.id, {
      decision,
      reviewNotes: notes || null,
    });
    setBusyId(null);
    if (response.success) {
      notify?.("success", decision === "APPROVED" ? "Work log approved." : "Work log returned.");
      setReturning(null);
      await load();
      onChanged?.();
    } else {
      notify?.("error", response.error || "Unable to review the work log.");
    }
  };

  return (
    <div className="fixed inset-0 z-[55]">
      <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm" onClick={onClose} />
      <aside
        className={`absolute right-0 top-0 h-full w-full max-w-2xl flex flex-col border-l shadow-2xl ${
          isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-slate-50 border-slate-200 text-slate-900"
        }`}
      >
        <header className={`px-5 py-4 border-b shrink-0 ${isDark ? "border-slate-800 bg-[#0d1c33]" : "border-slate-200 bg-white"}`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <ClipboardCheck className="w-5 h-5 text-amber-500" />
                <h2 className="text-base font-black tracking-tight">Work log review queue</h2>
                <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 text-[10px] font-black">
                  {logs.length}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Approve to add progress, or return with notes so the Site Engineer can correct it.
              </p>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => {
                  setLoading(true);
                  load();
                }}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                title="Refresh"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              </button>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Close review queue"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {error && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          {loading && logs.length === 0 ? (
            <div className="flex items-center justify-center py-16">
              <div className="w-6 h-6 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : logs.length === 0 ? (
            <EmptyState
              isDark={isDark}
              icon={ClipboardCheck}
              title="Review queue is clear"
              description="Approved daily logs will appear here as soon as Site Engineers submit them."
            />
          ) : (
            logs.map((log) => (
              <div key={log.id} className={`p-4 ${surfaceClass(isDark)}`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">{log.activity?.title}</h3>
                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {log.project?.projectCode ? `${log.project.projectCode} Â· ` : ""}
                      {log.project?.projectName} Â· {log.siteEngineer?.fullName || "Site Engineer"}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Badge className={LOG_STATUS_STYLES[log.status] || ""}>Pending review</Badge>
                    <span className="text-[11px] font-black text-slate-700 dark:text-slate-200">
                      {formatDate(log.workDate)}
                    </span>
                  </div>
                </div>

                <p className="text-xs text-slate-700 dark:text-slate-200 mt-2 whitespace-pre-wrap">{log.description}</p>

                <div className="flex flex-wrap items-center gap-1.5 mt-2">
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                    {log.quantityCompleted != null
                      ? `${Number(log.quantityCompleted)} ${log.quantityUnit || log.activity?.quantityUnit || ""}`
                      : `${log.reportedPercent ?? 0}%`}
                  </span>
                  {log.workersCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                      {log.workersCount} workers
                    </span>
                  )}
                  {log.equipmentUsed && (
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                      {log.equipmentUsed}
                    </span>
                  )}
                </div>

                {log.problemsDelays && (
                  <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 mt-1.5 flex items-start gap-1">
                    <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" /> {log.problemsDelays}
                  </p>
                )}

                {Array.isArray(log.photoUrls) && log.photoUrls.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {log.photoUrls.map((url, index) => (
                      <a
                        key={`${log.id}-photo-${index}`}
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-teal-600 dark:text-teal-300 hover:underline"
                      >
                        Photo {index + 1}
                      </a>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-1.5 mt-3">
                  <button
                    onClick={() => review(log, "APPROVED")}
                    disabled={busyId === log.id}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60"
                  >
                    <ThumbsUp className="w-3.5 h-3.5" /> Approve
                  </button>
                  <button
                    onClick={() => setReturning(log)}
                    disabled={busyId === log.id}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-60"
                  >
                    <Undo2 className="w-3.5 h-3.5" /> Return
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </aside>

      {returning && (
        <ReasonPromptModal
          isDark={isDark}
          title="Return work log"
          description={`${returning.activity?.title || "Activity"} Â· ${returning.siteEngineer?.fullName || "Site Engineer"}`}
          placeholder="Explain what needs correction"
          confirmLabel="Return log"
          tone="rose"
          submitting={busyId === returning.id}
          onCancel={() => setReturning(null)}
          onSubmit={(notes) => review(returning, "RETURNED", notes)}
        />
      )}
    </div>
  );
}
