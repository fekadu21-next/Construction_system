import { useCallback, useEffect, useState } from "react";
import {
  ChevronRight,
  ClipboardList,
  MessageSquare,
  Paperclip,
  Send,
  Users,
  X,
} from "lucide-react";
import { projectManagerService } from "../../../services/projectManagerService.js";
import {
  ACTIVITY_STATUS_STYLES,
  Badge,
  PRIORITY_STYLES,
  ProgressBar,
  formatDate,
  label,
} from "../../schedule/scheduleUi.jsx";

const CLARIFICATION_STATUS_STYLES = {
  OPEN: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900",
  ANSWERED: "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-900",
  RESOLVED: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900",
};

export default function ActivityDrawer({
  isDark,
  activityId,
  initialActivity = null,
  onClose,
  onChanged,
  notify,
}) {
  const [activity, setActivity] = useState(initialActivity);
  const [loading, setLoading] = useState(true);
  const [replyDrafts, setReplyDrafts] = useState({});
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    async (force = false) => {
      const response = await projectManagerService.getScheduleActivity(activityId, { force });
      if (response.success) setActivity(response.data);
      setLoading(false);
    },
    [activityId]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      const response = await projectManagerService.getScheduleActivity(activityId);
      if (!active) return;
      if (response.success) setActivity(response.data);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [activityId]);

  const handleReplyClarification = async (clarification) => {
    const text = String(replyDrafts[clarification.id] || "").trim();
    if (!text) {
      notify?.("error", "Enter a reply before sending.");
      return;
    }
    setBusy(true);
    const res = await projectManagerService.respondActivityClarification(activity.id, {
      clarificationId: clarification.id,
      response: text,
    });
    setBusy(false);
    if (res.success) {
      setReplyDrafts((prev) => ({ ...prev, [clarification.id]: "" }));
      notify?.("success", "Clarification reply sent.");
      if (res.data) setActivity(res.data);
      else await load(true);
      onChanged?.();
    } else {
      notify?.("error", res.error || "Unable to send reply.");
    }
  };

  const clarifications = activity?.clarifications || [];
  const openClarifications = clarifications.filter((c) => c.status === "OPEN");

  return (
    <div className="fixed inset-0 z-[55] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-xs" onClick={onClose} />
      <div
        className={`relative w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden animate-in zoom-in-95 fade-in duration-150 ${
          isDark
            ? "bg-[#0b172d] border-slate-700/80 text-slate-100"
            : "bg-slate-50 border-slate-200 text-slate-900"
        }`}
      >
        {loading && !activity ? (
          <div className="flex-1 flex items-center justify-center py-20">
            <div className="w-7 h-7 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : !activity ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 py-20">
            <p className="text-sm font-bold text-slate-500">Activity not found.</p>
            <button onClick={() => load(true)} className="text-xs font-bold text-blue-600">
              Retry
            </button>
          </div>
        ) : (
          <>
            <header
              className={`relative px-5 sm:px-6 py-4 border-b shrink-0 overflow-hidden ${
                isDark
                  ? "border-slate-800 bg-gradient-to-r from-blue-950/80 via-[#0d1c33] to-[#0b172d]"
                  : "border-slate-200 bg-gradient-to-r from-blue-50/90 via-white to-white"
              }`}
            >
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-blue-600 via-cyan-500 to-indigo-500" />
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.15em] text-blue-600 dark:text-cyan-400 mb-1.5">
                    <ClipboardList className="w-3.5 h-3.5" /> View Activity
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                    <Badge className={ACTIVITY_STATUS_STYLES[activity.status] || ""}>
                      {label(activity.status)}
                    </Badge>
                    <Badge className={PRIORITY_STYLES[activity.priority] || ""}>
                      {label(activity.priority)} priority
                    </Badge>
                    {activity.isOverdue && (
                      <Badge className="bg-rose-600 text-white border-rose-600">Overdue</Badge>
                    )}
                  </div>
                  <h2 className="text-lg sm:text-xl font-black tracking-tight leading-snug">
                    {activity.title}
                  </h2>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-1">
                    {activity.project?.projectCode && (
                      <span className="px-1.5 py-0.5 rounded-md bg-blue-100/90 dark:bg-blue-500/15 text-blue-700 dark:text-cyan-300 font-mono text-[10px]">
                        {activity.project.projectCode}
                      </span>
                    )}
                    <span className="truncate">{activity.project?.projectName}</span>
                    <ChevronRight className="w-3 h-3 text-slate-400 shrink-0" />
                    <span className="truncate">
                      {activity.milestone?.milestoneName || "No milestone"}
                    </span>
                  </p>
                </div>
                <button
                  onClick={onClose}
                  className="p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 transition-colors shrink-0"
                  aria-label="Close activity"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </header>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <div
                className={`px-5 sm:px-6 py-3 grid grid-cols-2 sm:grid-cols-4 gap-2.5 rounded-xl border ${
                  isDark
                    ? "border-slate-800 bg-slate-900/40"
                    : "border-slate-200 bg-white/70"
                }`}
              >
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                    Planned Dates
                  </p>
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100 mt-0.5">
                    {formatDate(activity.plannedStartDate)} → {formatDate(activity.plannedEndDate)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                    Progress
                  </p>
                  <div className="flex items-center gap-2 mt-1">
                    <ProgressBar
                      value={activity.progressPercent}
                      tone={activity.isOverdue ? "rose" : "blue"}
                      className="flex-1"
                    />
                    <span className="text-xs font-black tabular-nums text-slate-800 dark:text-slate-100">
                      {activity.progressPercent ?? 0}%
                    </span>
                  </div>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                    Milestone
                  </p>
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100 mt-0.5 truncate">
                    {activity.milestone?.milestoneName || "—"}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                    Assigned Engineer
                  </p>
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100 mt-0.5 truncate">
                    {activity.leadAssignee?.fullName ||
                      activity.assignees?.[0]?.siteEngineer?.fullName ||
                      "Unassigned"}
                    {(activity.assignees || []).length > 1
                      ? ` (+${activity.assignees.length - 1})`
                      : ""}
                  </p>
                </div>
              </div>

              <div
                className={`rounded-2xl border p-4 ${
                  isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"
                }`}
              >
                <h3 className="text-xs font-black uppercase tracking-wide text-slate-400 mb-2">
                  Description
                </h3>
                <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
                  {activity.description || "No description provided."}
                </p>
                <h4 className="text-[10px] font-black uppercase tracking-wide text-slate-400 mt-4 mb-1">
                  Completion criteria
                </h4>
                <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
                  {activity.completionCriteria || "No completion criteria specified."}
                </p>
              </div>

              <div
                className={`rounded-2xl border p-4 ${
                  isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"
                }`}
              >
                <h3 className="text-xs font-black uppercase tracking-wide text-slate-400 flex items-center gap-1.5 mb-2.5">
                  <Users className="w-3.5 h-3.5 text-blue-500" /> Assigned Site Engineers
                </h3>
                {(activity.assignees || []).length === 0 ? (
                  <p className="text-xs text-slate-500">No site engineer assigned.</p>
                ) : (
                  <ul className="space-y-2">
                    {activity.assignees.map((assignee) => (
                      <li
                        key={assignee.id}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="font-bold text-slate-800 dark:text-slate-100 truncate">
                          {assignee.siteEngineer?.fullName || "Site Engineer"}
                          {assignee.isLead && (
                            <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-[9px] font-black uppercase">
                              Lead
                            </span>
                          )}
                        </span>
                        <span className="text-[10px] font-semibold text-slate-400">
                          {label(assignee.acceptanceStatus)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div
                className={`rounded-2xl border p-4 ${
                  isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <h3 className="text-xs font-black uppercase tracking-wide text-slate-400 flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5 text-blue-500" /> Clarification Requests
                  </h3>
                  {openClarifications.length > 0 && (
                    <Badge className="bg-indigo-600 text-white border-indigo-600">
                      {openClarifications.length} open
                    </Badge>
                  )}
                </div>

                {clarifications.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No clarification requests from Site Engineers yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {clarifications.map((item) => {
                      const canReply = item.status !== "RESOLVED";
                      return (
                        <div
                          key={item.id}
                          className={`rounded-xl border p-3 space-y-2 ${
                            isDark
                              ? "border-slate-800 bg-slate-900/50"
                              : "border-slate-200 bg-slate-50/70"
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                  CLARIFICATION_STATUS_STYLES[item.status] || ""
                                }`}
                              >
                                {label(item.status)}
                              </span>
                              <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-slate-700 dark:text-slate-200">
                                {item.topic}
                              </span>
                              <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                                {item.engineerName || "Site Engineer"}
                              </span>
                            </div>
                            <span className="text-[10px] font-semibold text-slate-400">
                              {item.createdAt ? new Date(item.createdAt).toLocaleString() : ""}
                            </span>
                          </div>

                          <p className="text-xs text-slate-800 dark:text-slate-100 whitespace-pre-wrap">
                            {item.question}
                          </p>

                          {item.attachmentUrl && (
                            <a
                              href={item.attachmentUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 dark:text-cyan-400 hover:underline"
                            >
                              <Paperclip className="w-3 h-3" /> {item.attachmentUrl}
                            </a>
                          )}

                          {item.response && (
                            <div
                              className={`rounded-lg border p-2.5 text-xs ${
                                isDark
                                  ? "bg-slate-900/60 border-slate-800"
                                  : "bg-blue-50/60 border-blue-200/80"
                              }`}
                            >
                              <p className="text-[10px] font-black uppercase tracking-wide text-blue-600 dark:text-cyan-400">
                                PM Reply
                                {item.respondedByName ? ` · ${item.respondedByName}` : ""}
                                {item.respondedAt
                                  ? ` · ${new Date(item.respondedAt).toLocaleString()}`
                                  : ""}
                              </p>
                              <p className="mt-1 text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
                                {item.response}
                              </p>
                            </div>
                          )}

                          {canReply && (
                            <div className="flex flex-wrap items-center gap-2 pt-0.5">
                              <input
                                type="text"
                                value={replyDrafts[item.id] || ""}
                                onChange={(event) =>
                                  setReplyDrafts((prev) => ({
                                    ...prev,
                                    [item.id]: event.target.value,
                                  }))
                                }
                                placeholder={
                                  item.response
                                    ? "Send an updated reply..."
                                    : "Write your reply to the Site Engineer..."
                                }
                                disabled={busy}
                                className={`flex-1 min-w-[200px] rounded-xl border px-3 py-2 text-xs font-semibold outline-none focus:ring-2 focus:ring-blue-500/30 ${
                                  isDark
                                    ? "bg-[#091426] border-slate-700 text-slate-100"
                                    : "bg-white border-slate-300 text-slate-900"
                                }`}
                              />
                              <button
                                type="button"
                                onClick={() => handleReplyClarification(item)}
                                disabled={busy || !String(replyDrafts[item.id] || "").trim()}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50"
                              >
                                <Send className="w-3.5 h-3.5" /> Reply
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
