import { useEffect, useMemo, useState } from "react";
import {
  Check,
  GitBranch,
  Link2,
  Lock,
  PackagePlus,
  Plus,
  Trash2,
  Truck,
  UserRound,
  Users,
} from "lucide-react";
import { projectManagerService } from "../../../services/projectManagerService.js";
import {
  ACTIVITY_STATUS_STYLES,
  Badge,
  Modal,
  PRIORITY_STYLES,
  fieldClass,
  formatDate,
  label,
} from "../../schedule/scheduleUi.jsx";

const toInputDate = (value) => (value ? String(value).slice(0, 10) : "");
const LOCKED_STATUSES = ["IN_PROGRESS", "SUBMITTED_FOR_REVIEW", "BLOCKED", "COMPLETED", "CANCELLED"];

export default function ActivityFormModal({
  isDark,
  initial = null,
  projects = [],
  milestones = [],
  activities = [],
  presetProjectId = "",
  presetMilestoneId = "",
  onClose,
  onSaved,
  notify,
}) {
  const isEdit = Boolean(initial?.id);
  const initialAssigneeIds = (initial?.assignees || []).map((assignee) => assignee.siteEngineerId);
  const initialLeadId =
    (initial?.assignees || []).find((assignee) => assignee.isLead)?.siteEngineerId ||
    initial?.leadAssigneeId ||
    "";

  const [form, setForm] = useState({
    projectId: initial?.projectId || presetProjectId || "",
    milestoneId: initial?.milestoneId || presetMilestoneId || "",
    title: initial?.title || "",
    description: initial?.description || "",
    priority: initial?.priority || "MEDIUM",
    isMeasurable: initial ? initial.isMeasurable !== false : true,
    plannedQuantity: initial?.plannedQuantity != null ? String(initial.plannedQuantity) : "",
    quantityUnit: initial?.quantityUnit || "",
    plannedStartDate: toInputDate(initial?.plannedStartDate),
    plannedEndDate: toInputDate(initial?.plannedEndDate),
    completionCriteria: initial?.completionCriteria || "",
    requiredEquipment: initial?.requiredEquipment || "",
    requiredWorkforce: initial?.requiredWorkforce || "",
  });
  const [materialOptionsState, setMaterialOptionsState] = useState({ projectId: "", options: [] });
  const [materialRows, setMaterialRows] = useState([]);
  const [materialPick, setMaterialPick] = useState("");
  const [materialQuantity, setMaterialQuantity] = useState("");
  const [materialError, setMaterialError] = useState("");
  const [equipmentOptionsState, setEquipmentOptionsState] = useState({ projectId: "", options: [] });
  const [equipmentRows, setEquipmentRows] = useState([]);
  const [equipmentPick, setEquipmentPick] = useState("");
  const [equipmentQuantity, setEquipmentQuantity] = useState("");
  const [equipmentError, setEquipmentError] = useState("");
  const [workforceOptionsState, setWorkforceOptionsState] = useState({ projectId: "", options: [] });
  const [workforceRows, setWorkforceRows] = useState([]);
  const [workforcePick, setWorkforcePick] = useState("");
  const [workforceQuantity, setWorkforceQuantity] = useState("");
  const [workforceError, setWorkforceError] = useState("");
  const [assigneeIds, setAssigneeIds] = useState(initialAssigneeIds);
  const [leadAssigneeId, setLeadAssigneeId] = useState(initialLeadId);
  const [dependencyIds, setDependencyIds] = useState(
    (initial?.dependencies || []).map((dependency) => dependency.dependsOnActivityId)
  );
  const [engineerState, setEngineerState] = useState({ projectId: "", engineers: [] });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  useEffect(() => {
    let active = true;
    if (!form.projectId) {
      return () => {
        active = false;
      };
    }
    const requestedProjectId = form.projectId;
    projectManagerService.getScheduleAssignees({ projectId: requestedProjectId }).then((response) => {
      if (!active) return;
      setEngineerState({
        projectId: requestedProjectId,
        engineers: response.success ? response.data?.engineers || [] : [],
      });
    });
    return () => {
      active = false;
    };
  }, [form.projectId]);

  const projectEngineers = engineerState.projectId === form.projectId ? engineerState.engineers : [];
  const engineersLoading = Boolean(form.projectId) && engineerState.projectId !== form.projectId;

  useEffect(() => {
    let active = true;
    if (isEdit || !form.projectId) {
      return () => {
        active = false;
      };
    }
    const requestedProjectId = form.projectId;
    Promise.all([
      projectManagerService.getMaterialPlanOptions(requestedProjectId),
      projectManagerService.getEquipmentPlanOptions(requestedProjectId),
      projectManagerService.getWorkforcePlanOptions(requestedProjectId),
    ]).then(([materialResponse, equipmentResponse, workforceResponse]) => {
      if (!active) return;
      setMaterialOptionsState({
        projectId: requestedProjectId,
        options: materialResponse.success ? materialResponse.data || [] : [],
      });
      setEquipmentOptionsState({
        projectId: requestedProjectId,
        options: equipmentResponse.success ? equipmentResponse.data || [] : [],
      });
      setWorkforceOptionsState({
        projectId: requestedProjectId,
        options: workforceResponse.success ? workforceResponse.data || [] : [],
      });
    });
    return () => {
      active = false;
    };
  }, [form.projectId, isEdit]);

  const materialOptions = materialOptionsState.projectId === form.projectId ? materialOptionsState.options : [];
  const availableMaterialOptions = materialOptions.filter((option) => Number(option.availableToAllocate) > 0);
  const materialOptionsLoading =
    !isEdit && Boolean(form.projectId) && materialOptionsState.projectId !== form.projectId;

  const equipmentOptions =
    equipmentOptionsState.projectId === form.projectId ? equipmentOptionsState.options : [];
  const availableEquipmentOptions = equipmentOptions.filter((option) => Number(option.availableToAllocate) > 0);
  const equipmentOptionsLoading =
    !isEdit && Boolean(form.projectId) && equipmentOptionsState.projectId !== form.projectId;

  const workforceOptions =
    workforceOptionsState.projectId === form.projectId ? workforceOptionsState.options : [];
  const availableWorkforceOptions = workforceOptions.filter((option) => Number(option.availableToAllocate) > 0);
  const workforceOptionsLoading =
    !isEdit && Boolean(form.projectId) && workforceOptionsState.projectId !== form.projectId;

  const dependenciesLocked = isEdit && LOCKED_STATUSES.includes(initial.status);

  const projectMilestones = useMemo(
    () => milestones.filter((milestone) => milestone.projectId === form.projectId),
    [milestones, form.projectId]
  );

  const projectActivities = useMemo(
    () => activities.filter((activity) => activity.projectId === form.projectId && activity.status !== "CANCELLED"),
    [activities, form.projectId]
  );

  const cycleSafeCandidates = useMemo(() => {
    if (!isEdit) return projectActivities.filter((activity) => activity.id !== initial?.id);
    const byId = new Map(activities.map((activity) => [activity.id, activity]));
    const createsCycle = (candidateId) => {
      const visited = new Set();
      const stack = [candidateId];
      while (stack.length) {
        const current = stack.pop();
        if (current === initial.id) return true;
        if (visited.has(current)) continue;
        visited.add(current);
        const node = byId.get(current);
        (node?.dependencies || []).forEach((dependency) => stack.push(dependency.dependsOnActivityId));
      }
      return false;
    };
    return projectActivities.filter(
      (activity) => activity.id !== initial?.id && !createsCycle(activity.id)
    );
  }, [activities, projectActivities, initial, isEdit]);

  const toggleAssignee = (engineerId) => {
    setAssigneeIds((prev) => {
      if (prev.includes(engineerId)) {
        const next = prev.filter((id) => id !== engineerId);
        if (leadAssigneeId === engineerId) setLeadAssigneeId(next[0] || "");
        return next;
      }
      if (!leadAssigneeId) setLeadAssigneeId(engineerId);
      return [...prev, engineerId];
    });
  };

  const toggleDependency = (activityId) => {
    if (dependenciesLocked) return;
    setDependencyIds((prev) =>
      prev.includes(activityId) ? prev.filter((id) => id !== activityId) : [...prev, activityId]
    );
  };

  const addMaterialRow = () => {
    setMaterialError("");
    const option = availableMaterialOptions.find((item) => item.materialId === materialPick);
    if (!option) return setMaterialError("Select a material from the project plan.");

    const quantity = Number(materialQuantity);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      return setMaterialError("Enter a quantity greater than zero.");
    }

    const alreadyAdded = materialRows.reduce(
      (sum, row) => (row.materialId === option.materialId ? sum + row.quantity : sum),
      0
    );
    if (alreadyAdded + quantity > Number(option.availableToAllocate)) {
      return setMaterialError(
        `Only ${option.availableToAllocate} ${option.unit} of ${option.materialName} remain unallocated in the project plan.`
      );
    }

    setMaterialRows((prev) => [
      ...prev,
      {
        materialId: option.materialId,
        materialName: option.materialName,
        unit: option.unit,
        quantity,
      },
    ]);
    setMaterialPick("");
    setMaterialQuantity("");
  };

  const removeMaterialRow = (materialId) => {
    setMaterialRows((prev) => prev.filter((row) => row.materialId !== materialId));
  };

  const addEquipmentRow = () => {
    setEquipmentError("");
    const option = availableEquipmentOptions.find((item) => item.planItemId === equipmentPick);
    if (!option) return setEquipmentError("Select equipment from the project plan.");

    const quantity = Number(equipmentQuantity);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      return setEquipmentError("Enter a quantity greater than zero.");
    }

    const alreadyAdded = equipmentRows.reduce(
      (sum, row) => (row.planItemId === option.planItemId ? sum + row.quantity : sum),
      0
    );
    if (alreadyAdded + quantity > Number(option.availableToAllocate)) {
      return setEquipmentError(
        `Only ${option.availableToAllocate} ${option.unit} of ${option.name} remain unallocated in the project plan.`
      );
    }

    setEquipmentRows((prev) => [
      ...prev,
      {
        planItemId: option.planItemId,
        name: option.name,
        unit: option.unit,
        quantity,
      },
    ]);
    setEquipmentPick("");
    setEquipmentQuantity("");
  };

  const removeEquipmentRow = (planItemId) => {
    setEquipmentRows((prev) => prev.filter((row) => row.planItemId !== planItemId));
  };

  const addWorkforceRow = () => {
    setWorkforceError("");
    const option = availableWorkforceOptions.find((item) => item.planItemId === workforcePick);
    if (!option) return setWorkforceError("Select a trade from the workforce plan.");

    const quantity = Number(workforceQuantity);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      return setWorkforceError("Enter a quantity greater than zero.");
    }

    const alreadyAdded = workforceRows.reduce(
      (sum, row) => (row.planItemId === option.planItemId ? sum + row.quantity : sum),
      0
    );
    if (alreadyAdded + quantity > Number(option.availableToAllocate)) {
      return setWorkforceError(
        `Only ${option.availableToAllocate} ${option.unit} of ${option.name} remain unallocated in the workforce plan.`
      );
    }

    setWorkforceRows((prev) => [
      ...prev,
      {
        planItemId: option.planItemId,
        name: option.name,
        unit: option.unit,
        quantity,
      },
    ]);
    setWorkforcePick("");
    setWorkforceQuantity("");
  };

  const removeWorkforceRow = (planItemId) => {
    setWorkforceRows((prev) => prev.filter((row) => row.planItemId !== planItemId));
  };

  const handleProjectChange = (projectId) => {
    setForm((prev) => ({ ...prev, projectId, milestoneId: "" }));
    setDependencyIds([]);
    setAssigneeIds([]);
    setLeadAssigneeId("");
    setMaterialRows([]);
    setMaterialPick("");
    setMaterialQuantity("");
    setMaterialError("");
    setEquipmentRows([]);
    setEquipmentPick("");
    setEquipmentQuantity("");
    setEquipmentError("");
    setWorkforceRows([]);
    setWorkforcePick("");
    setWorkforceQuantity("");
    setWorkforceError("");
  };

  const handleSubmit = async ({ saveAsDraft = false, publish = false } = {}) => {
    if (!form.projectId) return setError("Select a project.");
    if (!form.milestoneId) return setError("Every activity must belong to a milestone.");
    if (!form.title.trim()) return setError("Activity title is required.");
    if (form.isMeasurable) {
      const qty = Number(form.plannedQuantity);
      if (!Number.isFinite(qty) || qty <= 0) return setError("Planned quantity must be greater than zero.");
      if (!form.quantityUnit.trim()) return setError("Quantity unit is required for measurable activities.");
    }
    if (form.plannedStartDate && form.plannedEndDate && form.plannedStartDate > form.plannedEndDate) {
      return setError("Planned start cannot be after the planned end date.");
    }
    if (!saveAsDraft) {
      if (assigneeIds.length === 0) return setError("Assign at least one Site Engineer.");
      if (!leadAssigneeId || !assigneeIds.includes(leadAssigneeId)) {
        return setError("Select a Lead Site Engineer from the assigned team.");
      }
    } else if (assigneeIds.length > 0 && !assigneeIds.includes(leadAssigneeId)) {
      return setError("Select a Lead Site Engineer from the assigned team.");
    }

    setSaving(true);
    setError("");
    const payload = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      milestoneId: form.milestoneId,
      priority: form.priority,
      isMeasurable: form.isMeasurable,
      plannedQuantity: form.isMeasurable ? Number(form.plannedQuantity) : null,
      quantityUnit: form.isMeasurable ? form.quantityUnit.trim() : null,
      plannedStartDate: form.plannedStartDate || null,
      plannedEndDate: form.plannedEndDate || null,
      completionCriteria: form.completionCriteria.trim() || null,
      requiredEquipment: form.requiredEquipment.trim() || null,
      requiredWorkforce: form.requiredWorkforce.trim() || null,
    };

    let response;
    if (isEdit) {
      response = await projectManagerService.updateScheduleActivity(initial.id, {
        ...payload,
        assigneeIds,
        leadAssigneeId: leadAssigneeId || null,
        ...(dependenciesLocked ? {} : { dependencyIds }),
        ...(publish ? { status: "PENDING_ACCEPTANCE" } : {}),
      });
    } else {
      response = await projectManagerService.createScheduleActivity({
        ...payload,
        projectId: form.projectId,
        assigneeIds,
        leadAssigneeId: leadAssigneeId || null,
        dependencyIds,
        materialAllocations: materialRows.map((row) => ({
          materialId: row.materialId,
          quantity: row.quantity,
        })),
        equipmentAllocations: equipmentRows.map((row) => ({
          planItemId: row.planItemId,
          quantity: row.quantity,
        })),
        workforceAllocations: workforceRows.map((row) => ({
          planItemId: row.planItemId,
          quantity: row.quantity,
        })),
        saveAsDraft,
      });
    }

    setSaving(false);
    if (response.success) {
      notify?.(
        "success",
        isEdit
          ? publish
            ? "Activity published to the Site Engineers."
            : "Activity updated."
          : saveAsDraft
          ? "Activity saved as draft."
          : "Activity created and assigned."
      );
      onSaved?.(response.data);
      onClose();
    } else {
      setError(response.error || "Unable to save the activity.");
    }
  };

  const footer = (
    <>
      <button
        type="button"
        onClick={onClose}
        className="px-3.5 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
      >
        Cancel
      </button>
      {!isEdit && (
        <button
          type="button"
          onClick={() => handleSubmit({ saveAsDraft: true })}
          disabled={saving}
          className="px-3.5 py-2 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
        >
          Save draft
        </button>
      )}
      {isEdit && initial.status === "DRAFT" && (
        <button
          type="button"
          onClick={() => handleSubmit({ publish: true })}
          disabled={saving}
          className="px-3.5 py-2 rounded-xl text-xs font-bold border border-blue-300 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/40 disabled:opacity-60"
        >
          Publish
        </button>
      )}
      <button
        type="button"
        onClick={() => handleSubmit({})}
        disabled={saving}
        className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60"
      >
        {saving ? "Saving…" : isEdit ? "Save changes" : "Create & assign"}
      </button>
    </>
  );

  return (
    <Modal
      isDark={isDark}
      title={isEdit ? "Edit activity" : "New activity"}
      subtitle={
        isEdit
          ? `${initial.project?.projectName || "Project"} · ${label(initial.status)}`
          : "Define the work, assign the site team, and gate dependencies."
      }
      onClose={onClose}
      maxWidth="max-w-3xl"
      footer={footer}
    >
      <div className="space-y-5">
        {error && (
          <div className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <section className="grid sm:grid-cols-2 gap-3">
          <div>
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
                  {project.projectCode ? `${project.projectCode} · ` : ""}
                  {project.projectName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Milestone *</label>
            <select
              value={form.milestoneId}
              onChange={(event) => setField("milestoneId", event.target.value)}
              className={fieldClass(isDark)}
            >
              <option value="">{form.projectId ? "Select milestone" : "Select a project first"}</option>
              {projectMilestones.map((milestone) => (
                <option key={milestone.id} value={milestone.id}>
                  {milestone.milestoneName} · due {formatDate(milestone.dueDate)}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Activity title *</label>
            <input
              value={form.title}
              onChange={(event) => setField("title", event.target.value)}
              placeholder="e.g. Ground-floor rebar installation"
              className={fieldClass(isDark)}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Work requirements / scope
            </label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(event) => setField("description", event.target.value)}
              placeholder="Describe the work to be executed on site"
              className={fieldClass(isDark)}
            />
          </div>
        </section>

        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Priority</label>
            <select
              value={form.priority}
              onChange={(event) => setField("priority", event.target.value)}
              className={fieldClass(isDark)}
            >
              {Object.keys(PRIORITY_STYLES).map((priority) => (
                <option key={priority} value={priority}>
                  {label(priority)}
                </option>
              ))}
            </select>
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
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Planned end</label>
            <input
              type="date"
              value={form.plannedEndDate}
              onChange={(event) => setField("plannedEndDate", event.target.value)}
              className={fieldClass(isDark)}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Mode</label>
            <button
              type="button"
              onClick={() => setField("isMeasurable", !form.isMeasurable)}
              className={`w-full px-3 py-2 rounded-xl border text-xs font-bold text-left ${
                form.isMeasurable
                  ? "bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-950/40 dark:border-blue-900 dark:text-blue-300"
                  : "bg-slate-50 border-slate-200 text-slate-600 dark:bg-slate-800/60 dark:border-slate-700 dark:text-slate-300"
              }`}
            >
              {form.isMeasurable ? "Measured quantity" : "Non-measurable"}
            </button>
          </div>
          {form.isMeasurable && (
            <>
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Planned qty *</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.plannedQuantity}
                  onChange={(event) => setField("plannedQuantity", event.target.value)}
                  placeholder="e.g. 120"
                  className={fieldClass(isDark)}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Unit *</label>
                <input
                  value={form.quantityUnit}
                  onChange={(event) => setField("quantityUnit", event.target.value)}
                  placeholder="m³, m², pcs"
                  className={fieldClass(isDark)}
                />
              </div>
            </>
          )}
        </section>

        <section>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Completion criteria</label>
          <textarea
            rows={2}
            value={form.completionCriteria}
            onChange={(event) => setField("completionCriteria", event.target.value)}
            placeholder="What the Site Engineer must demonstrate before completion can be verified"
            className={fieldClass(isDark)}
          />
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-700 p-3">
          <div className="flex items-center gap-2 mb-2">
            <PackagePlus className="w-4 h-4 text-emerald-600" />
            <h4 className="text-xs font-bold text-slate-700 dark:text-slate-200">Materials from the project plan</h4>
            {!isEdit && <span className="text-[10px] font-semibold text-slate-400">{materialRows.length} added</span>}
          </div>

          {isEdit ? (
            <p className="text-xs text-slate-500">
              Materials are managed from this activity&apos;s Materials tab. Planned quantities cannot be changed here.
            </p>
          ) : (
            <>
              <div className="grid sm:grid-cols-[1fr_120px_auto] gap-2">
                <select
                  value={materialPick}
                  onChange={(event) => setMaterialPick(event.target.value)}
                  disabled={materialOptionsLoading || availableMaterialOptions.length === 0}
                  className={fieldClass(isDark)}
                >
                  <option value="">
                    {materialOptionsLoading
                      ? "Loading plan materials…"
                      : availableMaterialOptions.length === 0
                      ? "No planned materials available"
                      : "Select planned material"}
                  </option>
                  {availableMaterialOptions.map((option) => (
                    <option key={option.materialId} value={option.materialId}>
                      {option.materialName} · {option.availableToAllocate} {option.unit} available
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={materialQuantity}
                  onChange={(event) => setMaterialQuantity(event.target.value)}
                  placeholder="Quantity"
                  disabled={!materialPick}
                  className={fieldClass(isDark)}
                />
                <button
                  type="button"
                  onClick={addMaterialRow}
                  disabled={!materialPick || !materialQuantity}
                  className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" /> Add material
                </button>
              </div>

              {!form.projectId ? (
                <p className="text-[11px] text-slate-500 mt-2">Select a project to load its material plan.</p>
              ) : materialOptionsLoading ? (
                <p className="text-[11px] text-slate-500 mt-2">Loading the project material plan…</p>
              ) : availableMaterialOptions.length === 0 ? (
                <p className="text-[11px] text-slate-500 mt-2">
                  This project has no unallocated planned materials. Add them in Manage Materials first.
                </p>
              ) : null}

              {materialError && (
                <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400 mt-2">{materialError}</p>
              )}

              {materialRows.length > 0 && (
                <div className="mt-2.5 space-y-1.5">
                  {materialRows.map((row) => (
                    <div
                      key={row.materialId}
                      className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5"
                    >
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex-1 min-w-0 truncate">
                        {row.materialName}
                      </span>
                      <span className="text-xs font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                        {row.quantity} {row.unit}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeMaterialRow(row.materialId)}
                        className="p-1 rounded text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        aria-label={`Remove ${row.materialName}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-700 p-3">
          <div className="flex items-center gap-2 mb-2">
            <Truck className="w-4 h-4 text-blue-600" />
            <h4 className="text-xs font-bold text-slate-700 dark:text-slate-200">Equipment from the project plan</h4>
            {!isEdit && <span className="text-[10px] font-semibold text-slate-400">{equipmentRows.length} added</span>}
          </div>

          {isEdit ? (
            <p className="text-xs text-slate-500">
              {form.requiredEquipment || "No planned equipment recorded."} Equipment requirements cannot be changed here.
            </p>
          ) : (
            <>
              <div className="grid sm:grid-cols-[1fr_120px_auto] gap-2">
                <select
                  value={equipmentPick}
                  onChange={(event) => setEquipmentPick(event.target.value)}
                  disabled={equipmentOptionsLoading || availableEquipmentOptions.length === 0}
                  className={fieldClass(isDark)}
                >
                  <option value="">
                    {equipmentOptionsLoading
                      ? "Loading plan equipment…"
                      : availableEquipmentOptions.length === 0
                      ? "No planned equipment available"
                      : "Select planned equipment"}
                  </option>
                  {availableEquipmentOptions.map((option) => (
                    <option key={option.planItemId} value={option.planItemId}>
                      {option.name} · {option.availableToAllocate} {option.unit} available
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={equipmentQuantity}
                  onChange={(event) => setEquipmentQuantity(event.target.value)}
                  placeholder="Quantity"
                  disabled={!equipmentPick}
                  className={fieldClass(isDark)}
                />
                <button
                  type="button"
                  onClick={addEquipmentRow}
                  disabled={!equipmentPick || !equipmentQuantity}
                  className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" /> Add equipment
                </button>
              </div>

              {!form.projectId ? (
                <p className="text-[11px] text-slate-500 mt-2">Select a project to load its equipment plan.</p>
              ) : equipmentOptionsLoading ? (
                <p className="text-[11px] text-slate-500 mt-2">Loading the project equipment plan…</p>
              ) : availableEquipmentOptions.length === 0 ? (
                <p className="text-[11px] text-slate-500 mt-2">
                  This project has no unallocated planned equipment. Add them in Manage Equipment first.
                </p>
              ) : null}

              {equipmentError && (
                <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400 mt-2">{equipmentError}</p>
              )}

              {equipmentRows.length > 0 && (
                <div className="mt-2.5 space-y-1.5">
                  {equipmentRows.map((row) => (
                    <div
                      key={row.planItemId}
                      className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5"
                    >
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex-1 min-w-0 truncate">
                        {row.name}
                      </span>
                      <span className="text-xs font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                        {row.quantity} {row.unit}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeEquipmentRow(row.planItemId)}
                        className="p-1 rounded text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        aria-label={`Remove ${row.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-700 p-3">
          <div className="flex items-center gap-2 mb-2">
            <Users className="w-4 h-4 text-indigo-600" />
            <h4 className="text-xs font-bold text-slate-700 dark:text-slate-200">Workforce from the project plan</h4>
            {!isEdit && <span className="text-[10px] font-semibold text-slate-400">{workforceRows.length} added</span>}
          </div>

          {isEdit ? (
            <p className="text-xs text-slate-500">
              {form.requiredWorkforce || "No planned workforce recorded."} Workforce requirements cannot be changed here.
            </p>
          ) : (
            <>
              <div className="grid sm:grid-cols-[1fr_120px_auto] gap-2">
                <select
                  value={workforcePick}
                  onChange={(event) => setWorkforcePick(event.target.value)}
                  disabled={workforceOptionsLoading || availableWorkforceOptions.length === 0}
                  className={fieldClass(isDark)}
                >
                  <option value="">
                    {workforceOptionsLoading
                      ? "Loading workforce plan…"
                      : availableWorkforceOptions.length === 0
                      ? "No planned workforce available"
                      : "Select planned trade"}
                  </option>
                  {availableWorkforceOptions.map((option) => (
                    <option key={option.planItemId} value={option.planItemId}>
                      {option.name} · {option.availableToAllocate} {option.unit} available
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={workforceQuantity}
                  onChange={(event) => setWorkforceQuantity(event.target.value)}
                  placeholder="Quantity"
                  disabled={!workforcePick}
                  className={fieldClass(isDark)}
                />
                <button
                  type="button"
                  onClick={addWorkforceRow}
                  disabled={!workforcePick || !workforceQuantity}
                  className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" /> Add workforce
                </button>
              </div>

              {!form.projectId ? (
                <p className="text-[11px] text-slate-500 mt-2">Select a project to load its workforce plan.</p>
              ) : workforceOptionsLoading ? (
                <p className="text-[11px] text-slate-500 mt-2">Loading the project workforce plan…</p>
              ) : availableWorkforceOptions.length === 0 ? (
                <p className="text-[11px] text-slate-500 mt-2">
                  This project has no unallocated planned trades. Add them in Manage Workforce first.
                </p>
              ) : null}

              {workforceError && (
                <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400 mt-2">{workforceError}</p>
              )}

              {workforceRows.length > 0 && (
                <div className="mt-2.5 space-y-1.5">
                  {workforceRows.map((row) => (
                    <div
                      key={row.planItemId}
                      className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5"
                    >
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex-1 min-w-0 truncate">
                        {row.name}
                      </span>
                      <span className="text-xs font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                        {row.quantity} {row.unit}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeWorkforceRow(row.planItemId)}
                        className="p-1 rounded text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        aria-label={`Remove ${row.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-700 p-3">
          <div className="flex items-center gap-2 mb-2">
            <UserRound className="w-4 h-4 text-blue-500" />
            <h4 className="text-xs font-bold text-slate-700 dark:text-slate-200">Site Engineers</h4>
            <span className="text-[10px] font-semibold text-slate-400">
              {assigneeIds.length} assigned · exactly one lead
            </span>
          </div>
          {!form.projectId ? (
            <p className="text-xs text-slate-500">Select a project to see its assigned Site Engineers.</p>
          ) : engineersLoading ? (
            <p className="text-xs text-slate-500">Loading project Site Engineers…</p>
          ) : projectEngineers.length === 0 ? (
            <p className="text-xs text-slate-500">
              No Site Engineers are assigned to this project yet. Ask the General Manager to assign the site team first.
            </p>
          ) : (
            <div className="grid sm:grid-cols-2 gap-1.5">
              {projectEngineers.map((engineer) => {
                const selected = assigneeIds.includes(engineer.id);
                const isLead = leadAssigneeId === engineer.id;
                return (
                  <div
                    key={engineer.id}
                    className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border ${
                      selected
                        ? "border-blue-200 bg-blue-50/70 dark:border-blue-900 dark:bg-blue-950/30"
                        : "border-slate-200 dark:border-slate-700"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleAssignee(engineer.id)}
                      className={`h-5 w-5 rounded-md border flex items-center justify-center shrink-0 ${
                        selected
                          ? "bg-blue-600 border-blue-600 text-white"
                          : "border-slate-300 dark:border-slate-600 text-transparent"
                      }`}
                      aria-label={`Assign ${engineer.fullName}`}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                        {engineer.fullName}
                      </p>
                      <p className="text-[10px] text-slate-500 truncate">{engineer.email}</p>
                    </div>
                    {selected && (
                      <button
                        type="button"
                        onClick={() => setLeadAssigneeId(engineer.id)}
                        className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wide border ${
                          isLead
                            ? "bg-amber-500 border-amber-500 text-white"
                            : "border-slate-300 dark:border-slate-600 text-slate-500 dark:text-slate-400"
                        }`}
                      >
                        {isLead ? "Lead" : "Set lead"}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-700 p-3">
          <div className="flex items-center gap-2 mb-2">
            <GitBranch className="w-4 h-4 text-indigo-500" />
            <h4 className="text-xs font-bold text-slate-700 dark:text-slate-200">Dependencies</h4>
            {dependenciesLocked ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                <Lock className="w-3 h-3" /> Locked after start
              </span>
            ) : (
              <span className="text-[10px] font-semibold text-slate-400">
                {dependencyIds.length} selected · finish these before starting
              </span>
            )}
          </div>
          {!form.projectId ? (
            <p className="text-xs text-slate-500">Select a project to see dependency candidates.</p>
          ) : cycleSafeCandidates.length === 0 ? (
            <p className="text-xs text-slate-500">No other activities in this project yet.</p>
          ) : (
            <div className="max-h-44 overflow-y-auto space-y-1 pr-1">
              {cycleSafeCandidates.map((activity) => {
                const checked = dependencyIds.includes(activity.id);
                return (
                  <label
                    key={activity.id}
                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border cursor-pointer ${
                      checked
                        ? "border-indigo-200 bg-indigo-50/70 dark:border-indigo-900 dark:bg-indigo-950/30"
                        : "border-slate-200 dark:border-slate-700"
                    } ${dependenciesLocked ? "opacity-60 cursor-not-allowed" : ""}`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleDependency(activity.id)}
                      disabled={dependenciesLocked}
                      className="h-3.5 w-3.5 accent-indigo-600"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {activity.title}
                      </p>
                      <p className="text-[10px] text-slate-500">
                        {activity.milestone?.milestoneName || "Milestone"} · due {formatDate(activity.plannedEndDate)}
                      </p>
                    </div>
                    <Badge className={ACTIVITY_STATUS_STYLES[activity.status] || ""}>{label(activity.status)}</Badge>
                  </label>
                );
              })}
            </div>
          )}
          {!dependenciesLocked && dependencyIds.length > 0 && (
            <p className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-300 mt-2 inline-flex items-center gap-1">
              <Link2 className="w-3 h-3" /> The Site Engineer cannot start this activity until all dependencies are completed.
            </p>
          )}
        </section>

        {isEdit && initial.status === "DRAFT" && (
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            This activity is a draft and is not visible to Site Engineers until published.
          </p>
        )}

        <div className="text-[10px] text-slate-400 flex items-center gap-1">
          <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 font-bold">
            i
          </span>
          Lead Site Engineer controls starting work and submitting for review. Other team members can accept and log daily work.
        </div>
      </div>
    </Modal>
  );
}
