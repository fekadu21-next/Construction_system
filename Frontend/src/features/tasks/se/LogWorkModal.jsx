import React, { useId, useState } from "react";
import { CreateEditModal, FIELD, FormField } from "../../../components/common/index.js";
import { todayLocal } from "../../../lib/dates.js";

const WEATHER = ["Clear", "Cloudy", "Rain", "Windy", "Hot", "Cold"];

export default function LogWorkModal({ task, submitting, onClose, onSubmit }) {
  const id = useId();
  const [form, setForm] = useState(() => ({
    date: todayLocal(),
    progress: task.progress,
    work: "",
    labor: "",
    equipment: "",
    materials: "",
    weather: "",
    safety: "",
    issues: "",
  }));
  const [errors, setErrors] = useState({});
  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const submit = () => {
    const found = {};
    if (!form.date) found.date = "Choose the report date.";
    else if (form.date > todayLocal()) found.date = "The date cannot be in the future.";
    if (!form.work.trim()) found.work = "Describe the work completed.";
    if (form.labor !== "" && !(Number.isInteger(Number(form.labor)) && Number(form.labor) >= 0)) {
      found.labor = "Enter a whole number.";
    }
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    onSubmit({
      activityDate: form.date,
      workCompleted: form.work.trim(),
      progressAchieved: form.progress,
      laborCount: form.labor === "" ? 0 : Number(form.labor),
      equipmentUsed: form.equipment.trim() || undefined,
      materialsUsed: form.materials.trim() || undefined,
      weatherConditions: form.weather || undefined,
      safetyObservations: form.safety.trim() || undefined,
      issues: form.issues.trim() || undefined,
    });
  };

  return (
    <CreateEditModal
      isOpen
      onClose={onClose}
      title="Log daily site work"
      subtitle={task.name}
      submitLabel="Save and update progress"
      submitting={submitting}
      onSubmit={submit}
      maxWidth="max-w-2xl"
    >
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <FormField label="Report date" required error={errors.date} id={`${id}-date`}>
          <input id={`${id}-date`} type="date" max={todayLocal()} value={form.date} onChange={set("date")} className={`${FIELD} w-full`} />
        </FormField>

        <FormField label="Total progress so far" required helperText={`Currently ${task.progress}%. Progress cannot go down.`}>
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={task.progress}
              max="100"
              value={form.progress}
              onChange={(e) => setForm((f) => ({ ...f, progress: Number(e.target.value) }))}
              aria-label="Total progress percentage"
              className="flex-1 accent-blue-600"
            />
            <span className="w-12 text-right font-mono text-sm font-black text-blue-600 dark:text-cyan-400">
              {form.progress}%
            </span>
          </div>
        </FormField>
      </div>

      <FormField label="Work completed today" required error={errors.work} id={`${id}-work`}>
        <textarea
          id={`${id}-work`}
          rows={3}
          value={form.work}
          onChange={set("work")}
          placeholder="Exactly what was done, e.g. 45 m of trench excavated, rebar fixed on grid A–C"
          className={`${FIELD} w-full`}
        />
      </FormField>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <FormField label="Workers on site" error={errors.labor} id={`${id}-labor`}>
          <input id={`${id}-labor`} type="number" min="0" step="1" value={form.labor} onChange={set("labor")} className={`${FIELD} w-full`} />
        </FormField>
        <FormField label="Equipment used" id={`${id}-equipment`}>
          <input id={`${id}-equipment`} type="text" value={form.equipment} onChange={set("equipment")} placeholder="e.g. Excavator CAT-320" className={`${FIELD} w-full`} />
        </FormField>
        <FormField label="Materials used" id={`${id}-materials`}>
          <input id={`${id}-materials`} type="text" value={form.materials} onChange={set("materials")} placeholder="e.g. 20 bags of cement" className={`${FIELD} w-full`} />
        </FormField>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <FormField label="Weather" id={`${id}-weather`}>
          <select id={`${id}-weather`} value={form.weather} onChange={set("weather")} className={`${FIELD} w-full`}>
            <option value="">Not recorded</option>
            {WEATHER.map((w) => (
              <option key={w} value={w}>{w}</option>
            ))}
          </select>
        </FormField>
        <FormField label="Safety observations" id={`${id}-safety`}>
          <input id={`${id}-safety`} type="text" value={form.safety} onChange={set("safety")} placeholder="Only if there is something to record" className={`${FIELD} w-full`} />
        </FormField>
      </div>

      <FormField label="Issues or roadblocks" id={`${id}-issues`}>
        <input id={`${id}-issues`} type="text" value={form.issues} onChange={set("issues")} placeholder="Material delays, weather, equipment breakdown…" className={`${FIELD} w-full`} />
      </FormField>
    </CreateEditModal>
  );
}