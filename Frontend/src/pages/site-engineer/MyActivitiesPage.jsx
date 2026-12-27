import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock,
  Eye,
  FileText,
  History,
  Layers,
  Loader2,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { siteEngineerService } from "../../services/siteEngineerService.js";
import ActivityMaterialsPanel from "../../components/site-engineer/materials/ActivityMaterialsPanel.jsx";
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
  { key: "TODAY", label: "Today" },
  { key: "TO_ACCEPT", label: "To accept" },
  { key: "ACTIVE", label: "Active" },
  { key: "PENDING_REVIEW", label: "Pending review" },
  { key: "COMPLETED", label: "Completed" },
  { key: "ALL", label: "All" },
];

const REPORT_PERIODS = ["DAILY", "WEEKLY", "MONTHLY"];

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
  `w-full px-3 py-2 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 ${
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

function StatChip({ icon: Icon, labelText, value, tone }) {
  const tones = {
    blue: "text-blue-600 bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300",
    emerald: "text-emerald-600 bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300",
    amber: "text-amber-600 bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300",
    rose: "text-rose-600 bg-rose-100 dark:bg-rose-950/60 dark:text-rose-300",
  };
  return (
    <div className="flex items-center gap-2.5">
      <div className={`h-9 w-9 rounded-xl flex items-center justify-center ${tones[tone]}`}>
        <Icon className="w-4 h-4" />
      </div>
      <div>
        <p className="text-lg font-black leading-none text-slate-900 dark:text-white">{value}</p>
        <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mt-0.5">
          {labelText}
        </p>
      </div>
    </div>
  );
}

function recomputeActivityCounts(activity) {
  const logs = Array.isArray(activity?.workLogs) ? activity.workLogs : [];
  const approved = logs.filter((log) => log.status === "APPROVED");
  const progress = activity?.isMeasurable
    ? activity.plannedQuantity > 0
      ? Math.min(100, Math.round((approved.reduce((sum, log) => sum + Number(log.quantityCompleted || 0), 0) / Number(activity.plannedQuantity)) * 100))
      : 0
    : Math.min(100, Math.round(approved.reduce((sum, log) => sum + Number(log.reportedPercent || 0), 0)));
  const today = siteToday();
  return {
    ...activity,
    progressPercent: progress,
    pendingLogsCount: logs.filter((log) => log.status === "PENDING_REVIEW").length,
    returnedLogsCount: logs.filter((log) => log.status === "RETURNED").length,
    hasLogToday: logs.some((log) => String(log.workDate || "").slice(0, 10) === today),
  };
}

function WorkLogModal({ activity, log, onClose, onSaved, isDark }) {
  const editing = Boolean(log);
  const [form, setForm] = useState({
    workDate: log?.workDate || siteToday(),
    description: log?.description || "",
    quantityCompleted: log?.quantityCompleted ?? "",
    reportedPercent: log?.reportedPercent ?? "",
    workersCount: log?.workersCount ?? 0,
    equipmentUsed: log?.equipmentUsed || "",
    problemsDelays: log?.problemsDelays || "",
    photoUrlsText: (log?.photoUrls || []).join(", "),
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const update = (field) => (event) => setForm((prev) => ({ ...prev, [field]: event.target.value }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    if (!form.description.trim()) return setError("Describe the work completed.");
    if (activity.isMeasurable && !(Number(form.quantityCompleted) > 0)) {
      return setError("Enter the quantity completed.");
    }
    if (!activity.isMeasurable && !(Number(form.reportedPercent) > 0)) {
      return setError("Enter the progress percentage for this log.");
    }
    const payload = {
      workDate: form.workDate,
      description: form.description.trim(),
      workersCount: Number(form.workersCount) || 0,
      equipmentUsed: form.equipmentUsed.trim(),
      problemsDelays: form.problemsDelays.trim(),
      photoUrls: form.photoUrlsText
        .split(",")
        .map((url) => url.trim())
        .filter(Boolean),
      ...(activity.isMeasurable
        ? { quantityCompleted: Number(form.quantityCompleted) }
        : { reportedPercent: Number(form.reportedPercent) }),
    };
    setSaving(true);
    const result = editing
      ? await siteEngineerService.updateWorkLog(log.id, payload)
      : await siteEngineerService.createWorkLog(activity.id, payload);
    setSaving(false);
    if (result.success) {
      onSaved(result.data, result.message);
    } else {
      setError(result.error || "Unable to save the work log.");
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={onClose} />
      <form
        onSubmit={handleSubmit}
        className={`relative w-full max-w-xl rounded-2xl border shadow-2xl overflow-hidden ${
          isDark ? "bg-[#0d1c33] border-slate-700" : "bg-white border-slate-200"
        }`}
      >
        <div className="flex items-start justify-between px-5 py-4 border-b border-slate-200/70 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {editing ? "Edit daily work log" : "Daily work log"}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{activity.title}</p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Work date</label>
              <input
                type="date"
                value={form.workDate}
                max={siteToday()}
                onChange={update("workDate")}
                className={inputClass(isDark)}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Workers on task</label>
              <input
                type="number"
                min="0"
                value={form.workersCount}
                onChange={update("workersCount")}
                className={inputClass(isDark)}
              />
            </div>
          </div>

          {activity.isMeasurable ? (
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Quantity completed ({activity.quantityUnit || "unit"})
              </label>
              <input
                type="number"
                step="0.001"
                min="0"
                value={form.quantityCompleted}
                onChange={update("quantityCompleted")}
                className={inputClass(isDark)}
                placeholder={`Planned ${activity.plannedQuantity ?? "—"} ${activity.quantityUnit || ""}`}
              />
            </div>
          ) : (
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Progress reported (%)
              </label>
              <input
                type="number"
                min="1"
                max="100"
                value={form.reportedPercent}
                onChange={update("reportedPercent")}
                className={inputClass(isDark)}
                placeholder="e.g. 25"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Work description</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={update("description")}
              className={inputClass(isDark)}
              placeholder="What was completed today, by which team/location?"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Equipment used</label>
              <input value={form.equipmentUsed} onChange={update("equipmentUsed")} className={inputClass(isDark)} />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Problems / delays</label>
              <input value={form.problemsDelays} onChange={update("problemsDelays")} className={inputClass(isDark)} />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Photo links (optional, comma separated)
            </label>
            <input
              value={form.photoUrlsText}
              onChange={update("photoUrlsText")}
              className={inputClass(isDark)}
              placeholder="https://..."
            />
          </div>

          {error && (
            <div className="flex items-start gap-2 text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-xl p-3">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-4 border-t border-slate-200/70 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold disabled:opacity-60"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {editing ? "Resubmit log" : "Submit for review"}
          </button>
        </div>
      </form>
    </div>
  );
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
          <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold disabled:opacity-60">
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {submitLabel}
          </button>
        </div>
      </form>
    </div>
  );
}

function ActivityDrawer({ activityId, initialActivity = null, onClose, onChanged, isDark, currentUserId, initialLog }) {
  const [activity, setActivity] = useState(initialActivity);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("LOGS");
  const [logModal, setLogModal] = useState(initialLog ? "CREATE" : null);
  const [editLog, setEditLog] = useState(null);
  const [prompt, setPrompt] = useState(null);
  const [reports, setReports] = useState(null);
  const [reportPeriod, setReportPeriod] = useState("WEEKLY");
  const [reportLoading, setReportLoading] = useState(false);
  const [noteText, setNoteText] = useState("");
  const [noteSaving, setNoteSaving] = useState(false);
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

  useEffect(() => {
    if (tab !== "REPORTS" || !activity) return;
    let active = true;
    setReportLoading(true);
    siteEngineerService
      .getWorkReports({ periodType: reportPeriod, projectId: activity.projectId })
      .then((result) => {
        if (!active) return;
        if (result.success) {
          setReports(result.data);
          const noteGroup = (result.data.reports || []).find(
            (group) => group.project.id === activity.projectId
          );
          setNoteText(noteGroup?.notes?.[0]?.notes || "");
        } else {
          setReports(null);
        }
      })
      .finally(() => active && setReportLoading(false));
    return () => {
      active = false;
    };
  }, [tab, reportPeriod, activity]);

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

  const handleDeleteLog = async (log) => {
    if (!window.confirm("Delete this work log? This cannot be undone.")) return;
    const result = await siteEngineerService.deleteWorkLog(log.id);
    if (result.success) {
      const next = recomputeActivityCounts({
        ...activity,
        workLogs: (activity.workLogs || []).filter((entry) => entry.id !== log.id),
      });
      setActivity(next);
      onChanged?.(next);
    } else {
      setError(result.error);
    }
  };

  const saveNote = async () => {
    if (!noteText.trim()) return;
    setNoteSaving(true);
    const reference =
      (reports?.reports || []).find((group) => group.project.id === activity.projectId)?.periodStart ||
      siteToday();
    const result = await siteEngineerService.savePeriodNote({
      projectId: activity.projectId,
      periodType: reportPeriod,
      periodStart: reference,
      notes: noteText.trim(),
    });
    setNoteSaving(false);
    if (result.success) {
      const refreshed = await siteEngineerService.getWorkReports({
        periodType: reportPeriod,
        projectId: activity.projectId,
      });
      if (refreshed.success) setReports(refreshed.data);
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
              ? "border-slate-800 bg-gradient-to-r from-blue-950/80 via-[#0d1c33] to-[#0b172d]"
              : "border-slate-200 bg-gradient-to-r from-blue-50/90 via-white to-white"
          }`}
        >
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-blue-600 via-cyan-500 to-indigo-500" />
          <div className="px-5 sm:px-6 py-4 flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.15em] text-blue-600 dark:text-cyan-400 mb-1.5">
                <ClipboardList className="w-3.5 h-3.5" /> Activity details
              </div>
              <h2 className="text-lg sm:text-xl font-black tracking-tight text-slate-900 dark:text-white leading-snug">
                {activity?.title || "Loading activity..."}
              </h2>
              {activity && (
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-1">
                  <span className="px-1.5 py-0.5 rounded-md bg-blue-100/90 dark:bg-blue-500/15 text-blue-700 dark:text-cyan-300 font-mono text-[10px]">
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
                    <Badge className="bg-indigo-100 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800">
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
                {formatDate(activity.plannedStartDate)} → {formatDate(activity.plannedEndDate)}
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
                {activity.teamSize ? ` · ${activity.teamSize} on team` : ""}
              </p>
            </div>
            <div className={`px-3 py-2 rounded-xl border ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"}`}>
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">My work logs</p>
              <p className="text-xs font-bold text-slate-800 dark:text-slate-100 mt-0.5">
                {loading && !Array.isArray(activity.workLogs)
                  ? "Syncing…"
                  : `${myLogs.length} logged${activity.pendingLogsCount ? ` · ${activity.pendingLogsCount} pending` : ""}`}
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
                      <span className="text-sm font-black text-blue-600 dark:text-cyan-400">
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
                      <CalendarDays className="w-3 h-3" /> Planned end
                    </p>
                    <p className={`text-sm font-black mt-1.5 ${activity.isOverdue ? "text-rose-600" : "text-slate-800 dark:text-slate-100"}`}>
                      {formatDate(activity.plannedEndDate)}
                    </p>
                  </div>
                  <div className={`rounded-xl border p-3.5 ${softCard}`}>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Planned qty</p>
                    <p className="text-sm font-black text-slate-800 dark:text-slate-100 mt-1.5">
                      {activity.isMeasurable
                        ? `${activity.plannedQuantity ?? "—"} ${activity.quantityUnit || ""}`
                        : "Non-measurable"}
                    </p>
                  </div>
                  <div className={`rounded-xl border p-3.5 ${softCard}`}>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                      <Layers className="w-3 h-3" /> Milestone
                    </p>
                    <p className="text-sm font-black text-slate-800 dark:text-slate-100 mt-1.5 truncate" title={activity.milestone?.milestoneName}>
                      {activity.milestone?.milestoneName || "—"}
                    </p>
                  </div>
                </div>

                <div className={`rounded-2xl border p-3.5 flex flex-wrap items-center gap-2 ${softCard}`}>
                  {activity.myAcceptance?.acceptanceStatus !== "ACCEPTED" && (
                    <button
                      onClick={() => runAction("accept", () => siteEngineerService.acceptActivity(activity.id))}
                      disabled={actionLoading === "accept"}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-sm shadow-emerald-600/20 disabled:opacity-60"
                    >
                      <CheckCircle2 className="w-4 h-4" /> Accept assignment
                    </button>
                  )}
                  {activity.canStart && (
                    <button
                      onClick={() => runAction("start", () => siteEngineerService.startActivity(activity.id))}
                      disabled={actionLoading === "start"}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-sm shadow-blue-600/20 disabled:opacity-60"
                    >
                      <ArrowRight className="w-4 h-4" /> Start activity
                    </button>
                  )}
                  {activity.canLog && (
                    <button
                      onClick={() => {
                        setEditLog(null);
                        setLogModal("CREATE");
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-sm shadow-indigo-600/20"
                    >
                      <Plus className="w-4 h-4" /> {activity.hasLogToday ? "Add another log" : "Log today's work"}
                    </button>
                  )}
                  {activity.status === "IN_PROGRESS" && activity.myAcceptance?.isLead && (
                    <button
                      onClick={() =>
                        runAction("submit", () => siteEngineerService.submitActivityForReview(activity.id))
                      }
                      disabled={!activity.canSubmit || actionLoading === "submit"}
                      title={!activity.canSubmit ? "All logs must be approved and verified progress must be 100%." : ""}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold disabled:opacity-40"
                    >
                      Submit completion
                    </button>
                  )}
                  {["PENDING_ACCEPTANCE", "DRAFT"].includes(activity.status) && (
                    <button
                      onClick={() => setPrompt("CLARIFY")}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition-colors"
                    >
                      Request clarification
                    </button>
                  )}
                  {["ACCEPTED", "IN_PROGRESS"].includes(activity.status) && (
                    <button
                      onClick={() => setPrompt("BLOCK")}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-900 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                    >
                      Report blocker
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

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 text-xs">
                  <div className={`p-4 rounded-2xl border ${softCard}`}>
                    <p className="font-black uppercase tracking-wider text-[10px] text-slate-400 mb-2.5 flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-blue-500" /> Dependencies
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
                      <Users className="w-3.5 h-3.5 text-indigo-500" /> Site team
                    </p>
                    <ul className="space-y-2">
                      {activity.assignees.map((assignee) => (
                        <li key={assignee.id} className="flex items-center justify-between gap-2">
                          <span className="truncate text-slate-700 dark:text-slate-300 font-semibold">
                            {assignee.siteEngineer?.fullName}
                            {assignee.isLead && (
                              <span className="ml-1.5 px-1.5 py-0.5 rounded bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[9px] font-black uppercase">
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

                {(activity.requiredMaterials || activity.requiredEquipment || activity.requiredWorkforce || activity.completionCriteria) && (
                  <div className={`p-4 rounded-2xl border space-y-2 text-xs ${softCard}`}>
                    <p className="font-black uppercase tracking-wider text-[10px] text-slate-400 flex items-center gap-1.5">
                      <Wrench className="w-3.5 h-3.5 text-cyan-500" /> Work requirements
                    </p>
                    <div className="grid sm:grid-cols-2 gap-x-5 gap-y-2">
                      {activity.requiredMaterials && <p><span className="font-bold text-slate-500">Materials:</span> <span className="text-slate-700 dark:text-slate-200">{activity.requiredMaterials}</span></p>}
                      {activity.requiredEquipment && <p><span className="font-bold text-slate-500">Equipment:</span> <span className="text-slate-700 dark:text-slate-200">{activity.requiredEquipment}</span></p>}
                      {activity.requiredWorkforce && <p><span className="font-bold text-slate-500">Workforce:</span> <span className="text-slate-700 dark:text-slate-200">{activity.requiredWorkforce}</span></p>}
                      {activity.completionCriteria && <p><span className="font-bold text-slate-500">Completion:</span> <span className="text-slate-700 dark:text-slate-200">{activity.completionCriteria}</span></p>}
                    </div>
                  </div>
                )}

                <div className="flex gap-1.5 overflow-x-auto p-1 rounded-xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden bg-slate-100/80 dark:bg-slate-900/70">
                  {[
                    { key: "LOGS", label: `Daily logs (${myLogs.length})`, icon: ClipboardList },
                    { key: "MATERIALS", label: "Resources", icon: Package },
                    { key: "REPORTS", label: "Reports", icon: FileText },
                    { key: "HISTORY", label: "History", icon: History },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.key}
                        onClick={() => setTab(item.key)}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                          tab === item.key
                            ? "bg-white dark:bg-slate-800 text-blue-700 dark:text-cyan-300 shadow-sm"
                            : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" /> {item.label}
                      </button>
                    );
                  })}
                </div>

                {tab === "LOGS" && (
                  <div className="space-y-2.5">
                    {myLogs.length === 0 ? (
                      <p className="text-xs text-slate-500 py-4 text-center">
                        No work logged yet. Use "Log today's work" once the activity is accepted.
                      </p>
                    ) : (
                      myLogs.map((log) => (
                        <div
                          key={log.id}
                          className={`p-3 rounded-xl border ${isDark ? "border-slate-800 bg-slate-900/40" : "border-slate-200 bg-white"}`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5 mb-1">
                                <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                                  {formatDate(log.workDate)}
                                </span>
                                <Badge className={LOG_STATUS_STYLES[log.status]}>{label(log.status)}</Badge>
                              </div>
                              <p className="text-xs text-slate-600 dark:text-slate-300">{log.description}</p>
                              <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1.5 text-[11px] text-slate-500">
                                <span>
                                  {log.quantityCompleted != null
                                    ? `${log.quantityCompleted} ${log.quantityUnit || ""}`
                                    : log.reportedPercent != null
                                    ? `${log.reportedPercent}% reported`
                                    : "—"}
                                </span>
                                <span>{log.workersCount} workers</span>
                                {log.equipmentUsed && <span>{log.equipmentUsed}</span>}
                              </div>
                              {log.problemsDelays && (
                                <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">
                                  Delay: {log.problemsDelays}
                                </p>
                              )}
                              {log.reviewNotes && (
                                <p className="text-[11px] text-amber-700 dark:text-amber-400 mt-1">
                                  PM note: {log.reviewNotes}
                                </p>
                              )}
                            </div>
                            {["PENDING_REVIEW", "RETURNED"].includes(log.status) && (
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  onClick={() => {
                                    setEditLog(log);
                                    setLogModal("EDIT");
                                  }}
                                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                                  title="Edit log"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleDeleteLog(log)}
                                  className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-500"
                                  title="Delete log"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {tab === "MATERIALS" && (
                  <ActivityMaterialsPanel
                    activityId={activity.id}
                    isDark={isDark}
                    onChange={() => onChanged?.()}
                  />
                )}

                {tab === "REPORTS" && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-1.5">
                      {REPORT_PERIODS.map((period) => (
                        <button
                          key={period}
                          onClick={() => setReportPeriod(period)}
                          className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                            reportPeriod === period
                              ? "bg-blue-600 text-white"
                              : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                          }`}
                        >
                          {label(period)}
                        </button>
                      ))}
                    </div>
                    {reportLoading ? (
                      <div className="flex items-center gap-2 text-xs text-slate-500 py-4">
                        <Loader2 className="w-4 h-4 animate-spin" /> Generating report...
                      </div>
                    ) : (
                      <>
                        {reportPeriod !== "DAILY" && (
                          <div className={`p-3 rounded-xl border ${isDark ? "border-slate-800 bg-slate-900/40" : "border-slate-200 bg-slate-50"}`}>
                            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                              Engineer notes for this {label(reportPeriod).toLowerCase()}
                            </label>
                            <textarea
                              rows={3}
                              value={noteText}
                              onChange={(event) => setNoteText(event.target.value)}
                              className={inputClass(isDark)}
                              placeholder="Summarize progress, issues and look-ahead."
                            />
                            <div className="flex justify-end mt-2">
                              <button
                                onClick={saveNote}
                                disabled={noteSaving || !noteText.trim()}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[11px] font-bold disabled:opacity-50"
                              >
                                {noteSaving && <Loader2 className="w-3 h-3 animate-spin" />} Save notes
                              </button>
                            </div>
                          </div>
                        )}
                        {(reports?.reports || []).length === 0 ? (
                          <p className="text-xs text-slate-500 py-4 text-center">
                            No approved logs in this period. Reports are generated from approved work logs.
                          </p>
                        ) : (
                          (reports?.reports || []).map((group) => (
                            <div
                              key={group.key}
                              className={`p-3 rounded-xl border ${isDark ? "border-slate-800 bg-slate-900/40" : "border-slate-200 bg-white"}`}
                            >
                              <div className="flex items-center justify-between gap-2 mb-2">
                                <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                                  {group.project.projectCode} · {group.periodStart === group.periodEnd ? formatDate(group.periodStart) : `${formatDate(group.periodStart)} – ${formatDate(group.periodEnd)}`}
                                </p>
                                <span className="text-[10px] font-bold text-slate-500">
                                  {group.activityCount} activities · {group.workersTotal} workers
                                </span>
                              </div>
                              {group.quantityByUnit.length > 0 && (
                                <p className="text-[11px] text-slate-600 dark:text-slate-300 mb-2">
                                  {group.quantityByUnit.map((item) => `${item.total} ${item.unit}`).join(" · ")}
                                </p>
                              )}
                              <div className="space-y-1.5">
                                {group.entries.map((entry) => (
                                  <div key={entry.id} className="flex items-start justify-between gap-2 text-[11px]">
                                    <span className="text-slate-500 shrink-0">{formatDate(entry.workDate)}</span>
                                    <span className="flex-1 text-slate-600 dark:text-slate-300">
                                      {entry.activity.title} — {entry.description}
                                    </span>
                                  </div>
                                ))}
                              </div>
                              {group.notes?.length > 0 && (
                                <p className="mt-2 text-[11px] text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/60 rounded-lg p-2">
                                  {group.notes[0].notes}
                                </p>
                              )}
                            </div>
                          ))
                        )}
                      </>
                    )}
                  </div>
                )}

                {tab === "HISTORY" && (
                  <div className="space-y-2">
                    {(activity.events || []).length === 0 ? (
                      <p className="text-xs text-slate-500 py-4 text-center">No history yet.</p>
                    ) : (
                      activity.events.map((event) => (
                        <div key={event.id} className="flex items-start gap-2.5 text-xs">
                          <div className="mt-1 h-1.5 w-1.5 rounded-full bg-blue-500 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-slate-700 dark:text-slate-200">{event.message}</p>
                            <p className="text-[10px] text-slate-400 mt-0.5">
                              {formatDate(event.createdAt)}
                              {event.actor?.fullName ? ` · ${event.actor.fullName}` : ""}
                            </p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
            </div>
          )}
        </div>
      </div>

      {activity && logModal && (
        <WorkLogModal
          activity={activity}
          log={logModal === "EDIT" ? editLog : null}
          onClose={() => {
            setLogModal(null);
            setEditLog(null);
          }}
          onSaved={async (data, message) => {
            setLogModal(null);
            setEditLog(null);
            const log = data?.activity ? null : data?.log || (data?.id ? data : null);
            const next = data?.activity
              ? data.activity
              : log
                ? recomputeActivityCounts({
                    ...activity,
                    workLogs: (activity.workLogs || []).some((entry) => entry.id === log.id)
                      ? activity.workLogs.map((entry) => (entry.id === log.id ? log : entry))
                      : [...(activity.workLogs || []), log],
                  })
                : activity;
            setActivity(next);
            onChanged?.(next);
          }}
          isDark={isDark}
        />
      )}

      {activity && prompt === "CLARIFY" && (
        <PromptModal
          title="Request clarification"
          placeholder="What do you need clarified before accepting this activity?"
          submitLabel="Send request"
          onClose={() => setPrompt(null)}
          onSubmit={async (message) => {
            const result = await siteEngineerService.requestActivityClarification(activity.id, message);
            if (result.success) {
              await load();
              onChanged?.();
            }
            return result;
          }}
          isDark={isDark}
        />
      )}

      {activity && prompt === "BLOCK" && (
        <PromptModal
          title="Report a blocker"
          placeholder="Describe what is stopping work (materials, access, design, weather...)."
          submitLabel="Report blocker"
          onClose={() => setPrompt(null)}
          onSubmit={async (reason) => {
            const result = await siteEngineerService.reportActivityBlocker(activity.id, reason);
            if (result.success) {
              await load();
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
  const [tab, setTab] = useState("TODAY");
  const [search, setSearch] = useState("");
  const [projectFilter, setProjectFilter] = useState(searchParams.get("projectId") || "ALL");
  const [toast, setToast] = useState("");

  const today = siteToday();
  const selectedId = searchParams.get("activityId");
  const openLog = searchParams.get("log") === "1";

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

      <div className={`p-4 rounded-2xl border grid grid-cols-2 lg:grid-cols-4 gap-4 ${panelClass(isDark)}`}>
        <StatChip icon={ClipboardList} labelText="Assigned" value={activities.length} tone="blue" />
        <StatChip icon={ArrowRight} labelText="Active" value={activeCount} tone="emerald" />
        <StatChip icon={Clock} labelText="To accept" value={awaitingCount} tone="amber" />
        <StatChip icon={AlertTriangle} labelText="Needs attention" value={pendingCount} tone="rose" />
      </div>

      <div className={`p-4 rounded-2xl border space-y-3 ${panelClass(isDark)}`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {TABS.map((tabDef) => (
              <button
                key={tabDef.key}
                onClick={() => setTab(tabDef.key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                  tab === tabDef.key
                    ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm shadow-blue-600/30"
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
                className={`w-56 pl-8 pr-3 py-1.5 text-xs rounded-xl border focus:outline-none focus:ring-1 focus:ring-blue-500 ${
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
              className={`px-3 py-1.5 text-xs rounded-xl border focus:outline-none focus:ring-1 focus:ring-blue-500 ${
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
                {filtered.map((activity) => (
                  <tr
                    key={activity.id}
                    className="border-b border-slate-100 dark:border-slate-800/70 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 cursor-pointer"
                    onClick={() => openDrawer(activity.id)}
                  >
                    <td className="py-3 px-2">
                      <p className="font-bold text-slate-800 dark:text-slate-100 line-clamp-1">{activity.title}</p>
                      <p className="text-[10px] text-slate-500 mt-0.5">
                        {activity.project.projectCode} · {activity.project.projectName}
                      </p>
                    </td>
                    <td className="py-3 px-2 text-slate-600 dark:text-slate-300">
                      <span className="line-clamp-1">{activity.milestone?.milestoneName || "—"}</span>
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
                            <span className="text-slate-400">—</span>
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
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-bold whitespace-nowrap"
                          >
                            <Plus className="w-3 h-3" /> Log
                          </Link>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedId && (
        <ActivityDrawer
          activityId={selectedId}
          initialActivity={activities.find((item) => item.id === selectedId) || null}
          initialLog={openLog}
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
        />
      )}
    </div>
  );
}
