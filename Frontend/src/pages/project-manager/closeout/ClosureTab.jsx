import React from "react";
import { CheckCircle2, Lock, Save } from "lucide-react";
import { Button, FormField, SectionCard } from "../../../components/common/index.js";
import { formatDate } from "../../../lib/format.js";

const CHECKLIST_ITEMS = [
  { key: "completionVerified", label: "All activities and milestones reviewed and verified" },
  { key: "qualityVerified", label: "Quality inspections and defect resolution confirmed" },
  { key: "resourcesReconciled", label: "Material and equipment reconciliation completed" },
  { key: "financialsReconciled", label: "Financial records and expenses reconciled" },
  { key: "documentsVerified", label: "Handover documents reviewed and complete" },
];

const NOTES_CLASS =
  "w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500";

export default function ClosureTab({
  isClosed,
  project,
  canClose,
  checklist,
  onToggle,
  notes,
  onNotesChange,
  onSave,
  onRequestClose,
  busy,
}) {
  if (isClosed) {
    return (
      <div className="p-6 rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/20 text-center">
        <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-3" aria-hidden="true" />
        <h3 className="text-lg font-black text-emerald-700 dark:text-emerald-300">Project Formally Closed</h3>
        <p className="mt-1 text-sm text-emerald-600 dark:text-emerald-400">Closed on {formatDate(project?.closedAt)}</p>
        {project?.closureNotes && (
          <p className="max-w-md mx-auto mt-3 text-xs text-slate-600 dark:text-slate-300">“{project.closureNotes}”</p>
        )}
      </div>
    );
  }

  return (
    <SectionCard title="Closeout verification checklist" icon={Lock} padded>
      <div className="space-y-4">
        <div className="space-y-2.5">
          {CHECKLIST_ITEMS.map((item) => (
            <label
              key={item.key}
              className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer transition-colors"
            >
              <input
                type="checkbox"
                checked={Boolean(checklist[item.key])}
                onChange={(e) => onToggle(item.key, e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-500/40"
              />
              <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">{item.label}</span>
            </label>
          ))}
        </div>

        <div>
          <FormField label="Closure notes">
            <textarea
              value={notes}
              onChange={(e) => onNotesChange(e.target.value)}
              rows={3}
              placeholder="Add any final notes about the project closure..."
              className={NOTES_CLASS}
            />
          </FormField>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button icon={Save} onClick={onSave} loading={busy}>
            Save checklist
          </Button>
          <Button
            variant="success"
            icon={Lock}
            onClick={onRequestClose}
            disabled={!canClose || busy}
            title={canClose ? undefined : "Resolve all blockers and checklist items first."}
          >
            Close project
          </Button>
        </div>
      </div>
    </SectionCard>
  );
}