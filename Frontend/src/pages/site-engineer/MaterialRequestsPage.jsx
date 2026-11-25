import { useState, useEffect, useMemo } from "react";
import {
  Package,
  Plus,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Building2,
  Calendar,
  X,
  Trash2,
  Eye,
  Send,
  Ban,
  Truck,
  Layers,
  RefreshCw,
  AlertCircle,
  FileText,
} from "lucide-react";
import { siteEngineerService } from "../../services/site-engineer/siteEngineerService.js";
import {
  PageHeader,
  StatisticsCard,
  DataTable,
  StatusBadge,
  CreateEditModal,
  DetailDrawer,
  ConfirmDialog,
  FormField,
} from "../../components/common/index.js";

export default function MaterialRequestsPage() {
  const [requests, setRequests] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  // Filters
  const [filterProject, setFilterProject] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [filterUrgency, setFilterUrgency] = useState("ALL");

  // Modals & Drawers
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [viewingRequest, setViewingRequest] = useState(null);
  const [isDetailDrawerOpen, setIsDetailDrawerOpen] = useState(false);
  const [cancelTargetRequest, setCancelTargetRequest] = useState(null);
  const [cancelReason, setCancelReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Form State
  const [formProject, setFormProject] = useState("");
  const [formUrgency, setFormUrgency] = useState("NORMAL");
  const [formCategory, setFormCategory] = useState("Raw Materials");
  const [formRequiredDate, setFormRequiredDate] = useState("");
  const [formLocation, setFormLocation] = useState("Main Site Yard - Gate 1");
  const [formJustification, setFormJustification] = useState("");
  const [formItems, setFormItems] = useState([
    { itemName: "", quantity: "100", unit: "Bags", category: "Raw Materials", purpose: "" },
  ]);

  const showToast = (msg, type = "success") => {
    setToastMessage({ msg, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  useEffect(() => {
    loadData();
  }, [filterProject, filterStatus, filterUrgency]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [projRes, reqRes] = await Promise.all([
        siteEngineerService.getProjects(),
        siteEngineerService.getMaterialRequests({
          projectId: filterProject === "ALL" ? "" : filterProject,
          status: filterStatus === "ALL" ? "" : filterStatus,
          urgency: filterUrgency === "ALL" ? "" : filterUrgency,
        }),
      ]);

      if (projRes.success) {
        const pList = projRes.data?.projects || projRes.data || [];
        setProjects(pList);
        if (!formProject && pList.length > 0) {
          setFormProject(pList[0].id);
        }
      }

      if (reqRes.success) {
        setRequests(reqRes.data?.requests || reqRes.data || []);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const reqRes = await siteEngineerService.getMaterialRequests({
        projectId: filterProject === "ALL" ? "" : filterProject,
        status: filterStatus === "ALL" ? "" : filterStatus,
        urgency: filterUrgency === "ALL" ? "" : filterUrgency,
      });
      if (reqRes.success) {
        setRequests(reqRes.data?.requests || reqRes.data || []);
        showToast("Material requests updated.");
      }
    } finally {
      setRefreshing(false);
    }
  };

  // KPIs
  const kpis = useMemo(() => {
    const total = requests.length;
    const pending = requests.filter((r) => r.status === "PENDING" || r.status === "SUBMITTED").length;
    const approved = requests.filter((r) => r.status === "APPROVED" || r.status === "PARTIALLY_APPROVED").length;
    const rejected = requests.filter((r) => r.status === "REJECTED" || r.status === "CHANGES_REQUESTED").length;
    const procurement = requests.filter(
      (r) => r.status === "SENT_TO_PROCUREMENT" || r.status === "PROCESSING" || r.status === "FULFILLED"
    ).length;

    return { total, pending, approved, rejected, procurement };
  }, [requests]);

  // Handle Multi-item list
  const handleAddItem = () => {
    setFormItems((prev) => [
      ...prev,
      { itemName: "", quantity: "1", unit: "Bags", category: formCategory, purpose: "" },
    ]);
  };

  const handleRemoveItem = (index) => {
    if (formItems.length === 1) return;
    setFormItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleItemChange = (index, field, value) => {
    setFormItems((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const handleOpenCreateModal = () => {
    if (!formProject && projects.length > 0) {
      setFormProject(projects[0].id);
    }
    setFormUrgency("NORMAL");
    setFormCategory("Raw Materials");
    const d = new Date();
    d.setDate(d.getDate() + 7);
    setFormRequiredDate(d.toISOString().split("T")[0]);
    setFormLocation("Main Site Yard - Gate 1");
    setFormJustification("");
    setFormItems([
      { itemName: "", quantity: "100", unit: "Bags", category: "Raw Materials", purpose: "" },
    ]);
    setIsCreateModalOpen(true);
  };

  const handleSubmitRequest = async (e) => {
    e.preventDefault();
    if (!formProject) {
      showToast("Please select a project site.", "error");
      return;
    }
    if (!formRequiredDate) {
      showToast("Please choose the required delivery date.", "error");
      return;
    }
    if (!formJustification.trim()) {
      showToast("Please provide engineering justification.", "error");
      return;
    }

    const validItems = formItems.filter((i) => i.itemName.trim() && Number(i.quantity) > 0);
    if (validItems.length === 0) {
      showToast("Please enter at least one valid material item with quantity.", "error");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        projectId: formProject,
        urgency: formUrgency,
        category: formCategory,
        requiredDate: formRequiredDate,
        deliveryLocation: formLocation,
        justification: formJustification.trim(),
        items: validItems.map((item) => ({
          itemName: item.itemName.trim(),
          quantity: Number(item.quantity),
          unit: item.unit,
          category: item.category || formCategory,
          purpose: item.purpose.trim() || undefined,
        })),
      };

      const res = await siteEngineerService.submitMaterialRequest(payload);
      if (res.success) {
        showToast("Material requisition submitted for Project Manager approval.");
        setIsCreateModalOpen(false);
        await loadData();
      } else {
        showToast(res.error || "Failed to submit material request", "error");
      }
    } catch (err) {
      showToast(err.message || "Error submitting requisition", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelRequest = async () => {
    if (!cancelTargetRequest) return;
    setSubmitting(true);
    try {
      const res = await siteEngineerService.cancelMaterialRequest(cancelTargetRequest.id, {
        cancellationReason: cancelReason || "Cancelled by Site Engineer",
      });
      if (res.success) {
        showToast("Material request cancelled.");
        setCancelTargetRequest(null);
        setCancelReason("");
        await loadData();
      } else {
        showToast(res.error || "Failed to cancel request", "error");
      }
    } catch (err) {
      showToast(err.message || "Error cancelling request", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenDetails = (req) => {
    setViewingRequest(req);
    setIsDetailDrawerOpen(true);
  };

  // Table Columns Definition
  const requestColumns = [
    {
      header: "Requisition #",
      accessor: "requestNumber",
      render: (req) => (
        <div>
          <span className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400">
            {req.requestNumber || `#REQ-${req.id?.slice(-5)}`}
          </span>
          <div className="text-[11px] text-slate-500">
            {req.createdAt ? new Date(req.createdAt).toLocaleDateString() : ""}
          </div>
        </div>
      ),
    },
    {
      header: "Project",
      accessor: "project",
      render: (req) => (
        <div className="flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300">
          <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="font-medium truncate max-w-[150px]">
            {req.project?.projectName || "Assigned Project"}
          </span>
        </div>
      ),
    },
    {
      header: "Materials Requested",
      accessor: "items",
      render: (req) => {
        const items = req.items || [];
        if (items.length === 0) {
          return <span className="text-xs text-slate-500">{req.materialName || "Material Item"}</span>;
        }
        return (
          <div className="text-xs">
            <span className="font-medium text-slate-900 dark:text-white">
              {items[0]?.itemName}
            </span>
            {items.length > 1 && (
              <span className="text-slate-500 dark:text-slate-400 ml-1.5 text-[11px]">
                (+{items.length - 1} more)
              </span>
            )}
            <div className="text-[11px] text-slate-500">
              {items[0]?.quantity} {items[0]?.unit}
            </div>
          </div>
        );
      },
    },
    {
      header: "Required Date",
      accessor: "requiredDate",
      render: (req) => (
        <span className="text-xs text-slate-700 dark:text-slate-300 font-medium">
          {req.requiredDate ? new Date(req.requiredDate).toLocaleDateString() : "-"}
        </span>
      ),
    },
    {
      header: "Urgency",
      accessor: "urgency",
      render: (req) => <StatusBadge status={req.urgency || "NORMAL"} type="priority" />,
    },
    {
      header: "Approval Status",
      accessor: "status",
      render: (req) => <StatusBadge status={req.status} type="request" />,
    },
    {
      header: "Actions",
      align: "right",
      render: (req) => (
        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          <button
            onClick={() => handleOpenDetails(req)}
            title="View Details"
            className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 rounded-lg transition-colors"
          >
            <Eye className="w-4 h-4" />
          </button>

          {(req.status === "PENDING" || req.status === "SUBMITTED" || req.status === "DRAFT") && (
            <button
              onClick={() => {
                setCancelTargetRequest(req);
                setCancelReason("");
              }}
              title="Cancel Request"
              className="p-1.5 text-rose-600 hover:text-rose-800 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50 rounded-lg transition-colors"
            >
              <Ban className="w-4 h-4" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Toast Alert */}
      {toastMessage && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-lg border text-sm flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2 ${
            toastMessage.type === "error"
              ? "bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/90 dark:border-rose-800 dark:text-rose-200"
              : "bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/90 dark:border-emerald-800 dark:text-emerald-200"
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toastMessage.msg}</span>
        </div>
      )}

      {/* Header */}
      <PageHeader
        breadcrumb="Site Engineer / Materials"
        title="Material Requests & Requisitions"
        subtitle="Submit and track site material requisitions awaiting Project Manager approval and procurement."
        primaryAction={
          <div className="flex items-center gap-2">
            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="flex items-center gap-2 px-3 py-2 text-sm font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700 shadow-sm transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
              Refresh
            </button>
            <button
              onClick={handleOpenCreateModal}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm transition-colors"
            >
              <Plus className="w-4 h-4" />
              New Material Request
            </button>
          </div>
        }
      />

      {/* 5 Statistics Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <StatisticsCard
          title="Total Requests"
          value={kpis.total}
          icon={Package}
          color="blue"
          onClick={() => setFilterStatus("ALL")}
          selected={filterStatus === "ALL"}
        />
        <StatisticsCard
          title="Pending PM Approval"
          value={kpis.pending}
          icon={Clock}
          color="amber"
          onClick={() => setFilterStatus("PENDING")}
          selected={filterStatus === "PENDING"}
        />
        <StatisticsCard
          title="Approved"
          value={kpis.approved}
          icon={CheckCircle2}
          color="emerald"
          onClick={() => setFilterStatus("APPROVED")}
          selected={filterStatus === "APPROVED"}
        />
        <StatisticsCard
          title="Rejected / Changes"
          value={kpis.rejected}
          icon={AlertTriangle}
          color="rose"
          onClick={() => setFilterStatus("REJECTED")}
          selected={filterStatus === "REJECTED"}
        />
        <StatisticsCard
          title="Procurement / Fulfilled"
          value={kpis.procurement}
          icon={Truck}
          color="purple"
          onClick={() => setFilterStatus("SENT_TO_PROCUREMENT")}
          selected={filterStatus === "SENT_TO_PROCUREMENT"}
        />
      </div>

      {/* Filters Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 bg-white dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700/80 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={filterProject}
            onChange={(e) => setFilterProject(e.target.value)}
            className="px-3 py-2 text-xs font-medium bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="ALL">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.projectName}
              </option>
            ))}
          </select>

          <select
            value={filterUrgency}
            onChange={(e) => setFilterUrgency(e.target.value)}
            className="px-3 py-2 text-xs font-medium bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="ALL">All Urgencies</option>
            <option value="CRITICAL">Critical</option>
            <option value="HIGH">High</option>
            <option value="NORMAL">Normal</option>
            <option value="LOW">Low</option>
          </select>
        </div>

        <div className="text-xs text-slate-500 dark:text-slate-400">
          Showing <span className="font-semibold text-slate-900 dark:text-white">{requests.length}</span> material requisitions
        </div>
      </div>

      {/* Material Requests Table */}
      <DataTable
        columns={requestColumns}
        data={requests}
        loading={loading}
        searchable={true}
        searchPlaceholder="Search requisition code, material name, project..."
        onRowClick={(req) => handleOpenDetails(req)}
        emptyMessage="No material requisitions found."
      />

      {/* MODAL: Create Multi-Item Material Request */}
      {isCreateModalOpen && (
        <CreateEditModal
          isOpen={isCreateModalOpen}
          onClose={() => setIsCreateModalOpen(false)}
          title="Create Material Requisition"
          subtitle="Request materials for on-site construction works. Forwarded to PM for review & sign-off."
          onSubmit={handleSubmitRequest}
          submitLabel="Submit Requisition to PM"
          loading={submitting}
          width="max-w-3xl"
        >
          <div className="space-y-4">
            {/* Top Requisition Details */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <FormField label="Project Site" required>
                <select
                  value={formProject}
                  onChange={(e) => setFormProject(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.projectName}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Urgency Level" required>
                <select
                  value={formUrgency}
                  onChange={(e) => setFormUrgency(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="LOW">Low</option>
                  <option value="NORMAL">Normal</option>
                  <option value="HIGH">High</option>
                  <option value="CRITICAL">Critical</option>
                </select>
              </FormField>

              <FormField label="Required On-Site Date" required>
                <input
                  type="date"
                  value={formRequiredDate}
                  onChange={(e) => setFormRequiredDate(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField label="Delivery Location on Site">
                <input
                  type="text"
                  value={formLocation}
                  onChange={(e) => setFormLocation(e.target.value)}
                  placeholder="e.g. Main Site Yard - Gate 1, Tower B staging area"
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </FormField>

              <FormField label="Engineering Justification" required>
                <input
                  type="text"
                  value={formJustification}
                  onChange={(e) => setFormJustification(e.target.value)}
                  placeholder="e.g. For Level 4 slab reinforcement pouring"
                  required
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </FormField>
            </div>

            {/* Requisition Items Section */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                  <Package className="w-4 h-4 text-blue-600" />
                  Requested Material Items ({formItems.length})
                </h4>
                <button
                  type="button"
                  onClick={handleAddItem}
                  className="flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Another Item
                </button>
              </div>

              <div className="space-y-3">
                {formItems.map((item, index) => (
                  <div
                    key={index}
                    className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 grid grid-cols-12 gap-3 items-end"
                  >
                    <div className="col-span-5">
                      <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400 block mb-1">
                        Material Item & Specification
                      </label>
                      <input
                        type="text"
                        value={item.itemName}
                        onChange={(e) => handleItemChange(index, "itemName", e.target.value)}
                        placeholder="e.g. Portland Cement Grade 42.5"
                        required
                        className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>

                    <div className="col-span-2">
                      <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400 block mb-1">
                        Quantity
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={item.quantity}
                        onChange={(e) => handleItemChange(index, "quantity", e.target.value)}
                        required
                        className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>

                    <div className="col-span-2">
                      <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400 block mb-1">
                        Unit
                      </label>
                      <select
                        value={item.unit}
                        onChange={(e) => handleItemChange(index, "unit", e.target.value)}
                        className="w-full px-2 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="Bags">Bags</option>
                        <option value="Tons">Tons</option>
                        <option value="Pieces">Pieces</option>
                        <option value="m³">m³ (Cubic)</option>
                        <option value="Liters">Liters</option>
                        <option value="Meters">Meters</option>
                        <option value="Kg">Kg</option>
                      </select>
                    </div>

                    <div className="col-span-2">
                      <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400 block mb-1">
                        Purpose / Work
                      </label>
                      <input
                        type="text"
                        value={item.purpose}
                        onChange={(e) => handleItemChange(index, "purpose", e.target.value)}
                        placeholder="Task/Slab"
                        className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>

                    <div className="col-span-1 flex justify-center pb-1">
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(index)}
                        disabled={formItems.length === 1}
                        className="p-1.5 text-slate-400 hover:text-rose-600 disabled:opacity-30 disabled:hover:text-slate-400 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </CreateEditModal>
      )}

      {/* Requisition Details Drawer */}
      <DetailDrawer
        isOpen={isDetailDrawerOpen}
        onClose={() => setIsDetailDrawerOpen(false)}
        title={viewingRequest ? `Requisition #${viewingRequest.requestNumber || viewingRequest.id?.slice(-5)}` : "Requisition Details"}
        subtitle={viewingRequest?.project?.projectName || "Material Requisition Details"}
        width="max-w-2xl"
      >
        {viewingRequest && (
          <div className="space-y-6">
            {/* Status & Urgency Header */}
            <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700">
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400 block mb-1">Approval Status</span>
                <StatusBadge status={viewingRequest.status} type="request" />
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400 block mb-1">Urgency</span>
                <StatusBadge status={viewingRequest.urgency || "NORMAL"} type="priority" />
              </div>
              <div className="text-right">
                <span className="text-xs text-slate-500 dark:text-slate-400 block mb-1">Required On-Site</span>
                <span className="text-xs font-semibold text-slate-900 dark:text-white">
                  {viewingRequest.requiredDate ? new Date(viewingRequest.requiredDate).toLocaleDateString() : "-"}
                </span>
              </div>
            </div>

            {/* Requisition Scope */}
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div className="p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
                <span className="text-slate-500 dark:text-slate-400 block mb-1">Project Site</span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {viewingRequest.project?.projectName || "Assigned Project"}
                </span>
              </div>
              <div className="p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
                <span className="text-slate-500 dark:text-slate-400 block mb-1">Delivery Yard</span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {viewingRequest.deliveryLocation || "Main Site Yard"}
                </span>
              </div>
            </div>

            {/* Justification */}
            {viewingRequest.justification && (
              <div className="p-4 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1">
                <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Site Justification
                </h4>
                <p className="text-sm text-slate-700 dark:text-slate-300">
                  {viewingRequest.justification}
                </p>
              </div>
            )}

            {/* Items Table inside Drawer */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Requisition Items
              </h4>
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 uppercase border-b border-slate-200 dark:border-slate-700 font-semibold">
                    <tr>
                      <th className="px-3 py-2.5">Item Name</th>
                      <th className="px-3 py-2.5">Requested</th>
                      <th className="px-3 py-2.5">Approved</th>
                      <th className="px-3 py-2.5">Unit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                    {(viewingRequest.items || [
                      {
                        itemName: viewingRequest.materialName,
                        quantity: viewingRequest.requestedQuantity,
                        approvedQuantity: viewingRequest.approvedQuantity,
                        unit: viewingRequest.unit || "Units",
                      },
                    ]).map((item, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                        <td className="px-3 py-2.5 font-medium text-slate-900 dark:text-white">
                          {item.itemName}
                        </td>
                        <td className="px-3 py-2.5 font-semibold text-slate-700 dark:text-slate-300">
                          {item.quantity}
                        </td>
                        <td className="px-3 py-2.5 font-semibold text-emerald-600 dark:text-emerald-400">
                          {item.approvedQuantity !== null && item.approvedQuantity !== undefined
                            ? item.approvedQuantity
                            : viewingRequest.status === "APPROVED"
                            ? item.quantity
                            : "-"}
                        </td>
                        <td className="px-3 py-2.5 text-slate-500">{item.unit || "Units"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* PM Review Notes */}
            {viewingRequest.reviewComments && (
              <div className="p-4 bg-purple-50 dark:bg-purple-950/40 rounded-xl border border-purple-200 dark:border-purple-800 text-xs">
                <h4 className="font-semibold text-purple-800 dark:text-purple-300 mb-1">
                  Project Manager Review Comments
                </h4>
                <p className="text-purple-900 dark:text-purple-200">
                  {viewingRequest.reviewComments}
                </p>
              </div>
            )}
          </div>
        )}
      </DetailDrawer>

      {/* Confirmation Dialog: Cancel Request */}
      {cancelTargetRequest && (
        <ConfirmDialog
          isOpen={Boolean(cancelTargetRequest)}
          onClose={() => setCancelTargetRequest(null)}
          onConfirm={handleCancelRequest}
          title="Cancel Material Requisition"
          message={`Are you sure you want to cancel requisition #${cancelTargetRequest.requestNumber || cancelTargetRequest.id?.slice(-5)}? This will withdraw it from the Project Manager's approval queue.`}
          confirmLabel="Cancel Requisition"
          variant="danger"
          loading={submitting}
        >
          <div className="mt-3">
            <FormField label="Cancellation Reason">
              <input
                type="text"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="e.g. Schedule revised, material no longer needed"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </FormField>
          </div>
        </ConfirmDialog>
      )}
    </div>
  );
}
