import React from "react";
import { Check, Eye, TrendingDown } from "lucide-react";
import { Button, StatusBadge } from "../../../components/common/index.js";
import { formatDate } from "../../../lib/format.js";

const stockOf = (row) => row.currentStock ?? row.quantity ?? 0;
const minOf = (row) => row.minStock || row.minimumStock || 10;

export function inventoryColumns({ onView, onRecordUsage }) {
  return [
    {
      key: "materialName",
      label: "Material",
      render: (row) => (
        <div>
          <span className="font-semibold text-slate-900 dark:text-white">{row.materialName || row.name}</span>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">{row.category || "General material"}</div>
        </div>
      ),
    },
    {
      key: "currentStock",
      label: "Current stock",
      render: (row) => {
        const qty = stockOf(row);
        const min = minOf(row);
        return (
          <div className="text-xs">
            <span className={`font-bold ${qty <= min ? "text-rose-600 dark:text-rose-400" : "text-slate-800 dark:text-slate-200"}`}>
              {qty} {row.unit || "units"}
            </span>
            <div className="text-[11px] text-slate-400 dark:text-slate-500">
              Min: {min} {row.unit || "units"}
            </div>
          </div>
        );
      },
    },
    {
      key: "status",
      label: "Stock status",
      render: (row) => {
        const qty = stockOf(row);
        return <StatusBadge status={qty === 0 ? "OUT_OF_STOCK" : qty <= minOf(row) ? "LOW_STOCK" : "IN_STOCK"} />;
      },
    },
    {
      key: "project",
      label: "Project site",
      render: (row) => <span className="text-xs text-slate-600 dark:text-slate-400">{row.project?.projectName || "Assigned site"}</span>,
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => (
        <div className="flex items-center justify-end gap-1.5" onClick={(event) => event.stopPropagation()}>
          <Button variant="ghost" size="sm" icon={Eye} onClick={() => onView(row)} aria-label={`View ${row.materialName}`} />
          <Button
            size="sm"
            icon={TrendingDown}
            onClick={() => onRecordUsage(row)}
            disabled={stockOf(row) <= 0}
          >
            Record usage
          </Button>
        </div>
      ),
    },
  ];
}

export function deliveryColumns({ onView, onConfirm }) {
  return [
    {
      key: "deliveryNumber",
      label: "Delivery #",
      render: (d) => (
        <div>
          <span className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400">
            {d.deliveryNumber || `#DEL-${d.id?.slice(-5)}`}
          </span>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">PO: {d.purchaseOrderNumber || d.poNumber || "N/A"}</div>
        </div>
      ),
    },
    {
      key: "materialName",
      label: "Material",
      render: (d) => (
        <div>
          <span className="font-medium text-slate-900 dark:text-white">{d.materialName || d.itemName}</span>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">Supplier: {d.supplierName || "Approved vendor"}</div>
        </div>
      ),
    },
    {
      key: "orderedQuantity",
      label: "Quantities",
      render: (d) => (
        <div className="text-xs">
          <div>
            Ordered: <span className="font-semibold">{d.orderedQuantity || d.quantity} {d.unit}</span>
          </div>
          {d.receivedQuantity != null && (
            <div className="text-emerald-600 dark:text-emerald-400">
              Received: <span className="font-semibold">{d.receivedQuantity} {d.unit}</span>
            </div>
          )}
        </div>
      ),
    },
    { key: "deliveryDate", label: "Delivery date", render: (d) => <span className="text-xs">{formatDate(d.deliveryDate)}</span> },
    { key: "status", label: "Status", render: (d) => <StatusBadge status={d.status} /> },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (d) => (
        <div className="flex items-center justify-end gap-1.5" onClick={(event) => event.stopPropagation()}>
          <Button variant="ghost" size="sm" icon={Eye} onClick={() => onView(d)} aria-label={`View ${d.deliveryNumber}`} />
          {d.status !== "DELIVERED" && d.status !== "COMPLETED" && (
            <Button size="sm" variant="success" icon={Check} onClick={() => onConfirm(d)}>
              Confirm delivery
            </Button>
          )}
        </div>
      ),
    },
  ];
}

export const consumptionColumns = [
  { key: "consumptionDate", label: "Date", render: (c) => <span className="text-xs">{formatDate(c.consumptionDate)}</span> },
  { key: "materialName", label: "Material", render: (c) => <span className="text-xs font-medium">{c.material?.materialName || c.materialName || "Material item"}</span> },
  { key: "quantity", label: "Qty used", render: (c) => <span className="text-xs font-bold text-rose-600 dark:text-rose-400">-{c.quantity} {c.unit || "units"}</span> },
  { key: "purpose", label: "Purpose", render: (c) => <span className="text-xs text-slate-600 dark:text-slate-400">{c.purpose || "—"}</span> },
];

export const transactionColumns = [
  { key: "createdAt", label: "Date", render: (t) => <span className="text-xs">{formatDate(t.createdAt)}</span> },
  { key: "type", label: "Type", render: (t) => <StatusBadge status={t.type || t.transactionType || "MOVEMENT"} /> },
  { key: "materialName", label: "Material", render: (t) => <span className="text-xs font-medium">{t.material?.materialName || t.materialName || "—"}</span> },
  { key: "quantity", label: "Quantity", render: (t) => <span className="font-mono text-xs font-bold">{t.quantity} {t.unit || ""}</span> },
];