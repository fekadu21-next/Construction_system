import React from "react";
import { CreateEditModal, DetailDrawer, FormField, StatusBadge } from "../../../components/common/index.js";

export function PMEquipmentDrawer({ equipment, detailedEquipment, loading, onClose }) {
  const display = detailedEquipment || equipment;
  return (
    <DetailDrawer
      isOpen={Boolean(equipment)}
      onClose={onClose}
      title={display?.name || "Equipment Details"}
      subtitle={`Code: ${display?.code || "—"}`}
      badge={<StatusBadge status={display?.status} />}
    >
      {loading ? (
        <div className="py-12 text-center text-xs text-slate-500 animate-pulse">
          Loading equipment maintenance and hour records...
        </div>
      ) : display ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
            <div>
              <span className="text-[11px] text-slate-400 block">Category</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">{display.category}</span>
            </div>
            <div>
              <span className="text-[11px] text-slate-400 block">Ownership</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">{display.ownership}</span>
            </div>
            <div>
              <span className="text-[11px] text-slate-400 block">Current Project</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">{display.projectName || "Central Depot"}</span>
            </div>
            <div>
              <span className="text-[11px] text-slate-400 block">Operating Condition</span>
              <StatusBadge status={display.condition} size="sm" />
            </div>
            <div>
              <span className="text-[11px] text-slate-400 block">Current Hour Meter</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                {Number(display.currentHourMeter || 0).toLocaleString()} hrs
              </span>
            </div>
            <div>
              <span className="text-[11px] text-slate-400 block">Next Service Hours</span>
              <span className="font-mono text-slate-700 dark:text-slate-300">
                {Number(display.nextServiceHours || 0).toLocaleString()} hrs
              </span>
            </div>
          </div>

          {display.maintenanceReports?.length > 0 && (
            <div>
              <h5 className="font-bold text-slate-900 dark:text-white text-xs mb-2">
                Maintenance & Repair History ({display.maintenanceReports.length})
              </h5>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border rounded-xl overflow-hidden">
                {display.maintenanceReports.map((m) => (
                  <div key={m.id} className="p-2.5 text-xs space-y-1">
                    <div className="flex justify-between font-semibold">
                      <span>{m.description}</span>
                      <StatusBadge status={m.status} size="sm" />
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Date: {String(m.reportDate).split("T")[0]} | Downtime: {m.downtimeHours || 0} hrs
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : null}
    </DetailDrawer>
  );
}

export function PMReviewEquipmentModal({ state, setState, equipmentList, submitting, onClose, onSubmit }) {
  return (
    <CreateEditModal
      isOpen={state.isOpen}
      onClose={onClose}
      title="Review Equipment Request"
      submitLabel="Save decision"
      submitting={submitting}
      onSubmit={onSubmit}
    >
      <div className="space-y-3">
        <FormField label="Decision" required>
          <select
            value={state.decision}
            onChange={(e) => setState((p) => ({ ...p, decision: e.target.value }))}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
          >
            <option value="APPROVE">Approve & Allocate Equipment</option>
            <option value="REQUEST_CHANGES">Request Schedule Adjustment</option>
            <option value="REJECT">Reject Requisition</option>
          </select>
        </FormField>

        {state.decision === "APPROVE" && (
          <>
            <FormField label="Assign Specific Equipment Machine">
              <select
                value={state.allocatedEquipmentId}
                onChange={(e) => setState((p) => ({ ...p, allocatedEquipmentId: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              >
                <option value="">Auto-assign available machine</option>
                {equipmentList
                  .filter((e) => e.status === "AVAILABLE" || e.status === "ON_SITE")
                  .map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name} ({e.code}) - {e.category}
                    </option>
                  ))}
              </select>
            </FormField>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField label="Allocation Start Date" required>
                <input
                  type="date"
                  value={state.startDate}
                  onChange={(e) => setState((p) => ({ ...p, startDate: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </FormField>
              <FormField label="Expected Return Date" required>
                <input
                  type="date"
                  value={state.endDate}
                  onChange={(e) => setState((p) => ({ ...p, endDate: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </FormField>
            </div>
          </>
        )}

        <FormField label="Decision Comments & Notes">
          <textarea
            rows={3}
            value={state.comments}
            onChange={(e) => setState((p) => ({ ...p, comments: e.target.value }))}
            placeholder="Add deployment instructions, mobilization dates, or reasons..."
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
          />
        </FormField>
      </div>
    </CreateEditModal>
  );
}
