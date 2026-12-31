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
  List,
  Loader2,
  Paperclip,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Send,
  Trash2,
  Undo2,
  Users,
  X,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import Pagination, { usePagination } from "../../components/common/Pagination.jsx";
import { siteEngineerService } from "../../services/siteEngineerService.js";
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

const TABS = [
  { key: "DAILY", label: "Daily Log", icon: ClipboardList },
  { key: "WEEKLY", label: "Weekly Report", icon: CalendarDays },
  { key: "MONTHLY", label: "Monthly Report", icon: CalendarRange },
];

const DAILY_STATUS_OPTIONS = ["ALL", "DRAFT", "PENDING_REVIEW", "APPROVED", "RETURNED"];
const REPORT_STATUS_OPTIONS = ["ALL", "DRAFT", "SUBMITTED", "APPROVED", "RETURNED"];

const STATUS_LABELS = {
  DRAFT: "Draft",
  PENDING_REVIEW: "Submitted",
  SUBMITTED: "Submitted",
  APPROVED: "Approved",
  RETURNED: "Returned",
};

const reportStatusLabel = (status) => STATUS_LABELS[status] || label(status);

const statusBadgeClass = (status) =>
  LOG_STATUS_STYLES[status] ||
  LOG_STATUS_STYLES.DRAFT;

const siteToday = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Addis_Ababa",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

const formatDateTime = (value) => {
  if (!value) return "Ã¢â‚¬â€";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Ã¢â‚¬â€";
  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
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
          <span className="mt-1.5 h-2 w-2 rounded-full bg-teal-500 shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                {reportStatusLabel(entry.action)}
              </span>
              <span className="text-[10px] text-slate-400">
                {entry.actorName || entry.actor?.fullName || "System"} Ã‚Â· {formatDateTime(entry.createdAt)}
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

function FieldLabel({ children }) {
  return (
    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
      {children}
    </label>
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

function WorkLogFormModal({
  activities,
  projects,
  initialActivityId,
  log,
  isDark,
  onClose,
  onSaved,
}) {
  const editing = Boolean(log);
  const isResubmit = editing && log?.status === "RETURNED";
  const [activityId, setActivityId] = useState(initialActivityId || log?.activityId || "");
  const [form, setForm] = useState({
    workDate: log?.workDate || siteToday(),
    description: log?.description || "",
    reportedPercent:
      log?.reportedPercent !== null && log?.reportedPercent !== undefined
        ? String(log.reportedPercent)
        : "",
    problemsDelays: log?.problemsDelays || "",
    nextDayPlan: log?.nextDayPlan || "",
    photoUrlsText: (log?.photoUrls || []).join(", "),
  });
  const [savingAction, setSavingAction] = useState("");
  const [error, setError] = useState("");

  const activity = useMemo(() => {
    const found = activities.find((item) => item.id === activityId);
    if (found) return found;
    if (log) {
      return {
        id: log.activityId,
        projectId: log.projectId,
        title: log.activity?.title || "Activity",
        project: log.project || projects.find((p) => p.id === log.projectId) || null,
        canLog: true,
      };
    }
    return null;
  }, [activities, activityId, log, projects]);

  const options = useMemo(() => {
    const list = activities.filter(
      (item) => item.canLog || item.id === activityId || item.id === initialActivityId
    );
    if (activity && !list.some((item) => item.id === activity.id)) {
      list.unshift(activity);
    }
    return list;
  }, [activities, activity, activityId, initialActivityId]);

  const update = (field) => (event) =>
    setForm((prev) => ({ ...prev, [field]: event.target.value }));

  const handleSubmit = async (action) => {
    setError("");
    if (!activity) return setError("Select the assigned activity you worked on.");
    if (!form.workDate) return setError("Select the work date.");
    const rawPercent = String(form.reportedPercent ?? "").trim();
    const progressNumber = rawPercent === "" ? null : Number(rawPercent);
    if (progressNumber !== null && (!Number.isFinite(progressNumber) || progressNumber < 0 || progressNumber > 100)) {
      return setError("Overall activity progress must be between 0% and 100%.");
    }
    if (action === "submit") {
      if (!form.description.trim()) return setError("Describe the work performed.");
      if (progressNumber === null) return setError("Enter the overall activity progress (0Ã¢â‚¬â€œ100%).");
    }

    const payload = {
      workDate: form.workDate,
      description: form.description.trim(),
      reportedPercent: progressNumber,
      problemsDelays: form.problemsDelays.trim() || null,
      nextDayPlan: form.nextDayPlan.trim() || null,
      photoUrls: form.photoUrlsText
        .split(",")
        .map((url) => url.trim())
        .filter(Boolean),
      saveAsDraft: action === "draft",
    };

    setSavingAction(action);
    const result = editing
      ? await siteEngineerService.updateWorkLog(log.id, payload)
      : await siteEngineerService.createWorkLog(activityId, payload);
    setSavingAction("");

    if (result.success) {
      onSaved(result.message || (action === "draft" ? "Draft saved." : "Daily log submitted to PM."));
    } else {
      setError(result.error || "Unable to save the daily log.");
    }
  };

  const showDraftButton = !isResubmit;

  return (
    <Modal
      isDark={isDark}
      title={
        editing
          ? isResubmit
            ? "Resubmit Daily Log"
            : "Edit Daily Log"
          : "Create Daily Log"
      }
      subtitle={
        editing
          ? `${log?.activity?.title || activity?.title || "Activity"} Ã‚Â· ${
              log?.project?.projectName || activity?.project?.projectName || ""
            }`
          : "Report work on your assigned activities. Submit to PM when ready for review."
      }
      onClose={onClose}
      maxWidth="max-w-xl"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          {showDraftButton && (
            <button
              type="button"
              disabled={Boolean(savingAction) || !activity}
              onClick={() => handleSubmit("draft")}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
            >
              {savingAction === "draft" && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Save Draft
            </button>
          )}
          <button
            type="button"
            disabled={Boolean(savingAction) || !activity}
            onClick={() => handleSubmit("submit")}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold disabled:opacity-60"
          >
            {savingAction === "submit" && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {isResubmit ? "Resubmit Report" : "Submit to PM"}
          </button>
        </>
      }
    >
      <form
        className="space-y-3.5"
        onSubmit={(event) => {
          event.preventDefault();
          handleSubmit("submit");
        }}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <FieldLabel>Project</FieldLabel>
            <input
              value={
                activity?.project
                  ? `${activity.project.projectCode ? `${activity.project.projectCode} Ã‚Â· ` : ""}${activity.project.projectName}`
                  : "Select an activity to fill project"
              }
              readOnly
              className={`${fieldClass(isDark)} opacity-80 cursor-default`}
            />
          </div>
          <div>
            <FieldLabel>Date *</FieldLabel>
            <input
              type="date"
              value={form.workDate}
              max={siteToday()}
              onChange={update("workDate")}
              className={fieldClass(isDark)}
            />
          </div>
        </div>

        <div>
          <FieldLabel>Assigned activity *</FieldLabel>
          <select
            value={activityId}
            onChange={(event) => setActivityId(event.target.value)}
            disabled={editing}
            className={`${fieldClass(isDark)} ${editing ? "opacity-70 cursor-not-allowed" : ""}`}
          >
            <option value="">
              {options.length ? "Select an assigned activityÃ¢â‚¬Â¦" : "No activities open for logging"}
            </option>
            {options.map((item) => (
              <option key={item.id} value={item.id}>
                {item.project?.projectCode ? `${item.project.projectCode} Ã‚Â· ` : ""}
                {item.title}
              </option>
            ))}
          </select>
          {options.length === 0 && (
            <p className="text-[11px] text-slate-500 mt-1">
              Accept an assigned activity before recording work on site.
            </p>
          )}
        </div>

        <div>
          <FieldLabel>Work performed *</FieldLabel>
          <textarea
            rows={3}
            value={form.description}
            onChange={update("description")}
            className={fieldClass(isDark)}
            placeholder="What work was completed today?"
          />
        </div>

        <div>
          <FieldLabel>Overall activity progress (%)</FieldLabel>
          <input
            type="number"
            min="0"
            max="100"
            step="1"
            value={form.reportedPercent}
            onChange={update("reportedPercent")}
            className={fieldClass(isDark)}
            placeholder="0 Ã¢â‚¬â€œ 100"
          />
          <p className="text-[10px] text-slate-500 mt-1">
            Enter the overall progress of this activity (not an increment to add).
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <FieldLabel>Challenges (optional)</FieldLabel>
            <textarea
              rows={2}
              value={form.problemsDelays}
              onChange={update("problemsDelays")}
              className={fieldClass(isDark)}
              placeholder="Issues, delays or blockers"
            />
          </div>
          <div>
            <FieldLabel>Next day&apos;s plan (optional)</FieldLabel>
            <textarea
              rows={2}
              value={form.nextDayPlan}
              onChange={update("nextDayPlan")}
              className={fieldClass(isDark)}
              placeholder="Planned work for the next day"
            />
          </div>
        </div>

        <div>
          <FieldLabel>Photos / attachments (optional)</FieldLabel>
          <input
            value={form.photoUrlsText}
            onChange={update("photoUrlsText")}
            className={fieldClass(isDark)}
            placeholder="Paste file links separated by commas"
          />
          <p className="text-[10px] text-slate-500 mt-1">
            Add one or more links to site photos or documents.
          </p>
        </div>

        <ErrorBanner message={error} />
      </form>
    </Modal>
  );
}

function LogDetailModal({ log, isDark, busy, onClose, onEdit, onDelete, onSubmit }) {
  if (!log) return null;
  const status = log.status;
  const isDraft = status === "DRAFT";
  const isReturned = status === "RETURNED";
  const editable = isDraft || isReturned;
  const feedback =
    log.reviewNotes ||
    [...(log.reviewHistory || [])].reverse().find((entry) => entry.action === "RETURNED")?.notes ||
    null;

  return (
    <Modal
      isDark={isDark}
      title="View Daily Log"
      subtitle={`${log.activity?.title || "Activity"} Ã‚Â· ${
        log.project?.projectCode ? `${log.project.projectCode} Ã‚Â· ` : ""
      }${log.project?.projectName || "Project"}`}
      onClose={onClose}
      maxWidth="max-w-2xl"
      footer={
        <>
          {isDraft && (
            <button
              type="button"
              onClick={onDelete}
              disabled={Boolean(busy)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-60"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          )}
          {editable && (
            <button
              type="button"
              onClick={onEdit}
              disabled={Boolean(busy)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
            >
              <Pencil className="w-3.5 h-3.5" /> {isReturned ? "Edit & Resubmit" : "Edit"}
            </button>
          )}
          {isDraft && (
            <button
              type="button"
              onClick={onSubmit}
              disabled={Boolean(busy)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-teal-600 hover:bg-teal-500 disabled:opacity-60"
            >
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              Submit to PM
            </button>
          )}
          {isReturned && (
            <button
              type="button"
              onClick={onEdit}
              disabled={Boolean(busy)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-teal-600 hover:bg-teal-500 disabled:opacity-60"
            >
              <Undo2 className="w-3.5 h-3.5" /> Resubmit Report
            </button>
          )}
          {!editable && (
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-900 text-white dark:bg-slate-700"
            >
              Close
            </button>
          )}
        </>
      }
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge className={statusBadgeClass(status)}>{reportStatusLabel(status)}</Badge>
          <Badge className="bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
            {formatDate(log.workDate)}
          </Badge>
          <Badge className="bg-teal-100 text-teal-700 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-900">
            {log.quantityCompleted != null
              ? `${Number(log.quantityCompleted)} ${log.quantityUnit || log.activity?.quantityUnit || ""}`
              : `${log.reportedPercent ?? 0}% overall progress`}
          </Badge>
        </div>

        {isReturned && feedback && (
          <div className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-rose-600 dark:text-rose-400">
              Project Manager feedback
            </p>
            <p className="text-xs font-semibold text-rose-700 dark:text-rose-300 mt-1 whitespace-pre-wrap">
              {feedback}
            </p>
          </div>
        )}

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
          <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Work performed</p>
          <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200 mt-1 whitespace-pre-wrap">
            {log.description || "Ã¢â‚¬â€"}
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Challenges</p>
            <p className="text-xs text-slate-700 dark:text-slate-200 mt-1 whitespace-pre-wrap">
              {log.problemsDelays || "None reported"}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
              Next day&apos;s plan
            </p>
            <p className="text-xs text-slate-700 dark:text-slate-200 mt-1 whitespace-pre-wrap">
              {log.nextDayPlan || "Not specified"}
            </p>
          </div>
        </div>

        {Array.isArray(log.photoUrls) && log.photoUrls.length > 0 && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1">
              <Paperclip className="w-3 h-3" /> Photos / attachments
            </p>
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              {log.photoUrls.map((url, index) => (
                <a
                  key={`${log.id}-photo-${index}`}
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
          <ReviewHistoryTimeline history={log.reviewHistory || []} />
        </div>

        <ErrorBanner message={log.error} />
      </div>
    </Modal>
  );
}

function DeleteConfirmModal({ title, message, isDark, busy, error, onCancel, onConfirm }) {
  return (
    <Modal
      isDark={isDark}
      title={title}
      subtitle={message}
      onClose={onCancel}
      maxWidth="max-w-md"
      footer={
        <>
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold disabled:opacity-60"
          >
            {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Delete Draft
          </button>
        </>
      }
    >
      <ErrorBanner message={error} />
      <p className="text-xs text-slate-600 dark:text-slate-300">
        This action cannot be undone. Only draft items can be deleted.
      </p>
    </Modal>
  );
}

function ReportFormModal({
  projects,
  reportType,
  initialReport,
  isDark,
  onClose,
  onSaved,
}) {
  const editing = Boolean(initialReport);
  const isReturned = editing && initialReport?.reviewStatus === "RETURNED";
  const lockPeriod = isReturned;
  const typeLabel = reportType === "MONTHLY" ? "Monthly" : "Weekly";

  const [form, setForm] = useState({
    projectId: initialReport?.projectId || "",
    periodStart: initialReport?.periodStart || siteToday(),
    reportedPercent:
      initialReport?.progressPercent !== undefined && initialReport?.progressPercent !== null
        ? String(initialReport.progressPercent)
        : initialReport?.reportedProgress !== undefined && initialReport?.reportedProgress !== null
        ? String(initialReport.reportedProgress)
        : "",
    workCompleted: initialReport?.workCompleted || "",
    issuesOrDelays: initialReport?.issuesOrDelays || "",
    nextPeriodPlans: initialReport?.nextPeriodPlans || initialReport?.recommendations || "",
    attachmentUrlsText: (initialReport?.attachmentUrls || []).join(", "),
  });
  const [preview, setPreview] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState("");
  const [savingAction, setSavingAction] = useState("");
  const [error, setError] = useState("");
  const initialKey = initialReport
    ? `${initialReport.projectId || ""}|${
        initialReport.periodStart ? String(initialReport.periodStart).slice(0, 10) : ""
      }|${reportType}`
    : null;
  const lastAppliedKeyRef = useRef(initialKey);

  const update = (field) => (event) =>
    setForm((prev) => ({ ...prev, [field]: event.target.value }));

  useEffect(() => {
    if (!form.projectId || !form.periodStart) {
      setPreview(null);
      return undefined;
    }
    let active = true;
    setPreviewLoading(true);
    setPreviewError("");
    siteEngineerService
      .getProgressReportPreview({
        projectId: form.projectId,
        reportType,
        periodStart: form.periodStart,
      })
      .then((result) => {
        if (!active) return;
        if (result.success) {
          setPreview(result.data);
          const previewKey = `${form.projectId}|${String(form.periodStart).slice(0, 10)}|${reportType}`;
          if (lastAppliedKeyRef.current !== previewKey) {
            lastAppliedKeyRef.current = previewKey;
            setForm((prev) => ({
              ...prev,
              workCompleted: result.data.generatedSummary || "",
              reportedPercent: String(result.data.progressPercent ?? 0),
            }));
          }
        } else {
          setPreview(null);
          setPreviewError(result.error || "Unable to generate the summary.");
        }
      })
      .finally(() => {
        if (active) setPreviewLoading(false);
      });
    return () => {
      active = false;
    };
  }, [form.projectId, form.periodStart, reportType]);

  const regenerateSummary = () => {
    if (!preview) return;
    setForm((prev) => ({
      ...prev,
      workCompleted: preview.generatedSummary || "",
      reportedPercent: String(preview.progressPercent ?? 0),
    }));
  };

  const handleSubmit = async (action) => {
    setError("");
    if (!form.projectId) return setError("Select a project.");
    if (!form.periodStart) return setError("Select the reporting period.");
    const rawPercent = String(form.reportedPercent ?? "").trim();
    const progressNumber = rawPercent === "" ? 0 : Number(rawPercent);
    if (!Number.isFinite(progressNumber) || progressNumber < 0 || progressNumber > 100) {
      return setError("Progress must be between 0% and 100%.");
    }
    if (action === "submit" && !form.workCompleted.trim()) {
      return setError("Add the summary of work completed before submitting.");
    }
    if (
      action === "submit" &&
      preview?.existingReportId &&
      preview.existingReportId !== initialReport?.id
    ) {
      return setError(
        "A report already exists for this project and reporting period. Edit the existing report instead."
      );
    }

    const payload = {
      projectId: form.projectId,
      reportType,
      periodStart: form.periodStart,
      workCompleted: form.workCompleted.trim(),
      reportedProgress: progressNumber,
      issuesOrDelays: form.issuesOrDelays.trim() || null,
      nextPeriodPlans: form.nextPeriodPlans.trim() || null,
      attachmentUrls: form.attachmentUrlsText
        .split(",")
        .map((url) => url.trim())
        .filter(Boolean),
      saveAsDraft: action === "draft",
    };

    setSavingAction(action);
    const result = editing
      ? await siteEngineerService.updateProgressReport(initialReport.id, payload)
      : await siteEngineerService.submitProgressReport(payload);
    setSavingAction("");
    if (result.success) {
      onSaved(
        result.message ||
          (action === "draft" ? "Report saved as draft." : "Report submitted to PM.")
      );
    } else {
      setError(result.error || "Unable to save the report.");
    }
  };

  const showDraftButton = !isReturned;

  return (
    <Modal
      isDark={isDark}
      title={
        editing
          ? isReturned
            ? `Resubmit ${typeLabel} Report`
            : `Edit ${typeLabel} Report`
          : `Create ${typeLabel} Report`
      }
      subtitle="Summaries are generated from your approved daily logs for the selected period."
      onClose={onClose}
      maxWidth="max-w-2xl"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          {showDraftButton && (
            <button
              type="button"
              disabled={Boolean(savingAction)}
              onClick={() => handleSubmit("draft")}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
            >
              {savingAction === "draft" && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Save Draft
            </button>
          )}
          <button
            type="button"
            disabled={Boolean(savingAction)}
            onClick={() => handleSubmit("submit")}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold disabled:opacity-60"
          >
            {savingAction === "submit" && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {isReturned ? "Resubmit Report" : "Submit to PM"}
          </button>
        </>
      }
    >
      <form
        className="space-y-3.5"
        onSubmit={(event) => {
          event.preventDefault();
          handleSubmit("submit");
        }}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <FieldLabel>Project *</FieldLabel>
            <select
              value={form.projectId}
              onChange={update("projectId")}
              disabled={lockPeriod}
              className={`${fieldClass(isDark)} ${lockPeriod ? "opacity-70 cursor-not-allowed" : ""}`}
            >
              <option value="">Select project</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.projectCode ? `${project.projectCode} Ã‚Â· ` : ""}
                  {project.projectName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <FieldLabel>Reporting period *</FieldLabel>
            <input
              type="date"
              value={form.periodStart}
              max={siteToday()}
              disabled={lockPeriod}
              onChange={update("periodStart")}
              className={`${fieldClass(isDark)} ${lockPeriod ? "opacity-70 cursor-not-allowed" : ""}`}
            />
            {preview && (
              <p className="text-[10px] text-slate-500 mt-1">
                Period: {formatDate(preview.periodStart)} Ã¢â€ â€™ {formatDate(preview.periodEnd)}
              </p>
            )}
          </div>
        </div>

        {previewLoading && (
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-3.5 h-3.5 animate-spin" /> Generating summary from approved daily logsÃ¢â‚¬Â¦
          </div>
        )}
        {previewError && <ErrorBanner message={previewError} />}

        {preview && (
          <div
            className={`rounded-xl border p-3 ${
              isDark
                ? "border-slate-800 bg-slate-900/40"
                : "border-slate-200 bg-slate-50/80"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5 text-teal-500" />
                  {preview.logCount || 0} approved log{preview.logCount === 1 ? "" : "s"}
                </span>
                <span>Ã‚Â· {preview.activityCount || 0} activities</span>
                <span>Ã‚Â· Auto progress {preview.progressPercent ?? 0}%</span>
              </div>
              <button
                type="button"
                onClick={regenerateSummary}
                disabled={previewLoading}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-600 dark:text-teal-400 hover:underline disabled:opacity-60"
              >
                <RefreshCw className={`w-3 h-3 ${previewLoading ? "animate-spin" : ""}`} />
                Regenerate summary
              </button>
            </div>
            <div className="mt-2 max-h-36 overflow-y-auto text-[11px] text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
              {preview.generatedSummary}
            </div>
            {preview.existingReportId && preview.existingReportId !== initialReport?.id && (
              <p className="mt-2 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                A report already exists for this project and period (
                {reportStatusLabel(preview.existingReportStatus)}).
              </p>
            )}
          </div>
        )}

        <div>
          <FieldLabel>Summary of work completed {!isReturned ? "*" : ""}</FieldLabel>
          <textarea
            rows={5}
            value={form.workCompleted}
            onChange={update("workCompleted")}
            className={fieldClass(isDark)}
            placeholder="Auto-generated from approved daily logs. You can refine it."
          />
        </div>

        <div>
          <FieldLabel>Overall progress (%)</FieldLabel>
          <input
            type="number"
            min="0"
            max="100"
            value={form.reportedPercent}
            onChange={update("reportedPercent")}
            className={fieldClass(isDark)}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <FieldLabel>Challenges</FieldLabel>
            <textarea
              rows={3}
              value={form.issuesOrDelays}
              onChange={update("issuesOrDelays")}
              className={fieldClass(isDark)}
              placeholder="Issues or delays experienced in this period."
            />
          </div>
          <div>
            <FieldLabel>Next period plans</FieldLabel>
            <textarea
              rows={3}
              value={form.nextPeriodPlans}
              onChange={update("nextPeriodPlans")}
              className={fieldClass(isDark)}
              placeholder="Planned work for the next period."
            />
          </div>
        </div>

        <div>
          <FieldLabel>Photos / attachments (optional)</FieldLabel>
          <input
            value={form.attachmentUrlsText}
            onChange={update("attachmentUrlsText")}
            className={fieldClass(isDark)}
            placeholder="Paste file links separated by commas"
          />
        </div>

        <ErrorBanner message={error} />
      </form>
    </Modal>
  );
}

function ReportDetailModal({ report, isDark, busy, onClose, onEdit, onDelete, onSubmit }) {
  if (!report) return null;
  const status = report.reviewStatus;
  const isDraft = status === "DRAFT";
  const isReturned = status === "RETURNED";
  const editable = isDraft || isReturned;
  const typeLabel = report.reportType === "MONTHLY" ? "Monthly" : "Weekly";
  const entries = report.entries || report.summaryData?.entries || [];
  const feedback =
    report.reviewerNotes ||
    [...(report.reviewHistory || [])].reverse().find((entry) => entry.action === "RETURNED")?.notes ||
    null;

  return (
    <Modal
      isDark={isDark}
      title={`View ${typeLabel} Report`}
      subtitle={`${report.project?.projectCode ? `${report.project.projectCode} Ã‚Â· ` : ""}${
        report.project?.projectName || "Project"
      } Ã‚Â· ${formatDate(report.periodStart)} Ã¢â€ â€™ ${formatDate(report.periodEnd)}`}
      onClose={onClose}
      maxWidth="max-w-2xl"
      footer={
        <>
          {isDraft && (
            <button
              type="button"
              onClick={onDelete}
              disabled={Boolean(busy)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-60"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          )}
          {editable && (
            <button
              type="button"
              onClick={onEdit}
              disabled={Boolean(busy)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
            >
              <Pencil className="w-3.5 h-3.5" /> {isReturned ? "Edit & Resubmit" : "Edit"}
            </button>
          )}
          {isDraft && (
            <button
              type="button"
              onClick={onSubmit}
              disabled={Boolean(busy)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-teal-600 hover:bg-teal-500 disabled:opacity-60"
            >
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              Submit to PM
            </button>
          )}
          {isReturned && (
            <button
              type="button"
              onClick={onEdit}
              disabled={Boolean(busy)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-teal-600 hover:bg-teal-500 disabled:opacity-60"
            >
              <Undo2 className="w-3.5 h-3.5" /> Resubmit Report
            </button>
          )}
          {!editable && (
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-900 text-white dark:bg-slate-700"
            >
              Close
            </button>
          )}
        </>
      }
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge className={statusBadgeClass(status)}>{reportStatusLabel(status)}</Badge>
          <Badge className="bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
            {formatDate(report.periodStart)} Ã¢â€ â€™ {formatDate(report.periodEnd)}
          </Badge>
          <Badge className="bg-teal-100 text-teal-700 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-900">
            {report.progressPercent ?? 0}% progress
          </Badge>
          <Badge className="bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
            {report.logCount ?? entries.length} approved log{(report.logCount ?? entries.length) === 1 ? "" : "s"}
          </Badge>
        </div>

        {isReturned && feedback && (
          <div className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-rose-600 dark:text-rose-400">
              Project Manager feedback
            </p>
            <p className="text-xs font-semibold text-rose-700 dark:text-rose-300 mt-1 whitespace-pre-wrap">
              {feedback}
            </p>
          </div>
        )}

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
          <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Progress</p>
          <ProgressBar value={report.progressPercent ?? 0} className="mt-2" />
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
          <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Summary</p>
          <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200 mt-1 whitespace-pre-wrap">
            {report.workCompleted || "Ã¢â‚¬â€"}
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Challenges</p>
            <p className="text-xs text-slate-700 dark:text-slate-200 mt-1 whitespace-pre-wrap">
              {report.issuesOrDelays || "None reported"}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
              Next period plans
            </p>
            <p className="text-xs text-slate-700 dark:text-slate-200 mt-1 whitespace-pre-wrap">
              {report.nextPeriodPlans || "Not specified"}
            </p>
          </div>
        </div>

        {Array.isArray(report.attachmentUrls) && report.attachmentUrls.length > 0 && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1">
              <Paperclip className="w-3 h-3" /> Photos / attachments
            </p>
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              {report.attachmentUrls.map((url, index) => (
                <a
                  key={`${report.id}-attachment-${index}`}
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
          <ReviewHistoryTimeline history={report.reviewHistory || []} />
        </div>
      </div>
    </Modal>
  );
}

export default function SiteDiaryPage() {
  const { isDark } = useTheme();
  const [searchParams] = useSearchParams();
  const initialActivityId = searchParams.get("activityId") || "";
  const initialOpenLog = searchParams.get("log") === "1";
  const initialTabParam = String(searchParams.get("tab") || "DAILY").toUpperCase();

  const [tab, setTab] = useState(
    ["DAILY", "WEEKLY", "MONTHLY"].includes(initialTabParam) ? initialTabParam : "DAILY"
  );
  const [viewMode, setViewMode] = useState("table");
  const [projects, setProjects] = useState([]);
  const [activities, setActivities] = useState([]);
  const [logs, setLogs] = useState([]);
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [loadError, setLoadError] = useState("");

  const [search, setSearch] = useState("");
  const [activityFilter, setActivityFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const [logModal, setLogModal] = useState(null);
  const [selectedLog, setSelectedLog] = useState(null);
  const [deletingLog, setDeletingLog] = useState(null);
  const [reportModal, setReportModal] = useState(null);
  const [selectedReport, setSelectedReport] = useState(null);
  const [deletingReport, setDeletingReport] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [actionBusyId, setActionBusyId] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  const notify = useCallback((type, message) => {
    setToast({ type, message });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3800);
  }, []);

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const loadDiary = useCallback(async ({ force = false } = {}) => {
    const result = await siteEngineerService.getSiteDiary({ force });
    if (result.success) {
      setActivities(result.data?.activities || []);
      setLogs(result.data?.logs || []);
      setProjects(result.data?.projects || []);
      setLoadError("");
      return result.data;
    }
    setLoadError(result.error || "Unable to load your site diary.");
    return null;
  }, []);

  const loadReports = useCallback(async () => {
    if (tab !== "WEEKLY" && tab !== "MONTHLY") return;
    setReportsLoading(true);
    const result = await siteEngineerService.getProgressReports({
      reportType: tab,
      reviewStatus: "ALL",
      limit: 100,
    });
    if (result.success) {
      setReports(result.data?.reports || []);
    } else {
      notify("error", result.error || "Unable to load reports.");
    }
    setReportsLoading(false);
  }, [tab, notify]);

  useEffect(() => {
    let active = true;
    (async () => {
      const result = await siteEngineerService.getSiteDiary();
      if (!active) return;
      if (result.success) {
        const diaryActivities = result.data?.activities || [];
        setActivities(diaryActivities);
        setLogs(result.data?.logs || []);
        setProjects(result.data?.projects || []);
        setLoadError("");
        if (initialActivityId) {
          const activity = diaryActivities.find((item) => item.id === initialActivityId);
          if (initialOpenLog && activity?.canLog) {
            setLogModal({ mode: "create", activityId: initialActivityId });
          }
        }
      } else {
        setLoadError(result.error || "Unable to load your site diary.");
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [initialActivityId, initialOpenLog]);

  useEffect(() => {
    if (tab === "WEEKLY" || tab === "MONTHLY") loadReports();
  }, [tab, loadReports]);

  const handleRefresh = async () => {
    setRefreshing(true);
    const data = await loadDiary({ force: true });
    if (tab !== "DAILY") await loadReports();
    if (!data && tab === "DAILY") setLoadError("Unable to refresh your site diary.");
    setRefreshing(false);
  };

  const pendingCount = useMemo(
    () => logs.filter((log) => log.status === "PENDING_REVIEW").length,
    [logs]
  );
  const draftCount = useMemo(() => logs.filter((log) => log.status === "DRAFT").length, [logs]);
  const approvedCount = useMemo(
    () => logs.filter((log) => log.status === "APPROVED").length,
    [logs]
  );
  const returnedCount = useMemo(
    () => logs.filter((log) => log.status === "RETURNED").length,
    [logs]
  );
  const loggableActivities = useMemo(
    () => activities.filter((activity) => activity.canLog),
    [activities]
  );

  const activityOptions = useMemo(() => {
    const map = new Map();
    for (const activity of activities) {
      map.set(activity.id, {
        id: activity.id,
        title: activity.title,
        projectName: activity.project?.projectName || "",
      });
    }
    for (const log of logs) {
      if (log.activity && !map.has(log.activityId)) {
        map.set(log.activityId, {
          id: log.activityId,
          title: log.activity.title,
          projectName: log.project?.projectName || "",
        });
      }
    }
    return [...map.values()];
  }, [activities, logs]);

  const filteredLogs = useMemo(() => {
    const term = search.trim().toLowerCase();
    return logs.filter((log) => {
      if (activityFilter !== "ALL" && log.activityId !== activityFilter) return false;
      if (statusFilter !== "ALL" && log.status !== statusFilter) return false;
      if (from && log.workDate < from) return false;
      if (to && log.workDate > to) return false;
      if (!term) return true;
      return [
        log.activity?.title,
        log.project?.projectName,
        log.project?.projectCode,
        log.description,
        log.problemsDelays,
        log.nextDayPlan,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term));
    });
  }, [logs, activityFilter, statusFilter, from, to, search]);

  const filteredReports = useMemo(() => {
    const term = search.trim().toLowerCase();
    return reports.filter((report) => {
      if (activityFilter !== "ALL") {
        const entries = report.entries || report.summaryData?.entries || [];
        if (!entries.some((entry) => entry.activityId === activityFilter)) return false;
      }
      if (statusFilter !== "ALL" && report.reviewStatus !== statusFilter) return false;
      if (from && report.periodEnd && report.periodEnd < from) return false;
      if (to && report.periodStart && report.periodStart > to) return false;
      if (!term) return true;
      return [
        report.reportTitle,
        report.project?.projectName,
        report.project?.projectCode,
        report.workCompleted,
        report.issuesOrDelays,
        report.nextPeriodPlans,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term));
    });
  }, [reports, activityFilter, statusFilter, from, to, search]);

  const paginationResetKey = `${tab}|${activityFilter}|${statusFilter}|${from}|${to}|${search.trim()}`;
  const logsPagination = usePagination(filteredLogs, { initialPageSize: 5, resetKey: paginationResetKey });
  const reportsPagination = usePagination(filteredReports, { initialPageSize: 5, resetKey: paginationResetKey });

  const statusOptions = tab === "DAILY" ? DAILY_STATUS_OPTIONS : REPORT_STATUS_OPTIONS;
  const hasFilters =
    activityFilter !== "ALL" || statusFilter !== "ALL" || search.trim() || from || to;

  const resetFilters = () => {
    setActivityFilter("ALL");
    setStatusFilter("ALL");
    setSearch("");
    setFrom("");
    setTo("");
  };

  const handleSavedLog = async (message) => {
    setLogModal(null);
    setSelectedLog(null);
    notify("success", message || "Daily log saved.");
    await loadDiary({ force: true });
  };

  const handleSavedReport = async (message) => {
    setReportModal(null);
    setSelectedReport(null);
    notify("success", message || "Report saved.");
    await loadReports();
  };

  const submitLog = async (log) => {
    setActionBusyId(log.id);
    const result = await siteEngineerService.submitWorkLog(log.id);
    setActionBusyId(null);
    if (result.success) {
      setSelectedLog(null);
      notify("success", result.message || "Daily log submitted to PM.");
      await loadDiary({ force: true });
    } else {
      notify("error", result.error || "Unable to submit the daily log.");
    }
  };

  const submitReport = async (report) => {
    setActionBusyId(report.id);
    const result = await siteEngineerService.submitExistingProgressReport(report.id);
    setActionBusyId(null);
    if (result.success) {
      setSelectedReport(null);
      notify("success", result.message || "Report submitted to PM.");
      await loadReports();
    } else {
      notify("error", result.error || "Unable to submit the report.");
    }
  };

  const confirmDeleteLog = async () => {
    if (!deletingLog) return;
    setDeleteBusy(true);
    setDeleteError("");
    const result = await siteEngineerService.deleteWorkLog(deletingLog.id);
    setDeleteBusy(false);
    if (result.success) {
      setDeletingLog(null);
      setSelectedLog(null);
      notify("success", result.message || "Draft entry deleted.");
      await loadDiary({ force: true });
    } else {
      setDeleteError(result.error || "Unable to delete the draft.");
    }
  };

  const confirmDeleteReport = async () => {
    if (!deletingReport) return;
    setDeleteBusy(true);
    setDeleteError("");
    const result = await siteEngineerService.deleteProgressReport(deletingReport.id);
    setDeleteBusy(false);
    if (result.success) {
      setDeletingReport(null);
      setSelectedReport(null);
      notify("success", result.message || "Draft report deleted.");
      await loadReports();
    } else {
      setDeleteError(result.error || "Unable to delete the draft report.");
    }
  };

  const openLogForm = (activityId = "") => {
    setSelectedLog(null);
    setLogModal({ mode: "create", activityId });
  };

  const openReportForm = (mode = "create", report = null) => {
    setSelectedReport(null);
    setReportModal({ mode, report });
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

  const renderFilters = (isReport) => (
    <div className="flex flex-wrap items-center gap-2 p-3 border-b border-slate-200/70 dark:border-slate-800">
      <div className="relative flex-1 min-w-[180px]">
        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={isReport ? "Search reports, projects or summariesÃ¢â‚¬Â¦" : "Search logs, activities or challengesÃ¢â‚¬Â¦"}
          className={`${fieldClass(isDark)} !pl-8 !py-1.5 text-xs`}
        />
      </div>
      <select
        value={activityFilter}
        onChange={(event) => setActivityFilter(event.target.value)}
        className={`${fieldClass(isDark)} !w-auto min-w-[170px] !py-1.5 text-xs`}
      >
        <option value="ALL">All activities</option>
        {activityOptions.map((activity) => (
          <option key={activity.id} value={activity.id}>
            {activity.projectName ? `${activity.projectName} Ã‚Â· ` : ""}
            {activity.title}
          </option>
        ))}
      </select>
      <select
        value={statusFilter}
        onChange={(event) => setStatusFilter(event.target.value)}
        className={`${fieldClass(isDark)} !w-auto !py-1.5 text-xs`}
      >
        {statusOptions.map((status) => (
          <option key={status} value={status}>
            {status === "ALL" ? "All statuses" : reportStatusLabel(status)}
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
        <span className="text-xs text-slate-400">Ã¢â€ â€™</span>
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

  const actionButtons = (item, kind) => {
    const isDaily = kind === "daily";
    const busy = actionBusyId === item.id;
    if (isDaily) {
      const isDraft = item.status === "DRAFT";
      const isReturned = item.status === "RETURNED";
      return (
        <div className="flex items-center justify-end gap-1">
          {isDraft && (
            <>
              <button
                onClick={(event) => {
                  event.stopPropagation();
                  setLogModal({ mode: "edit", log: item });
                }}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700"
                title="Edit draft"
              >
                <Pencil className="w-4 h-4" />
              </button>
              <button
                onClick={(event) => {
                  event.stopPropagation();
                  setDeleteError("");
                  setDeletingLog(item);
                }}
                className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                title="Delete draft"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <button
                onClick={(event) => {
                  event.stopPropagation();
                  submitLog(item);
                }}
                disabled={busy}
                className="p-1.5 rounded-lg text-teal-600 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/40 disabled:opacity-60"
                title="Submit to PM"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              </button>
            </>
          )}
          {isReturned && (
            <button
              onClick={(event) => {
                event.stopPropagation();
                setLogModal({ mode: "edit", log: item });
              }}
              className="p-1.5 rounded-lg text-teal-600 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/40"
              title="Edit and resubmit"
            >
              <Pencil className="w-4 h-4" />
            </button>
          )}
        </div>
      );
    }
    const isDraft = item.reviewStatus === "DRAFT";
    const isReturned = item.reviewStatus === "RETURNED";
    return (
      <div className="flex items-center justify-end gap-1">
        {isDraft && (
          <>
            <button
              onClick={(event) => {
                event.stopPropagation();
                openReportForm("edit", item);
              }}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700"
              title="Edit draft"
            >
              <Pencil className="w-4 h-4" />
            </button>
            <button
              onClick={(event) => {
                event.stopPropagation();
                setDeleteError("");
                setDeletingReport(item);
              }}
              className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
              title="Delete draft"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              onClick={(event) => {
                event.stopPropagation();
                submitReport(item);
              }}
              disabled={busy}
              className="p-1.5 rounded-lg text-teal-600 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/40 disabled:opacity-60"
              title="Submit to PM"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </button>
          </>
        )}
        {isReturned && (
          <button
            onClick={(event) => {
              event.stopPropagation();
              openReportForm("edit", item);
            }}
            className="p-1.5 rounded-lg text-teal-600 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/40"
            title="Edit and resubmit"
          >
            <Pencil className="w-4 h-4" />
          </button>
        )}
      </div>
    );
  };

  const reportDraftCount = reports.filter((r) => r.reviewStatus === "DRAFT").length;
  const reportPendingCount = reports.filter((r) => r.reviewStatus === "SUBMITTED").length;
  const reportApprovedCount = reports.filter((r) => r.reviewStatus === "APPROVED").length;
  const reportReturnedCount = reports.filter((r) => r.reviewStatus === "RETURNED").length;
  const kpiScope = tab === "DAILY" ? "daily logs" : tab === "WEEKLY" ? "weekly reports" : "monthly reports";
  const kpiCards = [
    {
      icon: FileText,
      label: "Drafts",
      value: tab === "DAILY" ? draftCount : reportDraftCount,
      hint: `Draft ${kpiScope}`,
      tone: "slate",
    },
    {
      icon: ClipboardCheck,
      label: "Submitted",
      value: tab === "DAILY" ? pendingCount : reportPendingCount,
      hint: "Awaiting PM review",
      tone: "amber",
    },
    {
      icon: CheckCircle2,
      label: "Approved",
      value: tab === "DAILY" ? approvedCount : reportApprovedCount,
      hint: "Reviewed and approved",
      tone: "emerald",
    },
    {
      icon: Undo2,
      label: "Returned",
      value: tab === "DAILY" ? returnedCount : reportReturnedCount,
      hint: "Needs correction",
      tone: "rose",
    },
  ];

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Site Diary &amp; Reports
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Record daily work, follow your Project Manager&apos;s review, and create weekly and
            monthly reports from approved daily logs.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start">
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold shadow-xs hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} /> Refresh
          </button>
          {tab === "DAILY" ? (
            <button
              onClick={() =>
                openLogForm(loggableActivities.length === 1 ? loggableActivities[0].id : "")
              }
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-teal-600 to-teal-600 hover:from-teal-500 hover:to-teal-500 text-white text-xs font-bold shadow-md shadow-teal-500/20 disabled:opacity-60"
            >
              <Plus className="w-4 h-4" /> Create Daily Log
            </button>
          ) : (
            <button
              onClick={() => openReportForm("create")}
              disabled={projects.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-teal-600 to-teal-600 hover:from-teal-500 hover:to-teal-500 text-white text-xs font-bold shadow-md shadow-teal-500/20 disabled:opacity-60"
            >
              <Plus className="w-4 h-4" /> Create{" "}
              {tab === "WEEKLY" ? "Weekly Report" : "Monthly Report"}
            </button>
          )}
        </div>
      </div>

      <KpiGrid>
        {kpiCards.map((card) => (
          <KpiCard
            key={card.label}
            icon={card.icon}
            label={card.label}
            value={card.value}
            hint={card.hint}
            tone={card.tone}
          />
        ))}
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

      {loadError && (
        <div className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
          <span>{loadError}</span>
          <button onClick={handleRefresh} className="underline text-[11px] font-black">
            Retry
          </button>
        </div>
      )}

      {tab === "DAILY" ? (
        loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin mb-2" />
            <span className="text-xs font-semibold">Loading your site diaryÃ¢â‚¬Â¦</span>
          </div>
        ) : (
          <>
            {returnedCount > 0 && (
              <div className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2.5 flex items-center gap-2">
                <Undo2 className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                <p className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                  {returnedCount} log{returnedCount > 1 ? "s were" : " was"} returned by your Project
                  Manager. View the feedback, correct and resubmit.
                </p>
                <button
                  onClick={() => setStatusFilter("RETURNED")}
                  className="ml-auto text-[11px] font-black text-rose-700 dark:text-rose-300 underline whitespace-nowrap"
                >
                  Show returned
                </button>
              </div>
            )}

            <div className={`${surfaceClass(isDark)} overflow-hidden`}>
              {renderFilters(false)}
              <div className="p-3">
                {filteredLogs.length === 0 ? (
                  <EmptyState
                    isDark={isDark}
                    icon={ClipboardList}
                    title={hasFilters ? "No logs match your filters" : "Your diary is empty"}
                    description={
                      hasFilters
                        ? "Try clearing the activity, status or date filters."
                        : "Create a daily log on an accepted activity to start your site diary."
                    }
                    action={
                      !hasFilters && loggableActivities.length > 0 ? (
                        <button
                          onClick={() => openLogForm()}
                          className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold"
                        >
                          <Plus className="w-4 h-4" /> Create Daily Log
                        </button>
                      ) : null
                    }
                  />
                ) : viewMode === "table" ? (
                  <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                    <table className="w-full text-left min-w-[880px]">
                      <thead className={isDark ? "bg-slate-900/60" : "bg-slate-50/80"}>
                        <tr className="text-[9px] uppercase tracking-wide text-slate-400">
                          <th className="py-2.5 px-3 font-black">Date</th>
                          <th className="py-2.5 px-3 font-black">Activity / Project</th>
                          <th className="py-2.5 px-3 font-black">Progress</th>
                          <th className="py-2.5 px-3 font-black">Status</th>
                          <th className="py-2.5 px-3 font-black">PM Feedback</th>
                          <th className="py-2.5 px-3 font-black text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {logsPagination.paginatedItems.map((log) => (
                          <tr
                            key={log.id}
                            onClick={() => setSelectedLog(log)}
                            className="cursor-pointer hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors align-top"
                          >
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                                {formatDate(log.workDate)}
                              </p>
                            </td>
                            <td className="py-2.5 px-3 max-w-[280px]">
                              <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                                {log.activity?.title}
                              </p>
                              <p className="text-[10px] text-slate-400 truncate">
                                {log.project?.projectCode ? `${log.project.projectCode} Ã‚Â· ` : ""}
                                {log.project?.projectName}
                              </p>
                              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                                {log.description}
                              </p>
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                                {log.quantityCompleted != null
                                  ? `${Number(log.quantityCompleted)} ${
                                      log.quantityUnit || log.activity?.quantityUnit || ""
                                    }`
                                  : `${log.reportedPercent ?? 0}%`}
                              </span>
                            </td>
                            <td className="py-2.5 px-3">
                              <Badge className={statusBadgeClass(log.status)}>
                                {reportStatusLabel(log.status)}
                              </Badge>
                            </td>
                            <td className="py-2.5 px-3 max-w-[220px]">
                              {log.status === "RETURNED" && log.reviewNotes ? (
                                <p className="text-[10px] text-rose-600 dark:text-rose-400 line-clamp-2">
                                  {log.reviewNotes}
                                </p>
                              ) : (
                                <span className="text-[10px] text-slate-400">Ã¢â‚¬â€</span>
                              )}
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="flex items-center justify-end gap-1">
                                <button
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    setSelectedLog(log);
                                  }}
                                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700"
                                  title="View daily log"
                                >
                                  <Eye className="w-4 h-4" />
                                </button>
                                {actionButtons(log, "daily")}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                    {logsPagination.paginatedItems.map((log) => (
                      <div
                        key={log.id}
                        className={`rounded-xl border p-3 flex flex-col gap-2.5 ${
                          isDark
                            ? "border-slate-800 bg-slate-900/40"
                            : "border-slate-200 bg-white"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                              {log.activity?.title}
                            </p>
                            <p className="text-[10px] text-slate-400 truncate">
                              {log.project?.projectName} Ã‚Â· {formatDate(log.workDate)}
                            </p>
                          </div>
                          <Badge className={statusBadgeClass(log.status)}>
                            {reportStatusLabel(log.status)}
                          </Badge>
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">
                          {log.description || "No work description yet."}
                        </p>
                        <div className="flex items-center justify-between text-[11px] font-bold text-slate-700 dark:text-slate-200">
                          <span>
                            {log.quantityCompleted != null
                              ? `${Number(log.quantityCompleted)} ${log.quantityUnit || ""}`
                              : `${log.reportedPercent ?? 0}%`}
                          </span>
                          {viewMode === "grid" && (
                            <span className="inline-flex items-center gap-1 text-slate-400 font-semibold">
                              <Users className="w-3 h-3" /> {log.workersCount ?? 0}
                            </span>
                          )}
                        </div>
                        {log.status === "RETURNED" && log.reviewNotes && (
                          <p className="text-[10px] text-rose-600 dark:text-rose-400 line-clamp-2">
                            PM: {log.reviewNotes}
                          </p>
                        )}
                        <div className="flex items-center justify-between gap-1 mt-auto pt-1">
                          <button
                            onClick={() => setSelectedLog(log)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
                          >
                            <Eye className="w-3.5 h-3.5" /> View
                          </button>
                          {actionButtons(log, "daily")}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {filteredLogs.length > 0 && (
                  <div className="mt-3 border-t border-slate-200/70 dark:border-slate-800">
                    <Pagination
                      page={logsPagination.page}
                      totalPages={logsPagination.totalPages}
                      totalItems={filteredLogs.length}
                      pageSize={logsPagination.pageSize}
                      onPageChange={logsPagination.setPage}
                      onPageSizeChange={logsPagination.setPageSize}
                      itemLabel="daily logs"
                      isDark={isDark}
                    />
                  </div>
                )}
              </div>
            </div>
          </>
        )
      ) : (
        <div className="space-y-4">
          <div className={`${surfaceClass(isDark)} overflow-hidden`}>
            {renderFilters(true)}
            <div className="p-3">
              {reportsLoading ? (
                <div className="flex items-center justify-center py-12 text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading reportsÃ¢â‚¬Â¦
                </div>
              ) : filteredReports.length === 0 ? (
                <EmptyState
                  isDark={isDark}
                  icon={tab === "WEEKLY" ? CalendarDays : CalendarRange}
                  title={
                    hasFilters
                      ? "No reports match your filters"
                      : `No ${tab === "WEEKLY" ? "weekly" : "monthly"} reports yet`
                  }
                  description={
                    hasFilters
                      ? "Try clearing the activity, status or date filters."
                      : "Create a report to summarize your approved daily logs for a period."
                  }
                  action={
                    !hasFilters ? (
                      <button
                        onClick={() => openReportForm("create")}
                        className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold"
                      >
                        <Plus className="w-4 h-4" /> Create{" "}
                        {tab === "WEEKLY" ? "Weekly Report" : "Monthly Report"}
                      </button>
                    ) : null
                  }
                />
              ) : viewMode === "table" ? (
                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left min-w-[880px]">
                    <thead className={isDark ? "bg-slate-900/60" : "bg-slate-50/80"}>
                      <tr className="text-[9px] uppercase tracking-wide text-slate-400">
                        <th className="py-2.5 px-3 font-black">Period</th>
                        <th className="py-2.5 px-3 font-black">Project</th>
                        <th className="py-2.5 px-3 font-black">Progress</th>
                        <th className="py-2.5 px-3 font-black">Status</th>
                        <th className="py-2.5 px-3 font-black">PM Feedback</th>
                        <th className="py-2.5 px-3 font-black text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {reportsPagination.paginatedItems.map((report) => (
                        <tr
                          key={report.id}
                          onClick={() => setSelectedReport(report)}
                          className="cursor-pointer hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors align-top"
                        >
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                              {formatDate(report.periodStart)} Ã¢â€ â€™ {formatDate(report.periodEnd)}
                            </p>
                            <p className="text-[10px] text-slate-400">
                              {(report.logCount ?? (report.entries || []).length) || 0} approved logs
                            </p>
                          </td>
                          <td className="py-2.5 px-3 max-w-[240px]">
                            <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                              {report.project?.projectName}
                            </p>
                            <p className="text-[10px] text-slate-400 truncate">
                              {report.project?.projectCode}
                            </p>
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap w-[150px]">
                            <ProgressBar value={report.progressPercent ?? 0} />
                          </td>
                          <td className="py-2.5 px-3">
                            <Badge className={statusBadgeClass(report.reviewStatus)}>
                              {reportStatusLabel(report.reviewStatus)}
                            </Badge>
                          </td>
                          <td className="py-2.5 px-3 max-w-[220px]">
                            {report.reviewStatus === "RETURNED" && report.reviewerNotes ? (
                              <p className="text-[10px] text-rose-600 dark:text-rose-400 line-clamp-2">
                                {report.reviewerNotes}
                              </p>
                            ) : (
                              <span className="text-[10px] text-slate-400">Ã¢â‚¬â€</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                onClick={(event) => {
                                  event.stopPropagation();
                                  setSelectedReport(report);
                                }}
                                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700"
                                title="View report"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              {actionButtons(report, "report")}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                  {reportsPagination.paginatedItems.map((report) => (
                    <div
                      key={report.id}
                      className={`rounded-xl border p-3 flex flex-col gap-2.5 ${
                        isDark ? "border-slate-800 bg-slate-900/40" : "border-slate-200 bg-white"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                            {report.reportTitle ||
                              `${tab === "WEEKLY" ? "Weekly" : "Monthly"} Report`}
                          </p>
                          <p className="text-[10px] text-slate-400 truncate">
                            {report.project?.projectName} Ã‚Â· {formatDate(report.periodStart)} Ã¢â€ â€™{" "}
                            {formatDate(report.periodEnd)}
                          </p>
                        </div>
                        <Badge className={statusBadgeClass(report.reviewStatus)}>
                          {reportStatusLabel(report.reviewStatus)}
                        </Badge>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-3 whitespace-pre-wrap">
                        {report.workCompleted}
                      </p>
                      <ProgressBar value={report.progressPercent ?? 0} />
                      {report.reviewStatus === "RETURNED" && report.reviewerNotes && (
                        <p className="text-[10px] text-rose-600 dark:text-rose-400 line-clamp-2">
                          PM: {report.reviewerNotes}
                        </p>
                      )}
                      <div className="flex items-center justify-between gap-1 mt-auto pt-1">
                        <button
                          onClick={() => setSelectedReport(report)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
                        >
                          <Eye className="w-3.5 h-3.5" /> View
                        </button>
                        {actionButtons(report, "report")}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {filteredReports.length > 0 && (
                <div className="mt-3 border-t border-slate-200/70 dark:border-slate-800">
                  <Pagination
                    page={reportsPagination.page}
                    totalPages={reportsPagination.totalPages}
                    totalItems={filteredReports.length}
                    pageSize={reportsPagination.pageSize}
                    onPageChange={reportsPagination.setPage}
                    onPageSizeChange={reportsPagination.setPageSize}
                    itemLabel={`${tab.toLowerCase()} reports`}
                    isDark={isDark}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {logModal && (
        <WorkLogFormModal
          activities={activities}
          projects={projects}
          initialActivityId={logModal.activityId || ""}
          log={logModal.mode === "edit" ? logModal.log : null}
          isDark={isDark}
          onClose={() => setLogModal(null)}
          onSaved={handleSavedLog}
        />
      )}

      {selectedLog && (
        <LogDetailModal
          log={selectedLog}
          isDark={isDark}
          busy={actionBusyId === selectedLog.id}
          onClose={() => setSelectedLog(null)}
          onEdit={() => {
            setLogModal({ mode: "edit", log: selectedLog });
            setSelectedLog(null);
          }}
          onDelete={() => {
            setDeleteError("");
            setDeletingLog(selectedLog);
          }}
          onSubmit={() => submitLog(selectedLog)}
        />
      )}

      {deletingLog && (
        <DeleteConfirmModal
          title="Delete draft daily log"
          message={`${deletingLog.activity?.title || "Activity"} Ã‚Â· ${formatDate(deletingLog.workDate)}`}
          isDark={isDark}
          busy={deleteBusy}
          error={deleteError}
          onCancel={() => setDeletingLog(null)}
          onConfirm={confirmDeleteLog}
        />
      )}

      {reportModal && (
        <ReportFormModal
          projects={projects}
          reportType={tab === "MONTHLY" ? "MONTHLY" : "WEEKLY"}
          initialReport={reportModal.mode === "edit" ? reportModal.report : null}
          isDark={isDark}
          onClose={() => setReportModal(null)}
          onSaved={handleSavedReport}
        />
      )}

      {selectedReport && (
        <ReportDetailModal
          report={selectedReport}
          isDark={isDark}
          busy={actionBusyId === selectedReport.id}
          onClose={() => setSelectedReport(null)}
          onEdit={() => openReportForm("edit", selectedReport)}
          onDelete={() => {
            setDeleteError("");
            setDeletingReport(selectedReport);
          }}
          onSubmit={() => submitReport(selectedReport)}
        />
      )}

      {deletingReport && (
        <DeleteConfirmModal
          title="Delete draft report"
          message={`${deletingReport.project?.projectName || "Project"} Ã‚Â· ${formatDate(
            deletingReport.periodStart
          )} Ã¢â€ â€™ ${formatDate(deletingReport.periodEnd)}`}
          isDark={isDark}
          busy={deleteBusy}
          error={deleteError}
          onCancel={() => setDeletingReport(null)}
          onConfirm={confirmDeleteReport}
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
