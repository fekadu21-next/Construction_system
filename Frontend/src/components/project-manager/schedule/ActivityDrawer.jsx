import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Ban,
  CalendarDays,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  FileText,
  GitBranch,
  HardHat,
  History,
  Link2,
  MessageSquare,
  Package,
  Pencil,
  RefreshCw,
  Send,
  ShieldCheck,
  ThumbsUp,
  Trash2,
  Undo2,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { projectManagerService } from "../../../services/projectManagerService.js";
import {
  ACTIVITY_STATUS_STYLES,
  Badge,
  EmptyState,
  LOG_STATUS_STYLES,
  PRIORITY_STYLES,
  ProgressBar,
  formatDate,
  label,
} from "../../schedule/scheduleUi.jsx";
import WorkReportsPanel from "./WorkReportsPanel.jsx";
import ReasonPromptModal from "./ReasonPromptModal.jsx";
import ActivityMaterialsPanel from "./ActivityMaterialsPanel.jsx";

const TABS = [
  { key: "overview", label: "Overview", icon: FileText },
  { key: "materials", label: "Resources", icon: Package },
  { key: "team", label: "Team", icon: Users },
  { key: "logs", label: "Work logs", icon: ClipboardList },
  { key: "reports", label: "Reports", icon: CalendarDays },
  { key: "history", label: "History", icon: History },
];

const ACCEPTANCE_STYLES = {
  PENDING: "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
  ACCEPTED: "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
};

function InfoRow({ label: caption, children, icon: Icon }) {
  return (
    <div className="flex items-start gap-2">
      {Icon && <Icon className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />}
      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{caption}</p>
        <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">{children ?? "—"}</div>
      </div>
    </div>
  );
}

export default function ActivityDrawer({
  isDark,
  activityId,
  initialActivity = null,
  initialTab = "overview",
  onClose,
  onEdit,
  onDelete,
  onChanged,
  notify,
}) {
  const [activity, setActivity] = useState(initialActivity);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState(initialTab);
  const [prompt, setPrompt] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (force = false) => {
    const response = await projectManagerService.getScheduleActivity(activityId, { force });
    if (response.success) setActivity(response.data);
    setLoading(false);
  }, [activityId]);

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

  const submitPrompt = async (text) => {
    if (!prompt) return;
    setBusy(true);
    const response = await prompt.action(text);
    setBusy(false);
    if (response?.success) {
      setPrompt(null);
      notify?.("success", prompt.successMessage || "Done.");
      await load();
      onChanged?.();
    } else {
      notify?.("error", response?.error || "Action failed.");
    }
  };

  const reviewLog = async (log, decision, notes) => {
    setBusy(true);
    const response = await projectManagerService.reviewScheduleWorkLog(log.id, {
      decision,
      reviewNotes: notes || null,
    });
    setBusy(false);
    if (response.success) {
      notify?.("success", decision === "APPROVED" ? "Work log approved." : "Work log returned.");
      await load();
      onChanged?.();
    } else {
      notify?.("error", response.error || "Unable to review the work log.");
    }
    return response;
  };

  const handleCancel = () => {
    setPrompt({
      title: "Cancel activity",
      description: "The team will be notified and all further logging will stop. This cannot be undone.",
      placeholder: "Reason for cancelling this activity",
      confirmLabel: "Cancel activity",
      tone: "rose",
      action: (reason) => projectManagerService.cancelScheduleActivity(activity.id, reason),
      successMessage: "Activity cancelled.",
    });
  };

  const handleVerify = () => {
    setPrompt({
      title: "Verify completion",
      description: "All pending logs must be reviewed and approved progress must reach 100%.",
      placeholder: "Optional verification notes",
      confirmLabel: "Verify as complete",
      tone: "emerald",
      required: false,
      action: (notes) =>
        projectManagerService.verifyActivityCompletion(activity.id, { reviewNotes: notes || null }),
      successMessage: "Activity verified as complete.",
    });
  };

  const handleClarification = (assignee) => {
    setPrompt({
      title: "Respond to clarification",
      description: `${assignee.siteEngineer?.fullName || "Site Engineer"}: ${
        assignee.clarificationRequest || "Question"
      }`,
      placeholder: "Your response to the Site Engineer",
      confirmLabel: "Send response",
      action: (response) =>
        projectManagerService.respondActivityClarification(activity.id, {
          siteEngineerId: assignee.siteEngineerId,
          response,
        }),
      successMessage: "Clarification response sent.",
    });
  };

  const pendingLogs = (activity?.workLogs || []).filter((log) => log.status === "PENDING_REVIEW");
  const canEdit = activity && !["COMPLETED", "CANCELLED"].includes(activity.status);
  const canVerify = activity?.status === "SUBMITTED_FOR_REVIEW";
  const canCancel = activity && !["COMPLETED", "CANCELLED"].includes(activity.status);
  const clarificationRequests = (activity?.assignees || []).filter(
    (assignee) => assignee.clarificationRequest && !assignee.clarificationResponse
  );

  return (
    <div className="fixed inset-0 z-[55] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-xs" onClick={onClose} />
      <div
        className={`relative w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden animate-in zoom-in-95 fade-in duration-150 ${
          isDark ? "bg-[#0b172d] border-slate-700/80 text-slate-100" : "bg-slate-50 border-slate-200 text-slate-900"
        }`}
      >
        {loading && !activity ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="w-7 h-7 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : !activity ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-3">
            <p className="text-sm font-bold text-slate-500">Activity not found.</p>
            <button onClick={() => load()} className="text-xs font-bold text-blue-600">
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
                    <ClipboardList className="w-3.5 h-3.5" /> Activity details
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                    <Badge className={ACTIVITY_STATUS_STYLES[activity.status] || ""}>{label(activity.status)}</Badge>
                    <Badge className={PRIORITY_STYLES[activity.priority] || ""}>{label(activity.priority)} priority</Badge>
                    {activity.isOverdue && <Badge className="bg-rose-600 text-white border-rose-600">Overdue</Badge>}
                    {pendingLogs.length > 0 && (
                      <Badge className="bg-amber-500 text-white border-amber-500">{pendingLogs.length} to review</Badge>
                    )}
                  </div>
                  <h2 className="text-lg sm:text-xl font-black tracking-tight leading-snug">{activity.title}</h2>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-1">
                    {activity.project?.projectCode && (
                      <span className="px-1.5 py-0.5 rounded-md bg-blue-100/90 dark:bg-blue-500/15 text-blue-700 dark:text-cyan-300 font-mono text-[10px]">
                        {activity.project.projectCode}
                      </span>
                    )}
                    <span className="truncate">{activity.project?.projectName}</span>
                    <ChevronRight className="w-3 h-3 text-slate-400 shrink-0" />
                    <span className="truncate">{activity.milestone?.milestoneName}</span>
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

              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                {canEdit && (
                  <button
                    onClick={() => onEdit?.(activity)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Pencil className="w-3.5 h-3.5" /> Edit
                  </button>
                )}
                {canVerify && (
                  <button
                    onClick={handleVerify}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-600 text-white hover:bg-emerald-700"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" /> Verify completion
                  </button>
                )}
                {pendingLogs.length > 0 && (
                  <button
                    onClick={() => setTab("logs")}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-amber-500 text-white hover:bg-amber-600"
                  >
                    <ClipboardCheck className="w-3.5 h-3.5" /> Review {pendingLogs.length} logs
                  </button>
                )}
                {clarificationRequests.length > 0 && (
                  <button
                    onClick={() => setTab("team")}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-indigo-600 text-white hover:bg-indigo-700"
                  >
                    <MessageSquare className="w-3.5 h-3.5" /> {clarificationRequests.length} clarification
                  </button>
                )}
                {canCancel && (
                  <button
                    onClick={handleCancel}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Ban className="w-3.5 h-3.5" /> Cancel
                  </button>
                )}
                {activity.status !== "COMPLETED" && activity.status !== "CANCELLED" && (
                  <button
                    onClick={() => onDelete?.(activity)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                )}
                <button
                  onClick={() => {
                    setLoading(true);
                    load(true);
                  }}
                  className="ml-auto inline-flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  title="Refresh"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
                </button>
              </div>
            </header>

            {/* Compact 4-stat summary strip */}
            <div
              className={`px-5 sm:px-6 py-3 border-b shrink-0 grid grid-cols-2 sm:grid-cols-4 gap-2.5 ${
                isDark ? "border-slate-800 bg-slate-900/40" : "border-slate-200 bg-white/70"
              }`}
            >
              <div className={`px-3 py-2 rounded-xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"}`}>
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Schedule</p>
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100 mt-0.5 truncate">
                  {formatDate(activity.plannedStartDate)} → {formatDate(activity.plannedEndDate)}
                </p>
              </div>
              <div className={`px-3 py-2 rounded-xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"}`}>
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Approved progress</p>
                <div className="flex items-center gap-2 mt-1">
                  <ProgressBar value={activity.progressPercent} tone={activity.isOverdue ? "rose" : "blue"} className="flex-1" />
                  <span className="text-xs font-black tabular-nums text-slate-800 dark:text-slate-100">
                    {activity.progressPercent ?? 0}%
                  </span>
                </div>
              </div>
              <div className={`px-3 py-2 rounded-xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"}`}>
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Assigned team</p>
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100 mt-0.5 truncate">
                  {(activity.assignees || []).length} engineer{(activity.assignees || []).length === 1 ? "" : "s"}
                  {activity.leadAssignee?.fullName ? ` · ${activity.leadAssignee.fullName.split(" ")[0]}` : ""}
                </p>
              </div>
              <div className={`px-3 py-2 rounded-xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"}`}>
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Work logs</p>
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100 mt-0.5">
                  {Array.isArray(activity.workLogs) ? `${activity.workLogs.length} logged` : "Syncing…"}
                  {pendingLogs.length > 0 ? ` · ${pendingLogs.length} pending` : ""}
                </p>
              </div>
            </div>

            <nav className={`px-5 sm:px-6 py-2.5 border-b shrink-0 ${isDark ? "border-slate-800" : "border-slate-200"}`}>
              <div className={`flex items-center gap-1 overflow-x-auto p-1 rounded-xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${isDark ? "bg-slate-900/70" : "bg-slate-100/80"}`}>
                {TABS.map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.key;
                  return (
                    <button
                      key={item.key}
                      onClick={() => setTab(item.key)}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all ${
                        active
                          ? isDark
                            ? "bg-slate-800 text-cyan-300 shadow-sm"
                            : "bg-white text-blue-700 shadow-sm"
                          : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {item.label}
                      {item.key === "logs" && pendingLogs.length > 0 && (
                        <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-white text-[9px] font-black">
                          {pendingLogs.length}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </nav>

            <div className="flex-1 overflow-y-auto p-5">
              {tab === "overview" && (
                <div className="space-y-4">
                  <div className={`rounded-2xl border p-4 ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"}`}>
                    <h3 className="text-xs font-black uppercase tracking-wide text-slate-400 mb-2">Scope & requirements</h3>
                    <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
                      {activity.description || "No additional description."}
                    </p>
                    {activity.completionCriteria && (
                      <>
                        <h4 className="text-[10px] font-black uppercase tracking-wide text-slate-400 mt-3 mb-1">
                          Completion criteria
                        </h4>
                        <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
                          {activity.completionCriteria}
                        </p>
                      </>
                    )}
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div className={`rounded-2xl border p-4 space-y-3 ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"}`}>
                      <InfoRow caption="Schedule" icon={CalendarDays}>
                        {formatDate(activity.plannedStartDate)} → {formatDate(activity.plannedEndDate)}
                      </InfoRow>
                      <InfoRow caption="Measurement">
                        {activity.isMeasurable
                          ? `${activity.plannedQuantity ?? "—"} ${activity.quantityUnit || ""}`
                          : "Reported percentage"}
                      </InfoRow>
                      <InfoRow caption="Dependencies" icon={GitBranch}>
                        {activity.dependencies.length === 0 ? (
                          "No dependencies"
                        ) : (
                          <span className={activity.dependenciesReady ? "text-emerald-600" : "text-amber-600"}>
                            {activity.dependenciesReady ? "All dependencies complete" : "Waiting on dependencies"}
                          </span>
                        )}
                      </InfoRow>
                      <InfoRow caption="Created by">
                        {activity.createdBy?.fullName || "—"} · {formatDate(activity.createdAt)}
                      </InfoRow>
                      {activity.verifiedBy && (
                        <InfoRow caption="Verified by" icon={ShieldCheck}>
                          {activity.verifiedBy.fullName} · {formatDate(activity.verifiedAt)}
                        </InfoRow>
                      )}
                    </div>

                    <div className={`rounded-2xl border p-4 ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"}`}>
                      <h3 className="text-xs font-black uppercase tracking-wide text-slate-400 mb-2">Site requirements</h3>
                      <div className="space-y-2.5">
                        <InfoRow caption="Materials" icon={Package}>
                          {activity.requiredMaterials || "—"}
                        </InfoRow>
                        <InfoRow caption="Equipment" icon={Wrench}>
                          {activity.requiredEquipment || "—"}
                        </InfoRow>
                        <InfoRow caption="Workforce" icon={HardHat}>
                          {activity.requiredWorkforce || "—"}
                        </InfoRow>
                      </div>
                    </div>
                  </div>

                  {activity.dependencies.length > 0 && (
                    <div className={`rounded-2xl border p-4 ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"}`}>
                      <h3 className="text-xs font-black uppercase tracking-wide text-slate-400 mb-2">Blocked by</h3>
                      <div className="space-y-1.5">
                        {activity.dependencies.map((dependency) => (
                          <div
                            key={dependency.id}
                            className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5"
                          >
                            <Link2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="text-xs font-semibold flex-1 truncate">
                              {dependency.dependsOnActivity?.title || "Activity"}
                            </span>
                            <Badge className={ACTIVITY_STATUS_STYLES[dependency.dependsOnActivity?.status] || ""}>
                              {label(dependency.dependsOnActivity?.status)}
                            </Badge>
                            <span className="text-[10px] font-semibold text-slate-400">
                              due {formatDate(dependency.dependsOnActivity?.plannedEndDate)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {activity.dependents?.length > 0 && (
                    <div className={`rounded-2xl border p-4 ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"}`}>
                      <h3 className="text-xs font-black uppercase tracking-wide text-slate-400 mb-2">Unlocks</h3>
                      <div className="flex flex-wrap gap-1.5">
                        {activity.dependents.map((dependent) => (
                          <span
                            key={dependent.id}
                            className={`px-2 py-1 rounded-lg text-[11px] font-semibold border ${
                              isDark ? "border-slate-700 text-slate-300" : "border-slate-200 text-slate-600"
                            }`}
                          >
                            {dependent.activity?.title}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {tab === "materials" && (
                <ActivityMaterialsPanel
                  isDark={isDark}
                  activityId={activity.id}
                  notify={notify}
                  onChanged={onChanged}
                />
              )}

              {tab === "team" && (
                <div className="space-y-3">
                  {activity.assignees.length === 0 ? (
                    <EmptyState isDark={isDark} icon={Users} title="No Site Engineers assigned" />
                  ) : (
                    activity.assignees.map((assignee) => (
                      <div
                        key={assignee.id}
                        className={`rounded-2xl border p-4 ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="h-9 w-9 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-500 text-white flex items-center justify-center text-xs font-black shrink-0">
                              {String(assignee.siteEngineer?.fullName || "?")
                                .split(" ")
                                .slice(0, 2)
                                .map((part) => part.charAt(0))
                                .join("")}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-bold truncate">{assignee.siteEngineer?.fullName}</p>
                              <p className="text-[10px] text-slate-500 truncate">{assignee.siteEngineer?.email}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {assignee.isLead && <Badge className="bg-amber-500 text-white border-amber-500">Lead</Badge>}
                            <Badge className={ACCEPTANCE_STYLES[assignee.acceptanceStatus] || ""}>
                              {label(assignee.acceptanceStatus)}
                            </Badge>
                          </div>
                        </div>

                        {assignee.acceptedAt && (
                          <p className="text-[10px] text-slate-400 mt-2">
                            Accepted {formatDate(assignee.acceptedAt)}
                          </p>
                        )}

                        {assignee.clarificationRequest && (
                          <div className={`mt-2.5 rounded-lg px-3 py-2 ${isDark ? "bg-indigo-950/40" : "bg-indigo-50"}`}>
                            <p className="text-[10px] font-black uppercase tracking-wide text-indigo-500">
                              Clarification requested
                            </p>
                            <p className="text-xs text-slate-700 dark:text-slate-200 mt-0.5">
                              {assignee.clarificationRequest}
                            </p>
                            {assignee.clarificationResponse ? (
                              <p className="text-xs mt-1.5 text-slate-600 dark:text-slate-300">
                                <span className="font-bold">Response:</span> {assignee.clarificationResponse}
                              </p>
                            ) : (
                              <button
                                onClick={() => handleClarification(assignee)}
                                className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 dark:text-indigo-300 hover:underline"
                              >
                                <Send className="w-3 h-3" /> Respond
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {tab === "logs" && (
                <div className="space-y-3">
                  {pendingLogs.length > 0 && (
                    <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 px-3 py-2 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                      {pendingLogs.length} log{pendingLogs.length > 1 ? "s" : ""} awaiting review. Only approved logs count toward progress.
                    </div>
                  )}
                  {activity.workLogs.length === 0 ? (
                    <EmptyState
                      isDark={isDark}
                      icon={ClipboardList}
                      title="No daily work logs yet"
                      description="Site Engineers record daily logs from their activities page."
                    />
                  ) : (
                    activity.workLogs.map((log) => (
                      <div
                        key={log.id}
                        className={`rounded-2xl border p-4 ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"}`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-black text-slate-800 dark:text-slate-100">
                              {formatDate(log.workDate)}
                            </span>
                            <Badge className={LOG_STATUS_STYLES[log.status] || ""}>{label(log.status)}</Badge>
                          </div>
                          <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                            {log.quantityCompleted != null
                              ? `${Number(log.quantityCompleted)} ${log.quantityUnit || activity.quantityUnit || ""}`
                              : `${log.reportedPercent ?? 0}%`}
                          </span>
                        </div>
                        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1">
                          {log.siteEngineer?.fullName || "Site Engineer"}
                          {log.workersCount ? ` · ${log.workersCount} workers` : ""}
                          {log.equipmentUsed ? ` · ${log.equipmentUsed}` : ""}
                        </p>
                        <p className="text-xs text-slate-700 dark:text-slate-200 mt-1.5 whitespace-pre-wrap">{log.description}</p>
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
                                className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-blue-600 dark:text-blue-300 hover:underline"
                              >
                                Photo {index + 1}
                              </a>
                            ))}
                          </div>
                        )}
                        {log.reviewNotes && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                            <span className="font-bold">Review note:</span> {log.reviewNotes}
                          </p>
                        )}
                        {log.status === "PENDING_REVIEW" && (
                          <div className="flex items-center gap-1.5 mt-2.5">
                            <button
                              onClick={() => reviewLog(log, "APPROVED")}
                              disabled={busy}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60"
                            >
                              <ThumbsUp className="w-3.5 h-3.5" /> Approve
                            </button>
                            <button
                              onClick={() =>
                                setPrompt({
                                  title: "Return work log",
                                  description: "Explain what the Site Engineer must correct, then resubmit.",
                                  placeholder: "Reason for returning this log",
                                  confirmLabel: "Return log",
                                  tone: "rose",
                                  action: (notes) => reviewLog(log, "RETURNED", notes),
                                  successMessage: "Work log returned for correction.",
                                })
                              }
                              disabled={busy}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-60"
                            >
                              <Undo2 className="w-3.5 h-3.5" /> Return
                            </button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {tab === "reports" && (
                <WorkReportsPanel isDark={isDark} projectId={activity.projectId} />
              )}

              {tab === "history" && (
                <div className="space-y-3">
                  {activity.events?.length ? (
                    <ol className="relative border-l border-slate-200 dark:border-slate-700 ml-2 space-y-4">
                      {activity.events.map((event) => (
                        <li key={event.id} className="ml-4">
                          <span className="absolute -left-[5px] mt-1.5 h-2.5 w-2.5 rounded-full bg-blue-500 ring-4 ring-white dark:ring-[#0b172d]" />
                          <p className="text-xs font-bold text-slate-800 dark:text-slate-100">{event.message}</p>
                          <p className="text-[10px] text-slate-500 mt-0.5">
                            {event.actor?.fullName ? `${event.actor.fullName} · ` : ""}
                            {formatDate(event.createdAt)}
                            {event.eventType ? ` · ${label(event.eventType)}` : ""}
                          </p>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <EmptyState isDark={isDark} icon={History} title="No activity history yet" />
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {prompt && activity && (
        <ReasonPromptModal
          isDark={isDark}
          title={prompt.title}
          description={prompt.description}
          placeholder={prompt.placeholder}
          confirmLabel={prompt.confirmLabel}
          tone={prompt.tone}
          required={prompt.required !== false}
          submitting={busy}
          onCancel={() => setPrompt(null)}
          onSubmit={submitPrompt}
        />
      )}
    </div>
  );
}
