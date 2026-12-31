import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Eye,
  FileText,
  Grid2X2,
  HardHat,
  List,
  Loader2,
  Paperclip,
  RefreshCw,
  Search,
  ThumbsUp,
  Undo2,
  Users,
  X,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import Pagination, { usePagination } from "../../components/common/Pagination.jsx";
import { projectManagerService } from "../../services/projectManagerService.js";
import { KpiCard, KpiGrid } from "../../components/WorkspaceKpiCard.jsx";
import {
  Badge,
  EmptyState,
  LOG_STATUS_STYLES,
  Modal,
  ProgressBar,
  fieldClass,
  formatDate,
  label,
  surfaceClass,
} from "../../components/schedule/scheduleUi.jsx";
import ReasonPromptModal from "../../components/project-manager/schedule/ReasonPromptModal.jsx";

const TABS = [
  { key: "DAILY", label: "Daily Log", icon: ClipboardList },
  { key: "WEEKLY", label: "Weekly Report", icon: CalendarDays },
  { key: "MONTHLY", label: "Monthly Report", icon: CalendarRange },
];

const STATUS_OPTIONS = ["ALL", "SUBMITTED", "APPROVED", "RETURNED"];

const STATUS_LABELS = {
  DRAFT: "Draft",
  PENDING_REVIEW: "Submitted",
  SUBMITTED: "Submitted",
  APPROVED: "Approved",
  RETURNED: "Returned",
  RESUBMITTED: "Resubmitted",
};

const statusLabel = (status) => STATUS_LABELS[status] || label(status);

const normalizeStatus = (status) => {
  if (status === "PENDING_REVIEW") return "SUBMITTED";
  if (status === "REVIEWED") return "APPROVED";
  if (status === "FLAGGED") return "RETURNED";
  return status;
};

const statusBadgeClass = (status) => {
  const normalized = normalizeStatus(status);
  return (
    LOG_STATUS_STYLES[status] ||
    LOG_STATUS_STYLES[normalized] ||
    LOG_STATUS_STYLES.DRAFT
  );
};

const formatDateTime = (value) => {
  if (!value) return "â€”";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "â€”";
  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const parsePercent = (value) => {
  if (value === null || value === undefined || value === "") return 0;
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.max(0, Math.min(100, Math.round(value)));
  }
  const match = String(value).match(/-?\d+(\.\d+)?/);
  if (!match) return 0;
  const parsed = Number(match[0]);
  return Number.isFinite(parsed) ? Math.max(0, Math.min(100, Math.round(parsed))) : 0;
};

const reportProgressPercent = (report) => {
  if (Number.isFinite(Number(report?.progressPercent))) {
    return parsePercent(Number(report.progressPercent));
  }
  const stored = report?.summaryData?.progressPercent;
  if (Number.isFinite(Number(stored))) return parsePercent(Number(stored));
  return parsePercent(report?.reportedProgress);
};

const reportEntries = (report) =>
  Array.isArray(report?.entries)
    ? report.entries
    : Array.isArray(report?.summaryData?.entries)
    ? report.summaryData.entries
    : [];

const reportActivityTitles = (report) => {
  const entries = reportEntries(report);
  const titles = entries
    .map((entry) => entry.activityTitle || entry.activity?.title)
    .filter(Boolean);
  return [...new Set(titles)];
};

const logStatus = (log) => normalizeStatus(log?.status);
const reportStatus = (report) => normalizeStatus(report?.reviewStatus || report?.status);

const reportFeedback = (report) => {
  if (report.reviewerNotes) return report.reviewerNotes;
  const reversed = [...(report.reviewHistory || [])].reverse();
  return reversed.find((entry) => entry.action === "RETURNED")?.notes || null;
};

const logFeedback = (log) => {
  if (log.reviewNotes) return log.reviewNotes;
  const reversed = [...(log.reviewHistory || [])].reverse();
  return reversed.find((entry) => entry.action === "RETURNED")?.notes || null;
};

function ReviewHistoryTimeline({ history = [] }) {
  if (!history.length) {
    return <p className="text-xs text-slate-500 dark:text-slate-400">No review history yet.</p>;
  }
  const sorted = [...history].sort(
    (a, b) => new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime()
  );
  return (
    <ol className="space-y-2.5">
      {sorted.map((entry) => (
        <li key={entry.id} className="flex gap-2.5">
          <span
            className={`mt-1.5 h-2 w-2 rounded-full shrink-0 ${
              entry.action === "RETURNED"
                ? "bg-rose-500"
                : entry.action === "APPROVED"
                ? "bg-emerald-500"
                : "bg-teal-500"
            }`}
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                {statusLabel(entry.action)}
              </span>
              <span className="text-[10px] text-slate-400">
                {entry.actorName || entry.actor?.fullName || "System"} Â·{" "}
                {formatDateTime(entry.createdAt)}
              </span>
            </div>
            {entry.notes && (
              <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 whitespace-pre-wrap">
                {entry.notes}
              </p>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

function ErrorBanner({ message }) {
  if (!message) return null;
  return (
    <div className="flex items-start gap-2 text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-xl p-3">
      <AlertTriangle className="w-4 h-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

function ApproveReportModal({ kind, item, isDark, busy, error, onCancel, onConfirm }) {
  const [comment, setComment] = useState("");
  const isDaily = kind === "DAILY";
  const title = isDaily
    ? item?.activity?.title || "Daily work log"
    : item?.reportTitle || "Weekly / monthly report";
  const progress = isDaily
    ? parsePercent(item?.reportedPercent)
    : reportProgressPercent(item);

  return (
    <Modal
      isDark={isDark}
      title="Approve Report"
      subtitle={`${title} Â· ${item?.siteEngineer?.fullName || "Site Engineer"}`}
      onClose={busy ? () => {} : onCancel}
      maxWidth="max-w-lg"
      footer={
        <>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onConfirm(comment.trim() || null)}
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60"
          >
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ThumbsUp className="w-3.5 h-3.5" />}
            Approve
          </button>
        </>
      }
    >
      <div className="space-y-3">
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          {isDaily
            ? `Approve this daily log? The official activity progress will be recalculated from the latest approved daily log (currently reporting ${progress}%). This cannot be undone.`
            : "Approve this report and record it in the review history? Weekly and monthly report approval does not change activity progress again. This cannot be undone."}
        </p>
        <div>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
            Comment <span className="text-slate-400 font-medium">(optional)</span>
          </label>
          <textarea
            rows={3}
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            className={fieldClass(isDark)}
            placeholder="Add an optional note for the Site Engineer"
            autoFocus
          />
        </div>
        <ErrorBanner message={error} />
      </div>
    </Modal>
  );
}

function ReportDetailModal({
  kind,
  item,
  isDark,
  busy,
  onClose,
  onApprove,
  onReturn,
}) {
  if (!item) return null;
  const isDaily = kind === "DAILY";
  const status = isDaily ? logStatus(item) : reportStatus(item);
  const canReview = status === "SUBMITTED";
  const progress = isDaily ? parsePercent(item.reportedPercent) : reportProgressPercent(item);
  const entries = isDaily ? [] : reportEntries(item);
  const activityTitles = isDaily ? [] : reportActivityTitles(item);
  const attachments = isDaily
    ? Array.isArray(item.photoUrls)
      ? item.photoUrls
      : []
    : Array.isArray(item.attachmentUrls)
    ? item.attachmentUrls
    : [];
  const feedback = status === "RETURNED" ? (isDaily ? logFeedback(item) : reportFeedback(item)) : null;
  const engineerName = item.siteEngineer?.fullName || "Site Engineer";
  const hasQuantity = isDaily && item.quantityCompleted !== null && item.quantityCompleted !== undefined;

  const periodText = isDaily
    ? formatDate(item.workDate)
    : `${formatDate(item.periodStart)} â†’ ${formatDate(item.periodEnd)}`;

  return (
    <Modal
      isDark={isDark}
      title={isDaily ? "View Daily Log" : `View ${item.reportType === "MONTHLY" ? "Monthly" : "Weekly"} Report`}
      subtitle={`${engineerName} Â· ${periodText}`}
      onClose={onClose}
      maxWidth="max-w-3xl"
      footer={
        canReview ? (
          <>
            <button
              type="button"
              onClick={onReturn}
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-60"
            >
              <Undo2 className="w-3.5 h-3.5" /> Return
            </button>
            <button
              type="button"
              onClick={onApprove}
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60"
            >
              <ThumbsUp className="w-3.5 h-3.5" /> Approve
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-900 text-white dark:bg-slate-700"
          >
            Close
          </button>
        )
      }
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge className={statusBadgeClass(status)}>{statusLabel(status)}</Badge>
          <Badge className="bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
            {periodText}
          </Badge>
          <Badge className="bg-teal-100 text-teal-700 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-900">
            {hasQuantity
              ? `${Number(item.quantityCompleted)} ${item.quantityUnit || item.activity?.quantityUnit || ""}`
              : `${progress}% progress`}
          </Badge>
          {isDaily && (
            <Badge className="bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
              <Users className="w-3 h-3" /> {item.workersCount ?? 0} worker{Number(item.workersCount) === 1 ? "" : "s"}
            </Badge>
          )}
          {!isDaily && (
            <Badge className="bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
              {entries.length} approved log{entries.length === 1 ? "" : "s"}
            </Badge>
          )}
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
              Site Engineer
            </p>
            <p className="text-xs font-bold text-slate-800 dark:text-slate-100 mt-1">{engineerName}</p>
            {item.siteEngineer?.email && (
              <p className="text-[10px] text-slate-400 mt-0.5">{item.siteEngineer.email}</p>
            )}
            <p className="text-[10px] text-slate-500 mt-1.5">
              Submitted {formatDateTime(item.submittedAt || item.createdAt)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
              Project &amp; Activity
            </p>
            <p className="text-xs font-bold text-slate-800 dark:text-slate-100 mt-1">
              {item.project?.projectCode ? `${item.project.projectCode} Â· ` : ""}
              {item.project?.projectName || "Project"}
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
              {isDaily
                ? item.activity?.title || "Activity"
                : activityTitles.length
                ? activityTitles.join(", ")
                : item.reportTitle || "Report"}
            </p>
            {!isDaily && item.reportTitle && activityTitles.length > 0 && (
              <p className="text-[10px] text-slate-400 mt-0.5">{item.reportTitle}</p>
            )}
          </div>
        </div>

        {feedback && (
          <div className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-rose-600 dark:text-rose-400">
              Returned for correction
            </p>
            <p className="text-xs font-semibold text-rose-700 dark:text-rose-300 mt-1 whitespace-pre-wrap">
              {feedback}
            </p>
          </div>
        )}

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
          <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
            {isDaily ? "Work performed" : "Work performed / summary"}
          </p>
          <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200 mt-1 whitespace-pre-wrap">
            {isDaily ? item.description || "â€”" : item.workCompleted || "â€”"}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
          <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Progress</p>
          <ProgressBar value={progress} className="mt-2" />
          {hasQuantity && (
            <p className="text-[10px] text-slate-500 mt-1">
              Reported quantity: {Number(item.quantityCompleted)}{" "}
              {item.quantityUnit || item.activity?.quantityUnit || ""}
            </p>
          )}
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
              Challenges
            </p>
            <p className="text-xs text-slate-700 dark:text-slate-200 mt-1 whitespace-pre-wrap">
              {(isDaily ? item.problemsDelays : item.issuesOrDelays) || "None reported"}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
              {isDaily ? "Next day's plan" : "Next period plan"}
            </p>
            <p className="text-xs text-slate-700 dark:text-slate-200 mt-1 whitespace-pre-wrap">
              {(isDaily
                ? item.nextDayPlan
                : item.nextPeriodPlans || item.recommendations) || "Not specified"}
            </p>
          </div>
        </div>

        {!isDaily && entries.length > 0 && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500 mb-2">
              Approved daily logs included in this period
            </p>
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {entries.map((entry, index) => (
                <div
                  key={entry.id || `${entry.workDate}-${index}`}
                  className="rounded-lg border border-slate-200/80 dark:border-slate-800 p-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                      {formatDate(entry.workDate)} Â· {entry.activityTitle || "Activity"}
                    </p>
                    {entry.reportedPercent !== null && entry.reportedPercent !== undefined && (
                      <span className="text-[10px] font-bold text-teal-600 dark:text-teal-300">
                        {entry.reportedPercent}%
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1 whitespace-pre-wrap">
                    {entry.description}
                  </p>
                  {entry.problemsDelays && (
                    <p className="text-[10px] text-rose-600 dark:text-rose-400 mt-1">
                      Challenges: {entry.problemsDelays}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {attachments.length > 0 && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1">
              <Paperclip className="w-3 h-3" /> Attachments
            </p>
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              {attachments.map((url, index) => (
                <a
                  key={`${item.id}-attachment-${index}`}
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-teal-600 dark:text-teal-300 hover:underline"
                >
                  Attachment {index + 1}
                </a>
              ))}
            </div>
          </div>
        )}

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
          <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500 mb-2">
            Review history
          </p>
          <ReviewHistoryTimeline history={item.reviewHistory || []} />
        </div>
      </div>
    </Modal>
  );
}

export default function SiteReportsPage() {
  const { isDark } = useTheme();
  const [searchParams] = useSearchParams();

  const initialTabParam = String(searchParams.get("tab") || "DAILY").toUpperCase();
  const initialTab = ["DAILY", "WEEKLY", "MONTHLY"].includes(initialTabParam)
    ? initialTabParam
    : "DAILY";
  const initialStatusParam = String(searchParams.get("status") || "ALL").toUpperCase();
  const initialStatus = STATUS_OPTIONS.includes(initialStatusParam)
    ? initialStatusParam
    : initialStatusParam === "PENDING_REVIEW"
    ? "SUBMITTED"
    : "ALL";

  const [tab, setTab] = useState(initialTab);
  const [viewMode, setViewMode] = useState("table");
  const [projects, setProjects] = useState([]);
  const [engineers, setEngineers] = useState([]);
  const [activities, setActivities] = useState([]);
  const [logs, setLogs] = useState([]);
  const [reports, setReports] = useState([]);
  const [awaitingLogsCount, setAwaitingLogsCount] = useState(0);
  const [awaitingReports, setAwaitingReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [loadError, setLoadError] = useState("");

  const [search, setSearch] = useState("");
  const [projectFilter, setProjectFilter] = useState(searchParams.get("projectId") || "ALL");
  const [engineerFilter, setEngineerFilter] = useState(searchParams.get("engineerId") || "");
  const [activityFilter, setActivityFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const [selected, setSelected] = useState(null);
  const [approving, setApproving] = useState(null);
  const [returning, setReturning] = useState(null);
  const [actionError, setActionError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  const notify = useCallback((type, message) => {
    setToast({ type, message });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3800);
  }, []);

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const loadMeta = useCallback(async ({ force = false } = {}) => {
    const [assigneesRes, activitiesRes] = await Promise.all([
      projectManagerService.getScheduleAssignees({}, { force }),
      projectManagerService.getScheduleActivities(),
    ]);
    if (assigneesRes.success) {
      setProjects(assigneesRes.data?.projects || []);
      setEngineers(assigneesRes.data?.engineers || []);
    }
    if (activitiesRes.success) {
      setActivities(activitiesRes.data || []);
    }
  }, []);

  const loadAwaiting = useCallback(async () => {
    const [logsRes, reportsRes] = await Promise.all([
      projectManagerService.getScheduleWorkLogs({ status: "SUBMITTED" }),
      projectManagerService.getProgressReports({ reviewStatus: "SUBMITTED", limit: 200 }),
    ]);
    if (logsRes.success) {
      setAwaitingLogsCount((logsRes.data || []).length);
    }
    if (reportsRes.success) {
      const list = reportsRes.data?.reports || reportsRes.data || [];
      setAwaitingReports(Array.isArray(list) ? list : []);
    }
  }, []);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    const response = await projectManagerService.getScheduleWorkLogs({
      projectId: projectFilter !== "ALL" ? projectFilter : undefined,
      engineerId: engineerFilter || undefined,
      activityId: activityFilter !== "ALL" ? activityFilter : undefined,
      status: statusFilter !== "ALL" ? statusFilter : undefined,
      from: from || undefined,
      to: to || undefined,
    });
    if (response.success) {
      setLogs(response.data || []);
      setLoadError("");
    } else {
      setLoadError(response.error || "Unable to load work logs.");
    }
    setLoading(false);
  }, [projectFilter, engineerFilter, activityFilter, statusFilter, from, to]);

  const loadReports = useCallback(async () => {
    setReportsLoading(true);
    const response = await projectManagerService.getProgressReports({
      reportType: tab,
      projectId: projectFilter !== "ALL" ? projectFilter : undefined,
      engineerId: engineerFilter || undefined,
      activityId: activityFilter !== "ALL" ? activityFilter : undefined,
      reviewStatus: statusFilter !== "ALL" ? statusFilter : undefined,
      from: from || undefined,
      to: to || undefined,
      limit: 200,
    });
    if (response.success) {
      setReports(response.data?.reports || response.data || []);
      setLoadError("");
    } else {
      setLoadError(response.error || "Unable to load progress reports.");
    }
    setReportsLoading(false);
  }, [tab, projectFilter, engineerFilter, activityFilter, statusFilter, from, to]);

  useEffect(() => {
    loadMeta();
    loadAwaiting();
  }, [loadMeta, loadAwaiting]);

  useEffect(() => {
    if (tab === "DAILY") {
      loadLogs();
    } else {
      loadReports();
    }
  }, [tab, loadLogs, loadReports]);

  const logIdParam = searchParams.get("logId") || "";
  const reportIdParam = searchParams.get("reportId") || "";

  useEffect(() => {
    if (!logIdParam || tab !== "DAILY") return;
    const match = logs.find((log) => log.id === logIdParam);
    if (match) setSelected({ kind: "DAILY", item: match });
  }, [logIdParam, logs, tab]);

  useEffect(() => {
    if (!reportIdParam || tab === "DAILY") return;
    const match = reports.find((report) => report.id === reportIdParam);
    if (match) setSelected({ kind: tab, item: match });
  }, [reportIdParam, reports, tab]);

  const awaitingReportsCount = useMemo(
    () => awaitingReports.filter((report) => (report.reportType || "WEEKLY") === tab).length,
    [awaitingReports, tab]
  );
  const awaitingCurrent = tab === "DAILY" ? awaitingLogsCount : awaitingReportsCount;

  const visibleLogs = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return logs;
    return logs.filter((log) =>
      [
        log.activity?.title,
        log.project?.projectName,
        log.project?.projectCode,
        log.siteEngineer?.fullName,
        log.description,
        log.problemsDelays,
        log.nextDayPlan,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term))
    );
  }, [logs, search]);

  const visibleReports = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return reports;
    return reports.filter((report) => {
      const titles = reportActivityTitles(report);
      return [
        report.reportTitle,
        report.project?.projectName,
        report.project?.projectCode,
        report.siteEngineer?.fullName,
        report.workCompleted,
        report.issuesOrDelays,
        report.nextPeriodPlans || report.recommendations,
        ...titles,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term));
    });
  }, [reports, search]);

  const paginationResetKey = `${tab}|${projectFilter}|${engineerFilter}|${activityFilter}|${statusFilter}|${from}|${to}|${search.trim()}`;
  const logsPagination = usePagination(visibleLogs, { initialPageSize: 5, resetKey: paginationResetKey });
  const reportsPagination = usePagination(visibleReports, { initialPageSize: 5, resetKey: paginationResetKey });

  const logStats = useMemo(() => {
    return {
      submitted: logs.filter((log) => logStatus(log) === "SUBMITTED").length,
      approved: logs.filter((log) => logStatus(log) === "APPROVED").length,
      returned: logs.filter((log) => logStatus(log) === "RETURNED").length,
    };
  }, [logs]);

  const reportStats = useMemo(() => {
    return {
      submitted: reports.filter((report) => reportStatus(report) === "SUBMITTED").length,
      approved: reports.filter((report) => reportStatus(report) === "APPROVED").length,
      returned: reports.filter((report) => reportStatus(report) === "RETURNED").length,
    };
  }, [reports]);

  const hasFilters =
    projectFilter !== "ALL" ||
    Boolean(engineerFilter) ||
    activityFilter !== "ALL" ||
    statusFilter !== "ALL" ||
    Boolean(search.trim()) ||
    Boolean(from) ||
    Boolean(to);

  const resetFilters = () => {
    setProjectFilter("ALL");
    setEngineerFilter("");
    setActivityFilter("ALL");
    setStatusFilter("ALL");
    setSearch("");
    setFrom("");
    setTo("");
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadMeta({ force: true });
    await loadAwaiting();
    if (tab === "DAILY") await loadLogs();
    else await loadReports();
    setRefreshing(false);
  };

  const selectLog = (log) => setSelected({ kind: "DAILY", item: log });
  const selectReport = (report) => setSelected({ kind: tab, item: report });

  const reviewLog = async (log, decision, notes) => {
    setBusyId(log.id);
    setActionError("");
    const response = await projectManagerService.reviewScheduleWorkLog(log.id, {
      decision,
      reviewNotes: notes || null,
    });
    setBusyId(null);
    if (response.success) {
      setApproving(null);
      setReturning(null);
      setSelected(null);
      notify(
        "success",
        decision === "APPROVED" ? "Daily log approved." : "Daily log returned to Site Engineer."
      );
      await Promise.all([loadLogs(), loadAwaiting()]);
    } else {
      const message = response.error || "Unable to review the daily log.";
      setActionError(message);
      notify("error", message);
    }
    return response;
  };

  const reviewReport = async (report, decision, notes) => {
    setBusyId(report.id);
    setActionError("");
    const response = await projectManagerService.reviewProgressReport(report.id, {
      decision,
      reviewNotes: notes || null,
    });
    setBusyId(null);
    if (response.success) {
      setApproving(null);
      setReturning(null);
      setSelected(null);
      notify(
        "success",
        decision === "APPROVED"
          ? "Report approved."
          : "Report returned to Site Engineer."
      );
      await Promise.all([loadReports(), loadAwaiting()]);
    } else {
      const message = response.error || "Unable to review the progress report.";
      setActionError(message);
      notify("error", message);
    }
    return response;
  };

  const submitApproval = async (notes) => {
    if (!approving) return;
    if (approving.kind === "DAILY") {
      return reviewLog(approving.item, "APPROVED", notes);
    }
    return reviewReport(approving.item, "APPROVED", notes);
  };

  const submitReturn = async (notes) => {
    if (!returning) return;
    if (returning.kind === "DAILY") {
      return reviewLog(returning.item, "RETURNED", notes);
    }
    return reviewReport(returning.item, "RETURNED", notes);
  };

  const openApprove = (kind, item) => {
    setActionError("");
    setApproving({ kind, item });
  };

  const openReturn = (kind, item) => {
    setActionError("");
    setReturning({ kind, item });
  };

  const renderViewToggle = () => (
    <div
      className={`inline-flex rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden ${
        isDark ? "bg-slate-900/60" : "bg-white"
      }`}
    >
      {[
        ["table", List, "Table view"],
        ["grid", Grid2X2, "Grid view"],
      ].map(([mode, Icon, title]) => (
        <button
          key={mode}
          type="button"
          onClick={() => setViewMode(mode)}
          title={title}
          className={`p-2 text-xs font-bold ${
            viewMode === mode
              ? "bg-teal-600 text-white"
              : "text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          }`}
        >
          <Icon className="w-4 h-4" />
        </button>
      ))}
    </div>
  );

  const renderFilters = () => (
    <div className="flex flex-wrap items-center gap-2 p-3 border-b border-slate-200/70 dark:border-slate-800">
      <div className="relative flex-1 min-w-[180px]">
        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search activities, engineers, notesâ€¦"
          className={`${fieldClass(isDark)} !pl-8 !py-1.5 text-xs`}
        />
      </div>
      <select
        value={projectFilter}
        onChange={(event) => setProjectFilter(event.target.value)}
        className={`${fieldClass(isDark)} !w-auto min-w-[150px] !py-1.5 text-xs`}
      >
        <option value="ALL">All projects</option>
        {projects.map((project) => (
          <option key={project.id} value={project.id}>
            {project.projectCode ? `${project.projectCode} Â· ` : ""}
            {project.projectName}
          </option>
        ))}
      </select>
      <select
        value={engineerFilter}
        onChange={(event) => setEngineerFilter(event.target.value)}
        className={`${fieldClass(isDark)} !w-auto min-w-[160px] !py-1.5 text-xs`}
      >
        <option value="">All engineers</option>
        {engineers.map((engineer) => (
          <option key={engineer.id} value={engineer.id}>
            {engineer.fullName}
          </option>
        ))}
      </select>
      <select
        value={activityFilter}
        onChange={(event) => setActivityFilter(event.target.value)}
        className={`${fieldClass(isDark)} !w-auto min-w-[170px] !py-1.5 text-xs`}
      >
        <option value="ALL">All activities</option>
        {activities.map((activity) => (
          <option key={activity.id} value={activity.id}>
            {activity.title}
          </option>
        ))}
      </select>
      <select
        value={statusFilter}
        onChange={(event) => setStatusFilter(event.target.value)}
        className={`${fieldClass(isDark)} !w-auto !py-1.5 text-xs`}
      >
        {STATUS_OPTIONS.map((status) => (
          <option key={status} value={status}>
            {status === "ALL" ? "All statuses" : statusLabel(status)}
          </option>
        ))}
      </select>
      <div className="flex items-center gap-1.5">
        <input
          type="date"
          value={from}
          onChange={(event) => setFrom(event.target.value)}
          className={`${fieldClass(isDark)} !w-auto !py-1.5 text-xs`}
          aria-label="From date"
        />
        <span className="text-xs text-slate-400">â†’</span>
        <input
          type="date"
          value={to}
          onChange={(event) => setTo(event.target.value)}
          className={`${fieldClass(isDark)} !w-auto !py-1.5 text-xs`}
          aria-label="To date"
        />
      </div>
      {hasFilters && (
        <button
          onClick={resetFilters}
          className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-bold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
        >
          <X className="w-3.5 h-3.5" /> Clear
        </button>
      )}
      <div className="ml-auto">{renderViewToggle()}</div>
    </div>
  );

  const renderActions = (kind, item) => {
    const status = kind === "DAILY" ? logStatus(item) : reportStatus(item);
    const canReview = status === "SUBMITTED";
    const busy = busyId === item.id;
    return (
      <div className="flex flex-wrap items-center justify-end gap-1">
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            if (kind === "DAILY") selectLog(item);
            else selectReport(item);
          }}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
          title="View report"
        >
          <Eye className="w-3.5 h-3.5" /> View
        </button>
        {canReview && (
          <>
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                openApprove(kind, item);
              }}
              disabled={busy}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-950/70 disabled:opacity-60"
              title="Approve report"
            >
              <ThumbsUp className="w-3.5 h-3.5" /> Approve
            </button>
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                openReturn(kind, item);
              }}
              disabled={busy}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-950/70 disabled:opacity-60"
              title="Return report"
            >
              <Undo2 className="w-3.5 h-3.5" /> Return
            </button>
          </>
        )}
      </div>
    );
  };

  const renderDailyTable = () => (
    <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
      <table className="w-full text-left min-w-[980px]">
        <thead className={isDark ? "bg-slate-900/60" : "bg-slate-50/80"}>
          <tr className="text-[9px] uppercase tracking-wide text-slate-400">
            <th className="py-2.5 px-3 font-black">Report date</th>
            <th className="py-2.5 px-3 font-black">Site Engineer</th>
            <th className="py-2.5 px-3 font-black">Activity</th>
            <th className="py-2.5 px-3 font-black">Progress</th>
            <th className="py-2.5 px-3 font-black">Status</th>
            <th className="py-2.5 px-3 font-black text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {logsPagination.paginatedItems.map((log) => {
            const status = logStatus(log);
            const percent = parsePercent(log.reportedPercent);
            const hasQuantity =
              log.quantityCompleted !== null && log.quantityCompleted !== undefined;
            return (
              <tr
                key={log.id}
                onClick={() => selectLog(log)}
                className="cursor-pointer hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors align-top"
              >
                <td className="py-2.5 px-3 whitespace-nowrap">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    {formatDate(log.workDate)}
                  </p>
                  {log.problemsDelays && (
                    <p className="text-[10px] font-bold text-rose-500 flex items-center gap-1 mt-0.5">
                      <AlertTriangle className="w-3 h-3" /> Issue reported
                    </p>
                  )}
                </td>
                <td className="py-2.5 px-3 text-[11px] font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                  {log.siteEngineer?.fullName || "Site Engineer"}
                </td>
                <td className="py-2.5 px-3 max-w-[260px]">
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                    {log.activity?.title || "Activity"}
                  </p>
                  <p className="text-[10px] text-slate-400 truncate">
                    {log.project?.projectCode ? `${log.project.projectCode} Â· ` : ""}
                    {log.project?.projectName}
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                    {log.description}
                  </p>
                </td>
                <td className="py-2.5 px-3 whitespace-nowrap w-[130px]">
                  {log.reportedPercent !== null && log.reportedPercent !== undefined ? (
                    <ProgressBar value={percent} />
                  ) : (
                    <span className="text-[11px] font-bold text-slate-500">â€”</span>
                  )}
                  {hasQuantity && (
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      {Number(log.quantityCompleted)}{" "}
                      {log.quantityUnit || log.activity?.quantityUnit || ""}
                    </p>
                  )}
                </td>
                <td className="py-2.5 px-3">
                  <Badge className={statusBadgeClass(status)}>{statusLabel(status)}</Badge>
                </td>
                <td className="py-2.5 px-3">{renderActions("DAILY", log)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  const renderReportTable = () => (
    <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
      <table className="w-full text-left min-w-[980px]">
        <thead className={isDark ? "bg-slate-900/60" : "bg-slate-50/80"}>
          <tr className="text-[9px] uppercase tracking-wide text-slate-400">
            <th className="py-2.5 px-3 font-black">Report period</th>
            <th className="py-2.5 px-3 font-black">Site Engineer</th>
            <th className="py-2.5 px-3 font-black">Activity</th>
            <th className="py-2.5 px-3 font-black">Progress</th>
            <th className="py-2.5 px-3 font-black">Status</th>
            <th className="py-2.5 px-3 font-black text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {reportsPagination.paginatedItems.map((report) => {
            const status = reportStatus(report);
            const titles = reportActivityTitles(report);
            const entries = reportEntries(report);
            return (
              <tr
                key={report.id}
                onClick={() => selectReport(report)}
                className="cursor-pointer hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors align-top"
              >
                <td className="py-2.5 px-3 whitespace-nowrap">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    {formatDate(report.periodStart)} â†’ {formatDate(report.periodEnd)}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    {entries.length} approved log{entries.length === 1 ? "" : "s"}
                  </p>
                </td>
                <td className="py-2.5 px-3 text-[11px] font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                  {report.siteEngineer?.fullName || "Site Engineer"}
                </td>
                <td className="py-2.5 px-3 max-w-[260px]">
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                    {titles.length
                      ? titles.slice(0, 2).join(", ")
                      : report.reportTitle || `${tab === "MONTHLY" ? "Monthly" : "Weekly"} report`}
                  </p>
                  {titles.length > 2 && (
                    <p className="text-[10px] text-slate-400">+{titles.length - 2} more activities</p>
                  )}
                  <p className="text-[10px] text-slate-400 truncate">
                    {report.project?.projectCode ? `${report.project.projectCode} Â· ` : ""}
                    {report.project?.projectName}
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                    {report.workCompleted}
                  </p>
                </td>
                <td className="py-2.5 px-3 whitespace-nowrap w-[130px]">
                  <ProgressBar value={reportProgressPercent(report)} />
                </td>
                <td className="py-2.5 px-3">
                  <Badge className={statusBadgeClass(status)}>{statusLabel(status)}</Badge>
                </td>
                <td className="py-2.5 px-3">{renderActions(tab, report)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  const renderDailyGrid = () => (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
      {visibleLogs.map((log) => {
        const status = logStatus(log);
        const percent = parsePercent(log.reportedPercent);
        const hasQuantity =
          log.quantityCompleted !== null && log.quantityCompleted !== undefined;
        return (
          <div
            key={log.id}
            className={`rounded-xl border p-3 flex flex-col gap-2.5 ${
              isDark ? "border-slate-800 bg-slate-900/40" : "border-slate-200 bg-white"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                  {log.activity?.title || "Daily work log"}
                </p>
                <p className="text-[10px] text-slate-400 truncate">
                  {log.project?.projectName} Â· {formatDate(log.workDate)}
                </p>
              </div>
              <Badge className={statusBadgeClass(status)}>{statusLabel(status)}</Badge>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">
              {log.description || "No work description."}
            </p>
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                {log.reportedPercent !== null && log.reportedPercent !== undefined ? (
                  <ProgressBar value={percent} />
                ) : (
                  <span className="text-[11px] font-bold text-slate-500">No progress reported</span>
                )}
              </div>
              {hasQuantity && (
                <span className="text-[10px] font-bold text-slate-500 whitespace-nowrap">
                  {Number(log.quantityCompleted)} {log.quantityUnit || ""}
                </span>
              )}
            </div>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
              <HardHat className="w-3 h-3" /> {log.siteEngineer?.fullName || "Site Engineer"}
            </p>
            {status === "RETURNED" && logFeedback(log) && (
              <p className="text-[10px] text-rose-600 dark:text-rose-400 line-clamp-2">
                Feedback: {logFeedback(log)}
              </p>
            )}
            <div className="mt-auto pt-1">{renderActions("DAILY", log)}</div>
          </div>
        );
      })}
    </div>
  );

  const renderReportGrid = () => (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
      {visibleReports.map((report) => {
        const status = reportStatus(report);
        const titles = reportActivityTitles(report);
        const feedback = status === "RETURNED" ? reportFeedback(report) : null;
        return (
          <div
            key={report.id}
            className={`rounded-xl border p-3 flex flex-col gap-2.5 ${
              isDark ? "border-slate-800 bg-slate-900/40" : "border-slate-200 bg-white"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                  {titles.length
                    ? titles.slice(0, 2).join(", ")
                    : report.reportTitle || `${tab === "MONTHLY" ? "Monthly" : "Weekly"} report`}
                </p>
                <p className="text-[10px] text-slate-400 truncate">
                  {formatDate(report.periodStart)} â†’ {formatDate(report.periodEnd)}
                </p>
              </div>
              <Badge className={statusBadgeClass(status)}>{statusLabel(status)}</Badge>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
              <Users className="w-3 h-3" /> {report.siteEngineer?.fullName || "Site Engineer"}
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-3 whitespace-pre-wrap">
              {report.workCompleted}
            </p>
            <ProgressBar value={reportProgressPercent(report)} />
            {feedback && (
              <p className="text-[10px] text-rose-600 dark:text-rose-400 line-clamp-2">
                Feedback: {feedback}
              </p>
            )}
            <div className="mt-auto pt-1">{renderActions(tab, report)}</div>
          </div>
        );
      })}
    </div>
  );

  const currentStats = tab === "DAILY" ? logStats : reportStats;
  const loadingCurrent = tab === "DAILY" ? loading : reportsLoading;
  const visibleCount = tab === "DAILY" ? visibleLogs.length : visibleReports.length;

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Site Reports
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Review Site Engineer daily logs, and approve or return weekly and monthly reports from
            your projects.
          </p>
        </div>
        <button
          onClick={handleRefresh}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold shadow-xs hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-60 self-start"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} /> Refresh
        </button>
      </div>

      <KpiGrid>
        <KpiCard
          icon={ClipboardCheck}
          label="Awaiting Review"
          value={awaitingCurrent}
          hint="Awaiting your decision"
          tone="amber"
        />
        <KpiCard
          icon={CheckCircle2}
          label="Approved"
          value={currentStats.approved}
          hint="Reviewed and approved"
          tone="emerald"
        />
        <KpiCard
          icon={Undo2}
          label="Returned"
          value={currentStats.returned}
          hint="Sent back for changes"
          tone="rose"
        />
        <KpiCard
          icon={FileText}
          label="Showing"
          value={visibleCount}
          hint="Match current filters"
          tone="slate"
        />
      </KpiGrid>

      <div
        className={`inline-flex flex-wrap rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden ${
          isDark ? "bg-slate-900/60" : "bg-white"
        }`}
      >
        {TABS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              onClick={() => {
                setTab(item.key);
                setActivityFilter("ALL");
                setStatusFilter("ALL");
                setSelected(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold ${
                active
                  ? "bg-teal-600 text-white"
                  : "text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {awaitingCurrent > 0 && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 px-3.5 py-2.5 flex items-center gap-2">
          <ClipboardCheck className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
          <p className="text-[11px] font-semibold text-amber-700 dark:text-300">
            {awaitingCurrent}{" "}
            {tab === "DAILY"
              ? `daily log${awaitingCurrent > 1 ? "s" : ""}`
              : `${tab.toLowerCase()} report${awaitingCurrent > 1 ? "s" : ""}`}{" "}
            awaiting your review.
          </p>
          {statusFilter !== "SUBMITTED" && (
            <button
              onClick={() => setStatusFilter("SUBMITTED")}
              className="ml-auto text-[11px] font-black text-amber-700 dark:text-amber-300 underline whitespace-nowrap"
            >
              Show awaiting review
            </button>
          )}
        </div>
      )}

      <div className={`${surfaceClass(isDark)} overflow-hidden`}>
        {renderFilters()}
        <div className="p-3">
          {loadError && (
            <div className="mb-2 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
              {loadError}
            </div>
          )}
          {loadingCurrent && (tab === "DAILY" ? loading : reportsLoading) ? (
            <div className="flex flex-col items-center justify-center py-20 text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin mb-2" />
              <span className="text-xs font-semibold">
                Loading {tab === "DAILY" ? "daily logs" : "reports"}â€¦
              </span>
            </div>
          ) : visibleCount === 0 ? (
            <EmptyState
              isDark={isDark}
              icon={tab === "DAILY" ? ClipboardList : tab === "WEEKLY" ? CalendarDays : CalendarRange}
              title={
                hasFilters
                  ? "No reports match your filters"
                  : tab === "DAILY"
                  ? "No daily logs yet"
                  : `No ${tab === "WEEKLY" ? "weekly" : "monthly"} reports yet`
              }
              description={
                hasFilters
                  ? "Try clearing the engineer, activity, status or date filters."
                  : "Reports submitted by Site Engineers on your projects will appear here for review."
              }
            />
          ) : viewMode === "table" ? (
            tab === "DAILY" ? (
              renderDailyTable()
            ) : (
              renderReportTable()
            )
          ) : tab === "DAILY" ? (
            renderDailyGrid()
          ) : (
            renderReportGrid()
          )}

          {!loadingCurrent && visibleCount > 0 && (
            <div className="mt-3 border-t border-slate-200/70 dark:border-slate-800">
              {tab === "DAILY" ? (
                <Pagination
                  page={logsPagination.page}
                  totalPages={logsPagination.totalPages}
                  totalItems={visibleLogs.length}
                  pageSize={logsPagination.pageSize}
                  onPageChange={logsPagination.setPage}
                  onPageSizeChange={logsPagination.setPageSize}
                  itemLabel="daily logs"
                  isDark={isDark}
                />
              ) : (
                <Pagination
                  page={reportsPagination.page}
                  totalPages={reportsPagination.totalPages}
                  totalItems={visibleReports.length}
                  pageSize={reportsPagination.pageSize}
                  onPageChange={reportsPagination.setPage}
                  onPageSizeChange={reportsPagination.setPageSize}
                  itemLabel={`${tab.toLowerCase()} reports`}
                  isDark={isDark}
                />
              )}
            </div>
          )}
        </div>
      </div>

      {selected && (
        <ReportDetailModal
          kind={selected.kind}
          item={selected.item}
          isDark={isDark}
          busy={busyId === selected.item.id}
          onClose={() => setSelected(null)}
          onApprove={() => openApprove(selected.kind, selected.item)}
          onReturn={() => openReturn(selected.kind, selected.item)}
        />
      )}

      {approving && (
        <ApproveReportModal
          kind={approving.kind}
          item={approving.item}
          isDark={isDark}
          busy={busyId === approving.item.id}
          error={actionError}
          onCancel={() => {
            setApproving(null);
            setActionError("");
          }}
          onConfirm={submitApproval}
        />
      )}

      {returning && (
        <ReasonPromptModal
          isDark={isDark}
          title="Return Report"
          description={`${returning.kind === "DAILY" ? "Daily log" : "Report"} Â· ${
            returning.item?.activity?.title ||
            returning.item?.reportTitle ||
            returning.item?.project?.projectName ||
            "Site report"
          } Â· ${returning.item?.siteEngineer?.fullName || "Site Engineer"}`}
          placeholder="Explain what the Site Engineer needs to correct"
          confirmLabel="Return to Engineer"
          tone="rose"
          required
          submitting={busyId === returning.item.id}
          submitError={actionError}
          onCancel={() => {
            setReturning(null);
            setActionError("");
          }}
          onSubmit={submitReturn}
        />
      )}

      {toast && (
        <div
          className={`fixed top-4 right-4 z-[80] flex items-center gap-2 px-3.5 py-2.5 rounded-xl border shadow-xl text-xs font-bold ${
            toast.type === "error"
              ? "bg-rose-600 border-rose-500 text-white"
              : "bg-emerald-600 border-emerald-500 text-white"
          }`}
        >
          {toast.type === "error" ? (
            <AlertTriangle className="w-4 h-4" />
          ) : (
            <CheckCircle2 className="w-4 h-4" />
          )}
          {toast.message}
        </div>
      )}
    </div>
  );
}
