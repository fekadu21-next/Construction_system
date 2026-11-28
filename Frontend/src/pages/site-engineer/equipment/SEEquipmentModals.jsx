import React from "react";
import { AlertOctagon } from "lucide-react";
import { CreateEditModal, DetailDrawer, FormField, StatusBadge } from "../../../components/common/index.js";

const inputCls =
  "w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500";

export function EquipmentRequestModal({ isOpen, form, setForm, projects, loading, onClose, onSubmit }) {
  return (
    <CreateEditModal
      isOpen={isOpen}
      onClose={onClose}
      title="Submit Equipment Allocation Request"
      subtitle="Request heavy machinery or specialized tools for site execution. Forwarded to PM."
      onSubmit={onSubmit}
      submitLabel="Submit request"
      loading={loading}
      width="max-w-2xl"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField label="Project Site" required>
            <select value={form.projectId} onChange={(e) => setForm({ ...form, projectId: e.target.value })} required className={inputCls}>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.projectName}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Equipment Category" required>
            <select value={form.equipmentType} onChange={(e) => setForm({ ...form, equipmentType: e.target.value })} className={inputCls}>
              <option value="EARTHMOVING">Earthmoving (Excavator, Bulldozer)</option>
              <option value="LIFTING">Lifting (Tower Crane, Mobile Crane)</option>
              <option value="CONCRETE">Concrete Equipment (Pump, Mixer)</option>
              <option value="HAULING">Hauling (Dump Truck, Flatbed)</option>
              <option value="POWER_GENERATION">Power & Generation</option>
              <option value="OTHER">Other Machinery</option>
            </select>
          </FormField>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2">
            <FormField label="Equipment Name / Model" required>
              <input
                type="text"
                value={form.equipmentName}
                onChange={(e) => setForm({ ...form, equipmentName: e.target.value })}
                placeholder="e.g. Caterpillar 320 Hydraulic Excavator"
                required
                className={inputCls}
              />
            </FormField>
          </div>
          <FormField label="Quantity" required>
            <input
              type="number"
              min="1"
              value={form.quantity}
              onChange={(e) => setForm({ ...form, quantity: e.target.value })}
              required
              className={inputCls}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField label="Required Start Date" required>
            <input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} required className={inputCls} />
          </FormField>
          <FormField label="Target End Date" required>
            <input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} required className={inputCls} />
          </FormField>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField label="Priority Level">
            <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className={inputCls}>
              <option value="LOW">Low</option>
              <option value="NORMAL">Normal</option>
              <option value="HIGH">High</option>
              <option value="CRITICAL">Critical</option>
            </select>
          </FormField>
          <FormField label="Site Drop-off Location">
            <input
              type="text"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              placeholder="e.g. West Pit Excavation Zone"
              className={inputCls}
            />
          </FormField>
        </div>

        <FormField label="Operational Justification" required>
          <textarea
            value={form.justification}
            onChange={(e) => setForm({ ...form, justification: e.target.value })}
            placeholder="Explain the scheduled tasks requiring this equipment..."
            rows={3}
            required
            className={inputCls}
          />
        </FormField>
      </div>
    </CreateEditModal>
  );
}

export function EquipmentUsageModal({ equipment, form, setForm, loading, onClose, onSubmit }) {
  if (!equipment) return null;
  return (
    <CreateEditModal
      isOpen={Boolean(equipment)}
      onClose={onClose}
      title={`Log Operating Hours: ${equipment.equipmentName || equipment.name}`}
      subtitle={`Machinery Code: ${equipment.equipmentCode || equipment.id?.slice(-5)}`}
      onSubmit={onSubmit}
      submitLabel="Save operating log"
      loading={loading}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <FormField label="Operating Hours" required>
            <input
              type="number"
              min="0.5"
              step="0.5"
              value={form.operatingHours}
              onChange={(e) => setForm({ ...form, operatingHours: e.target.value })}
              placeholder="e.g. 7.5"
              required
              className={inputCls}
            />
          </FormField>
          <FormField label="Fuel Consumed (Liters)">
            <input
              type="number"
              min="0"
              step="1"
              value={form.fuelConsumedLiters}
              onChange={(e) => setForm({ ...form, fuelConsumedLiters: e.target.value })}
              placeholder="e.g. 45"
              className={inputCls}
            />
          </FormField>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <FormField label="Activity Date" required>
            <input type="date" value={form.activityDate} onChange={(e) => setForm({ ...form, activityDate: e.target.value })} required className={inputCls} />
          </FormField>
          <FormField label="Assigned Operator Name">
            <input
              type="text"
              value={form.operatorName}
              onChange={(e) => setForm({ ...form, operatorName: e.target.value })}
              placeholder="e.g. John Doe (Licensed)"
              className={inputCls}
            />
          </FormField>
        </div>
        <FormField label="Work Description / Task">
          <input
            type="text"
            value={form.workDescription}
            onChange={(e) => setForm({ ...form, workDescription: e.target.value })}
            placeholder="e.g. Foundation trench excavation"
            className={inputCls}
          />
        </FormField>
      </div>
    </CreateEditModal>
  );
}

export function EquipmentBreakdownModal({ equipment, form, setForm, loading, onClose, onSubmit }) {
  if (!equipment) return null;
  return (
    <CreateEditModal
      isOpen={Boolean(equipment)}
      onClose={onClose}
      title={`Report Breakdown: ${equipment.equipmentName || equipment.name}`}
      subtitle="Alert Project Manager and flag equipment for urgent maintenance."
      onSubmit={onSubmit}
      submitLabel="Flag for maintenance"
      submitVariant="danger"
      loading={loading}
    >
      <div className="space-y-4">
        <div className="p-3 bg-rose-50 dark:bg-rose-950/40 rounded-xl border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200">
          <p className="font-semibold flex items-center gap-1.5 mb-1">
            <AlertOctagon className="w-4 h-4 text-rose-600" />
            Equipment Status Change
          </p>
          Submitting this breakdown report will immediately change equipment status to UNDER_MAINTENANCE and notify the maintenance supervisor.
        </div>

        <FormField label="Fault / Breakdown Description" required>
          <textarea
            value={form.issueDescription}
            onChange={(e) => setForm({ ...form, issueDescription: e.target.value })}
            placeholder="Describe specific symptoms..."
            rows={3}
            required
            className={inputCls}
          />
        </FormField>

        <div className="grid grid-cols-2 gap-4">
          <FormField label="Severity Level">
            <select value={form.severity} onChange={(e) => setForm({ ...form, severity: e.target.value })} className={inputCls}>
              <option value="LOW">Low (Can operate safely with care)</option>
              <option value="MEDIUM">Medium (Requires servicing soon)</option>
              <option value="HIGH">High (Immediate shutdown recommended)</option>
              <option value="CRITICAL">Critical (Total machine stoppage)</option>
            </select>
          </FormField>
          <FormField label="Breakdown Date" required>
            <input type="date" value={form.breakdownDate} onChange={(e) => setForm({ ...form, breakdownDate: e.target.value })} required className={inputCls} />
          </FormField>
        </div>
      </div>
    </CreateEditModal>
  );
}

export function SEEquipmentDetailDrawer({ drawerType, equipment, request, onClose }) {
  const isOpen = Boolean((drawerType === "equipment" && equipment) || (drawerType === "request" && request));
  return (
    <DetailDrawer
      isOpen={isOpen}
      onClose={onClose}
      title={
        drawerType === "equipment"
          ? equipment?.equipmentName || equipment?.name
          : request?.equipmentName || "Request Details"
      }
      subtitle={
        drawerType === "equipment"
          ? `Equipment Code: ${equipment?.equipmentCode || equipment?.id?.slice(-5)}`
          : `Requisition: ${request?.requestNumber || request?.id?.slice(-5)}`
      }
      width="max-w-xl"
    >
      {drawerType === "equipment" && equipment && (
        <div className="space-y-4 text-xs">
          <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 grid grid-cols-2 gap-3">
            <div>
              <span className="text-slate-400 block mb-1">Operational Status</span>
              <StatusBadge status={equipment.status} type="equipment" />
            </div>
            <div>
              <span className="text-slate-400 block mb-1">Physical Condition</span>
              <StatusBadge status={equipment.condition || "GOOD"} type="equipment" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
              <span className="text-slate-400 block mb-1">Category</span>
              <span className="font-semibold">{equipment.category || equipment.equipmentType || "General"}</span>
            </div>
            <div className="p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
              <span className="text-slate-400 block mb-1">Ownership</span>
              <span className="font-semibold">{equipment.ownership || "COMPANY_OWNED"}</span>
            </div>
          </div>
          <div className="p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
            <span className="text-slate-400 block mb-1">Assigned Project Site</span>
            <span className="font-semibold">{equipment.project?.projectName || "Assigned Project"}</span>
          </div>
        </div>
      )}

      {drawerType === "request" && request && (
        <div className="space-y-4 text-xs">
          <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 grid grid-cols-2 gap-3">
            <div>
              <span className="text-slate-400 block mb-1">Approval Status</span>
              <StatusBadge status={request.status} type="request" />
            </div>
            <div>
              <span className="text-slate-400 block mb-1">Priority</span>
              <StatusBadge status={request.priority} type="priority" />
            </div>
          </div>
          <div className="p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
            <span className="text-slate-400 block mb-1">Justification</span>
            <span className="text-slate-700 dark:text-slate-300">{request.justification || "No justification provided"}</span>
          </div>
        </div>
      )}
    </DetailDrawer>
  );
}
