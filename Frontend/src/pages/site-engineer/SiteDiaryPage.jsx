import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Clock,
  Eye,
  FileText,
  HardHat,
  Layers,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Undo2,
  Users,
  X,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { siteEngineerService } from "../../services/siteEngineerService.js";
import {
  ACTIVITY_STATUS_STYLES,
  Badge,
  EmptyState,
  LOG_STATUS_STYLES,
  Modal,
  PRIORITY_STYLES,
  ProgressBar,
  fieldClass,
  formatDate,
  label,
  surfaceClass,
} from "../../components/schedule/scheduleUi.jsx";
import WorkReportsPanel from "../../components/project-manager/schedule/WorkReportsPanel.jsx";

const TABS = [
  { key: "DAILY", label: "Daily logs", icon: ClipboardList },
  { key: "WEEKLY", label: "Weekly report", icon: CalendarDays },
  { key: "MONTHLY", label: "Monthly report", icon: CalendarRange },
];

const STATUS_OPTIONS = ["ALL", "PENDING_REVIEW", "APPROVED", "RETURNED"];

const siteToday = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Addis_Ababa",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

function StatChip({ icon: Icon, caption, value, tone = "blue" }) {
  const tones = {
    blue: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-900",
    emerald:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900",
    rose: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900",
    amber:
      "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900",
  };
  return (
    <div className={`rounded-xl border px-3 py-2.5 ${tones[tone]}`}>
      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide opacity-80">
        <Icon className="w-3.5 h-3.5" />
        {caption}
      </div>
      <p className="text-lg font-black leading-tight mt-0.5 tabular-nums">{value}</p>
    </div>
  );
}

function WorkLogFormModal({ activities, initialActivityId, log, isDark, onClose, onSaved }) {
  const editing = Boolean(log);
  const [activityId, setActivityId] = useState(
    initialActivityId || log?.activityId || ""
  );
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
  const [materials, setMaterials] = useState([]);
  const [loadedActivityId, setLoadedActivityId] = useState("");
  const [usageRows, setUsageRows] = useState({});

  const activity = useMemo(() => {
    if (log) {
      return (
        activities.find((item) => item.id === log.activityId) || {
          id: log.activityId,
          title: log.activity?.title || "Activity",
          isMeasurable: log.activity?.isMeasurable,
          plannedQuantity: null,
          quantityUnit: log.activity?.quantityUnit,
        }
      );
    }
    return activities.find((item) => item.id === activityId) || null;
  }, [activities, activityId, log]);

  const options = useMemo(
    () =>
      activities.filter(
        (item) => item.canLog || item.id === activityId || item.id === initialActivityId
      ),
    [activities, activityId, initialActivityId]
  );

  useEffect(() => {
    if (editing || !activityId) return undefined;
    let active = true;
    siteEngineerService.getActivityMaterials(activityId).then((result) => {
      if (!active) return;
      setMaterials(result.success ? result.data?.materials || [] : []);
      setUsageRows({});
      setLoadedActivityId(activityId);
    });
    return () => {
      active = false;
    };
  }, [activityId, editing]);

  const materialsLoading = Boolean(activityId) && loadedActivityId !== activityId;

  const usableMaterials = useMemo(
    () => materials.filter((item) => item.remaining > 0),
    [materials]
  );

  const updateUsage = (materialId, field, value) =>
    setUsageRows((prev) => ({
      ...prev,
      [materialId]: { used: "", damaged: "", returned: "", ...prev[materialId], [field]: value },
    }));

  const update = (field) => (event) =>
    setForm((prev) => ({ ...prev, [field]: event.target.value }));

  const handleActivityChange = (event) => {
    setActivityId(event.target.value);
    setForm((prev) => ({ ...prev, quantityCompleted: "", reportedPercent: "" }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    if (!activity) return setError("Select the activity you worked on.");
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
    const usageLines = [];
    if (!editing) {
      for (const material of usableMaterials) {
        const row = usageRows[material.materialId] || {};
        const used = Number(row.used) || 0;
        const damaged = Number(row.damaged) || 0;
        const returned = Number(row.returned) || 0;
        if (used < 0 || damaged < 0 || returned < 0) return setError("Material quantities cannot be negative.");
        if (used + damaged + returned === 0) continue;
        if (used + damaged > material.remaining) {
          return setError(
            `Only ${material.remaining} ${material.unit} of ${material.materialName} is available on this activity.`
          );
        }
        usageLines.push({
          materialId: material.materialId,
          quantity: used,
          wastedQuantity: damaged,
          returnedQuantity: returned,
        });
      }
    }

    setSaving(true);
    const result = editing
      ? await siteEngineerService.updateWorkLog(log.id, payload)
      : await siteEngineerService.createWorkLog(activityId, payload);

    let usageMessage = "";
    if (result.success && usageLines.length > 0) {
      const usageResult = await siteEngineerService.recordActivityMaterialUsage(activityId, {
        items: usageLines,
      });
      if (!usageResult.success) {
        usageMessage = ` Work log saved, but material usage failed: ${usageResult.error}`;
      }
    }
    setSaving(false);

    if (result.success) {
      onSaved(`${result.message || "Work log saved."}${usageMessage}`);
    } else {
      setError(result.error || "Unable to save the work log.");
    }
  };

  return (
    <Modal
      isDark={isDark}
      title={editing ? "Edit daily work log" : "Record daily work"}
      subtitle={
        editing
          ? activity?.title
          : "Logs go to your Project Manager for review before counting toward progress."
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
          <button
            type="submit"
            form="work-log-form"
            disabled={saving || !activity}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold disabled:opacity-60"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {editing ? "Resubmit log" : "Submit for review"}
          </button>
        </>
      }
    >
      <form id="work-log-form" onSubmit={handleSubmit} className="space-y-3.5">
        {!editing && (
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Activity
            </label>
            <select
              value={activityId}
              onChange={handleActivityChange}
              className={fieldClass(isDark)}
            >
              <option value="">
                {options.length ? "Select an activity…" : "No activities open for logging"}
              </option>
              {options.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.project?.projectCode ? `${item.project.projectCode} · ` : ""}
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
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Work date
            </label>
            <input
              type="date"
              value={form.workDate}
              max={siteToday()}
              onChange={update("workDate")}
              className={fieldClass(isDark)}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Workers on task
            </label>
            <input
              type="number"
              min="0"
              value={form.workersCount}
              onChange={update("workersCount")}
              className={fieldClass(isDark)}
            />
          </div>
        </div>

        {activity?.isMeasurable ? (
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
              className={fieldClass(isDark)}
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
              className={fieldClass(isDark)}
              placeholder="e.g. 25"
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
            Work description
          </label>
          <textarea
            rows={3}
            value={form.description}
            onChange={update("description")}
            className={fieldClass(isDark)}
            placeholder="What was completed today, by which team and location?"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Equipment used
            </label>
            <input
              value={form.equipmentUsed}
              onChange={update("equipmentUsed")}
              className={fieldClass(isDark)}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Problems / delays
            </label>
            <input
              value={form.problemsDelays}
              onChange={update("problemsDelays")}
              className={fieldClass(isDark)}
            />
          </div>
        </div>

        {!editing && activityId && (
          <div className={`p-3 rounded-xl border ${isDark ? "border-slate-800 bg-slate-900/40" : "border-slate-200 bg-slate-50"}`}>
            <p className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 mb-1.5">
              <Layers className="w-3.5 h-3.5" /> Material usage today (optional)
            </p>
            {materialsLoading ? (
              <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
                <Loader2 className="w-3 h-3 animate-spin" /> Loading allocated materials...
              </p>
            ) : usableMaterials.length === 0 ? (
              <p className="text-[11px] text-slate-500">
                No approved material remains for this activity. Request resources from the Resources tab in My Activities.
              </p>
            ) : (
              <div className="space-y-1.5">
                {usableMaterials.map((material) => {
                  const row = usageRows[material.materialId] || {};
                  return (
                    <div key={material.materialId} className="grid grid-cols-[1fr_repeat(3,68px)] items-center gap-1.5">
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200 truncate">
                          {material.materialName}
                        </p>
                        <p className="text-[10px] text-slate-500">
                          {material.remaining} {material.unit} available
                        </p>
                      </div>
                      {[
                        ["used", "Used"],
                        ["damaged", "Damaged"],
                        ["returned", "Returned"],
                      ].map(([field, title]) => (
                        <input
                          key={field}
                          type="number"
                          min="0"
                          step="0.01"
                          value={row[field] ?? ""}
                          onChange={(event) => updateUsage(material.materialId, field, event.target.value)}
                          placeholder={title}
                          title={`${title} (${material.unit})`}
                          className={`${fieldClass(isDark)} !px-2 !py-1 text-xs`}
                        />
                      ))}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <div>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
            Photo links (optional, comma separated)
          </label>
          <input
            value={form.photoUrlsText}
            onChange={update("photoUrlsText")}
            className={fieldClass(isDark)}
            placeholder="https://…"
          />
        </div>

        {error && (
          <div className="flex items-start gap-2 text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-xl p-3">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}
      </form>
    </Modal>
  );
}

function LogDetailModal({ log, isDark, onClose, onEdit, onDelete, onOpenActivity }) {
  if (!log) return null;
  const editable = ["PENDING_REVIEW", "RETURNED"].includes(log.status);
  return (
    <Modal
      isDark={isDark}
      title={log.activity?.title || "Daily work log"}
      subtitle={`${log.project?.projectCode ? `${log.project.projectCode} · ` : ""}${
        log.project?.projectName || "Project"
      } · ${formatDate(log.workDate)}`}
      onClose={onClose}
      maxWidth="max-w-2xl"
      footer={
        <>
          {onOpenActivity && (
            <button
              type="button"
              onClick={onOpenActivity}
              className="mr-auto inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <FileText className="w-3.5 h-3.5" /> Activity details
            </button>
          )}
          {editable && (
            <>
              <button
                type="button"
                onClick={onDelete}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete
              </button>
              <button
                type="button"
                onClick={onEdit}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500"
              >
                <Pencil className="w-3.5 h-3.5" /> Edit & resubmit
              </button>
            </>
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
          <Badge className={LOG_STATUS_STYLES[log.status] || ""}>{label(log.status)}</Badge>
          <Badge className="bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
            {formatDate(log.workDate)}
          </Badge>
          <Badge className="bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-900">
            {log.quantityCompleted != null
              ? `${Number(log.quantityCompleted)} ${log.quantityUnit || log.activity?.quantityUnit || ""}`
              : `${log.reportedPercent ?? 0}%`}
          </Badge>
          <Badge className="bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
            <Users className="w-3 h-3" /> {log.workersCount ?? 0} workers
          </Badge>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
          <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
            Work performed
          </p>
          <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200 mt-1 whitespace-pre-wrap">
            {log.description}
          </p>
        </div>

        {(log.equipmentUsed || log.problemsDelays) && (
          <div className="grid sm:grid-cols-2 gap-3">
            {log.equipmentUsed && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                  Equipment used
                </p>
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 mt-1">
                  {log.equipmentUsed}
                </p>
              </div>
            )}
            {log.problemsDelays && (
              <div className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wide text-rose-600 dark:text-rose-400">
                  Problems / delays
                </p>
                <p className="text-xs font-semibold text-rose-700 dark:text-rose-300 mt-1">
                  {log.problemsDelays}
                </p>
              </div>
            )}
          </div>
        )}

        {Array.isArray(log.photoUrls) && log.photoUrls.length > 0 && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Photos</p>
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              {log.photoUrls.map((url, index) => (
                <a
                  key={`${log.id}-photo-${index}`}
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-blue-600 dark:text-blue-300 hover:underline"
                >
                  Photo {index + 1}
                </a>
              ))}
            </div>
          </div>
        )}

        {log.reviewNotes && (
          <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300">
              Project Manager note
            </p>
            <p className="text-xs font-semibold text-amber-800 dark:text-amber-200 mt-1">
              {log.reviewNotes}
            </p>
          </div>
        )}
      </div>
    </Modal>
  );
}

function DeleteLogModal({ log, isDark, busy, error, onCancel, onConfirm }) {
  return (
    <Modal
      isDark={isDark}
      title="Delete work log"
      subtitle={`${log.activity?.title || "Activity"} · ${formatDate(log.workDate)}`}
      onClose={onCancel}
      maxWidth="max-w-md"
      footer={
        <>
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Keep log
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-500 disabled:opacity-60"
          >
            {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Delete log
          </button>
        </>
      }
    >
      <div className="flex items-start gap-3">
        <div className="h-10 w-10 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
          <Trash2 className="w-5 h-5" />
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          This removes the log from your Project Manager&apos;s review queue. Progress already
          approved from earlier logs is not affected. This cannot be undone.
        </p>
      </div>
      {error && <p className="mt-3 text-xs font-semibold text-rose-600">{error}</p>}
    </Modal>
  );
}

function ActivityDetailModal({ activityId, isDark, logs, onClose, onLogWork }) {
  const [activity, setActivity] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      const result = await siteEngineerService.getScheduleActivity(activityId);
      if (!active) return;
      if (result.success) {
        setActivity(result.data);
        setError("");
      } else {
        setError(result.error || "Unable to load the activity.");
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [activityId]);

  const activityLogs = useMemo(
    () => logs.filter((log) => log.activityId === activityId),
    [logs, activityId]
  );

  return (
    <Modal
      isDark={isDark}
      title={activity?.title || "Activity details"}
      subtitle={
        activity
          ? `${activity.project?.projectCode ? `${activity.project.projectCode} · ` : ""}${
              activity.project?.projectName || ""
            }`
          : "Loading…"
      }
      onClose={onClose}
      maxWidth="max-w-2xl"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Close
          </button>
          {activity?.canLog && (
            <button
              type="button"
              onClick={() => onLogWork(activity.id)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500"
            >
              <Plus className="w-3.5 h-3.5" /> Log work
            </button>
          )}
        </>
      }
    >
      {loading ? (
        <div className="flex items-center justify-center py-10 text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading activity…
        </div>
      ) : !activity ? (
        <p className="text-sm text-rose-600">{error || "Activity not found."}</p>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge className={ACTIVITY_STATUS_STYLES[activity.status]}>
              {label(activity.status)}
            </Badge>
            <Badge className={PRIORITY_STYLES[activity.priority]}>{activity.priority}</Badge>
            {!activity.dependenciesReady && (
              <Badge className="bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
                <Clock className="w-2.5 h-2.5" /> Waiting
              </Badge>
            )}
          </div>

          <ProgressBar
            value={activity.progressPercent}
            tone={activity.progressPercent >= 100 ? "emerald" : "blue"}
          />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Start</p>
              <p className="text-xs font-bold text-slate-800 dark:text-slate-100 mt-0.5">
                {formatDate(activity.plannedStartDate)}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Due</p>
              <p
                className={`text-xs font-bold mt-0.5 ${
                  activity.isOverdue ? "text-rose-600" : "text-slate-800 dark:text-slate-100"
                }`}
              >
                {formatDate(activity.plannedEndDate)}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Planned</p>
              <p className="text-xs font-bold text-slate-800 dark:text-slate-100 mt-0.5">
                {activity.isMeasurable
                  ? `${activity.plannedQuantity ?? "—"} ${activity.quantityUnit || ""}`
                  : "Non-measurable"}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                Milestone
              </p>
              <p className="text-xs font-bold text-slate-800 dark:text-slate-100 mt-0.5 truncate">
                {activity.milestone?.milestoneName || "—"}
              </p>
            </div>
          </div>

          {activity.description && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Scope</p>
              <p className="text-xs text-slate-700 dark:text-slate-200 mt-1 whitespace-pre-wrap">
                {activity.description}
              </p>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-3 text-xs">
            <div
              className={`p-3 rounded-xl border ${
                isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-200 bg-slate-50"
              }`}
            >
              <p className="font-bold text-slate-700 dark:text-slate-200 mb-1.5 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5" /> Prerequisites
              </p>
              {(activity.dependencies || []).length === 0 ? (
                <p className="text-slate-500">No prerequisites.</p>
              ) : (
                <ul className="space-y-1">
                  {activity.dependencies.map((dep) => (
                    <li key={dep.id} className="flex items-center justify-between gap-2">
                      <span className="truncate text-slate-600 dark:text-slate-300">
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
            <div
              className={`p-3 rounded-xl border ${
                isDark ? "border-slate-800 bg-slate-900/50" : "border-slate-200 bg-slate-50"
              }`}
            >
              <p className="font-bold text-slate-700 dark:text-slate-200 mb-1.5 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" /> Site team
              </p>
              <ul className="space-y-1">
                {(activity.assignees || []).map((assignee) => (
                  <li key={assignee.id} className="flex items-center justify-between gap-2">
                    <span className="truncate text-slate-600 dark:text-slate-300">
                      {assignee.siteEngineer?.fullName}
                      {assignee.isLead ? " (Lead)" : ""}
                    </span>
                    <span className="text-[10px] font-bold text-slate-500">
                      {assignee.acceptanceStatus === "ACCEPTED" ? "Accepted" : "Pending"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div>
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500 mb-1.5">
              Your logs on this activity
            </p>
            {activityLogs.length === 0 ? (
              <p className="text-xs text-slate-500">No logs recorded yet.</p>
            ) : (
              <div className="space-y-1.5 max-h-44 overflow-y-auto">
                {activityLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 px-2.5 py-1.5"
                  >
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      {formatDate(log.workDate)}
                    </span>
                    <Badge className={LOG_STATUS_STYLES[log.status]}>{label(log.status)}</Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}

export default function SiteDiaryPage() {
  const { isDark } = useTheme();
  const [searchParams] = useSearchParams();
  const initialActivityId = searchParams.get("activityId") || "";
  const initialOpenLog = searchParams.get("log") === "1";

  const [tab, setTab] = useState("DAILY");
  const [projects, setProjects] = useState([]);
  const [activities, setActivities] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState("");

  const [search, setSearch] = useState("");
  const [projectFilter, setProjectFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const [logModal, setLogModal] = useState(null);
  const [selectedLog, setSelectedLog] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [activityFocus, setActivityFocus] = useState("");
  const [toast, setToast] = useState(null);

  const toastTimer = useRef(null);

  const notify = useCallback((type, message) => {
    setToast({ type, message });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3800);
  }, []);

  useEffect(() => () => clearTimeout(toastTimer.current), []);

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
          } else {
            setActivityFocus(initialActivityId);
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

  const reloadDiary = useCallback(async () => {
    const result = await siteEngineerService.getSiteDiary({ force: true });
    if (result.success) {
      setActivities(result.data?.activities || []);
      setLogs(result.data?.logs || []);
      setProjects(result.data?.projects || []);
      return true;
    }
    return false;
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    const ok = await reloadDiary();
    if (!ok) setLoadError("Unable to refresh your site diary.");
    else setLoadError("");
    setRefreshing(false);
  };

  const pendingCount = useMemo(
    () => logs.filter((log) => log.status === "PENDING_REVIEW").length,
    [logs]
  );
  const approvedCount = useMemo(
    () => logs.filter((log) => log.status === "APPROVED").length,
    [logs]
  );
  const returnedCount = useMemo(
    () => logs.filter((log) => log.status === "RETURNED").length,
    [logs]
  );
  const workerDays = useMemo(
    () => logs.reduce((total, log) => total + Number(log.workersCount || 0), 0),
    [logs]
  );
  const loggableActivities = useMemo(
    () => activities.filter((activity) => activity.canLog),
    [activities]
  );

  const filteredLogs = useMemo(() => {
    const term = search.trim().toLowerCase();
    return logs.filter((log) => {
      if (projectFilter !== "ALL" && log.projectId !== projectFilter) return false;
      if (statusFilter !== "ALL" && log.status !== statusFilter) return false;
      if (from && log.workDate < from) return false;
      if (to && log.workDate > to) return false;
      if (!term) return true;
      return [log.activity?.title, log.project?.projectName, log.project?.projectCode, log.description, log.equipmentUsed, log.problemsDelays]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term));
    });
  }, [logs, projectFilter, statusFilter, from, to, search]);

  const hasFilters =
    projectFilter !== "ALL" || statusFilter !== "ALL" || search.trim() || from || to;

  const resetFilters = () => {
    setProjectFilter("ALL");
    setStatusFilter("ALL");
    setSearch("");
    setFrom("");
    setTo("");
  };

  const handleSaved = async (message) => {
    setLogModal(null);
    setSelectedLog(null);
    notify("success", message || "Work log submitted for review.");
    await reloadDiary();
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    setDeleteError("");
    const result = await siteEngineerService.deleteWorkLog(deleting.id);
    setDeleteBusy(false);
    if (result.success) {
      setDeleting(null);
      setSelectedLog(null);
      notify("success", result.message || "Work log deleted.");
      await reloadDiary();
    } else {
      setDeleteError(result.error || "Unable to delete the work log.");
    }
  };

  const openLogForm = (activityId = "") => {
    setActivityFocus("");
    setSelectedLog(null);
    setLogModal({ mode: "create", activityId });
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Site Diary &amp; Reports
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Record daily work, follow your Project Manager&apos;s review, and read weekly and
            monthly reports built from approved logs.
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
          <button
            onClick={() => openLogForm(loggableActivities.length === 1 ? loggableActivities[0].id : "")}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold shadow-md shadow-blue-500/20 disabled:opacity-60"
          >
            <Plus className="w-4 h-4" /> New work log
          </button>
        </div>
      </div>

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
              onClick={() => setTab(item.key)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold ${
                active
                  ? "bg-blue-600 text-white"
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
            <span className="text-xs font-semibold">Loading your site diary…</span>
          </div>
        ) : (
          <>
            {returnedCount > 0 && (
              <div className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2.5 flex items-center gap-2">
                <Undo2 className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                <p className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                  {returnedCount} log{returnedCount > 1 ? "s were" : " was"} returned by your Project
                  Manager. Correct and resubmit to keep verified progress up to date.
                </p>
                <button
                  onClick={() => setStatusFilter("RETURNED")}
                  className="ml-auto text-[11px] font-black text-rose-700 dark:text-rose-300 underline whitespace-nowrap"
                >
                  Fix returned
                </button>
              </div>
            )}

            {pendingCount > 0 && statusFilter !== "PENDING_REVIEW" && (
              <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 px-3.5 py-2.5 flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                  {pendingCount} log{pendingCount > 1 ? "s are" : " is"} awaiting Project Manager
                  review. Only approved work counts toward activity progress.
                </p>
                <button
                  onClick={() => setStatusFilter("PENDING_REVIEW")}
                  className="ml-auto text-[11px] font-black text-amber-700 dark:text-amber-300 underline whitespace-nowrap"
                >
                  Show pending
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <StatChip icon={ClipboardCheck} caption="Pending review" value={pendingCount} tone="amber" />
              <StatChip icon={CheckCircle2} caption="Approved" value={approvedCount} tone="emerald" />
              <StatChip icon={Undo2} caption="Returned" value={returnedCount} tone="rose" />
              <StatChip icon={Users} caption="Worker-days" value={workerDays} />
            </div>

            <div className={`${surfaceClass(isDark)} overflow-hidden`}>
              <div className="flex flex-wrap items-center gap-2 p-3 border-b border-slate-200/70 dark:border-slate-800">
                <div className="relative flex-1 min-w-[180px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search logs, activities, equipment or problems…"
                    className={`${fieldClass(isDark)} !pl-8 !py-1.5 text-xs`}
                  />
                </div>
                <select
                  value={projectFilter}
                  onChange={(event) => setProjectFilter(event.target.value)}
                  className={`${fieldClass(isDark)} !w-auto min-w-[160px] !py-1.5 text-xs`}
                >
                  <option value="ALL">All projects</option>
                  {projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.projectCode ? `${project.projectCode} · ` : ""}
                      {project.projectName}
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
                      {status === "ALL" ? "All statuses" : label(status)}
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
                  <span className="text-xs text-slate-400">→</span>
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
              </div>

              <div className="p-3">
                {filteredLogs.length === 0 ? (
                  <EmptyState
                    isDark={isDark}
                    icon={ClipboardList}
                    title={hasFilters ? "No logs match your filters" : "Your diary is empty"}
                    description={
                      hasFilters
                        ? "Try clearing the search, status, project, or date filters."
                        : "Record today's work on an accepted activity to start building your site diary."
                    }
                    action={
                      !hasFilters && loggableActivities.length > 0 ? (
                        <button
                          onClick={() => openLogForm()}
                          className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold"
                        >
                          <Plus className="w-4 h-4" /> Record first log
                        </button>
                      ) : null
                    }
                  />
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                    <table className="w-full text-left min-w-[920px]">
                      <thead className={isDark ? "bg-slate-900/60" : "bg-slate-50/80"}>
                        <tr className="text-[9px] uppercase tracking-wide text-slate-400">
                          <th className="py-2.5 px-3 font-black">Work date</th>
                          <th className="py-2.5 px-3 font-black">Activity / Project</th>
                          <th className="py-2.5 px-3 font-black">Progress</th>
                          <th className="py-2.5 px-3 font-black">Workforce</th>
                          <th className="py-2.5 px-3 font-black">Status</th>
                          <th className="py-2.5 px-3 font-black text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {filteredLogs.map((log) => (
                          <tr
                            key={log.id}
                            onClick={() => setSelectedLog(log)}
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
                            <td className="py-2.5 px-3 max-w-[300px]">
                              <button
                                onClick={(event) => {
                                  event.stopPropagation();
                                  setActivityFocus(log.activityId);
                                }}
                                className="text-xs font-semibold text-slate-800 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400 truncate text-left"
                              >
                                {log.activity?.title}
                              </button>
                              <p className="text-[10px] text-slate-400 truncate">
                                {log.project?.projectCode ? `${log.project.projectCode} · ` : ""}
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
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                <HardHat className="w-3.5 h-3.5 text-slate-400" />
                                {log.workersCount ?? 0}
                              </span>
                              {log.equipmentUsed && (
                                <p className="text-[10px] text-slate-400 truncate max-w-[130px]">
                                  {log.equipmentUsed}
                                </p>
                              )}
                            </td>
                            <td className="py-2.5 px-3">
                              <Badge className={LOG_STATUS_STYLES[log.status] || ""}>
                                {label(log.status)}
                              </Badge>
                              {log.reviewNotes && log.status === "RETURNED" && (
                                <p className="text-[10px] text-rose-500 mt-1 max-w-[150px] line-clamp-1">
                                  {log.reviewNotes}
                                </p>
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
                                  title="View work log"
                                  aria-label="View work log"
                                >
                                  <Eye className="w-4 h-4" />
                                </button>
                                {["PENDING_REVIEW", "RETURNED"].includes(log.status) && (
                                  <>
                                    <button
                                      onClick={(event) => {
                                        event.stopPropagation();
                                        setLogModal({ mode: "edit", log });
                                      }}
                                      className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700"
                                      title="Edit and resubmit"
                                      aria-label="Edit work log"
                                    >
                                      <Pencil className="w-4 h-4" />
                                    </button>
                                    <button
                                      onClick={(event) => {
                                        event.stopPropagation();
                                        setDeleteError("");
                                        setDeleting(log);
                                      }}
                                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                      title="Delete work log"
                                      aria-label="Delete work log"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </>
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
            </div>
          </>
        )
      ) : (
        <div className={`${surfaceClass(isDark)} p-4`}>
          <WorkReportsPanel
            key={tab}
            isDark={isDark}
            projects={projects}
            initialPeriod={tab}
            lockPeriod
            fetchReports={siteEngineerService.getWorkReports}
          />
        </div>
      )}

      {logModal && (
        <WorkLogFormModal
          activities={activities}
          initialActivityId={logModal.activityId || ""}
          log={logModal.mode === "edit" ? logModal.log : null}
          isDark={isDark}
          onClose={() => setLogModal(null)}
          onSaved={handleSaved}
        />
      )}

      {selectedLog && (
        <LogDetailModal
          log={selectedLog}
          isDark={isDark}
          onClose={() => setSelectedLog(null)}
          onOpenActivity={() => {
            setActivityFocus(selectedLog.activityId);
            setSelectedLog(null);
          }}
          onEdit={() => {
            setLogModal({ mode: "edit", log: selectedLog });
            setSelectedLog(null);
          }}
          onDelete={() => {
            setDeleteError("");
            setDeleting(selectedLog);
          }}
        />
      )}

      {deleting && (
        <DeleteLogModal
          log={deleting}
          isDark={isDark}
          busy={deleteBusy}
          error={deleteError}
          onCancel={() => setDeleting(null)}
          onConfirm={confirmDelete}
        />
      )}

      {activityFocus && (
        <ActivityDetailModal
          activityId={activityFocus}
          isDark={isDark}
          logs={logs}
          onClose={() => setActivityFocus("")}
          onLogWork={openLogForm}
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
