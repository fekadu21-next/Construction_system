import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  ClipboardList,
  Eye,
  History,
  Layers,
  Loader2,
  MessageSquare,
  Package,
  Paperclip,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  Users,
  X,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { siteEngineerService } from "../../services/siteEngineerService.js";
import Pagination, { usePagination } from "../../components/common/Pagination.jsx";
import { KpiCard, KpiGrid } from "../../components/WorkspaceKpiCard.jsx";
import {
  ACTIVITY_STATUS_STYLES,
  LOG_STATUS_STYLES,
  PRIORITY_STYLES,
  ProgressBar,
  Badge,
  EmptyState,
  label,
  formatDate,
} from "../../components/schedule/scheduleUi.jsx";

const TABS = [
  { key: "ALL", label: "All" },
  { key: "TODAY", label: "Today" },
  { key: "TO_ACCEPT", label: "To accept" },
  { key: "ACTIVE", label: "Active" },
  { key: "PENDING_REVIEW", label: "Pending review" },
  { key: "COMPLETED", label: "Completed" },
];

const siteToday = () => {
  const formatted = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Addis_Ababa",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  return formatted;
};

const inputClass = (isDark) =>
  `w-full px-3 py-2 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/40 ${
    isDark
      ? "bg-slate-800/70 border-slate-700 text-slate-100 placeholder:text-slate-500"
      : "bg-white border-slate-200 text-slate-900 placeholder:text-slate-400"
  }`;

const panelClass = (isDark) =>
  `rounded-2xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`;

function matchesTab(activity, tab, today) {
  const mine = activity.myAcceptance;
  switch (tab) {
    case "TODAY": {
      if (["COMPLETED", "CANCELLED", "DRAFT"].includes(activity.status)) return false;
      if (mine && mine.acceptanceStatus !== "ACCEPTED") return true;
      if (["IN_PROGRESS", "BLOCKED", "SUBMITTED_FOR_REVIEW"].includes(activity.status)) return true;
      if (activity.plannedEndDate === today) return true;
      return (
        activity.plannedStartDate &&
        activity.plannedEndDate &&
        activity.plannedStartDate <= today &&
        activity.plannedEndDate >= today
      );
    }
    case "TO_ACCEPT":
      return Boolean(mine && mine.acceptanceStatus !== "ACCEPTED" && activity.status !== "CANCELLED");
    case "ACTIVE":
      return ["ACCEPTED", "IN_PROGRESS", "BLOCKED", "SUBMITTED_FOR_REVIEW"].includes(activity.status);
    case "PENDING_REVIEW":
      return (activity.pendingLogsCount || 0) > 0 || (activity.returnedLogsCount || 0) > 0;
    case "COMPLETED":
      return activity.status === "COMPLETED";
    default:
      return true;
  }
}

function PromptModal({ title, placeholder, submitLabel, onClose, onSubmit, isDark }) {
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!text.trim()) return setError("This field is required.");
    setSaving(true);
    const result = await onSubmit(text.trim());
    setSaving(false);
    if (result?.success) onClose();
    else setError(result?.error || "Request failed.");
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={onClose} />
      <form
        onSubmit={handleSubmit}
        className={`relative w-full max-w-md rounded-2xl border shadow-2xl ${
          isDark ? "bg-[#0d1c33] border-slate-700" : "bg-white border-slate-200"
        }`}
      >
        <div className="px-5 py-4 border-b border-slate-200/70 dark:border-slate-800">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">{title}</h2>
        </div>
        <div className="p-5 space-y-3">
          <textarea
            rows={4}
            value={text}
            onChange={(event) => setText(event.target.value)}
            className={inputClass(isDark)}
            placeholder={placeholder}
          />
          {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}
        </div>
        <div className="flex items-center justify-end gap-2 px-5 py-4 border-t border-slate-200/70 dark:border-slate-800">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold disabled:opacity-60">
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {submitLabel}
          </button>
        </div>
      </form>
    </div>
  );
}

const CLARIFICATION_TOPICS = [
  "Scope",
  "Drawing",
  "Dates",
  "Dependency",
  "Completion criteria",
  "Other",
];

const CLARIFICATION_STATUS_STYLES = {
  OPEN: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900",
  ANSWERED: "bg-teal-100 text-teal-800 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-900",
  RESOLVED: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900",
};

function RequestClarificationModal({ activity, engineerName, onClose, onSubmitted, isDark }) {
  const [topic, setTopic] = useState(CLARIFICATION_TOPICS[0]);
  const [question, setQuestion] = useState("");
  const [attachmentUrl, setAttachmentUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    if (!question.trim()) return setError("Please enter your clarification question.");
    setSaving(true);
    const res = await siteEngineerService.requestActivityClarification(activity.id, {
      topic,
      question: question.trim(),
      attachmentUrl: attachmentUrl.trim() || null,
    });
    setSaving(false);
    if (res.success) {
      onSubmitted?.(res.data);
      onClose();
    } else {
      setError(res.error || "Unable to send clarification request.");
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={saving ? undefined : onClose} />
      <form
        onSubmit={handleSubmit}
        className={`relative w-full max-w-lg rounded-2xl border shadow-2xl overflow-hidden ${
          isDark ? "bg-[#0d1c33] border-slate-700" : "bg-white border-slate-200"
        }`}
      >
        <div className="flex items-start justify-between px-5 py-4 border-b border-slate-200/70 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Request clarification</h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {activity.project?.projectCode ? `${activity.project.projectCode} Ã‚Â· ` : ""}
              {activity.title}
            </p>
          </div>
          <button type="button" onClick={onClose} disabled={saving} className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3.5">
          <div className={`grid grid-cols-2 gap-2 rounded-xl border p-2.5 text-[11px] ${isDark ? "bg-slate-900/50 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
            <div className="truncate"><span className="text-slate-400 font-bold">Engineer:</span> <span className="font-semibold text-slate-700 dark:text-slate-200">{engineerName || "Site Engineer"}</span></div>
            <div className="truncate"><span className="text-slate-400 font-bold">Date:</span> <span className="font-semibold text-slate-700 dark:text-slate-200">{siteToday()}</span></div>
            <div className="truncate"><span className="text-slate-400 font-bold">Activity ID:</span> <span className="font-mono text-[10px] text-slate-500">{activity.id}</span></div>
            <div className="truncate"><span className="text-slate-400 font-bold">Project ID:</span> <span className="font-mono text-[10px] text-slate-500">{activity.projectId}</span></div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Topic *</label>
            <select value={topic} onChange={(e) => setTopic(e.target.value)} className={inputClass(isDark)} disabled={saving}>
              {CLARIFICATION_TOPICS.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Question *</label>
            <textarea
              rows={4}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              className={inputClass(isDark)}
              placeholder="Describe what needs clarification..."
              disabled={saving}
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Attachment (optional)
            </label>
            <input
              type="text"
              value={attachmentUrl}
              onChange={(e) => setAttachmentUrl(e.target.value)}
              className={inputClass(isDark)}
              placeholder="Paste drawing / document URL or reference"
              disabled={saving}
            />
          </div>

          {error && <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">{error}</p>}
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-4 border-t border-slate-200/70 dark:border-slate-800">
          <button type="button" onClick={onClose} disabled={saving} className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold disabled:opacity-60">
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Submit clarification
          </button>
        </div>
      </form>
    </div>
  );
}

function ActivityDrawer({ activityId, initialActivity = null, onClose, onChanged, isDark, currentUserId, currentUserName }) {
  const [activity, setActivity] = useState(initialActivity);
  const [loading, setLoading] = useState(true);
  const [showHistory, setShowHistory] = useState(false);
  const [clarifyOpen, setClarifyOpen] = useState(false);
  const [reopenTarget, setReopenTarget] = useState(null);
  const [actionLoading, setActionLoading] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async (force = false) => {
    setLoading(true);
    const result = await siteEngineerService.getScheduleActivity(activityId, { force });
    if (result.success) {
      setActivity(result.data);
      setError("");
    } else {
      setError(result.error);
    }
    setLoading(false);
  }, [activityId]);

  useEffect(() => {
    load();
  }, [load]);

  const runAction = async (key, fn) => {
    setActionLoading(key);
    const result = await fn();
    setActionLoading("");
    if (result.success) {
      await load();
      onChanged?.();
    } else {
      setError(result.error || "Action failed.");
    }
  };

  const myLogs = useMemo(
    () => (activity?.workLogs || []).filter((log) => log.siteEngineerId === currentUserId),
    [activity, currentUserId]
  );

  const softCard = isDark
    ? "bg-slate-900/60 border-slate-800"
    : "bg-slate-50/80 border-slate-200/80";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5">
      <div
        className="absolute inset-0 bg-slate-950/65 backdrop-blur-xs animate-in fade-in duration-150"
        onClick={onClose}
      />
      <div
        className={`relative w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden animate-in zoom-in-95 fade-in duration-150 ${
          isDark ? "bg-[#0b172d] border-slate-700/80" : "bg-white border-slate-200"
        }`}
      >
        <header
          className={`relative shrink-0 overflow-hidden border-b ${
            isDark
              ? "border-slate-800 bg-gradient-to-r from-teal-950/80 via-[#0d1c33] to-[#0b172d]"
              : "border-slate-200 bg-gradient-to-r from-teal-50/90 via-white to-white"
          }`}
        >
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-teal-600 via-cyan-500 to-teal-500" />
          <div className="px-5 sm:px-6 py-4 flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.15em] text-teal-600 dark:text-cyan-400 mb-1.5">
                <ClipboardList className="w-3.5 h-3.5" /> Activity details
              </div>
              <h2 className="text-lg sm:text-xl font-black tracking-tight text-slate-900 dark:text-white leading-snug">
                {activity?.title || "Loading activity..."}
              </h2>
              {activity && (
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-1">
                  <span className="px-1.5 py-0.5 rounded-md bg-teal-100/90 dark:bg-teal-500/15 text-teal-700 dark:text-cyan-300 font-mono text-[10px]">
                    {activity.project?.projectCode}
                  </span>
                  <span className="truncate">{activity.project?.projectName}</span>
                  <ChevronRight className="w-3 h-3 text-slate-400 shrink-0" />
                  <span className="truncate">{activity.milestone?.milestoneName}</span>
                </p>
              )}
              {activity && (
                <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
                  <Badge className={ACTIVITY_STATUS_STYLES[activity.status]}>{label(activity.status)}</Badge>
                  <Badge className={PRIORITY_STYLES[activity.priority]}>{activity.priority} priority</Badge>
                  {activity.myAcceptance?.isLead && (
                    <Badge className="bg-teal-100 text-teal-700 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800">
                      Lead engineer
                    </Badge>
                  )}
                </div>
              )}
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

        {activity && (
          <div
            className={`px-5 sm:px-6 py-3 border-b shrink-0 grid grid-cols-2 sm:grid-cols-4 gap-2.5 ${
              isDark ? "border-slate-800 bg-slate-900/40" : "border-slate-200 bg-slate-50/70"
            }`}
          >
            <div className={`px-3 py-2 rounded-xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"}`}>
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Schedule</p>
              <p className="text-xs font-bold text-slate-800 dark:text-slate-100 mt-0.5 truncate">
                {formatDate(activity.plannedStartDate)} Ã¢â€ â€™ {formatDate(activity.plannedEndDate)}
              </p>
            </div>
            <div className={`px-3 py-2 rounded-xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"}`}>
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Progress</p>
              <div className="flex items-center gap-2 mt-1">
                <ProgressBar value={activity.progressPercent} tone={activity.isOverdue ? "rose" : "blue"} className="flex-1" />
                <span className="text-xs font-black tabular-nums text-slate-800 dark:text-slate-100">
                  {activity.progressPercent ?? 0}%
                </span>
              </div>
            </div>
            <div className={`px-3 py-2 rounded-xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"}`}>
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Role &amp; Team</p>
              <p className="text-xs font-bold text-slate-800 dark:text-slate-100 mt-0.5 truncate">
                {activity.myAcceptance?.isLead ? "Lead Engineer" : "Site Engineer"}
                {activity.teamSize ? ` Ã‚Â· ${activity.teamSize} on team` : ""}
              </p>
            </div>
            <div className={`px-3 py-2 rounded-xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"}`}>
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">My work logs</p>
              <p className="text-xs font-bold text-slate-800 dark:text-slate-100 mt-0.5">
                {loading && !Array.isArray(activity.workLogs)
                  ? "SyncingÃ¢â‚¬Â¦"
                  : `${myLogs.length} logged${activity.pendingLogsCount ? ` Ã‚Â· ${activity.pendingLogsCount} pending` : ""}`}
              </p>
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5">
          {loading && !activity ? (
            <div className="space-y-4 animate-pulse">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className={`h-14 rounded-xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-slate-100 border-slate-200"}`} />
                ))}
              </div>
              <div className={`h-40 rounded-2xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-slate-100 border-slate-200"}`} />
            </div>
          ) : !activity ? (
            <div className="py-12 text-center text-sm font-semibold text-rose-600">
              {error || "Activity not found."}
            </div>
          ) : (
            <div className="space-y-5">
                {activity.status === "BLOCKED" && activity.blockerReason && (
                  <div className="flex items-start gap-2.5 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-semibold">
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    <span>Blocked: {activity.blockerReason}</span>
                  </div>
                )}
                {activity.returnedLogsCount > 0 && (
                  <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-amber-700 dark:text-amber-300 text-xs font-semibold">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>
                      {activity.returnedLogsCount} returned log{activity.returnedLogsCount > 1 ? "s" : ""} need
                      correction before you can resubmit.
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className={`rounded-xl border p-3.5 ${softCard}`}>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Progress</p>
                      <span className="text-sm font-black text-teal-600 dark:text-cyan-400">
                        {activity.progressPercent ?? 0}%
                      </span>
                    </div>
                    <ProgressBar
                      value={activity.progressPercent}
                      tone={activity.progressPercent >= 100 ? "emerald" : "blue"}
                      className="mt-2.5"
                    />
                  </div>
                  <div className={`rounded-xl border p-3.5 ${softCard}`}>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                      <CalendarDays className="w-3 h-3" /> Planned dates
                    </p>
                    <p className={`text-xs font-black mt-1.5 ${activity.isOverdue ? "text-rose-600" : "text-slate-800 dark:text-slate-100"}`}>
                      {formatDate(activity.plannedStartDate)} Ã¢â€ â€™ {formatDate(activity.plannedEndDate)}
                    </p>
                  </div>
                  <div className={`rounded-xl border p-3.5 ${softCard}`}>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Status</p>
                    <p className="text-sm font-black text-slate-800 dark:text-slate-100 mt-1.5">
                      {label(activity.status)}
                    </p>
                  </div>
                  <div className={`rounded-xl border p-3.5 ${softCard}`}>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                      <Layers className="w-3 h-3" /> Milestone
                    </p>
                    <p className="text-sm font-black text-slate-800 dark:text-slate-100 mt-1.5 truncate" title={activity.milestone?.milestoneName}>
                      {activity.milestone?.milestoneName || "Ã¢â‚¬â€"}
                    </p>
                  </div>
                </div>

                {/* Status-based Actions */}
                <div className={`rounded-2xl border p-3.5 flex flex-wrap items-center gap-2 ${softCard}`}>
                  {activity.status === "PENDING_ACCEPTANCE" && (
                    <>
                      {activity.myAcceptance?.acceptanceStatus !== "ACCEPTED" && (
                        <button
                          onClick={() => runAction("accept", () => siteEngineerService.acceptActivity(activity.id))}
                          disabled={actionLoading === "accept"}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-sm shadow-emerald-600/20 disabled:opacity-60"
                        >
                          <CheckCircle2 className="w-4 h-4" /> Accept
                        </button>
                      )}
                      <button
                        onClick={() => setClarifyOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800"
                      >
                        <MessageSquare className="w-4 h-4 text-teal-500" /> Request clarification
                      </button>
                    </>
                  )}

                  {activity.status === "ACCEPTED" && (
                    <>
                      {activity.canStart && (
                        <button
                          onClick={() => runAction("start", () => siteEngineerService.startActivity(activity.id))}
                          disabled={actionLoading === "start"}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold shadow-sm shadow-teal-600/20 disabled:opacity-60"
                        >
                          <ArrowRight className="w-4 h-4" /> Start work
                        </button>
                      )}
                      <button
                        onClick={() => setClarifyOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800"
                      >
                        <MessageSquare className="w-4 h-4 text-teal-500" /> Request clarification
                      </button>
                    </>
                  )}

                  {activity.status === "IN_PROGRESS" && (
                    <>
                      <Link
                        to={`/site-engineer/site-diary?activityId=${activity.id}&log=1`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold shadow-sm shadow-teal-600/20"
                      >
                        <BookOpen className="w-4 h-4" /> Open Site Diary
                      </Link>
                      <button
                        onClick={() => setClarifyOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800"
                      >
                        <MessageSquare className="w-4 h-4 text-teal-500" /> Request clarification
                      </button>
                    </>
                  )}

                  {activity.status === "COMPLETED" && (
                    <button
                      onClick={() => setShowHistory((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold"
                    >
                      <History className="w-4 h-4" /> {showHistory ? "Hide history" : "View history"}
                    </button>
                  )}

                  {!activity.dependenciesReady && activity.dependencies.length > 0 && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/30 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                      <Clock className="w-3.5 h-3.5" /> Waiting on prerequisites
                    </span>
                  )}
                </div>

                {error && (
                  <div className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
                    {error}
                  </div>
                )}

                {/* Description & Completion criteria */}
                <div className={`p-4 rounded-2xl border space-y-2.5 text-xs ${softCard}`}>
                  <div>
                    <p className="font-black uppercase tracking-wider text-[10px] text-slate-400 mb-1">Description</p>
                    <p className="text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
                      {activity.description || "No description provided."}
                    </p>
                  </div>
                  <div>
                    <p className="font-black uppercase tracking-wider text-[10px] text-slate-400 mb-1">Completion criteria</p>
                    <p className="text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
                      {activity.completionCriteria || "No completion criteria specified."}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 text-xs">
                  <div className={`p-4 rounded-2xl border ${softCard}`}>
                    <p className="font-black uppercase tracking-wider text-[10px] text-slate-400 mb-2.5 flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-teal-500" /> Dependencies
                    </p>
                    {activity.dependencies.length === 0 ? (
                      <p className="text-slate-500">No prerequisites for this activity.</p>
                    ) : (
                      <ul className="space-y-2">
                        {activity.dependencies.map((dep) => (
                          <li key={dep.id} className="flex items-center justify-between gap-2">
                            <span className="truncate text-slate-700 dark:text-slate-300 font-semibold">
                              {dep.dependsOnActivity?.title}
                            </span>
                            <Badge className={ACTIVITY_STATUS_STYLES[dep.dependsOnActivity?.status]}>
                              {label(dep.dependsOnActivity?.status)}
                            </Badge>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div className={`p-4 rounded-2xl border ${softCard}`}>
                    <p className="font-black uppercase tracking-wider text-[10px] text-slate-400 mb-2.5 flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-teal-500" /> Site team
                    </p>
                    <ul className="space-y-2">
                      {activity.assignees.map((assignee) => (
                        <li key={assignee.id} className="flex items-center justify-between gap-2">
                          <span className="truncate text-slate-700 dark:text-slate-300 font-semibold">
                            {assignee.siteEngineer?.fullName}
                            {assignee.isLead && (
                              <span className="ml-1.5 px-1.5 py-0.5 rounded bg-teal-100 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 text-[9px] font-black uppercase">
                                Lead
                              </span>
                            )}
                          </span>
                          <span
                            className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                              assignee.acceptanceStatus === "ACCEPTED"
                                ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                                : "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
                            }`}
                          >
                            {assignee.acceptanceStatus === "ACCEPTED" ? "Accepted" : "Pending"}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Clarifications Section */}
                <div className={`p-4 rounded-2xl border space-y-3 text-xs ${softCard}`}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-black uppercase tracking-wider text-[10px] text-slate-400 flex items-center gap-1.5">
                      <MessageSquare className="w-3.5 h-3.5 text-teal-500" /> Clarifications ({(activity.clarifications || []).length})
                    </p>
                    <span className="text-[10px] font-semibold text-slate-400">Open Ã¢â€ â€™ Answered Ã¢â€ â€™ Resolved</span>
                  </div>
                  {(activity.clarifications || []).length === 0 ? (
                    <p className="text-slate-500">No clarification requests submitted for this activity.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {activity.clarifications.map((item) => (
                        <div
                          key={item.id}
                          className={`rounded-xl border p-3 space-y-2 ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"}`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${CLARIFICATION_STATUS_STYLES[item.status] || ""}`}>
                                {label(item.status)}
                              </span>
                              <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[10px] font-bold">
                                {item.topic}
                              </span>
                            </div>
                            <span className="text-[10px] text-slate-400">
                              {item.createdAt ? new Date(item.createdAt).toLocaleString() : ""}
                            </span>
                          </div>
                          <p className="text-slate-800 dark:text-slate-100 whitespace-pre-wrap">{item.question}</p>
                          {item.attachmentUrl && (
                            <a href={item.attachmentUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-600 dark:text-cyan-400 hover:underline">
                              <Paperclip className="w-3 h-3" /> {item.attachmentUrl}
                            </a>
                          )}
                          {item.response && (
                            <div className={`rounded-lg border p-2.5 ${isDark ? "bg-slate-900/60 border-slate-800" : "bg-teal-50/70 border-teal-200/70"}`}>
                              <p className="text-[10px] font-black uppercase text-teal-600 dark:text-cyan-400">
                                PM Reply {item.respondedByName ? `Ã‚Â· ${item.respondedByName}` : ""}
                              </p>
                              <p className="mt-1 text-slate-700 dark:text-slate-200 whitespace-pre-wrap">{item.response}</p>
                            </div>
                          )}
                          <div className="flex flex-wrap items-center gap-2">
                            {item.status === "ANSWERED" && (
                              <button
                                type="button"
                                onClick={() => runAction(`resolve-${item.id}`, () => siteEngineerService.resolveActivityClarification(activity.id, item.id))}
                                disabled={actionLoading === `resolve-${item.id}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold disabled:opacity-60"
                              >
                                <Check className="w-3 h-3" /> Mark as resolved
                              </button>
                            )}
                            {["ANSWERED", "RESOLVED"].includes(item.status) && (
                              <button
                                type="button"
                                onClick={() => setReopenTarget(item)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                <RotateCcw className="w-3 h-3" /> Reopen
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Activity History (shown on Completed -> View history) */}
                {showHistory && (
                  <div className={`p-4 rounded-2xl border space-y-2.5 text-xs ${softCard}`}>
                    <p className="font-black uppercase tracking-wider text-[10px] text-slate-400 flex items-center gap-1.5">
                      <History className="w-3.5 h-3.5 text-teal-500" /> Activity History
                    </p>
                    {!(activity.events || []).length ? (
                      <p className="text-slate-500">No activity history recorded yet.</p>
                    ) : (
                      <ul className="space-y-2">
                        {activity.events.map((ev) => (
                          <li key={ev.id} className="flex items-start justify-between gap-2 border-b border-slate-200/60 dark:border-slate-800 pb-1.5 last:border-0">
                            <div>
                              <p className="font-semibold text-slate-700 dark:text-slate-200">{ev.message}</p>
                              <p className="text-[10px] text-slate-400">
                                {ev.actor?.fullName ? `${ev.actor.fullName} Ã‚Â· ` : ""}{label(ev.eventType)}
                              </p>
                            </div>
                            <span className="text-[10px] text-slate-400 whitespace-nowrap">{formatDate(ev.createdAt)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
            </div>
          )}
        </div>
      </div>

      {activity && clarifyOpen && (
        <RequestClarificationModal
          activity={activity}
          engineerName={currentUserName}
          isDark={isDark}
          onClose={() => setClarifyOpen(false)}
          onSubmitted={(updated) => {
            if (updated) setActivity(updated);
            onChanged?.();
          }}
        />
      )}

      {activity && reopenTarget && (
        <PromptModal
          title="Reopen clarification"
          placeholder="Optional follow-up question or note..."
          submitLabel="Reopen"
          onClose={() => setReopenTarget(null)}
          onSubmit={async (note) => {
            const result = await siteEngineerService.reopenActivityClarification(activity.id, reopenTarget.id, note);
            if (result.success) {
              await load(true);
              onChanged?.();
            }
            return result;
          }}
          isDark={isDark}
        />
      )}
    </div>
  );
}

export default function MyActivitiesPage() {
  const { isDark } = useTheme();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("ALL");
  const [search, setSearch] = useState("");
  const [projectFilter, setProjectFilter] = useState(searchParams.get("projectId") || "ALL");
  const [toast, setToast] = useState("");

  const today = siteToday();
  const selectedId = searchParams.get("activityId");

  const load = useCallback(async ({ force = false } = {}) => {
    setLoading(true);
    const result = await siteEngineerService.getScheduleActivities({ view: "list" }, { force });
    if (result.success) {
      setActivities(result.data);
      setError("");
    } else {
      setError(result.error);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(""), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const projects = useMemo(() => {
    const map = new Map();
    for (const activity of activities) {
      map.set(activity.project.id, activity.project);
    }
    return [...map.values()];
  }, [activities]);

  const counts = useMemo(() => {
    const result = {};
    for (const tabDef of TABS) {
      result[tabDef.key] = activities.filter((activity) => matchesTab(activity, tabDef.key, today)).length;
    }
    return result;
  }, [activities, today]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return activities.filter((activity) => {
      if (!matchesTab(activity, tab, today)) return false;
      if (projectFilter !== "ALL" && activity.projectId !== projectFilter) return false;
      if (!query) return true;
      return (
        activity.title.toLowerCase().includes(query) ||
        activity.project.projectName.toLowerCase().includes(query) ||
        (activity.milestone?.milestoneName || "").toLowerCase().includes(query)
      );
    });
  }, [activities, tab, today, projectFilter, search]);

  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalPages,
    paginatedItems: pagedActivities,
  } = usePagination(filtered, {
    initialPageSize: 5,
    resetKey: `${tab}|${projectFilter}|${search.trim()}`,
  });

  const activeCount = activities.filter((activity) => activity.status === "IN_PROGRESS").length;
  const awaitingCount = counts.TO_ACCEPT || 0;
  const pendingCount = activities.filter(
    (activity) => (activity.pendingLogsCount || 0) > 0 || (activity.returnedLogsCount || 0) > 0
  ).length;

  const closeDrawer = () => {
    const next = new URLSearchParams(searchParams);
    next.delete("activityId");
    next.delete("log");
    setSearchParams(next, { replace: true });
  };

  const openDrawer = (activityId) => {
    const next = new URLSearchParams(searchParams);
    next.set("activityId", activityId);
    next.delete("log");
    setSearchParams(next);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {toast && (
        <div className="fixed bottom-6 right-6 z-[70] animate-in fade-in slide-in-from-bottom-3 duration-200">
          <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-slate-900 text-white shadow-2xl border border-slate-700 text-sm font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>{toast}</span>
          </div>
        </div>
      )}

      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            My Activities
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 max-w-2xl">
            Accept assignments, start work when prerequisites are complete, log daily progress, and submit
            completion for Project Manager verification.
          </p>
        </div>
        <button
          onClick={() => load({ force: true })}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold ${
            isDark
              ? "border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
        </button>
      </div>

      <KpiGrid>
        <KpiCard
          icon={ClipboardList}
          label="Assigned"
          value={activities.length}
          hint="Assigned to you"
          tone="blue"
        />
        <KpiCard
          icon={ArrowRight}
          label="Active"
          value={activeCount}
          hint="Currently in progress"
          tone="emerald"
        />
        <KpiCard
          icon={Clock}
          label="To Accept"
          value={awaitingCount}
          hint="Awaiting your confirmation"
          tone="amber"
        />
        <KpiCard
          icon={AlertTriangle}
          label="Needs Attention"
          value={pendingCount}
          hint="Pending review or returned"
          tone="rose"
        />
      </KpiGrid>

      <div className={`p-4 rounded-2xl border space-y-3 ${panelClass(isDark)}`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {TABS.map((tabDef) => (
              <button
                key={tabDef.key}
                onClick={() => setTab(tabDef.key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                  tab === tabDef.key
                    ? "bg-gradient-to-r from-teal-600 to-teal-600 text-white shadow-sm shadow-teal-600/30"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                {tabDef.label}
                <span className={`ml-1.5 text-[10px] ${tab === tabDef.key ? "text-white/80" : "text-slate-400"}`}>
                  {counts[tabDef.key] ?? 0}
                </span>
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search activity, project..."
                className={`w-56 pl-8 pr-3 py-1.5 text-xs rounded-xl border focus:outline-none focus:ring-1 focus:ring-teal-500 ${
                  isDark
                    ? "bg-slate-800 border-slate-700 text-slate-100"
                    : "bg-slate-50 border-slate-200 text-slate-800"
                }`}
              />
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            </div>
            <select
              value={projectFilter}
              onChange={(event) => setProjectFilter(event.target.value)}
              className={`px-3 py-1.5 text-xs rounded-xl border focus:outline-none focus:ring-1 focus:ring-teal-500 ${
                isDark
                  ? "bg-slate-800 border-slate-700 text-slate-100"
                  : "bg-slate-50 border-slate-200 text-slate-800"
              }`}
            >
              <option value="ALL">All projects</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.projectCode}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16 text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading activities...
          </div>
        ) : error ? (
          <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-sm text-rose-700 dark:text-rose-300">
            {error}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="Nothing here right now"
            description="Activities assigned to you will appear in this tab. Try another tab or refresh."
            isDark={isDark}
          />
        ) : (
          <div className="overflow-x-auto -mx-1">
            <table className="w-full text-left text-xs min-w-[900px]">
              <thead>
                <tr className="text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <th className="py-2.5 px-2 font-bold">Activity</th>
                  <th className="py-2.5 px-2 font-bold">Milestone</th>
                  <th className="py-2.5 px-2 font-bold">Plan</th>
                  <th className="py-2.5 px-2 font-bold">Priority</th>
                  <th className="py-2.5 px-2 font-bold">Status</th>
                  <th className="py-2.5 px-2 font-bold w-40">Progress</th>
                  <th className="py-2.5 px-2 font-bold">Logs</th>
                  <th className="py-2.5 px-2 font-bold text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {pagedActivities.map((activity) => (
                  <tr
                    key={activity.id}
                    className="border-b border-slate-100 dark:border-slate-800/70 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 cursor-pointer"
                    onClick={() => openDrawer(activity.id)}
                  >
                    <td className="py-3 px-2">
                      <p className="font-bold text-slate-800 dark:text-slate-100 line-clamp-1">{activity.title}</p>
                      <p className="text-[10px] text-slate-500 mt-0.5">
                        {activity.project.projectCode} Ã‚Â· {activity.project.projectName}
                      </p>
                    </td>
                    <td className="py-3 px-2 text-slate-600 dark:text-slate-300">
                      <span className="line-clamp-1">{activity.milestone?.milestoneName || "Ã¢â‚¬â€"}</span>
                    </td>
                    <td className="py-3 px-2 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      <span className={activity.isOverdue ? "text-rose-600 font-semibold" : ""}>
                        {formatDate(activity.plannedEndDate)}
                      </span>
                    </td>
                    <td className="py-3 px-2">
                      <Badge className={PRIORITY_STYLES[activity.priority]}>{activity.priority}</Badge>
                    </td>
                    <td className="py-3 px-2">
                      <Badge className={ACTIVITY_STATUS_STYLES[activity.status]}>{label(activity.status)}</Badge>
                    </td>
                    <td className="py-3 px-2">
                      <ProgressBar
                        value={activity.progressPercent}
                        tone={activity.status === "BLOCKED" ? "rose" : activity.progressPercent >= 100 ? "emerald" : "blue"}
                      />
                    </td>
                    <td className="py-3 px-2">
                      <div className="flex items-center gap-1.5">
                        {activity.pendingLogsCount > 0 && (
                          <Badge className={LOG_STATUS_STYLES.PENDING_REVIEW}>{activity.pendingLogsCount} pending</Badge>
                        )}
                        {activity.returnedLogsCount > 0 && (
                          <Badge className={LOG_STATUS_STYLES.RETURNED}>{activity.returnedLogsCount} returned</Badge>
                        )}
                        {activity.hasLogToday && activity.canLog && (
                          <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800">
                            Logged today
                          </Badge>
                        )}
                        {activity.pendingLogsCount === 0 &&
                          activity.returnedLogsCount === 0 &&
                          !(activity.hasLogToday && activity.canLog) && (
                            <span className="text-slate-400">Ã¢â‚¬â€</span>
                          )}
                      </div>
                    </td>
                    <td className="py-3 px-2 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={(event) => {
                            event.stopPropagation();
                            openDrawer(activity.id);
                          }}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700"
                          title="View activity"
                          aria-label="View activity"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {activity.canLog && (
                          <Link
                            to={`/site-engineer/site-diary?activityId=${activity.id}&log=1`}
                            onClick={(event) => event.stopPropagation()}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-[11px] font-bold whitespace-nowrap"
                          >
                            <Plus className="w-3 h-3" /> Log
                          </Link>
                        )}
                        <Link
                          to={`/site-engineer/material-tracking?activityId=${activity.id}`}
                          onClick={(event) => event.stopPropagation()}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-[11px] font-bold whitespace-nowrap"
                        >
                          <Package className="w-3 h-3" /> Request
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && !error && filtered.length > 0 && (
          <div className="border-t border-slate-200/70 dark:border-slate-800">
            <Pagination
              page={page}
              totalPages={totalPages}
              totalItems={filtered.length}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
              itemLabel="activities"
              isDark={isDark}
            />
          </div>
        )}
      </div>

      {selectedId && (
        <ActivityDrawer
          activityId={selectedId}
          initialActivity={activities.find((item) => item.id === selectedId) || null}
          onClose={closeDrawer}
          onChanged={(updatedActivity) => {
            if (updatedActivity?.id) {
              setActivities((prev) => prev.map((item) => (item.id === updatedActivity.id ? { ...item, ...updatedActivity } : item)));
            } else {
              load({ force: true });
            }
            setToast("Activity updated.");
          }}
          isDark={isDark}
          currentUserId={user?.id}
          currentUserName={user?.fullName}
        />
      )}
    </div>
  );
}
