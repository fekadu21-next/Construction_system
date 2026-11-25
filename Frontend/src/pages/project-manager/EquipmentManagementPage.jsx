import React, { useState, useEffect, useMemo } from "react";
import {
  Truck,
  Wrench,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Eye,
  Check,
  X,
  Building2,
  Calendar,
  Layers,
  Activity,
} from "lucide-react";
import {
  DataTable,
  StatusBadge,
  StatisticsCard,
  PageHeader,
  CreateEditModal,
  DetailDrawer,
  FormField,
} from "../../components/common/index.js";
import { projectManagerService } from "../../services/project-manager/projectManagerService.js";

export default function PMEquipmentManagementPage() {
  // Active Tab: "inventory" | "requests"
  const [activeTab, setActiveTab] = useState("inventory");

  // Primary Data
  const [equipmentList, setEquipmentList] = useState([]);
  const [requestsList, setRequestsList] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters
  const [selectedProjectId, setSelectedProjectId] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");

  // Details Drawer
  const [selectedEquipment, setSelectedEquipment] = useState(null);
  const [detailedEquipment, setDetailedEquipment] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  // Equipment Request Review Modal
  const [reviewModal, setReviewModal] = useState({
    isOpen: false,
    request: null,
    decision: "APPROVE", // "APPROVE" | "REJECT" | "REQUEST_CHANGES"
    allocatedEquipmentId: "",
    projectId: "",
    startDate: "",
    endDate: "",
    comments: "",
  });
  const [submittingReview, setSubmittingReview] = useState(false);

  // Feedback Notification Banner
  const [feedback, setFeedback] = useState(null);

  const showFeedback = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {};
      if (selectedProjectId && selectedProjectId !== "ALL") params.projectId = selectedProjectId;

      const [eqRes, reqRes, projRes] = await Promise.all([
        projectManagerService.getEquipmentOverview(params),
        projectManagerService.getEquipmentRequests(params),
        projectManagerService.getProjects(),
      ]);

      if (eqRes && eqRes.success) {
        setEquipmentList(eqRes.data.equipment || []);
      } else {
        setError(eqRes?.error || "Failed to load equipment catalog.");
      }

      if (reqRes && reqRes.success) {
        setRequestsList(reqRes.data.requests || []);
      }

      if (projRes && projRes.success) {
        setProjects(projRes.data.projects || []);
      }
    } catch {
      setError("Failed to communicate with equipment service.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [selectedProjectId]);

  // Load detailed equipment
  const handleOpenDetails = async (eq) => {
    setSelectedEquipment(eq);
    setLoadingDetails(true);
    try {
      const res = await projectManagerService.getEquipmentDetails(eq.id);
      if (res && res.success) {
        setDetailedEquipment(res.data);
      } else {
        setDetailedEquipment(eq);
      }
    } catch {
      setDetailedEquipment(eq);
    } finally {
      setLoadingDetails(false);
    }
  };

  // Top 5 Statistics (Part 2.H)
  const statistics = useMemo(() => {
    const totalEquipment = equipmentList.length;
    let available = 0;
    let inUse = 0;
    let maintenance = 0;

    equipmentList.forEach((e) => {
      const st = String(e.status).toUpperCase();
      if (st === "AVAILABLE") available++;
      else if (st === "ON_SITE" || st === "ASSIGNED") inUse++;
      else if (st === "MAINTENANCE" || st === "UNDER_MAINTENANCE") maintenance++;
    });

    const pendingRequests = requestsList.filter((r) => r.status === "PENDING").length;

    return {
      totalEquipment,
      available,
      assignedInUse: inUse,
      underMaintenance: maintenance,
      pendingRequests,
    };
  }, [equipmentList, requestsList]);

  // Handle Review Modal Submit (Part 2.H: Decision, Assigned Equipment, Assigned Project, Allocation Dates, Comments)
  const handleReviewSubmit = async () => {
    const { request, decision, allocatedEquipmentId, projectId, startDate, endDate, comments } = reviewModal;
    if (!request) return;

    setSubmittingReview(true);
    try {
      let res;
      if (decision === "APPROVE") {
        res = await projectManagerService.approveEquipmentRequest(request.id, {
          approvalDecision: "APPROVED",
          allocatedEquipmentId: allocatedEquipmentId || null,
          assignedProjectId: projectId || request.projectId,
          allocationStartDate: startDate || request.startDate,
          allocationEndDate: endDate || request.endDate,
          reviewNotes: comments || "Approved by Project Manager",
        });
      } else if (decision === "REQUEST_CHANGES") {
        res = await projectManagerService.requestChangesEquipmentRequest(request.id, comments || "Please clarify equipment allocation period.");
      } else {
        res = await projectManagerService.rejectEquipmentRequest(request.id, comments || "Declined due to fleet availability.");
      }

      if (res && res.success) {
        showFeedback("success", res.message || "Equipment request decision saved.");
        setReviewModal({
          isOpen: false,
          request: null,
          decision: "APPROVE",
          allocatedEquipmentId: "",
          projectId: "",
          startDate: "",
          endDate: "",
          comments: "",
        });
        await fetchData();
      } else {
        showFeedback("error", res?.error || "Failed to process decision.");
      }
    } catch {
      showFeedback("error", "An error occurred while saving decision.");
    } finally {
      setSubmittingReview(false);
    }
  };

  // Table 1: Equipment Inventory Columns
  const inventoryColumns = [
    {
      key: "code",
      label: "Equipment ID",
      sortable: true,
      render: (row) => (
        <span className="font-mono text-xs font-bold text-blue-600 dark:text-cyan-400">
          {row.code || (row.id ? row.id.substring(0, 8).toUpperCase() : "—")}
        </span>
      ),
    },
    {
      key: "name",
      label: "Equipment Name",
      sortable: true,
      render: (row) => (
        <div>
          <div className="font-bold text-slate-900 dark:text-white truncate max-w-xs">
            {row.name}
          </div>
          {row.serialOrPlate && (
            <div className="text-[11px] font-mono text-slate-400">
              SN/Plate: {row.serialOrPlate}
            </div>
          )}
        </div>
      ),
    },
    {
      key: "model",
      label: "Model",
      render: (row) => (
        <span className="text-xs text-slate-700 dark:text-slate-300">
          {row.model || "Standard Model"}
        </span>
      ),
    },
    {
      key: "category",
      label: "Category",
      sortable: true,
      render: (row) => (
        <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
          {row.category ? row.category.replace(/_/g, " ") : "HEAVY"}
        </span>
      ),
    },
    {
      key: "ownership",
      label: "Ownership",
      sortable: true,
      render: (row) => (
        <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
          {row.ownership ? row.ownership.replace(/_/g, " ") : "COMPANY OWNED"}
        </span>
      ),
    },
    {
      key: "project",
      label: "Assigned Project",
      render: (row) => (
        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
          {row.projectName || row.project?.projectName || "Central Depot"}
        </span>
      ),
    },
    {
      key: "activity",
      label: "Assigned Activity",
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {row.assignedActivityName || "Site Operations"}
        </span>
      ),
    },
    {
      key: "condition",
      label: "Condition",
      sortable: true,
      render: (row) => <StatusBadge status={row.condition} size="sm" />,
    },
    {
      key: "status",
      label: "Availability Status",
      sortable: true,
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => (
        <button
          onClick={() => handleOpenDetails(row)}
          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title="View Details"
        >
          <Eye className="w-3.5 h-3.5" />
        </button>
      ),
    },
  ];

  // Table 2: Equipment Requests Columns
  const requestColumns = [
    {
      key: "requestNumber",
      label: "Request ID",
      sortable: true,
      render: (row) => (
        <span className="font-mono text-xs font-bold text-blue-600 dark:text-cyan-400">
          {row.requestNumber || (row.id ? row.id.substring(0, 8).toUpperCase() : "—")}
        </span>
      ),
    },
    {
      key: "equipment",
      label: "Equipment",
      sortable: true,
      sortKey: "equipmentName",
      render: (row) => (
        <div>
          <div className="font-bold text-slate-900 dark:text-white">
            {row.equipmentName || row.equipmentType}
          </div>
          <div className="text-[11px] text-slate-400">
            {row.quantity} {row.quantity === 1 ? "unit" : "units"}
          </div>
        </div>
      ),
    },
    {
      key: "requestedBy",
      label: "Requested By",
      render: (row) => (
        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
          {row.requestedBy?.fullName || "Site Engineer"}
        </span>
      ),
    },
    {
      key: "project",
      label: "Project",
      sortable: true,
      sortKey: "project.projectName",
      render: (row) => (
        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
          {row.project?.projectName || "Construction Project"}
        </span>
      ),
    },
    {
      key: "requiredDate",
      label: "Required Date",
      sortable: true,
      sortKey: "startDate",
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {row.startDate ? String(row.startDate).split("T")[0] : "—"}
        </span>
      ),
    },
    {
      key: "duration",
      label: "Duration",
      render: (row) => {
        if (!row.startDate || !row.endDate) return <span className="text-xs text-slate-400">—</span>;
        const s = new Date(row.startDate);
        const e = new Date(row.endDate);
        const diffDays = Math.max(1, Math.round((e - s) / (1000 * 60 * 60 * 24)));
        return (
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            {diffDays} {diffDays === 1 ? "Day" : "Days"}
          </span>
        );
      },
    },
    {
      key: "priority",
      label: "Priority",
      sortable: true,
      render: (row) => <StatusBadge status={row.priority} size="sm" />,
    },
    {
      key: "status",
      label: "Status",
      sortable: true,
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => (
        <div className="flex items-center justify-end gap-1">
          {row.status === "PENDING" && (
            <button
              onClick={() =>
                setReviewModal({
                  isOpen: true,
                  request: row,
                  decision: "APPROVE",
                  allocatedEquipmentId: "",
                  projectId: row.projectId,
                  startDate: row.startDate ? String(row.startDate).split("T")[0] : "",
                  endDate: row.endDate ? String(row.endDate).split("T")[0] : "",
                  comments: "",
                })
              }
              className="px-2.5 py-1 rounded-lg text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-colors"
            >
              Review
            </button>
          )}
        </div>
      ),
    },
  ];

  const currentDisplayEquipment = detailedEquipment || selectedEquipment;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Page Header */}
      <PageHeader
        title="Equipment Management"
        subtitle="Manage fleet inventory, allocate machinery across sites, and authorize equipment requests"
        badge={
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-cyan-400 border border-blue-200 dark:border-blue-900/60 font-bold">
            Fleet Allocation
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
              onClick={fetchData}
              disabled={loading}
              className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 transition-colors shadow-xs"
            >
              Refresh Fleet
            </button>
          </div>
        }
      />

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-bold flex items-center justify-between ${
            feedback.type === "success"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800"
              : "bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-800"
          }`}
        >
          <span>{feedback.message}</span>
          <button onClick={() => setFeedback(null)} className="text-xs underline ml-3">
            Dismiss
          </button>
        </div>
      )}

      {/* Top 5 Statistics Cards (Part 2.H) */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <StatisticsCard
          title="Total Equipment"
          value={statistics.totalEquipment}
          subtitle="Fleet inventory"
          icon={Truck}
          color="blue"
        />
        <StatisticsCard
          title="Available"
          value={statistics.available}
          subtitle="Ready to deploy"
          icon={CheckCircle2}
          color="emerald"
        />
        <StatisticsCard
          title="Assigned / In Use"
          value={statistics.assignedInUse}
          subtitle="Operating on sites"
          icon={Activity}
          color="blue"
        />
        <StatisticsCard
          title="Under Maintenance"
          value={statistics.underMaintenance}
          subtitle="Repairs or service"
          icon={Wrench}
          color={statistics.underMaintenance > 0 ? "amber" : "slate"}
        />
        <StatisticsCard
          title="Pending Requests"
          value={statistics.pendingRequests}
          subtitle="Awaiting allocation"
          icon={Clock}
          color={statistics.pendingRequests > 0 ? "rose" : "slate"}
          onClick={() => setActiveTab("requests")}
        />
      </div>

      {/* 2 Tabs Navigation */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800">
        <button
          onClick={() => setActiveTab("inventory")}
          className={`pb-3 px-3 text-xs font-bold tracking-tight transition-all border-b-2 ${
            activeTab === "inventory"
              ? "border-blue-600 text-blue-600 dark:text-cyan-400"
              : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          }`}
        >
          1. Equipment Inventory ({equipmentList.length})
        </button>
        <button
          onClick={() => setActiveTab("requests")}
          className={`pb-3 px-3 text-xs font-bold tracking-tight transition-all border-b-2 ${
            activeTab === "requests"
              ? "border-blue-600 text-blue-600 dark:text-cyan-400"
              : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          }`}
        >
          2. Equipment Requests ({requestsList.length})
        </button>
      </div>

      {/* Table 1: Equipment Inventory */}
      {activeTab === "inventory" && (
        <DataTable
          title="Heavy Equipment & Machinery Inventory"
          subtitle="Active fleet status, project assignments, operating conditions, and maintenance readiness"
          columns={inventoryColumns}
          data={equipmentList}
          loading={loading}
          error={error}
          onRetry={fetchData}
          searchPlaceholder="Search equipment by name, code, or serial..."
          searchFields={["name", "code", "serialOrPlate", "model"]}
        />
      )}

      {/* Table 2: Equipment Requests */}
      {activeTab === "requests" && (
        <DataTable
          title="Equipment Allocation Requisitions"
          subtitle="Equipment deployment requests submitted by Site Engineers for scheduled activities"
          columns={requestColumns}
          data={requestsList}
          loading={loading}
          error={error}
          onRetry={fetchData}
          searchPlaceholder="Search requests by ID, equipment name, or engineer..."
          searchFields={["requestNumber", "equipmentName", "equipmentType"]}
        />
      )}

      {/* Equipment Details Drawer (Part 2.H) */}
      <DetailDrawer
        isOpen={Boolean(selectedEquipment)}
        onClose={() => {
          setSelectedEquipment(null);
          setDetailedEquipment(null);
        }}
        title={currentDisplayEquipment?.name || "Equipment Details"}
        subtitle={`Code: ${currentDisplayEquipment?.code || "—"}`}
        badge={<StatusBadge status={currentDisplayEquipment?.status} />}
      >
        {loadingDetails ? (
          <div className="py-12 text-center text-xs text-slate-500 animate-pulse">
            Loading equipment maintenance and hour records...
          </div>
        ) : currentDisplayEquipment ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
              <div>
                <span className="text-[11px] text-slate-400 block">Category</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {currentDisplayEquipment.category}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Ownership</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {currentDisplayEquipment.ownership}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Current Project</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {currentDisplayEquipment.projectName || "Central Depot"}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Operating Condition</span>
                <StatusBadge status={currentDisplayEquipment.condition} size="sm" />
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Current Hour Meter</span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">
                  {Number(currentDisplayEquipment.currentHourMeter || 0).toLocaleString()} hrs
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Next Service Hours</span>
                <span className="font-mono text-slate-700 dark:text-slate-300">
                  {Number(currentDisplayEquipment.nextServiceHours || 0).toLocaleString()} hrs
                </span>
              </div>
            </div>

            {/* Maintenance History */}
            {currentDisplayEquipment.maintenanceReports && currentDisplayEquipment.maintenanceReports.length > 0 && (
              <div>
                <h5 className="font-bold text-slate-900 dark:text-white text-xs mb-2">
                  Maintenance & Repair History ({currentDisplayEquipment.maintenanceReports.length})
                </h5>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border rounded-xl overflow-hidden">
                  {currentDisplayEquipment.maintenanceReports.map((m) => (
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

      {/* Equipment Request Review Form Modal (Part 2.H) */}
      <CreateEditModal
        isOpen={reviewModal.isOpen}
        onClose={() => setReviewModal((prev) => ({ ...prev, isOpen: false }))}
        title="Review Equipment Requisition"
        subtitle={`Request #${reviewModal.request?.requestNumber || reviewModal.request?.id?.substring(0, 8)} - ${reviewModal.request?.equipmentName}`}
        submitLabel="Submit Allocation Decision"
        submitting={submittingReview}
        onSubmit={handleReviewSubmit}
      >
        <div className="space-y-4">
          <FormField label="Decision" required>
            <select
              value={reviewModal.decision}
              onChange={(e) =>
                setReviewModal((prev) => ({ ...prev, decision: e.target.value }))
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
            >
              <option value="APPROVE">Approve & Allocate Equipment</option>
              <option value="REQUEST_CHANGES">Request Schedule Adjustment</option>
              <option value="REJECT">Reject Requisition</option>
            </select>
          </FormField>

          {reviewModal.decision === "APPROVE" && (
            <>
              <FormField label="Assign Specific Equipment Machine">
                <select
                  value={reviewModal.allocatedEquipmentId}
                  onChange={(e) =>
                    setReviewModal((prev) => ({
                      ...prev,
                      allocatedEquipmentId: e.target.value,
                    }))
                  }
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
                    value={reviewModal.startDate}
                    onChange={(e) =>
                      setReviewModal((prev) => ({ ...prev, startDate: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                </FormField>

                <FormField label="Expected Return Date" required>
                  <input
                    type="date"
                    value={reviewModal.endDate}
                    onChange={(e) =>
                      setReviewModal((prev) => ({ ...prev, endDate: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                </FormField>
              </div>
            </>
          )}

          <FormField label="Decision Comments & Notes">
            <textarea
              rows={3}
              value={reviewModal.comments}
              onChange={(e) =>
                setReviewModal((prev) => ({ ...prev, comments: e.target.value }))
              }
              placeholder="Add deployment instructions, mobilization dates, or reasons..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>
        </div>
      </CreateEditModal>
    </div>
  );
}
