import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Plus,
  ArrowLeft,
  Package,
  MapPin,
  Clock,
  CheckCircle2,
  AlertCircle,
  X,
  Trash2,
  Building2,
  Search,
  Filter,
  Eye,
  Edit3,
  Ban,
  FileText,
  Calendar,
  AlertTriangle,
  History,
  Check,
  Send,
  Save,
  Tag,
  Boxes,
  HelpCircle,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { siteEngineerService } from "../../services/site-engineer/siteEngineerService.js";

const URGENCY_BADGES = {
  LOW: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-300",
  NORMAL: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300 border-blue-300",
  MEDIUM: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300 border-blue-300",
  HIGH: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border-amber-300",
  CRITICAL: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border-rose-300",
};

const STATUS_BADGES = {
  DRAFT: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-300",
  PENDING: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border-amber-300",
  APPROVED: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-300",
  PARTIALLY_APPROVED: "bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300 border-indigo-300",
  CHANGES_REQUESTED: "bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300 border-orange-300",
  REJECTED: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border-rose-300",
  CANCELLED: "bg-slate-200 text-slate-600 dark:bg-slate-800/60 dark:text-slate-400 border-slate-400",
  SENT_TO_PROCUREMENT: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 border-blue-300",
  PROCESSING: "bg-cyan-100 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-300 border-cyan-300",
  FULFILLED: "bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300 border-teal-300",
};

const STATUS_LABELS = {
  DRAFT: "Draft",
  PENDING: "Pending Approval",
  APPROVED: "Approved",
  PARTIALLY_APPROVED: "Partially Approved",
  CHANGES_REQUESTED: "Changes Requested",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
  SENT_TO_PROCUREMENT: "Sent to Procurement",
  PROCESSING: "Processing",
  FULFILLED: "Fulfilled",
};

export default function MaterialRequestsPage() {
  const { isDark } = useTheme();

  const [requests, setRequests] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  // Filters
  const [filterProject, setFilterProject] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [filterUrgency, setFilterUrgency] = useState("ALL");
  const [searchTerm, setSearchTerm] = useState("");

  // Modals & Drawers
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingRequest, setEditingRequest] = useState(null); // null when creating
  const [viewingRequest, setViewingRequest] = useState(null);
  const [cancelModal, setCancelModal] = useState(null); // { id, requestNumber, reason }
  const [submitting, setSubmitting] = useState(false);

  // Form State
  const [formProject, setFormProject] = useState("");
  const [formUrgency, setFormUrgency] = useState("NORMAL");
  const [formCategory, setFormCategory] = useState("Raw Materials");
  const [formRequiredDate, setFormRequiredDate] = useState("");
  const [formActivityId, setFormActivityId] = useState("");
  const [formJustification, setFormJustification] = useState("");
  const [formLocation, setFormLocation] = useState("Main Site Yard - Gate 1");
  const [formItems, setFormItems] = useState([
    { itemName: "", quantity: "100", unit: "Bags", category: "Raw Materials", estimatedUnitCost: "" },
  ]);

  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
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
        const projs = projRes.data?.projects || projRes.data || [];
        setProjects(projs);
        if (!formProject && projs.length > 0) {
          setFormProject(projs[0].id);
        }
      }

      if (reqRes.success) {
        setRequests(reqRes.data?.requests || reqRes.data || []);
      }
    } catch (err) {
      showToast("error", "Failed to load material requests.");
    } finally {
      setLoading(false);
    }
  };

  const openCreateModal = () => {
    setEditingRequest(null);
    setFormUrgency("NORMAL");
    setFormCategory("Raw Materials");
    setFormRequiredDate("");
    setFormActivityId("");
    setFormJustification("");
    setFormLocation("Main Site Yard - Gate 1");
    setFormItems([{ itemName: "", quantity: "100", unit: "Bags", category: "Raw Materials", estimatedUnitCost: "" }]);
    if (projects.length > 0 && !formProject) {
      setFormProject(projects[0].id);
    }
    setIsFormOpen(true);
  };

  const openEditModal = (req) => {
    setEditingRequest(req);
    setFormProject(req.projectId);
    setFormUrgency(req.urgency || "NORMAL");
    setFormCategory(req.category || "Raw Materials");
    setFormRequiredDate(req.requiredDate ? req.requiredDate.split("T")[0] : "");
    setFormActivityId(req.activityId || "");
    setFormJustification(req.justification || "");
    setFormLocation(req.deliveryLocation || "Main Site Yard");
    if (req.items && req.items.length > 0) {
      setFormItems(
        req.items.map((it) => ({
          itemName: it.itemName,
          quantity: it.quantity,
          unit: it.unit,
          category: it.category || req.category || "Raw Materials",
          estimatedUnitCost: it.estimatedUnitCost || "",
        }))
      );
    } else {
      setFormItems([{ itemName: req.requestedMaterials || "", quantity: "1", unit: "Lot", category: "Raw Materials", estimatedUnitCost: "" }]);
    }
    setIsFormOpen(true);
  };

  const handleAddItem = () => {
    setFormItems((prev) => [
      ...prev,
      { itemName: "", quantity: "50", unit: "Bags", category: formCategory, estimatedUnitCost: "" },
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

  const computedTotalCost = formItems.reduce((acc, it) => {
    const qty = Number(it.quantity) || 0;
    const cost = Number(it.estimatedUnitCost) || 0;
    return acc + qty * cost;
  }, 0);

  const handleSaveForm = async (asDraft = false) => {
    if (!formProject) {
      showToast("error", "Please select a project.");
      return;
    }

    if (!asDraft) {
      for (const item of formItems) {
        if (!item.itemName.trim()) {
          showToast("error", "Please specify item name for all materials.");
          return;
        }
        if (!item.quantity || Number(item.quantity) <= 0) {
          showToast("error", `Please provide a positive quantity for ${item.itemName || "all items"}.`);
          return;
        }
      }
    }

    setSubmitting(true);
    try {
      const payload = {
        projectId: formProject,
        urgency: formUrgency,
        category: formCategory,
        requiredDate: formRequiredDate || null,
        activityId: formActivityId || null,
        justification: formJustification,
        deliveryLocation: formLocation,
        isDraft: asDraft,
        status: asDraft ? "DRAFT" : "PENDING",
        items: formItems.map((it) => ({
          itemName: it.itemName.trim() || (asDraft ? "Draft Item" : "General Material"),
          quantity: Number(it.quantity) || 1,
          unit: it.unit.trim(),
          category: it.category || formCategory,
          estimatedUnitCost: it.estimatedUnitCost ? Number(it.estimatedUnitCost) : null,
        })),
      };

      let res;
      if (editingRequest) {
        res = await siteEngineerService.updateMaterialRequest(editingRequest.id, payload);
      } else {
        res = await siteEngineerService.submitMaterialRequest(payload);
      }

      if (res.success) {
        showToast("success", res.message || "Material requisition saved.");
        setIsFormOpen(false);
        setEditingRequest(null);
        await loadData();
      } else {
        showToast("error", res.error || "Failed to save material request.");
      }
    } catch (err) {
      showToast("error", err.message || "Failed to submit request.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelModal) return;
    setSubmitting(true);
    try {
      const res = await siteEngineerService.cancelMaterialRequest(cancelModal.id, {
        reason: cancelModal.reason || "Cancelled by Site Engineer",
      });
      if (res.success) {
        showToast("success", res.message || "Material request cancelled.");
        setCancelModal(null);
        await loadData();
      } else {
        showToast("error", res.error || "Failed to cancel request.");
      }
    } catch (err) {
      showToast("error", err.message || "Cancellation failed.");
    } finally {
      setSubmitting(false);
    }
  };

  // Filtered requests list
  const filteredRequests = requests.filter((r) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    const num = (r.requestNumber || "").toLowerCase();
    const mats = (r.requestedMaterials || "").toLowerCase();
    const proj = (r.project?.projectName || "").toLowerCase();
    return num.includes(q) || mats.includes(q) || proj.includes(q);
  });

  // KPI Calculations
  const totalCount = requests.length;
  const pendingCount = requests.filter((r) => r.status === "PENDING").length;
  const approvedCount = requests.filter(
    (r) => r.status === "APPROVED" || r.status === "PARTIALLY_APPROVED" || r.status === "SENT_TO_PROCUREMENT"
  ).length;
  const changesRequestedCount = requests.filter((r) => r.status === "CHANGES_REQUESTED").length;
  const draftCount = requests.filter((r) => r.status === "DRAFT").length;

  return (
    <div className={`p-4 sm:p-6 lg:p-8 space-y-6 ${isDark ? "text-slate-100" : "text-slate-800"}`}>
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-xl shadow-xl text-white text-sm font-medium transition-all ${
            toast.type === "success" ? "bg-emerald-600" : "bg-rose-600"
          }`}
        >
          {toast.type === "success" ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400 mb-1">
            <Boxes className="w-3.5 h-3.5" />
            <span>Site Operations / Materials</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">Material Requisitions</h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Submit site material requisitions, track PM approval status, and manage active material drafts.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            to="/site-engineer/material-tracking"
            className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <Package className="w-4 h-4 text-blue-500" />
            <span>Site Material Tracking</span>
          </Link>
          <button
            onClick={openCreateModal}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-lg shadow-blue-600/25 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Request</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={`p-4 rounded-2xl border ${isDark ? "bg-[#111c38] border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium mb-1">
            <span>Total Requisitions</span>
            <Package className="w-4 h-4 text-blue-500" />
          </div>
          <div className="text-2xl font-black">{totalCount}</div>
          <div className="text-[11px] text-slate-400 mt-1">Across assigned site projects</div>
        </div>

        <div className={`p-4 rounded-2xl border ${isDark ? "bg-[#111c38] border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium mb-1">
            <span>Pending PM Review</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-black text-amber-600 dark:text-amber-400">{pendingCount}</div>
          <div className="text-[11px] text-amber-500/80 mt-1">Awaiting PM decision</div>
        </div>

        <div className={`p-4 rounded-2xl border ${isDark ? "bg-[#111c38] border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium mb-1">
            <span>Approved / Procurement</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400">{approvedCount}</div>
          <div className="text-[11px] text-emerald-500/80 mt-1">Ready or in purchasing</div>
        </div>

        <div className={`p-4 rounded-2xl border ${isDark ? "bg-[#111c38] border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium mb-1">
            <span>Needs Attention / Drafts</span>
            <AlertTriangle className="w-4 h-4 text-orange-500" />
          </div>
          <div className="text-2xl font-black text-orange-500">{changesRequestedCount + draftCount}</div>
          <div className="text-[11px] text-orange-400 mt-1">
            {changesRequestedCount} changes requested • {draftCount} drafts
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${isDark ? "bg-[#111c38] border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[280px]">
          {/* Search */}
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by ID, material name..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className={`w-full pl-9 pr-3 py-2 text-xs rounded-xl border focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                isDark ? "bg-slate-900 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-800"
              }`}
            />
          </div>

          {/* Project Filter */}
          <select
            value={filterProject}
            onChange={(e) => setFilterProject(e.target.value)}
            className={`px-3 py-2 text-xs rounded-xl border font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 ${
              isDark ? "bg-slate-900 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-800"
            }`}
          >
            <option value="ALL">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.projectName}
              </option>
            ))}
          </select>

          {/* Status Filter */}
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className={`px-3 py-2 text-xs rounded-xl border font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 ${
              isDark ? "bg-slate-900 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-800"
            }`}
          >
            <option value="ALL">All Statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="PENDING">Pending Approval</option>
            <option value="APPROVED">Approved</option>
            <option value="PARTIALLY_APPROVED">Partially Approved</option>
            <option value="CHANGES_REQUESTED">Changes Requested</option>
            <option value="SENT_TO_PROCUREMENT">Sent to Procurement</option>
            <option value="REJECTED">Rejected</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          {/* Urgency Filter */}
          <select
            value={filterUrgency}
            onChange={(e) => setFilterUrgency(e.target.value)}
            className={`px-3 py-2 text-xs rounded-xl border font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 ${
              isDark ? "bg-slate-900 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-800"
            }`}
          >
            <option value="ALL">All Priorities</option>
            <option value="NORMAL">Normal</option>
            <option value="HIGH">High</option>
            <option value="CRITICAL">Critical</option>
          </select>
        </div>
      </div>

      {/* Requests Table */}
      <div className={`rounded-2xl border overflow-hidden ${isDark ? "bg-[#111c38] border-slate-800" : "bg-white border-slate-200 shadow-sm"}`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className={`border-b font-bold uppercase tracking-wider ${isDark ? "bg-slate-900/60 border-slate-800 text-slate-400" : "bg-slate-50 border-slate-200 text-slate-500"}`}>
                <th className="py-3 px-4">Request ID</th>
                <th className="py-3 px-4">Material / Items</th>
                <th className="py-3 px-4">Project</th>
                <th className="py-3 px-4">Priority</th>
                <th className="py-3 px-4">Required Date</th>
                <th className="py-3 px-4">Submission Date</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                      <span>Loading material requisitions...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredRequests.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    <Package className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
                    <p className="font-semibold">No material requests found.</p>
                    <p className="text-[11px] mt-0.5">Click "New Request" to create your first requisition.</p>
                  </td>
                </tr>
              ) : (
                filteredRequests.map((req) => {
                  const isEligibleForEdit = ["DRAFT", "PENDING", "CHANGES_REQUESTED"].includes(req.status);
                  const isEligibleForCancel = ["DRAFT", "PENDING", "CHANGES_REQUESTED"].includes(req.status);

                  return (
                    <tr
                      key={req.id}
                      className={`transition-colors hover:bg-slate-50/60 dark:hover:bg-slate-800/40`}
                    >
                      <td className="py-3 px-4 font-mono font-bold text-blue-600 dark:text-blue-400">
                        {req.requestNumber}
                      </td>
                      <td className="py-3 px-4 max-w-xs">
                        <div className="font-bold truncate text-slate-800 dark:text-slate-200">
                          {req.requestedMaterials || req.items?.map((i) => `${i.quantity} ${i.unit} ${i.itemName}`).join(", ") || "Materials"}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {req.category || "General"} • {req.items?.length || 1} item(s)
                        </div>
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-700 dark:text-slate-300">
                        {req.project?.projectName || "Assigned Project"}
                      </td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 text-[10px] font-bold rounded-md border ${URGENCY_BADGES[req.urgency] || URGENCY_BADGES.NORMAL}`}>
                          {req.urgency || "NORMAL"}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                        {req.requiredDate ? new Date(req.requiredDate).toLocaleDateString() : "Flexible"}
                      </td>
                      <td className="py-3 px-4 text-slate-500 dark:text-slate-400">
                        {new Date(req.createdAt).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 text-[10px] font-bold rounded-md border ${STATUS_BADGES[req.status] || STATUS_BADGES.PENDING}`}>
                          {STATUS_LABELS[req.status] || req.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* View details */}
                          <button
                            onClick={() => setViewingRequest(req)}
                            title="View Details & History"
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>

                          {/* Edit (only if draft, pending, changes requested) */}
                          {isEligibleForEdit && (
                            <button
                              onClick={() => openEditModal(req)}
                              title="Edit Request"
                              className="p-1.5 rounded-lg border border-blue-200 dark:border-blue-900 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950 transition"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {/* Cancel (only if draft, pending, changes requested) */}
                          {isEligibleForCancel && (
                            <button
                              onClick={() => setCancelModal({ id: req.id, requestNumber: req.requestNumber, reason: "" })}
                              title="Cancel Request"
                              className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950 transition"
                            >
                              <Ban className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* CREATE / EDIT REQUISITION MODAL */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className={`w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl p-6 border shadow-2xl ${isDark ? "bg-[#0f172a] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-800"}`}>
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-blue-500/10 text-blue-500">
                  <Package className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold">
                    {editingRequest ? `Edit Requisition (${editingRequest.requestNumber})` : "Create Material Requisition"}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {editingRequest ? "Update your requisition details and submit to PM." : "Submit an itemized material request to the Project Manager."}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsFormOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* If PM requested changes, show warning banner with PM's notes */}
            {editingRequest && editingRequest.status === "CHANGES_REQUESTED" && editingRequest.reviewNotes && (
              <div className="mt-4 p-3.5 rounded-2xl bg-orange-500/10 border border-orange-500/30 text-xs text-orange-600 dark:text-orange-300">
                <span className="font-bold flex items-center gap-1.5 mb-1">
                  <AlertTriangle className="w-4 h-4" />
                  PM Requested Changes:
                </span>
                <p className="text-slate-700 dark:text-slate-200">{editingRequest.reviewNotes}</p>
              </div>
            )}

            <form className="mt-4 space-y-4">
              {/* Project & Category */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-1">
                    Select Project <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={formProject}
                    onChange={(e) => setFormProject(e.target.value)}
                    className={`w-full px-3 py-2 text-xs rounded-xl border focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                      isDark ? "bg-slate-900 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-800"
                    }`}
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.projectName} ({p.projectCode})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-1">
                    Material Category
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className={`w-full px-3 py-2 text-xs rounded-xl border focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                      isDark ? "bg-slate-900 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-800"
                    }`}
                  >
                    <option value="Raw Materials">Raw Materials (Cement, Aggregate, Sand)</option>
                    <option value="Reinforcement">Reinforcement & Steel</option>
                    <option value="Masonry">Masonry & Bricks</option>
                    <option value="Finishing">Finishing & Paints</option>
                    <option value="Plumbing">Plumbing & Piping</option>
                    <option value="Electrical">Electrical Supplies</option>
                  </select>
                </div>
              </div>

              {/* Priority & Required Date */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-1">
                    Priority / Urgency
                  </label>
                  <select
                    value={formUrgency}
                    onChange={(e) => setFormUrgency(e.target.value)}
                    className={`w-full px-3 py-2 text-xs rounded-xl border focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                      isDark ? "bg-slate-900 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-800"
                    }`}
                  >
                    <option value="NORMAL">Normal Priority (Standard Lead Time)</option>
                    <option value="HIGH">High Priority (Needed Within 3 Days)</option>
                    <option value="CRITICAL">Critical / Urgent (Site Work Blocked)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-1">
                    Required On-Site Date
                  </label>
                  <input
                    type="date"
                    value={formRequiredDate}
                    onChange={(e) => setFormRequiredDate(e.target.value)}
                    className={`w-full px-3 py-2 text-xs rounded-xl border focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                      isDark ? "bg-slate-900 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-800"
                    }`}
                  />
                </div>
              </div>

              {/* Delivery Location & Related Task */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-1">
                    Delivery Location / Gate
                  </label>
                  <input
                    type="text"
                    value={formLocation}
                    onChange={(e) => setFormLocation(e.target.value)}
                    placeholder="e.g. Block B Ground Yard - Gate 2"
                    className={`w-full px-3 py-2 text-xs rounded-xl border focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                      isDark ? "bg-slate-900 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-800"
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-1">
                    Related Activity / Milestone Code
                  </label>
                  <input
                    type="text"
                    value={formActivityId}
                    onChange={(e) => setFormActivityId(e.target.value)}
                    placeholder="e.g. ACT-Foundation-Poured or MS-02"
                    className={`w-full px-3 py-2 text-xs rounded-xl border focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                      isDark ? "bg-slate-900 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-800"
                    }`}
                  />
                </div>
              </div>

              {/* Justification / Reason */}
              <div>
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-1">
                  Justification / Purpose of Requisition
                </label>
                <textarea
                  rows={2}
                  value={formJustification}
                  onChange={(e) => setFormJustification(e.target.value)}
                  placeholder="Explain why materials are required now, work schedule implications, etc."
                  className={`w-full px-3 py-2 text-xs rounded-xl border focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDark ? "bg-slate-900 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-800"
                  }`}
                />
              </div>

              {/* Itemized Materials List */}
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Requested Materials
                  </span>
                  <button
                    type="button"
                    onClick={handleAddItem}
                    className="flex items-center gap-1 text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Another Item
                  </button>
                </div>

                <div className="space-y-2.5">
                  {formItems.map((item, idx) => (
                    <div
                      key={idx}
                      className={`p-3 rounded-xl border flex flex-wrap sm:flex-nowrap items-center gap-2.5 ${
                        isDark ? "bg-slate-900/60 border-slate-800" : "bg-slate-50 border-slate-200"
                      }`}
                    >
                      <div className="flex-1 min-w-[140px]">
                        <input
                          type="text"
                          placeholder="Material name (e.g. Portland Cement)"
                          value={item.itemName}
                          onChange={(e) => handleItemChange(idx, "itemName", e.target.value)}
                          className={`w-full px-2.5 py-1.5 text-xs rounded-lg border focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                            isDark ? "bg-slate-900 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-800"
                          }`}
                        />
                      </div>

                      <div className="w-20">
                        <input
                          type="number"
                          placeholder="Qty"
                          min="0.1"
                          step="any"
                          value={item.quantity}
                          onChange={(e) => handleItemChange(idx, "quantity", e.target.value)}
                          className={`w-full px-2.5 py-1.5 text-xs rounded-lg border focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                            isDark ? "bg-slate-900 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-800"
                          }`}
                        />
                      </div>

                      <div className="w-24">
                        <select
                          value={item.unit}
                          onChange={(e) => handleItemChange(idx, "unit", e.target.value)}
                          className={`w-full px-2 py-1.5 text-xs rounded-lg border focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                            isDark ? "bg-slate-900 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-800"
                          }`}
                        >
                          <option value="Bags">Bags</option>
                          <option value="Tons">Tons</option>
                          <option value="m³">m³ (Cubic)</option>
                          <option value="Pcs">Pcs</option>
                          <option value="Meters">Meters</option>
                          <option value="Rolls">Rolls</option>
                          <option value="Liters">Liters</option>
                        </select>
                      </div>

                      <div className="w-28">
                        <input
                          type="number"
                          placeholder="Est. Cost (ETB)"
                          min="0"
                          value={item.estimatedUnitCost}
                          onChange={(e) => handleItemChange(idx, "estimatedUnitCost", e.target.value)}
                          className={`w-full px-2.5 py-1.5 text-xs rounded-lg border focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                            isDark ? "bg-slate-900 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-800"
                          }`}
                        />
                      </div>

                      {formItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(idx)}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {computedTotalCost > 0 && (
                  <div className="text-right text-xs font-bold text-slate-500 mt-2">
                    Total Estimated Cost: <span className="text-blue-600 dark:text-blue-400 font-mono">ETB {computedTotalCost.toLocaleString()}</span>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setIsFormOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold text-xs hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleSaveForm(true)}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 font-bold text-xs hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5 text-slate-500" />
                  <span>Save as Draft</span>
                </button>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleSaveForm(false)}
                  className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md shadow-blue-600/20 transition cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{editingRequest ? "Resubmit to PM" : "Submit for Approval"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* VIEW DETAILS DRAWER / MODAL */}
      {viewingRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className={`w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl p-6 border shadow-2xl ${isDark ? "bg-[#0f172a] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-800"}`}>
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <span className="font-mono font-black text-blue-600 dark:text-blue-400 text-sm">
                  {viewingRequest.requestNumber}
                </span>
                <span className={`px-2 py-0.5 text-[10px] font-bold rounded-md border ${STATUS_BADGES[viewingRequest.status]}`}>
                  {STATUS_LABELS[viewingRequest.status] || viewingRequest.status}
                </span>
              </div>
              <button
                onClick={() => setViewingRequest(null)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              {/* Project & Dates */}
              <div className="grid grid-cols-2 gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div>
                  <span className="text-slate-400 font-bold block mb-0.5">Project</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{viewingRequest.project?.projectName}</span>
                </div>
                <div>
                  <span className="text-slate-400 font-bold block mb-0.5">Priority</span>
                  <span className={`px-2 py-0.5 text-[10px] font-bold rounded-md border ${URGENCY_BADGES[viewingRequest.urgency]}`}>
                    {viewingRequest.urgency || "NORMAL"}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 font-bold block mb-0.5">Submission Date</span>
                  <span>{new Date(viewingRequest.createdAt).toLocaleString()}</span>
                </div>
                <div>
                  <span className="text-slate-400 font-bold block mb-0.5">Required By</span>
                  <span>{viewingRequest.requiredDate ? new Date(viewingRequest.requiredDate).toLocaleDateString() : "Flexible"}</span>
                </div>
              </div>

              {/* Justification & Location */}
              {viewingRequest.justification && (
                <div>
                  <span className="text-slate-400 font-bold block mb-1">Justification</span>
                  <p className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
                    {viewingRequest.justification}
                  </p>
                </div>
              )}

              {/* Items List */}
              <div>
                <span className="text-slate-400 font-bold block mb-1.5">Material Items</span>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 dark:bg-slate-900/60 font-bold text-slate-500">
                      <tr>
                        <th className="p-2.5">Material</th>
                        <th className="p-2.5">Requested</th>
                        <th className="p-2.5">Approved Qty</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {viewingRequest.items?.map((it) => (
                        <tr key={it.id}>
                          <td className="p-2.5 font-bold text-slate-800 dark:text-slate-200">{it.itemName}</td>
                          <td className="p-2.5">{it.quantity} {it.unit}</td>
                          <td className="p-2.5 font-bold text-emerald-600 dark:text-emerald-400">
                            {it.approvedQuantity !== null && it.approvedQuantity !== undefined
                              ? `${it.approvedQuantity} ${it.unit}`
                              : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* PM Review Notes */}
              {viewingRequest.reviewNotes && (
                <div className="p-3.5 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-blue-700 dark:text-blue-300">
                  <span className="font-bold block mb-1">Project Manager Comments:</span>
                  <p>{viewingRequest.reviewNotes}</p>
                </div>
              )}

              {/* Approval History Timeline */}
              {Array.isArray(viewingRequest.approvalHistory) && viewingRequest.approvalHistory.length > 0 && (
                <div>
                  <span className="text-slate-400 font-bold block mb-2 flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5" /> Approval History
                  </span>
                  <div className="space-y-2 border-l-2 border-blue-500/30 pl-3 ml-2">
                    {viewingRequest.approvalHistory.map((h, i) => (
                      <div key={i} className="relative pb-2">
                        <div className="absolute -left-[19px] top-1 w-2.5 h-2.5 rounded-full bg-blue-500 ring-4 ring-white dark:ring-slate-900" />
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-bold text-slate-800 dark:text-slate-200">{h.action}</span>
                          <span className="text-slate-400">{new Date(h.timestamp).toLocaleString()}</span>
                        </div>
                        <div className="text-[11px] text-slate-500">By: {h.actorName || "User"}</div>
                        {h.notes && <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">{h.notes}</div>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="pt-4 mt-4 border-t border-slate-200 dark:border-slate-800 flex justify-end">
              <button
                onClick={() => setViewingRequest(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold text-xs hover:bg-slate-200 dark:hover:bg-slate-700 transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CANCEL CONFIRMATION MODAL */}
      {cancelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className={`w-full max-w-md rounded-3xl p-6 border shadow-2xl ${isDark ? "bg-[#0f172a] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-800"}`}>
            <div className="flex items-center gap-2.5 text-rose-500 mb-3">
              <AlertCircle className="w-5 h-5" />
              <h3 className="font-bold text-sm">Cancel Requisition {cancelModal.requestNumber}?</h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
              Are you sure you want to cancel this requisition? This will update the status to Cancelled and stop PM review.
            </p>
            <textarea
              rows={2}
              placeholder="Reason for cancellation (optional)"
              value={cancelModal.reason}
              onChange={(e) => setCancelModal({ ...cancelModal, reason: e.target.value })}
              className={`w-full px-3 py-2 text-xs rounded-xl border mb-4 focus:outline-none focus:ring-2 focus:ring-rose-500 ${
                isDark ? "bg-slate-900 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-800"
              }`}
            />
            <div className="flex items-center justify-end gap-2">
              <button
                onClick={() => setCancelModal(null)}
                disabled={submitting}
                className="px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Keep Requisition
              </button>
              <button
                onClick={handleConfirmCancel}
                disabled={submitting}
                className="px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md shadow-rose-600/20"
              >
                Confirm Cancellation
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
