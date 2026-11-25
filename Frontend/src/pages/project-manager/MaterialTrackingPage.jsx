import React, { useState, useEffect, useMemo } from "react";
import {
  Boxes,
  Truck,
  History,
  AlertTriangle,
  Clock,
  Eye,
  CheckCircle2,
  Package,
  Layers,
  ArrowRight,
  RefreshCw,
} from "lucide-react";
import {
  DataTable,
  StatusBadge,
  StatisticsCard,
  PageHeader,
  DetailDrawer,
} from "../../components/common/index.js";
import { projectManagerService } from "../../services/project-manager/projectManagerService.js";

export default function PMMaterialTrackingPage() {
  // Active Tab: "inventory" | "deliveries" | "usage"
  const [activeTab, setActiveTab] = useState("inventory");

  // Primary Data
  const [trackingData, setTrackingData] = useState(null);
  const [deliveries, setDeliveries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters
  const [selectedProjectId, setSelectedProjectId] = useState("ALL");
  const [projects, setProjects] = useState([]);

  // Material Details Drawer
  const [selectedMaterial, setSelectedMaterial] = useState(null);
  const [detailedMaterial, setDetailedMaterial] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  const fetchTrackingData = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {};
      if (selectedProjectId && selectedProjectId !== "ALL") params.projectId = selectedProjectId;

      const [trackRes, delivRes, projRes] = await Promise.all([
        projectManagerService.getMaterialTracking(params),
        projectManagerService.getMaterialDeliveries(params),
        projectManagerService.getProjects(),
      ]);

      if (trackRes && trackRes.success) {
        setTrackingData(trackRes.data);
      } else {
        setError(trackRes?.error || "Failed to load material tracking records.");
      }

      if (delivRes && delivRes.success) {
        setDeliveries(delivRes.data.deliveries || []);
      }

      if (projRes && projRes.success) {
        setProjects(projRes.data.projects || []);
      }
    } catch {
      setError("Failed to communicate with inventory tracking service.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTrackingData();
  }, [selectedProjectId]);

  // Load Material Details Drawer
  const handleOpenDetails = async (item) => {
    setSelectedMaterial(item);
    setLoadingDetails(true);
    try {
      const res = await projectManagerService.getMaterialDetails(item.materialId || item.id);
      if (res && res.success) {
        setDetailedMaterial(res.data);
      } else {
        setDetailedMaterial(item);
      }
    } catch {
      setDetailedMaterial(item);
    } finally {
      setLoadingDetails(false);
    }
  };

  // Inventory items
  const inventoryList = useMemo(() => {
    return trackingData?.inventory || [];
  }, [trackingData]);

  // Usage transactions aggregated
  const usageHistoryList = useMemo(() => {
    const list = [];
    inventoryList.forEach((inv) => {
      if (inv.consumptions && Array.isArray(inv.consumptions)) {
        inv.consumptions.forEach((c) => {
          list.push({
            id: c.id,
            materialName: inv.materialName,
            projectName: inv.projectName,
            quantity: c.quantity,
            unit: inv.unit,
            recordedByName: c.recordedByName || "Site Engineer",
            date: c.consumptionDate ? String(c.consumptionDate).split("T")[0] : "—",
            remarks: c.purpose || c.notes || "Field usage recorded",
          });
        });
      }
    });
    return list;
  }, [inventoryList]);

  // Top 4 Statistics (Part 2.G)
  const statistics = useMemo(() => {
    const totalMaterials = inventoryList.length || trackingData?.summary?.totalMaterials || 0;

    let availableStockTotal = 0;
    let lowStockCount = 0;

    inventoryList.forEach((inv) => {
      const avail = Number(inv.availableQuantity || 0);
      availableStockTotal += avail;
      if (inv.stockStatus === "LOW_STOCK" || avail < Number(inv.reorderLevel || 10)) {
        lowStockCount++;
      }
    });

    const pendingDeliveries = deliveries.filter(
      (d) => d.deliveryStatus === "PENDING" || d.deliveryStatus === "IN_TRANSIT"
    ).length;

    return {
      totalMaterials,
      availableStock: availableStockTotal,
      lowStockItems: lowStockCount || trackingData?.summary?.lowStockItems || 0,
      pendingDeliveries,
    };
  }, [inventoryList, deliveries, trackingData]);

  // Table 1: Material Inventory Columns
  const inventoryColumns = [
    {
      key: "code",
      label: "Material ID",
      sortable: true,
      render: (row) => (
        <span className="font-mono text-xs font-bold text-blue-600 dark:text-cyan-400">
          {row.materialCode || (row.id ? row.id.substring(0, 8).toUpperCase() : "—")}
        </span>
      ),
    },
    {
      key: "materialName",
      label: "Material Name",
      sortable: true,
      render: (row) => (
        <div>
          <div className="font-bold text-slate-900 dark:text-white truncate max-w-xs">
            {row.materialName}
          </div>
          {row.categoryName && (
            <div className="text-[11px] text-slate-400">{row.categoryName}</div>
          )}
        </div>
      ),
    },
    {
      key: "project",
      label: "Project",
      render: (row) => (
        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
          {row.projectName || "General Site"}
        </span>
      ),
    },
    {
      key: "unit",
      label: "Unit",
      render: (row) => (
        <span className="text-xs font-mono font-semibold text-slate-600 dark:text-slate-400">
          {row.unit || "PCS"}
        </span>
      ),
    },
    {
      key: "approvedQuantity",
      label: "Approved Qty",
      align: "right",
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
          {Number(row.approvedQuantity || 0).toLocaleString()}
        </span>
      ),
    },
    {
      key: "orderedQuantity",
      label: "Ordered Qty",
      align: "right",
      render: (row) => (
        <span className="font-mono text-xs text-slate-600 dark:text-slate-400">
          {Number(row.orderedQuantity || row.deliveredQuantity || 0).toLocaleString()}
        </span>
      ),
    },
    {
      key: "receivedQuantity",
      label: "Received Qty",
      align: "right",
      render: (row) => (
        <span className="font-mono text-xs text-blue-600 dark:text-cyan-400 font-semibold">
          {Number(row.receivedQuantity || row.deliveredQuantity || 0).toLocaleString()}
        </span>
      ),
    },
    {
      key: "consumedQuantity",
      label: "Consumed Qty",
      align: "right",
      render: (row) => (
        <span className="font-mono text-xs text-slate-700 dark:text-slate-300">
          {Number(row.consumedQuantity || 0).toLocaleString()}
        </span>
      ),
    },
    {
      key: "damagedQuantity",
      label: "Damaged Qty",
      align: "right",
      render: (row) => (
        <span className="font-mono text-xs text-rose-500 font-medium">
          {Number(row.damagedQuantity || 0).toLocaleString()}
        </span>
      ),
    },
    {
      key: "availableQuantity",
      label: "Available Qty",
      align: "right",
      sortable: true,
      render: (row) => (
        <span className="font-mono text-xs font-black text-emerald-600 dark:text-emerald-400">
          {Number(row.availableQuantity || 0).toLocaleString()}
        </span>
      ),
    },
    {
      key: "status",
      label: "Stock Status",
      sortable: true,
      render: (row) => {
        const avail = Number(row.availableQuantity || 0);
        const reorder = Number(row.reorderLevel || 10);
        const st = avail === 0 ? "OUT_OF_STOCK" : avail <= reorder ? "LOW_STOCK" : "NORMAL_STOCK";
        return <StatusBadge status={st} />;
      },
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => (
        <button
          onClick={() => handleOpenDetails(row)}
          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title="View Details & Ledger"
        >
          <Eye className="w-3.5 h-3.5" />
        </button>
      ),
    },
  ];

  // Table 2: Physical Deliveries Columns
  const deliveryColumns = [
    {
      key: "deliveryNumber",
      label: "Delivery ID",
      sortable: true,
      render: (row) => (
        <span className="font-mono text-xs font-bold text-blue-600 dark:text-cyan-400">
          {row.deliveryNumber || (row.id ? row.id.substring(0, 8).toUpperCase() : "—")}
        </span>
      ),
    },
    {
      key: "material",
      label: "Material",
      sortable: true,
      sortKey: "materialName",
      render: (row) => (
        <span className="font-bold text-slate-900 dark:text-white">
          {row.materialName}
        </span>
      ),
    },
    {
      key: "project",
      label: "Project",
      render: (row) => (
        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
          {row.projectName || row.project?.projectName || "Construction Project"}
        </span>
      ),
    },
    {
      key: "supplier",
      label: "Supplier",
      render: (row) => (
        <span className="text-xs text-slate-700 dark:text-slate-300 font-medium">
          {row.supplierName || "Direct Site Delivery"}
        </span>
      ),
    },
    {
      key: "orderedQuantity",
      label: "Ordered Qty",
      align: "right",
      render: (row) => (
        <span className="font-mono text-xs text-slate-700 dark:text-slate-300">
          {Number(row.orderedQuantity || 0).toLocaleString()} {row.unit}
        </span>
      ),
    },
    {
      key: "deliveredQuantity",
      label: "Delivered Qty",
      align: "right",
      render: (row) => (
        <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
          {Number(row.deliveredQuantity || 0).toLocaleString()} {row.unit}
        </span>
      ),
    },
    {
      key: "deliveryDate",
      label: "Delivery Date",
      sortable: true,
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {row.actualDeliveryDate || row.deliveryDate
            ? String(row.actualDeliveryDate || row.deliveryDate).split("T")[0]
            : "—"}
        </span>
      ),
    },
    {
      key: "receivedBy",
      label: "Received By",
      render: (row) => (
        <span className="text-xs text-slate-700 dark:text-slate-300">
          {row.receivedByName || "Site Storekeeper"}
        </span>
      ),
    },
    {
      key: "status",
      label: "Verification Status",
      sortable: true,
      render: (row) => <StatusBadge status={row.deliveryStatus} />,
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => (
        <button
          onClick={() => handleOpenDetails({ id: row.materialId, materialName: row.materialName })}
          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title="Inspect Material"
        >
          <Eye className="w-3.5 h-3.5" />
        </button>
      ),
    },
  ];

  // Table 3: Material Usage History Columns
  const usageColumns = [
    {
      key: "id",
      label: "Transaction ID",
      render: (row) => (
        <span className="font-mono text-xs font-bold text-blue-600 dark:text-cyan-400">
          {row.id ? row.id.substring(0, 8).toUpperCase() : "TX-01"}
        </span>
      ),
    },
    {
      key: "material",
      label: "Material",
      render: (row) => (
        <span className="font-bold text-slate-900 dark:text-white">
          {row.materialName}
        </span>
      ),
    },
    {
      key: "project",
      label: "Project",
      render: (row) => (
        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
          {row.projectName}
        </span>
      ),
    },
    {
      key: "quantityUsed",
      label: "Quantity Used",
      align: "right",
      render: (row) => (
        <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
          {Number(row.quantity || 0).toLocaleString()} {row.unit}
        </span>
      ),
    },
    {
      key: "unit",
      label: "Unit",
      render: (row) => <span className="font-mono text-xs">{row.unit || "PCS"}</span>,
    },
    {
      key: "recordedBy",
      label: "Recorded By",
      render: (row) => (
        <span className="text-xs text-slate-700 dark:text-slate-300">
          {row.recordedByName}
        </span>
      ),
    },
    {
      key: "date",
      label: "Date",
      render: (row) => <span className="text-xs text-slate-600">{row.date}</span>,
    },
    {
      key: "remarks",
      label: "Remarks",
      render: (row) => (
        <span className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-xs block">
          {row.remarks}
        </span>
      ),
    },
  ];

  const currentDisplayMaterial = detailedMaterial || selectedMaterial;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Page Header */}
      <PageHeader
        title="Material Tracking"
        subtitle="Monitor project materials, physical deliveries, site consumption, and inventory thresholds"
        badge={
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-cyan-400 border border-blue-200 dark:border-blue-900/60 font-bold">
            Inventory Oversight
          </span>
        }
        actions={
          <div className="flex items-center gap-2">
            <select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="text-xs font-bold px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            >
              <option value="ALL">All Assigned Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.projectName}
                </option>
              ))}
            </select>

            <button
              onClick={fetchTrackingData}
              disabled={loading}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 transition-colors shadow-xs"
              title="Refresh inventory"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        }
      />

      {/* Top 4 Statistics Cards (Part 2.G) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatisticsCard
          title="Material Types"
          value={statistics.totalMaterials}
          subtitle="Stock catalog items"
          icon={Boxes}
          color="blue"
        />
        <StatisticsCard
          title="Total Available Stock"
          value={statistics.availableStock.toLocaleString()}
          subtitle="Units across sites"
          icon={CheckCircle2}
          color="emerald"
        />
        <StatisticsCard
          title="Low Stock Items"
          value={statistics.lowStockItems}
          subtitle="Below safety threshold"
          icon={AlertTriangle}
          color={statistics.lowStockItems > 0 ? "rose" : "slate"}
        />
        <StatisticsCard
          title="Pending Deliveries"
          value={statistics.pendingDeliveries}
          subtitle="In procurement transit"
          icon={Truck}
          color="amber"
          onClick={() => setActiveTab("deliveries")}
        />
      </div>

      {/* 3 Tabs / Tables Navigation */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800">
        <button
          onClick={() => setActiveTab("inventory")}
          className={`pb-3 px-3 text-xs font-bold tracking-tight transition-all border-b-2 ${
            activeTab === "inventory"
              ? "border-blue-600 text-blue-600 dark:text-cyan-400"
              : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          }`}
        >
          1. Site Inventory Registry ({inventoryList.length})
        </button>
        <button
          onClick={() => setActiveTab("deliveries")}
          className={`pb-3 px-3 text-xs font-bold tracking-tight transition-all border-b-2 ${
            activeTab === "deliveries"
              ? "border-blue-600 text-blue-600 dark:text-cyan-400"
              : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          }`}
        >
          2. Physical Deliveries ({deliveries.length})
        </button>
        <button
          onClick={() => setActiveTab("usage")}
          className={`pb-3 px-3 text-xs font-bold tracking-tight transition-all border-b-2 ${
            activeTab === "usage"
              ? "border-blue-600 text-blue-600 dark:text-cyan-400"
              : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          }`}
        >
          3. Material Usage History ({usageHistoryList.length})
        </button>
      </div>

      {/* Table 1: Material Inventory */}
      {activeTab === "inventory" && (
        <DataTable
          title="Material Inventory Ledger"
          subtitle="Current available stock balances and consumption rates across assigned sites"
          columns={inventoryColumns}
          data={inventoryList}
          loading={loading}
          error={error}
          onRetry={fetchTrackingData}
          searchPlaceholder="Search materials by name or code..."
          searchFields={["materialName", "materialCode", "projectName"]}
        />
      )}

      {/* Table 2: Physical Deliveries */}
      {activeTab === "deliveries" && (
        <DataTable
          title="Physical Deliveries Ledger"
          subtitle="Verified procurement deliveries and waybills received at construction sites"
          columns={deliveryColumns}
          data={deliveries}
          loading={loading}
          error={error}
          onRetry={fetchTrackingData}
          searchPlaceholder="Search deliveries by ID, supplier, or material..."
          searchFields={["deliveryNumber", "materialName", "supplierName"]}
        />
      )}

      {/* Table 3: Material Usage History */}
      {activeTab === "usage" && (
        <DataTable
          title="Material Usage & Consumption Transactions"
          subtitle="Historical record of materials consumed in daily construction activities"
          columns={usageColumns}
          data={usageHistoryList}
          loading={loading}
          error={error}
          onRetry={fetchTrackingData}
          searchPlaceholder="Search usage records by material or engineer..."
          searchFields={["materialName", "recordedByName", "remarks"]}
        />
      )}

      {/* Material Details Drawer */}
      <DetailDrawer
        isOpen={Boolean(selectedMaterial)}
        onClose={() => {
          setSelectedMaterial(null);
          setDetailedMaterial(null);
        }}
        title={currentDisplayMaterial?.materialName || "Material Details"}
        subtitle={`Code: ${currentDisplayMaterial?.materialCode || currentDisplayMaterial?.id?.substring(0, 8) || "—"}`}
      >
        {loadingDetails ? (
          <div className="py-12 text-center text-xs text-slate-500 animate-pulse">
            Loading material inventory ledger...
          </div>
        ) : currentDisplayMaterial ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
              <div>
                <span className="text-[11px] text-slate-400 block">Available Balance</span>
                <span className="font-mono text-base font-black text-emerald-600 dark:text-emerald-400">
                  {Number(currentDisplayMaterial.availableQuantity || 0).toLocaleString()}{" "}
                  {currentDisplayMaterial.unit || "PCS"}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Total Consumed</span>
                <span className="font-mono text-base font-bold text-slate-800 dark:text-slate-200">
                  {Number(currentDisplayMaterial.consumedQuantity || 0).toLocaleString()}{" "}
                  {currentDisplayMaterial.unit || "PCS"}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Safety Reorder Level</span>
                <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {Number(currentDisplayMaterial.reorderLevel || 10).toLocaleString()}{" "}
                  {currentDisplayMaterial.unit || "PCS"}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Unit of Measurement</span>
                <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {currentDisplayMaterial.unit || "PCS"}
                </span>
              </div>
            </div>

            {/* Recent Deliveries for this item */}
            {currentDisplayMaterial.deliveries && currentDisplayMaterial.deliveries.length > 0 && (
              <div>
                <h5 className="font-bold text-slate-900 dark:text-white text-xs mb-2">
                  Delivery History ({currentDisplayMaterial.deliveries.length})
                </h5>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border rounded-xl overflow-hidden">
                  {currentDisplayMaterial.deliveries.slice(0, 5).map((d) => (
                    <div key={d.id} className="p-2.5 text-xs flex justify-between">
                      <div>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {Number(d.deliveredQuantity).toLocaleString()} {d.unit}
                        </span>
                        <div className="text-[11px] text-slate-400">{d.supplierName}</div>
                      </div>
                      <span className="text-[11px] text-slate-500">{String(d.deliveryDate).split("T")[0]}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : null}
      </DetailDrawer>
    </div>
  );
}
