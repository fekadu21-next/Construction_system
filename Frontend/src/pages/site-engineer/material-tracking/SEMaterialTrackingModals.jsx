import React from "react";
import { CreateEditModal, DetailDrawer, FormField, StatusBadge } from "../../../components/common/index.js";

const inputCls =
  "w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500";

export function MaterialConsumptionModal({ material, form, setForm, loading, onClose, onSubmit }) {
  if (!material) return null;
  const available = material.currentStock ?? material.quantity ?? 0;

  return (
    <CreateEditModal
      isOpen={Boolean(material)}
      onClose={onClose}
      title={`Record Consumption: ${material.materialName || material.name}`}
      subtitle={`Available on site: ${available} ${material.unit || "Units"}`}
      onSubmit={onSubmit}
      submitLabel="Log material consumption"
      loading={loading}
    >
      <div className="space-y-4">
        <FormField label={`Quantity Consumed (${material.unit || "Units"})`} required>
          <input
            type="number"
            min="0.1"
            step="any"
            max={available || 999999}
            value={form.quantity}
            onChange={(e) => setForm({ ...form, quantity: e.target.value })}
            placeholder="Enter quantity used on site"
            required
            className={inputCls}
          />
        </FormField>
        <FormField label="Consumption Date" required>
          <input
            type="date"
            value={form.consumptionDate}
            onChange={(e) => setForm({ ...form, consumptionDate: e.target.value })}
            required
            className={inputCls}
          />
        </FormField>
        <FormField label="Purpose / Specific Construction Task" required>
          <input
            type="text"
            value={form.purpose}
            onChange={(e) => setForm({ ...form, purpose: e.target.value })}
            placeholder="e.g. Pouring Level 2 beams & columns"
            required
            className={inputCls}
          />
        </FormField>
        <FormField label="Additional Notes">
          <textarea
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Batch numbers, testing samples taken..."
            rows={2}
            className={inputCls}
          />
        </FormField>
      </div>
    </CreateEditModal>
  );
}

export function ConfirmDeliveryModal({ delivery, form, setForm, loading, onClose, onSubmit }) {
  if (!delivery) return null;
  return (
    <CreateEditModal
      isOpen={Boolean(delivery)}
      onClose={onClose}
      title={`Verify Delivery: ${delivery.deliveryNumber || "Material Shipment"}`}
      subtitle={`Ordered: ${delivery.orderedQuantity || delivery.quantity} ${delivery.unit || "Units"}`}
      onSubmit={onSubmit}
      submitLabel="Verify & accept delivery"
      submitVariant="success"
      loading={loading}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <FormField label="Received Qty" required>
            <input
              type="number"
              min="0"
              step="any"
              value={form.receivedQuantity}
              onChange={(e) => setForm({ ...form, receivedQuantity: e.target.value })}
              required
              className={inputCls}
            />
          </FormField>
          <FormField label="Damaged Qty">
            <input
              type="number"
              min="0"
              step="any"
              value={form.damagedQuantity}
              onChange={(e) => setForm({ ...form, damagedQuantity: e.target.value })}
              className={inputCls}
            />
          </FormField>
          <FormField label="Missing Qty">
            <input
              type="number"
              min="0"
              step="any"
              value={form.missingQuantity}
              onChange={(e) => setForm({ ...form, missingQuantity: e.target.value })}
              className={inputCls}
            />
          </FormField>
        </div>

        <FormField label="Actual Delivery Date" required>
          <input
            type="date"
            value={form.actualDeliveryDate}
            onChange={(e) => setForm({ ...form, actualDeliveryDate: e.target.value })}
            required
            className={inputCls}
          />
        </FormField>

        <FormField label="Discrepancy / Inspection Remarks (if any)">
          <input
            type="text"
            value={form.discrepancyReason}
            onChange={(e) => setForm({ ...form, discrepancyReason: e.target.value })}
            placeholder="e.g. 2 bags torn in transit"
            className={inputCls}
          />
        </FormField>
      </div>
    </CreateEditModal>
  );
}

export function SEMaterialDetailDrawer({ drawerType, record, onClose }) {
  return (
    <DetailDrawer
      isOpen={Boolean(record)}
      onClose={onClose}
      title={
        drawerType === "material"
          ? record?.materialName || record?.name
          : record?.deliveryNumber || "Delivery Details"
      }
      subtitle={drawerType === "material" ? "Site Material Inventory Record" : "Physical Delivery Information"}
      width="max-w-xl"
    >
      {record && drawerType === "material" && (
        <div className="space-y-4 text-xs">
          <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 grid grid-cols-2 gap-3">
            <div>
              <span className="text-slate-400 block mb-1">Current Stock</span>
              <span className="text-lg font-bold text-slate-900 dark:text-white">
                {record.currentStock ?? record.quantity ?? 0} {record.unit}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block mb-1">Minimum Stock</span>
              <span className="text-lg font-bold text-slate-700 dark:text-slate-300">
                {record.minStock || record.minimumStock || 10} {record.unit}
              </span>
            </div>
          </div>
          <div className="p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 space-y-1">
            <span className="text-slate-400 block">Category</span>
            <span className="font-semibold">{record.category || "General"}</span>
          </div>
          <div className="p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 space-y-1">
            <span className="text-slate-400 block">Project Site</span>
            <span className="font-semibold">{record.project?.projectName || "Assigned Project"}</span>
          </div>
        </div>
      )}

      {record && drawerType === "delivery" && (
        <div className="space-y-4 text-xs">
          <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 grid grid-cols-2 gap-3">
            <div>
              <span className="text-slate-400 block mb-1">Status</span>
              <StatusBadge status={record.status} type="equipment" />
            </div>
            <div>
              <span className="text-slate-400 block mb-1">Delivery Date</span>
              <span className="font-semibold">
                {record.deliveryDate ? new Date(record.deliveryDate).toLocaleDateString() : "-"}
              </span>
            </div>
          </div>
          <div className="p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 space-y-1">
            <span className="text-slate-400 block">Material</span>
            <span className="font-semibold">
              {record.materialName} ({record.orderedQuantity} {record.unit})
            </span>
          </div>
          <div className="p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 space-y-1">
            <span className="text-slate-400 block">Supplier</span>
            <span className="font-semibold">{record.supplierName || "Approved Vendor"}</span>
          </div>
        </div>
      )}
    </DetailDrawer>
  );
}
