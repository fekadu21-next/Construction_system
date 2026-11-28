import React from "react";
import { RefreshCw } from "lucide-react";
import { CreateEditModal, DetailDrawer, FormField, StatusBadge } from "../../../components/common/index.js";
import { formatDate } from "../../../lib/format.js";

export function DailyActivityModal({
  isOpen,
  isEdit,
  form,
  setForm,
  error,
  projects,
  eligibleActivities,
  submitting,
  onProjectChange,
  onSelectTask,
  onClose,
  onSubmit,
}) {
  return (
    <CreateEditModal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? "Edit Daily Site Report" : "Create Daily Site Report"}
      submitLabel={isEdit ? "Save changes" : "Submit daily report"}
      submitting={submitting}
      onSubmit={onSubmit}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4">
        {error && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-semibold">
            {error}
          </div>
        )}

        <div className="space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">1. Basic Information</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Project" required>
              <select
                value={form.projectId}
                onChange={(e) => onProjectChange(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.projectName} ({p.projectCode})
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Report Date" required>
              <input
                type="date"
                value={form.activityDate}
                onChange={(e) => setForm((p) => ({ ...p, activityDate: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Related Activity (Optional)">
              <select
                value={form.taskId}
                onChange={(e) => onSelectTask(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
              >
                <option value="">None (Independent site diary event)</option>
                {eligibleActivities.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.taskName} ({t.progressPercent || 0}% current progress)
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Weather Conditions">
              <input
                type="text"
                value={form.weatherConditions}
                onChange={(e) => setForm((p) => ({ ...p, weatherConditions: e.target.value }))}
                placeholder="e.g. Clear, 24°C"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </FormField>
          </div>
        </div>

        <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">2. Work Details & Progress</h4>
          <FormField label="Work Performed Today" required>
            <textarea
              rows={3}
              value={form.workCompleted}
              onChange={(e) => setForm((p) => ({ ...p, workCompleted: e.target.value }))}
              placeholder="Detail exact physical accomplishments..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>

          <FormField label={`Current Cumulative Progress: ${form.progressAchieved}%`}>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min="0"
                max="100"
                value={form.progressAchieved}
                onChange={(e) => setForm((p) => ({ ...p, progressAchieved: Number(e.target.value) }))}
                className="flex-1 accent-blue-600"
              />
              <span className="w-12 text-center text-xs font-black text-blue-600 dark:text-cyan-400">
                {form.progressAchieved}%
              </span>
            </div>
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <FormField label="Labor Count">
              <input
                type="number"
                min="0"
                value={form.laborCount}
                onChange={(e) => setForm((p) => ({ ...p, laborCount: e.target.value }))}
                placeholder="Workers on site"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </FormField>
            <FormField label="Equipment Used">
              <input
                type="text"
                value={form.equipmentUsed}
                onChange={(e) => setForm((p) => ({ ...p, equipmentUsed: e.target.value }))}
                placeholder="e.g. CAT 320, Mixer"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </FormField>
            <FormField label="Materials Consumed">
              <input
                type="text"
                value={form.materialsUsed}
                onChange={(e) => setForm((p) => ({ ...p, materialsUsed: e.target.value }))}
                placeholder="e.g. 35 bags cement"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </FormField>
          </div>

          <FormField label="Safety Observations & PPE Compliance">
            <input
              type="text"
              value={form.safetyObservations}
              onChange={(e) => setForm((p) => ({ ...p, safetyObservations: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>

          <FormField label="Issues, Delays & Reasons (Optional)">
            <textarea
              rows={2}
              value={form.issues}
              onChange={(e) => setForm((p) => ({ ...p, issues: e.target.value }))}
              placeholder="Material shortage, weather, or subgrade conditions..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>
        </div>
      </div>
    </CreateEditModal>
  );
}

export function GeneratePeriodReportModal({
  isOpen,
  reportType,
  dateRange,
  form,
  setForm,
  error,
  aggregating,
  submitting,
  onClose,
  onSubmit,
}) {
  return (
    <CreateEditModal
      isOpen={isOpen}
      onClose={onClose}
      title={
        reportType === "WEEKLY"
          ? "Generate & Submit Weekly Progress Report"
          : "Generate & Submit Monthly Progress Report"
      }
      submitLabel="Submit report to project manager"
      submitting={submitting || aggregating}
      onSubmit={onSubmit}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4">
        {error && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-semibold">
            {error}
          </div>
        )}

        <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 text-blue-900 dark:text-blue-200 text-xs flex items-center justify-between">
          <div>
            <span className="font-bold">Period Range: </span>
            <span>
              {dateRange.startDate} to {dateRange.endDate}
            </span>
          </div>
          {aggregating && (
            <span className="inline-flex items-center gap-1 font-bold text-blue-600 dark:text-cyan-400">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Aggregating...
            </span>
          )}
        </div>

        <FormField label="Report Title" required>
          <input
            type="text"
            value={form.reportTitle}
            onChange={(e) => setForm((p) => ({ ...p, reportTitle: e.target.value }))}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
          />
        </FormField>

        <FormField label="Summary of Work Completed (Auto-compiled from Daily Logs)" required>
          <textarea
            rows={4}
            value={form.workCompleted}
            onChange={(e) => setForm((p) => ({ ...p, workCompleted: e.target.value }))}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
          />
        </FormField>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField label="Overall Progress Achieved (%)">
            <input
              type="text"
              value={form.reportedProgress}
              onChange={(e) => setForm((p) => ({ ...p, reportedProgress: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
            />
          </FormField>
          <FormField label="Average Daily Labor Count">
            <input
              type="number"
              min="0"
              value={form.laborCount}
              onChange={(e) => setForm((p) => ({ ...p, laborCount: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>
        </div>

        <FormField label="Delays, Roadblocks & Issues Encountered">
          <textarea
            rows={2}
            value={form.issuesOrDelays}
            onChange={(e) => setForm((p) => ({ ...p, issuesOrDelays: e.target.value }))}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
          />
        </FormField>
      </div>
    </CreateEditModal>
  );
}

export function SiteActivityDetailDrawer({ activity, projectName, onClose }) {
  return (
    <DetailDrawer
      isOpen={Boolean(activity)}
      onClose={onClose}
      title="Daily Site Diary Record"
      subtitle={`Date: ${formatDate(activity?.activityDate)}`}
    >
      {activity && (
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
            <div>
              <div className="text-[10px] text-slate-500">Project</div>
              <div className="font-bold text-slate-800 dark:text-slate-200">
                {activity.project?.projectName || projectName}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500">Daily Progress</div>
              <div className="font-bold text-blue-600 dark:text-cyan-400">{activity.progressAchieved ?? 0}%</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500">Related Activity</div>
              <div className="font-bold text-slate-800 dark:text-slate-200">
                {activity.task?.taskName || activity.scheduleActivity?.taskName || "Independent Diary"}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500">Labor on Site</div>
              <div className="font-semibold text-slate-700 dark:text-slate-300">
                {activity.laborCount ? `${activity.laborCount} Workers` : "—"}
              </div>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-1">
            <div className="font-bold text-slate-800 dark:text-slate-200">Work Completed</div>
            <p className="text-slate-600 dark:text-slate-400 whitespace-pre-wrap">{activity.workCompleted}</p>
          </div>

          <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
            <div>
              <div className="font-bold text-slate-700 dark:text-slate-300">Equipment Used</div>
              <p className="text-slate-500">{activity.equipmentUsed || "—"}</p>
            </div>
            <div>
              <div className="font-bold text-slate-700 dark:text-slate-300">Materials Used</div>
              <p className="text-slate-500">{activity.materialsUsed || "—"}</p>
            </div>
          </div>

          {activity.issues && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200 space-y-1">
              <div className="font-bold">Issues & Delays</div>
              <p>{activity.issues}</p>
            </div>
          )}
        </div>
      )}
    </DetailDrawer>
  );
}

export function ExecutiveReportDrawer({ report, onClose }) {
  return (
    <DetailDrawer
      isOpen={Boolean(report)}
      onClose={onClose}
      title={report?.reportTitle || "Progress Report Details"}
      subtitle={`Submitted: ${formatDate(report?.createdAt)}`}
    >
      {report && (
        <div className="space-y-4 text-xs">
          <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
            <div>
              <div className="text-[10px] text-slate-500">Review Status</div>
              <StatusBadge status={report.reviewStatus} />
            </div>
            <div className="text-right">
              <div className="text-[10px] text-slate-500">Progress</div>
              <div className="font-bold text-blue-600 dark:text-cyan-400">{report.reportedProgress}</div>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-1">
            <div className="font-bold text-slate-800 dark:text-slate-200">Executive Summary of Accomplishments</div>
            <p className="text-slate-600 dark:text-slate-400 whitespace-pre-wrap">{report.workCompleted}</p>
          </div>

          {report.reviewerNotes && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-amber-900 dark:text-amber-200 space-y-1">
              <div className="font-bold">Project Manager Review Comments</div>
              <p>{report.reviewerNotes}</p>
            </div>
          )}
        </div>
      )}
    </DetailDrawer>
  );
}
