import { useState, useEffect, useMemo } from "react";
import {
  Truck,
  Plus,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Wrench,
  Fuel,
  Building2,
  Calendar,
  X,
  Eye,
  Trash2,
  RotateCcw,
  RefreshCw,
  AlertOctagon,
  FileText,
  UserCheck,
  ShieldCheck,
  Ban,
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

export default function SiteEngineerEquipmentPage() {
  // Tabs: 'inventory', 'requests', 'usage'
  const [activeTab, setActiveTab] = useState("inventory");

  // Loading & Alerts
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  // Data states
  const [summary, setSummary] = useState({
    totalEquipment: 0,
    available: 0,
    inUse: 0,
    underMaintenance: 0,
    pendingRequests: 0,
  });
  const [equipmentList, setEquipmentList] = useState([]);
  const [requestsList, setRequestsList] = useState([]);
  const [usageHistory, setUsageHistory] = useState([]);
  const [projects, setProjects] = useState([]);

  // Filters
  const [selectedProject, setSelectedProject] = useState("ALL");
  const [filterCategory, setFilterCategory] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState("ALL");

  // Modals & Drawers
  const [selectedEquipment, setSelectedEquipment] = useState(null);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [isDetailDrawerOpen, setIsDetailDrawerOpen] = useState(false);
  const [drawerType, setDrawerType] = useState(null); // 'equipment' | 'request'

  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
  const [isUsageModalOpen, setIsUsageModalOpen] = useState(false);
  const [isBreakdownModalOpen, setIsBreakdownModalOpen] = useState(false);
  const [targetEquipment, setTargetEquipment] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Request Form
  const [requestForm, setRequestForm] = useState({
    projectId: "",
    equipmentType: "EARTHMOVING",
    equipmentName: "",
    quantity: 1,
    startDate: "",
    endDate: "",
    location: "Main Construction Yard",
    priority: "NORMAL",
    ownershipPreference: "ANY",
    justification: "",
  });

  // Usage Form
  const [usageForm, setUsageForm] = useState({
    activityDate: new Date().toISOString().split("T")[0],
    operatingHours: "",
    fuelConsumedLiters: "",
    operatorName: "",
    workDescription: "",
    notes: "",
  });

  // Breakdown Form
  const [breakdownForm, setBreakdownForm] = useState({
    issueDescription: "",
    breakdownDate: new Date().toISOString().split("T")[0],
    severity: "MEDIUM",
    maintenanceType: "CORRECTIVE",
    notes: "",
  });

  const showToast = (msg, type = "success") => {
    setToastMessage({ msg, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  useEffect(() => {
    loadAllData();
  }, [selectedProject, filterCategory, filterStatus]);

  const loadAllData = async () => {
    setLoading(true);
    try {
      const projRes = await siteEngineerService.getProjects();
      if (projRes.success) {
        setProjects(projRes.data?.projects || projRes.data || []);
      }

      const params = {
        projectId: selectedProject === "ALL" ? "" : selectedProject,
        category: filterCategory === "ALL" ? "" : filterCategory,
        status: filterStatus === "ALL" ? "" : filterStatus,
      };

      const [equipRes, reqRes, usageRes] = await Promise.all([
        siteEngineerService.getEquipmentOverview(params),
        siteEngineerService.getEquipmentRequests({
          projectId: selectedProject === "ALL" ? "" : selectedProject,
        }),
        siteEngineerService.getEquipmentUsageHistory({
          projectId: selectedProject === "ALL" ? "" : selectedProject,
        }),
      ]);

      if (equipRes.success) {
        const eData = equipRes.data || {};
        setEquipmentList(eData.equipment || []);
        if (eData.summary) {
          setSummary((prev) => ({
            ...prev,
            totalEquipment: eData.summary.totalEquipment || 0,
            available: eData.summary.available || 0,
            inUse: eData.summary.inUse || 0,
            underMaintenance: eData.summary.underMaintenance || 0,
          }));
        }
      }

      if (reqRes.success) {
        const rList = reqRes.data?.requests || reqRes.data || [];
        setRequestsList(rList);
        setSummary((prev) => ({
          ...prev,
          pendingRequests: rList.filter((r) => r.status === "PENDING" || r.status === "SUBMITTED").length,
        }));
      }

      if (usageRes.success) {
        setUsageHistory(usageRes.data?.logs || usageRes.data || []);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadAllData();
    setRefreshing(false);
    showToast("Equipment data synchronized.");
  };

  // Open Create Request Modal
  const handleOpenRequestModal = () => {
    const today = new Date();
    const end = new Date();
    end.setDate(end.getDate() + 14);

    setRequestForm({
      projectId: projects[0]?.id || "",
      equipmentType: "EARTHMOVING",
      equipmentName: "",
      quantity: 1,
      startDate: today.toISOString().split("T")[0],
      endDate: end.toISOString().split("T")[0],
      location: "Main Construction Yard",
      priority: "NORMAL",
      ownershipPreference: "ANY",
      justification: "",
    });
    setIsRequestModalOpen(true);
  };

  // Submit Equipment Request
  const handleSubmitRequest = async (e) => {
    e.preventDefault();
    if (!requestForm.projectId) {
      showToast("Please select a project site.", "error");
      return;
    }
    if (!requestForm.equipmentName.trim()) {
      showToast("Please enter the equipment name or model.", "error");
      return;
    }
    if (!requestForm.justification.trim()) {
      showToast("Please state justification for PM allocation.", "error");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        projectId: requestForm.projectId,
        equipmentType: requestForm.equipmentType,
        equipmentName: requestForm.equipmentName.trim(),
        quantity: Number(requestForm.quantity) || 1,
        startDate: requestForm.startDate,
        endDate: requestForm.endDate,
        location: requestForm.location,
        priority: requestForm.priority,
        ownershipPreference: requestForm.ownershipPreference,
        justification: requestForm.justification.trim(),
      };

      const res = await siteEngineerService.createEquipmentRequest(payload);
      if (res.success) {
        showToast("Equipment request submitted to Project Manager for allocation.");
        setIsRequestModalOpen(false);
        await loadAllData();
      } else {
        showToast(res.error || "Failed to submit request", "error");
      }
    } catch (err) {
      showToast(err.message || "Error submitting equipment request", "error");
    } finally {
      setSubmitting(false);
    }
  };

  // Open Usage Modal
  const handleOpenUsageModal = (equipment) => {
    setTargetEquipment(equipment);
    setUsageForm({
      activityDate: new Date().toISOString().split("T")[0],
      operatingHours: "",
      fuelConsumedLiters: "",
      operatorName: "",
      workDescription: "",
      notes: "",
    });
    setIsUsageModalOpen(true);
  };

  // Submit Usage Form
  const handleSubmitUsage = async (e) => {
    e.preventDefault();
    if (!targetEquipment) return;

    const hours = Number(usageForm.operatingHours);
    if (!hours || hours <= 0) {
      showToast("Operating hours must be greater than zero.", "error");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        activityDate: usageForm.activityDate,
        operatingHours: hours,
        fuelConsumedLiters: Number(usageForm.fuelConsumedLiters) || 0,
        operatorName: usageForm.operatorName.trim() || undefined,
        workDescription: usageForm.workDescription.trim() || "Daily site operations",
        notes: usageForm.notes.trim() || undefined,
      };

      const res = await siteEngineerService.recordEquipmentUsage(targetEquipment.id, payload);
      if (res.success) {
        showToast("Equipment operating log saved.");
        setIsUsageModalOpen(false);
        setTargetEquipment(null);
        await loadAllData();
      } else {
        showToast(res.error || "Failed to log equipment usage", "error");
      }
    } catch (err) {
      showToast(err.message || "Error logging equipment usage", "error");
    } finally {
      setSubmitting(false);
    }
  };

  // Open Breakdown Modal
  const handleOpenBreakdownModal = (equipment) => {
    setTargetEquipment(equipment);
    setBreakdownForm({
      issueDescription: "",
      breakdownDate: new Date().toISOString().split("T")[0],
      severity: "MEDIUM",
      maintenanceType: "CORRECTIVE",
      notes: "",
    });
    setIsBreakdownModalOpen(true);
  };

  // Submit Breakdown Form
  const handleSubmitBreakdown = async (e) => {
    e.preventDefault();
    if (!targetEquipment) return;
    if (!breakdownForm.issueDescription.trim()) {
      showToast("Please describe the mechanical malfunction or issue.", "error");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        issueDescription: breakdownForm.issueDescription.trim(),
        breakdownDate: breakdownForm.breakdownDate,
        severity: breakdownForm.severity,
        maintenanceType: breakdownForm.maintenanceType,
        notes: breakdownForm.notes.trim() || undefined,
      };

      const res = await siteEngineerService.reportEquipmentBreakdown(targetEquipment.id, payload);
      if (res.success) {
        showToast("Breakdown reported; equipment status updated to MAINTENANCE.", "warning");
        setIsBreakdownModalOpen(false);
        setTargetEquipment(null);
        await loadAllData();
      } else {
        showToast(res.error || "Failed to report breakdown", "error");
      }
    } catch (err) {
      showToast(err.message || "Error reporting breakdown", "error");
    } finally {
      setSubmitting(false);
    }
  };

  // Cancel Request Handler
  const handleCancelRequest = async (reqId) => {
    try {
      const res = await siteEngineerService.cancelEquipmentRequest(reqId);
      if (res.success) {
        showToast("Equipment request cancelled.");
        await loadAllData();
      } else {
        showToast(res.error || "Failed to cancel request", "error");
      }
    } catch (err) {
      showToast(err.message || "Error cancelling request", "error");
    }
  };

  // 1. Inventory Table Columns
  const inventoryColumns = [
    {
      header: "Code & Equipment",
      accessor: "equipmentName",
      render: (eq) => (
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">
              {eq.equipmentCode || `#EQ-${eq.id?.slice(-5)}`}
            </span>
            <span className="font-medium text-slate-900 dark:text-white">
              {eq.equipmentName || eq.name}
            </span>
          </div>
          <div className="text-[11px] text-slate-500">{eq.category || eq.equipmentType || "General Equipment"}</div>
        </div>
      ),
    },
    {
      header: "Ownership",
      accessor: "ownership",
      render: (eq) => (
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          {eq.ownership || "COMPANY_OWNED"}
        </span>
      ),
    },
    {
      header: "Current Project",
      accessor: "project",
      render: (eq) => (
        <div className="flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300">
          <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="font-medium truncate max-w-[140px]">
            {eq.project?.projectName || "Assigned Site"}
          </span>
        </div>
      ),
    },
    {
      header: "Operating Status",
      accessor: "status",
      render: (eq) => <StatusBadge status={eq.status} type="equipment" />,
    },
    {
      header: "Condition",
      accessor: "condition",
      render: (eq) => <StatusBadge status={eq.condition || "GOOD"} type="equipment" />,
    },
    {
      header: "Actions",
      align: "right",
      render: (eq) => (
        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          <button
            onClick={() => {
              setSelectedEquipment(eq);
              setDrawerType("equipment");
              setIsDetailDrawerOpen(true);
            }}
            title="View Details"
            className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 rounded-lg transition-colors"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            onClick={() => handleOpenUsageModal(eq)}
            title="Log Usage"
            className="p-1.5 text-blue-600 hover:text-blue-800 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/50 rounded-lg transition-colors"
          >
            <Clock className="w-4 h-4" />
          </button>
          <button
            onClick={() => handleOpenBreakdownModal(eq)}
            title="Report Breakdown"
            className="p-1.5 text-rose-600 hover:text-rose-800 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50 rounded-lg transition-colors"
          >
            <AlertOctagon className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  // 2. Requests Table Columns
  const requestColumns = [
    {
      header: "Request #",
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
      header: "Equipment Required",
      accessor: "equipmentName",
      render: (req) => (
        <div className="text-xs">
          <span className="font-semibold text-slate-900 dark:text-white">
            {req.equipmentName}
          </span>
          <div className="text-[11px] text-slate-500">
            Qty: {req.quantity} • {req.equipmentType}
          </div>
        </div>
      ),
    },
    {
      header: "Required Dates",
      accessor: "startDate",
      render: (req) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {req.startDate ? new Date(req.startDate).toLocaleDateString() : "-"} →{" "}
          {req.endDate ? new Date(req.endDate).toLocaleDateString() : "-"}
        </span>
      ),
    },
    {
      header: "Priority",
      accessor: "priority",
      render: (req) => <StatusBadge status={req.priority} type="priority" />,
    },
    {
      header: "Status",
      accessor: "status",
      render: (req) => <StatusBadge status={req.status} type="request" />,
    },
    {
      header: "Actions",
      align: "right",
      render: (req) => (
        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          <button
            onClick={() => {
              setSelectedRequest(req);
              setDrawerType("request");
              setIsDetailDrawerOpen(true);
            }}
            title="View Details"
            className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 rounded-lg transition-colors"
          >
            <Eye className="w-4 h-4" />
          </button>
          {(req.status === "PENDING" || req.status === "SUBMITTED") && (
            <button
              onClick={() => handleCancelRequest(req.id)}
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

  // 3. Usage & Maintenance Log Columns
  const usageColumns = [
    {
      header: "Date",
      accessor: "activityDate",
      render: (u) => (
        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
          {u.activityDate ? new Date(u.activityDate).toLocaleDateString() : "-"}
        </span>
      ),
    },
    {
      header: "Equipment",
      accessor: "equipment",
      render: (u) => (
        <span className="font-semibold text-slate-900 dark:text-white text-xs">
          {u.equipment?.equipmentName || u.equipmentName || "Machinery"}
        </span>
      ),
    },
    {
      header: "Operating Hours",
      accessor: "operatingHours",
      render: (u) => (
        <span className="font-bold text-blue-600 dark:text-blue-400 text-xs">
          {u.operatingHours} hrs
        </span>
      ),
    },
    {
      header: "Fuel Consumed",
      accessor: "fuelConsumedLiters",
      render: (u) => (
        <span className="text-xs text-slate-700 dark:text-slate-300">
          {u.fuelConsumedLiters ? `${u.fuelConsumedLiters} L` : "-"}
        </span>
      ),
    },
    {
      header: "Operator",
      accessor: "operatorName",
      render: (u) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {u.operatorName || "Designated Operator"}
        </span>
      ),
    },
    {
      header: "Work Description",
      accessor: "workDescription",
      render: (u) => (
        <span className="text-xs text-slate-500 truncate max-w-xs block">
          {u.workDescription || "Site operations"}
        </span>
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
              : toastMessage.type === "warning"
              ? "bg-amber-50 border-amber-200 text-amber-800 dark:bg-amber-950/90 dark:border-amber-800 dark:text-amber-200"
              : "bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/90 dark:border-emerald-800 dark:text-emerald-200"
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toastMessage.msg}</span>
        </div>
      )}

      {/* Header */}
      <PageHeader
        breadcrumb="Site Engineer / Equipment"
        title="Equipment Management & Tracking"
        subtitle="Manage allocated machinery, log operating hours & fuel usage, and report equipment breakdowns."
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
              onClick={handleOpenRequestModal}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm transition-colors"
            >
              <Plus className="w-4 h-4" />
              Request Equipment
            </button>
          </div>
        }
      />

      {/* 5 Statistics Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <StatisticsCard
          title="Assigned Equipment"
          value={summary.totalEquipment}
          icon={Truck}
          color="blue"
          onClick={() => setActiveTab("inventory")}
          selected={activeTab === "inventory"}
        />
        <StatisticsCard
          title="Available / Idle"
          value={summary.available}
          icon={CheckCircle2}
          color="emerald"
        />
        <StatisticsCard
          title="In Active Use"
          value={summary.inUse}
          icon={Clock}
          color="blue"
        />
        <StatisticsCard
          title="Under Maintenance"
          value={summary.underMaintenance}
          icon={Wrench}
          color="rose"
        />
        <StatisticsCard
          title="Pending Requests"
          value={summary.pendingRequests}
          icon={AlertTriangle}
          color="amber"
          onClick={() => setActiveTab("requests")}
          selected={activeTab === "requests"}
        />
      </div>

      {/* Navigation Tabs Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 bg-white dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700/80 shadow-sm">
        <div className="flex items-center gap-1">
          {[
            { id: "inventory", label: "1. Equipment Inventory", icon: Truck },
            { id: "requests", label: "2. Equipment Requests", icon: FileText },
            { id: "usage", label: "3. Usage & Maintenance Log", icon: Clock },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors ${
                  active
                    ? "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 font-semibold"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <select
            value={selectedProject}
            onChange={(e) => setSelectedProject(e.target.value)}
            className="px-3 py-2 text-xs font-medium bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="ALL">All Project Sites</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.projectName}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* SECTION 1: EQUIPMENT INVENTORY TABLE */}
      {activeTab === "inventory" && (
        <DataTable
          columns={inventoryColumns}
          data={equipmentList}
          loading={loading}
          searchable={true}
          searchPlaceholder="Search equipment by code, name, category..."
          onRowClick={(eq) => {
            setSelectedEquipment(eq);
            setDrawerType("equipment");
            setIsDetailDrawerOpen(true);
          }}
          emptyMessage="No machinery currently assigned to this project site."
        />
      )}

      {/* SECTION 2: EQUIPMENT REQUESTS TABLE */}
      {activeTab === "requests" && (
        <DataTable
          columns={requestColumns}
          data={requestsList}
          loading={loading}
          searchable={true}
          searchPlaceholder="Search equipment requests..."
          onRowClick={(req) => {
            setSelectedRequest(req);
            setDrawerType("request");
            setIsDetailDrawerOpen(true);
          }}
          emptyMessage="No equipment allocation requests submitted."
        />
      )}

      {/* SECTION 3: USAGE & MAINTENANCE LOG TABLE */}
      {activeTab === "usage" && (
        <DataTable
          columns={usageColumns}
          data={usageHistory}
          loading={loading}
          searchable={true}
          searchPlaceholder="Search usage logs by operator or equipment..."
          emptyMessage="No operating hours logged for this period."
        />
      )}

      {/* MODAL 1: Create Equipment Request Form */}
      {isRequestModalOpen && (
        <CreateEditModal
          isOpen={isRequestModalOpen}
          onClose={() => setIsRequestModalOpen(false)}
          title="Submit Equipment Allocation Request"
          subtitle="Request heavy machinery or specialized tools for site execution. Forwarded to PM."
          onSubmit={handleSubmitRequest}
          submitLabel="Submit Request to PM"
          loading={submitting}
          width="max-w-2xl"
        >
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField label="Project Site" required>
                <select
                  value={requestForm.projectId}
                  onChange={(e) => setRequestForm({ ...requestForm, projectId: e.target.value })}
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

              <FormField label="Equipment Category" required>
                <select
                  value={requestForm.equipmentType}
                  onChange={(e) => setRequestForm({ ...requestForm, equipmentType: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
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
                    value={requestForm.equipmentName}
                    onChange={(e) => setRequestForm({ ...requestForm, equipmentName: e.target.value })}
                    placeholder="e.g. Caterpillar 320 Hydraulic Excavator"
                    required
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </FormField>
              </div>

              <FormField label="Quantity" required>
                <input
                  type="number"
                  min="1"
                  value={requestForm.quantity}
                  onChange={(e) => setRequestForm({ ...requestForm, quantity: e.target.value })}
                  required
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField label="Required Start Date" required>
                <input
                  type="date"
                  value={requestForm.startDate}
                  onChange={(e) => setRequestForm({ ...requestForm, startDate: e.target.value })}
                  required
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </FormField>

              <FormField label="Target End Date" required>
                <input
                  type="date"
                  value={requestForm.endDate}
                  onChange={(e) => setRequestForm({ ...requestForm, endDate: e.target.value })}
                  required
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField label="Priority Level">
                <select
                  value={requestForm.priority}
                  onChange={(e) => setRequestForm({ ...requestForm, priority: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="LOW">Low</option>
                  <option value="NORMAL">Normal</option>
                  <option value="HIGH">High</option>
                  <option value="CRITICAL">Critical</option>
                </select>
              </FormField>

              <FormField label="Site Drop-off Location">
                <input
                  type="text"
                  value={requestForm.location}
                  onChange={(e) => setRequestForm({ ...requestForm, location: e.target.value })}
                  placeholder="e.g. West Pit Excavation Zone"
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </FormField>
            </div>

            <FormField label="Operational Justification" required>
              <textarea
                value={requestForm.justification}
                onChange={(e) => setRequestForm({ ...requestForm, justification: e.target.value })}
                placeholder="Explain the scheduled tasks requiring this equipment..."
                rows={3}
                required
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </FormField>
          </div>
        </CreateEditModal>
      )}

      {/* MODAL 2: Record Equipment Usage */}
      {isUsageModalOpen && targetEquipment && (
        <CreateEditModal
          isOpen={isUsageModalOpen}
          onClose={() => {
            setIsUsageModalOpen(false);
            setTargetEquipment(null);
          }}
          title={`Log Operating Hours: ${targetEquipment.equipmentName || targetEquipment.name}`}
          subtitle={`Machinery Code: ${targetEquipment.equipmentCode || targetEquipment.id?.slice(-5)}`}
          onSubmit={handleSubmitUsage}
          submitLabel="Save Operating Log"
          loading={submitting}
        >
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <FormField label="Operating Hours" required>
                <input
                  type="number"
                  min="0.5"
                  step="0.5"
                  value={usageForm.operatingHours}
                  onChange={(e) => setUsageForm({ ...usageForm, operatingHours: e.target.value })}
                  placeholder="e.g. 7.5"
                  required
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </FormField>

              <FormField label="Fuel Consumed (Liters)">
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={usageForm.fuelConsumedLiters}
                  onChange={(e) => setUsageForm({ ...usageForm, fuelConsumedLiters: e.target.value })}
                  placeholder="e.g. 45"
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </FormField>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <FormField label="Activity Date" required>
                <input
                  type="date"
                  value={usageForm.activityDate}
                  onChange={(e) => setUsageForm({ ...usageForm, activityDate: e.target.value })}
                  required
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </FormField>

              <FormField label="Assigned Operator Name">
                <input
                  type="text"
                  value={usageForm.operatorName}
                  onChange={(e) => setUsageForm({ ...usageForm, operatorName: e.target.value })}
                  placeholder="e.g. John Doe (Licensed)"
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </FormField>
            </div>

            <FormField label="Work Description / Task">
              <input
                type="text"
                value={usageForm.workDescription}
                onChange={(e) => setUsageForm({ ...usageForm, workDescription: e.target.value })}
                placeholder="e.g. Foundation trench excavation & spoil loading"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </FormField>
          </div>
        </CreateEditModal>
      )}

      {/* MODAL 3: Report Equipment Breakdown */}
      {isBreakdownModalOpen && targetEquipment && (
        <CreateEditModal
          isOpen={isBreakdownModalOpen}
          onClose={() => {
            setIsBreakdownModalOpen(false);
            setTargetEquipment(null);
          }}
          title={`Report Breakdown: ${targetEquipment.equipmentName || targetEquipment.name}`}
          subtitle="Alert Project Manager and flag equipment for urgent maintenance."
          onSubmit={handleSubmitBreakdown}
          submitLabel="Flag for Maintenance"
          submitVariant="danger"
          loading={submitting}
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
                value={breakdownForm.issueDescription}
                onChange={(e) => setBreakdownForm({ ...breakdownForm, issueDescription: e.target.value })}
                placeholder="Describe specific symptoms (e.g. hydraulic fluid leak, overheating engine, track displacement)..."
                rows={3}
                required
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </FormField>

            <div className="grid grid-cols-2 gap-4">
              <FormField label="Severity Level">
                <select
                  value={breakdownForm.severity}
                  onChange={(e) => setBreakdownForm({ ...breakdownForm, severity: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500"
                >
                  <option value="LOW">Low (Can operate safely with care)</option>
                  <option value="MEDIUM">Medium (Requires servicing soon)</option>
                  <option value="HIGH">High (Immediate shutdown recommended)</option>
                  <option value="CRITICAL">Critical (Total machine stoppage)</option>
                </select>
              </FormField>

              <FormField label="Breakdown Date" required>
                <input
                  type="date"
                  value={breakdownForm.breakdownDate}
                  onChange={(e) => setBreakdownForm({ ...breakdownForm, breakdownDate: e.target.value })}
                  required
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </FormField>
            </div>
          </div>
        </CreateEditModal>
      )}

      {/* Details Drawer */}
      <DetailDrawer
        isOpen={isDetailDrawerOpen}
        onClose={() => {
          setIsDetailDrawerOpen(false);
          setSelectedEquipment(null);
          setSelectedRequest(null);
          setDrawerType(null);
        }}
        title={
          drawerType === "equipment"
            ? selectedEquipment?.equipmentName || selectedEquipment?.name
            : selectedRequest?.equipmentName || "Request Details"
        }
        subtitle={
          drawerType === "equipment"
            ? `Equipment Code: ${selectedEquipment?.equipmentCode || selectedEquipment?.id?.slice(-5)}`
            : `Requisition: ${selectedRequest?.requestNumber || selectedRequest?.id?.slice(-5)}`
        }
        width="max-w-xl"
      >
        {selectedEquipment && drawerType === "equipment" && (
          <div className="space-y-4 text-xs">
            <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 grid grid-cols-2 gap-3">
              <div>
                <span className="text-slate-400 block mb-1">Operational Status</span>
                <StatusBadge status={selectedEquipment.status} type="equipment" />
              </div>
              <div>
                <span className="text-slate-400 block mb-1">Physical Condition</span>
                <StatusBadge status={selectedEquipment.condition || "GOOD"} type="equipment" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
                <span className="text-slate-400 block mb-1">Category</span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {selectedEquipment.category || selectedEquipment.equipmentType || "General"}
                </span>
              </div>
              <div className="p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
                <span className="text-slate-400 block mb-1">Ownership</span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {selectedEquipment.ownership || "COMPANY_OWNED"}
                </span>
              </div>
            </div>

            <div className="p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
              <span className="text-slate-400 block mb-1">Assigned Project Site</span>
              <span className="font-semibold text-slate-900 dark:text-white">
                {selectedEquipment.project?.projectName || "Assigned Project"}
              </span>
            </div>
          </div>
        )}

        {selectedRequest && drawerType === "request" && (
          <div className="space-y-4 text-xs">
            <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 grid grid-cols-2 gap-3">
              <div>
                <span className="text-slate-400 block mb-1">Approval Status</span>
                <StatusBadge status={selectedRequest.status} type="request" />
              </div>
              <div>
                <span className="text-slate-400 block mb-1">Priority</span>
                <StatusBadge status={selectedRequest.priority} type="priority" />
              </div>
            </div>

            <div className="p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
              <span className="text-slate-400 block mb-1">Justification</span>
              <span className="text-slate-700 dark:text-slate-300">
                {selectedRequest.justification || "No justification provided"}
              </span>
            </div>
          </div>
        )}
      </DetailDrawer>
    </div>
  );
}
