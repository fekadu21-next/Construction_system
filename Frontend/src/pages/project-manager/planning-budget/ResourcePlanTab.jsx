import React from "react";
import { Archive, DollarSign, Edit2, History, Layers, Plus, RotateCcw, Search } from "lucide-react";
import { DataTable, StatisticsCard, StatusBadge } from "../../../components/common/index.js";

const RESOURCE_CATEGORIES = [
  { value: "ALL", label: "All Categories" },
  { value: "LABOR", label: "Labor" },
  { value: "MATERIAL", label: "Materials" },
  { value: "EQUIPMENT", label: "Equipment" },
  { value: "OTHER", label: "Other Costs" },
];

export default function ResourcePlanTab({
  resources,
  totals,
  isClosed,
  fmtMoney,
  search,
  onSearch,
  categoryFilter,
  onCategoryFilter,
  statusFilter,
  onStatusFilter,
  onAdd,
  onEdit,
  onToggleArchive,
  onViewHistory,
}) {
  const columns = [
    { key: "category", label: "Category", render: (r) => <StatusBadge status={r.category} /> },
    {
      key: "name",
      label: "Resource / Trade",
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900 dark:text-slate-100">{r.name}</p>
          {r.specification && <p className="text-xs text-slate-500">{r.specification}</p>}
        </div>
      ),
    },
    {
      key: "plannedQuantity",
      label: "Quantity",
      render: (r) => (
        <span className="font-medium">
          {Number(r.plannedQuantity).toLocaleString()} {r.unit}
        </span>
      ),
    },
    { key: "estimatedUnitRate", label: "Est. Rate", render: (r) => <span>{fmtMoney(r.estimatedUnitRate)}</span> },
    {
      key: "estimatedTotalCost",
      label: "Est. Total Cost",
      render: (r) => <span className="font-bold text-slate-900 dark:text-white">{fmtMoney(r.estimatedTotalCost)}</span>,
    },
    {
      key: "version",
      label: "Version",
      render: (r) => <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">v{r.version}</span>,
    },
    {
      key: "actions",
      label: "Actions",
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => onViewHistory(r)}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
            title="View Revision History"
          >
            <History className="w-4 h-4" />
          </button>
          {!isClosed && (
            <>
              <button
                onClick={() => onEdit(r)}
                className="p-1.5 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-900/30 text-blue-600"
                title="Revise Resource"
              >
                <Edit2 className="w-4 h-4" />
              </button>
              <button
                onClick={() => onToggleArchive(r.id)}
                className="p-1.5 rounded-lg hover:bg-amber-50 dark:hover:bg-amber-900/30 text-amber-600"
                title={r.status === "ARCHIVED" ? "Restore" : "Archive"}
              >
                {r.status === "ARCHIVED" ? <RotateCcw className="w-4 h-4" /> : <Archive className="w-4 h-4" />}
              </button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatisticsCard title="Labor Est." value={fmtMoney(totals.LABOR)} icon={Layers} color="blue" />
        <StatisticsCard title="Materials Est." value={fmtMoney(totals.MATERIAL)} icon={Layers} color="emerald" />
        <StatisticsCard title="Equipment Est." value={fmtMoney(totals.EQUIPMENT)} icon={Layers} color="amber" />
        <StatisticsCard title="Other Direct" value={fmtMoney(totals.OTHER)} icon={Layers} color="purple" />
        <StatisticsCard title="Total Est. Plan" value={fmtMoney(totals.GRAND_TOTAL)} icon={DollarSign} color="indigo" />
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
              <input
                value={search}
                onChange={(e) => onSearch(e.target.value)}
                placeholder="Search resources..."
                className="pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => onCategoryFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
            >
              {RESOURCE_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => onStatusFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
            >
              <option value="ACTIVE">Active Items</option>
              <option value="ARCHIVED">Archived Items</option>
              <option value="ALL">All</option>
            </select>
          </div>
          {!isClosed && (
            <button
              onClick={onAdd}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700"
            >
              <Plus className="w-4 h-4" /> Add Resource Requirement
            </button>
          )}
        </div>

        <DataTable columns={columns} data={resources} emptyTitle="No resource plan items" emptyDescription="No resources match the current filter." />
      </div>
    </div>
  );
}
