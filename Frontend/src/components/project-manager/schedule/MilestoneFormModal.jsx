import { useEffect, useMemo, useState } from "react";
import { projectManagerService } from "../../../services/projectManagerService.js";
import { Modal, fieldClass } from "../../schedule/scheduleUi.jsx";

const toInputDate = (value) => (value ? String(value).slice(0, 10) : "");

export default function MilestoneFormModal({
  isDark,
  initial = null,
  projects = [],
  engineers = [],
  presetProjectId = "",
  presetEngineerId = "",
  onClose,
  onSaved,
  notify,
}) {
  const isEdit = Boolean(initial?.id);
  const [form, setForm] = useState({
    projectId: initial?.projectId || presetProjectId || "",
    milestoneName: initial?.milestoneName || "",
    description: initial?.description || "",
    plannedStartDate: toInputDate(initial?.plannedStartDate),
    dueDate: toInputDate(initial?.dueDate),
    completionCriteria: initial?.completionCriteria || "",
    assignedEngineerId: initial?.assignedEngineerId || presetEngineerId || "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [projectEngineers, setProjectEngineers] = useState(engineers);
  const [engineersLoading, setEngineersLoading] = useState(false);

  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  useEffect(() => {
    let active = true;
    if (!form.projectId) {
      setProjectEngineers([]);
      return () => {
        active = false;
      };
    }
    setEngineersLoading(true);
    (async () => {
      const response = await projectManagerService.getScheduleAssignees({ projectId: form.projectId });
      if (!active) return;
      setProjectEngineers(response.success ? response.data?.engineers || [] : []);
      setEngineersLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [form.projectId]);

  const handleProjectChange = (projectId) => {
    setForm((prev) => ({ ...prev, projectId, assignedEngineerId: "" }));
  };

  const selectedProject = useMemo(
    () => projects.find((project) => project.id === form.projectId),
    [projects, form.projectId]
  );

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!form.projectId) return setError("Select a project.");
    if (!form.milestoneName.trim()) return setError("Milestone name is required.");
    if (!form.dueDate) return setError("Target completion date is required.");
    if (form.plannedStartDate && form.plannedStartDate > form.dueDate) {
      return setError("Planned start cannot be after the target completion date.");
    }

    setSaving(true);
    setError("");
    const payload = {
      projectId: form.projectId,
      milestoneName: form.milestoneName.trim(),
      description: form.description.trim() || null,
      plannedStartDate: form.plannedStartDate || null,
      dueDate: form.dueDate,
      completionCriteria: form.completionCriteria.trim() || null,
      assignedEngineerId: form.assignedEngineerId || null,
    };

    const response = isEdit
      ? await projectManagerService.updateMilestoneRecord(initial.id, payload)
      : await projectManagerService.createMilestone(payload);

    setSaving(false);
    if (response.success) {
      notify?.("success", isEdit ? "Milestone updated." : "Milestone created.");
      onSaved?.(response.data);
      onClose();
    } else {
      setError(response.error || "Unable to save the milestone.");
    }
  };

  return (
    <Modal
      isDark={isDark}
      title={isEdit ? "Edit milestone" : "New milestone"}
      subtitle={
        isEdit
          ? `${initial.project?.projectName || selectedProject?.projectName || "Project"} Â· ${initial.milestoneName}`
          : "Define a scheduled deliverable that groups related site activities."
      }
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="milestone-form"
            disabled={saving}
            className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-60"
          >
            {saving ? "Savingâ€¦" : isEdit ? "Save changes" : "Create milestone"}
          </button>
        </>
      }
    >
      <form id="milestone-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-3">
          <div className={isEdit ? "sm:col-span-2" : ""}>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Project *</label>
            <select
              value={form.projectId}
              onChange={(event) => handleProjectChange(event.target.value)}
              disabled={isEdit}
              className={fieldClass(isDark)}
            >
              <option value="">Select project</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.projectCode ? `${project.projectCode} Â· ` : ""}
                  {project.projectName}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Milestone name *</label>
            <input
              value={form.milestoneName}
              onChange={(event) => setField("milestoneName", event.target.value)}
              placeholder="e.g. Substructure completion"
              className={fieldClass(isDark)}
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Planned start</label>
            <input
              type="date"
              value={form.plannedStartDate}
              onChange={(event) => setField("plannedStartDate", event.target.value)}
              className={fieldClass(isDark)}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Target completion *
            </label>
            <input
              type="date"
              value={form.dueDate}
              onChange={(event) => setField("dueDate", event.target.value)}
              className={fieldClass(isDark)}
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Description</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(event) => setField("description", event.target.value)}
              placeholder="Scope and key deliverables of this milestone"
              className={fieldClass(isDark)}
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Completion criteria
            </label>
            <textarea
              rows={2}
              value={form.completionCriteria}
              onChange={(event) => setField("completionCriteria", event.target.value)}
              placeholder="What must be true for this milestone to count as complete?"
              className={fieldClass(isDark)}
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Milestone owner (optional)
            </label>
            <select
              value={form.assignedEngineerId}
              onChange={(event) => setField("assignedEngineerId", event.target.value)}
              className={fieldClass(isDark)}
            >
              <option value="">Unassigned</option>
              {engineersLoading && <option disabled>Loadingâ€¦</option>}
              {projectEngineers.map((engineer) => (
                <option key={engineer.id} value={engineer.id}>
                  {engineer.fullName}
                </option>
              ))}
            </select>
            {!engineersLoading && form.projectId && projectEngineers.length === 0 && (
              <p className="text-[10px] font-semibold text-slate-400 mt-1">
                No Site Engineers are assigned to this project yet.
              </p>
            )}
          </div>
        </div>
      </form>
    </Modal>
  );
}
