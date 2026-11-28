import React from "react";
import { Boxes } from "lucide-react";
import { DataTable, SectionCard, StatGrid, StatusBadge } from "../../../components/common/index.js";

const EQUIPMENT_COLUMNS = [
  { key: "name", label: "Equipment", render: (row) => <span className="text-sm font-bold">{row.name}</span> },
  { key: "equipmentType", label: "Type", render: (row) => row.equipmentType || "—" },
  { key: "status", label: "Status", render: (row) => <StatusBadge status={row.status || "UNKNOWN"} /> },
  { key: "condition", label: "Condition", render: (row) => row.condition || "—" },
];

const fmt = (value) => Number(value || 0).toLocaleString();

export default function ResourcesTab({ resources = {} }) {
  const cards = [
    { title: "Delivered", value: fmt(resources.totalDeliveredMaterials), icon: Boxes, color: "blue" },
    { title: "Consumed", value: fmt(resources.totalConsumedMaterials), icon: Boxes, color: "blue" },
    { title: "Returned", value: fmt(resources.totalReturnedMaterials), icon: Boxes, color: "emerald" },
    { title: "Est. remaining stock", value: fmt(resources.remainingStockEstimate), icon: Boxes, color: "amber" },
  ];

  return (
    <div className="space-y-5">
      <StatGrid items={cards} />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <SectionCard title="Materials" padded>
          <dl className="space-y-2 text-xs">
            <div className="flex justify-between">
              <dt className="text-slate-500 dark:text-slate-400">Damaged materials</dt>
              <dd className="font-bold text-rose-600 dark:text-rose-400">{fmt(resources.totalDamagedMaterials)}</dd>
            </div>
          </dl>
        </SectionCard>
        <SectionCard title="Equipment" padded>
          <dl className="space-y-2 text-xs">
            <div className="flex justify-between">
              <dt className="text-slate-500 dark:text-slate-400">Total equipment</dt>
              <dd className="font-bold">{resources.equipments?.length || 0}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500 dark:text-slate-400">Not returned</dt>
              <dd className="font-bold text-amber-600 dark:text-amber-400">{resources.unreturnedEquipmentCount || 0}</dd>
            </div>
          </dl>
        </SectionCard>
      </div>

      <DataTable
        title="Equipment register"
        columns={EQUIPMENT_COLUMNS}
        data={resources.equipments || []}
        hideToolbar
        emptyTitle="No equipment records"
        emptyDescription="No equipment is registered for this project."
      />
    </div>
  );
}