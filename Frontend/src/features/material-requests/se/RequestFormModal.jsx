// features/material-requests/se/RequestFormModal.jsx  (create and edit)
import React, { useId, useState } from "react";
import { Package, Plus, Trash2 } from "lucide-react";
import { Button, CreateEditModal, FIELD, FormField } from "../../../components/common/index.js";
import { formatDate } from "../../../lib/format.js";
import { DEFAULT_CATEGORY, UNIT_OPTIONS, URGENCY_OPTIONS, labelOf } from "../constants.js";

let nextKey = 0;
const blankItem = (values = {}) => ({
  key: ++nextKey,
  itemName: "",
  quantity: "",
  unit: UNIT_OPTIONS[0],
  purpose: "",
  category: "",
  ...values,
});
const fromRequestItem = (it) =>
  blankItem({ itemName: it.name, quantity: String(it.quantity), unit: it.unit, purpose: it.purpose, category: it.category });

const isFilled = (it) => it.itemName.trim() !== "" || it.quantity !== "";
const today = () => new Date().toISOString().split("T")[0];

function Labeled({ label, htmlFor, className = "", children }) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
        {label}
      </label>
      {children}
    </div>
  );
}

/** request = null creates a new requisition, otherwise edits that request. */
export default function RequestFormModal({ request, projects, submitting, onClose, onSubmit }) {
  const isEdit = Boolean(request);
  const id = useId();

  const [projectId, setProjectId] = useState(request?.projectId || projects[0]?.id || "");
  const [urgency, setUrgency] = useState(request?.urgency || "NORMAL");
  const [requiredDate, setRequiredDate] = useState(request?.requiredBy ? formatDate(request.requiredBy) : "");
  const [location, setLocation] = useState(request?.deliveryLocation ?? "");
  const [justification, setJustification] = useState(request?.justification ?? "");
  const [items, setItems] = useState(() => (request?.items.length ? request.items.map(fromRequestItem) : [blankItem()]));
  const [errors, setErrors] = useState({});

  const updateItem = (key, field, value) =>
    setItems((list) => list.map((it) => (it.key === key ? { ...it, [field]: value } : it)));
  const addItem = () => setItems((list) => [...list, blankItem()]);
  const removeItem = (key) => setItems((list) => (list.length > 1 ? list.filter((it) => it.key !== key) : list));

  const validate = () => {
    const found = {};
    if (!projectId) found.projectId = "Select a project site.";
    if (!requiredDate) found.requiredDate = "Choose the required delivery date.";
    else if (requiredDate < today()) found.requiredDate = "The date cannot be in the past.";
    if (!justification.trim()) found.justification = "Explain why these materials are needed.";

    const filled = items.filter(isFilled);
    if (filled.length === 0) found.items = "Add at least one material item.";
    else if (filled.some((it) => !it.itemName.trim() || !(Number(it.quantity) > 0))) {
      found.items = "Every item needs a name and a quantity above zero.";
    }
    return found;
  };

  const submit = () => {
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    const category = request?.category || DEFAULT_CATEGORY;
    onSubmit({
      projectId,
      urgency,
      category,
      requiredDate,
      deliveryLocation: location.trim() || undefined,
      justification: justification.trim(),
      items: items.filter(isFilled).map((it) => ({
        itemName: it.itemName.trim(),
        quantity: Number(it.quantity),
        unit: it.unit,
        category: it.category || category,
        purpose: it.purpose.trim() || undefined,
      })),
    });
  };

  return (
    <CreateEditModal
      isOpen
      onClose={onClose}
      title={isEdit ? `Edit requisition #${request.number}` : "New material requisition"}
      subtitle="Sent to the project manager for review."
      submitLabel={isEdit ? "Save changes" : "Submit requisition"}
      submitting={submitting}
      onSubmit={submit}
      maxWidth="max-w-3xl"
    >
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
        <FormField label="Project site" required error={errors.projectId} id={`${id}-project`}>
          <select
            id={`${id}-project`}
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            disabled={isEdit}
            className={`${FIELD} w-full`}
          >
            <option value="" disabled>
              Select a project
            </option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.projectName ?? p.name}
              </option>
            ))}
          </select>
        </FormField>

        <FormField label="Priority" required id={`${id}-urgency`}>
          <select
            id={`${id}-urgency`}
            value={urgency}
            onChange={(e) => setUrgency(e.target.value)}
            className={`${FIELD} w-full`}
          >
            {URGENCY_OPTIONS.map((u) => (
              <option key={u} value={u}>
                {labelOf(u)}
              </option>
            ))}
          </select>
        </FormField>

        <FormField label="Required on site by" required error={errors.requiredDate} id={`${id}-date`}>
          <input
            id={`${id}-date`}
            type="date"
            min={today()}
            value={requiredDate}
            onChange={(e) => setRequiredDate(e.target.value)}
            className={`${FIELD} w-full`}
          />
        </FormField>
      </div>

      <FormField label="Delivery location on site" id={`${id}-location`}>
        <input
          id={`${id}-location`}
          type="text"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="e.g. Main yard, Gate 1 or Tower B staging area"
          className={`${FIELD} w-full`}
        />
      </FormField>

      <FormField label="Engineering justification" required error={errors.justification} id={`${id}-justification`}>
        <textarea
          id={`${id}-justification`}
          rows={2}
          value={justification}
          onChange={(e) => setJustification(e.target.value)}
          placeholder="e.g. For the Level 4 slab reinforcement pour"
          className={`${FIELD} w-full`}
        />
      </FormField>

      <section className="space-y-2.5 pt-1" aria-labelledby={`${id}-items`}>
        <div className="flex items-center justify-between">
          <h4
            id={`${id}-items`}
            className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300"
          >
            <Package className="h-4 w-4 text-blue-600" aria-hidden="true" />
            Material items ({items.length})
          </h4>
          <Button variant="link" icon={Plus} onClick={addItem}>
            Add item
          </Button>
        </div>

        {errors.items && (
          <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
            {errors.items}
          </p>
        )}

        {items.map((item, index) => {
          const units = UNIT_OPTIONS.includes(item.unit) ? UNIT_OPTIONS : [item.unit, ...UNIT_OPTIONS];
          const base = `${id}-${item.key}`;
          return (
            <div
              key={item.key}
              className="grid grid-cols-2 gap-2.5 rounded-lg border border-slate-200/80 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900/60 sm:grid-cols-12 sm:items-end"
            >
              <Labeled label="Material and specification" htmlFor={`${base}-name`} className="col-span-2 sm:col-span-5">
                <input
                  id={`${base}-name`}
                  type="text"
                  value={item.itemName}
                  onChange={(e) => updateItem(item.key, "itemName", e.target.value)}
                  placeholder="e.g. Portland cement 42.5"
                  className={`${FIELD} w-full`}
                />
              </Labeled>
              <Labeled label="Quantity" htmlFor={`${base}-qty`} className="sm:col-span-2">
                <input
                  id={`${base}-qty`}
                  type="number"
                  min="0"
                  step="any"
                  value={item.quantity}
                  onChange={(e) => updateItem(item.key, "quantity", e.target.value)}
                  className={`${FIELD} w-full font-mono`}
                />
              </Labeled>
              <Labeled label="Unit" htmlFor={`${base}-unit`} className="sm:col-span-2">
                <select
                  id={`${base}-unit`}
                  value={item.unit}
                  onChange={(e) => updateItem(item.key, "unit", e.target.value)}
                  className={`${FIELD} w-full`}
                >
                  {units.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </Labeled>
              <Labeled label="Purpose" htmlFor={`${base}-purpose`} className="col-span-2 sm:col-span-2">
                <input
                  id={`${base}-purpose`}
                  type="text"
                  value={item.purpose}
                  onChange={(e) => updateItem(item.key, "purpose", e.target.value)}
                  placeholder="Task or slab"
                  className={`${FIELD} w-full`}
                />
              </Labeled>
              <div className="col-span-2 flex justify-end sm:col-span-1">
                <Button
                  variant="ghost"
                  size="sm"
                  icon={Trash2}
                  aria-label={`Remove item ${index + 1}`}
                  disabled={items.length === 1}
                  onClick={() => removeItem(item.key)}
                />
              </div>
            </div>
          );
        })}
      </section>
    </CreateEditModal>
  );
}