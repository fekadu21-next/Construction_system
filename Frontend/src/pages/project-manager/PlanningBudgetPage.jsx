import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Building2,
  FileText,
  Layers,
  DollarSign,
  Receipt,
  Plus,
  Edit2,
  Archive,
  RotateCcw,
  Eye,
  CheckCircle2,
  AlertTriangle,
  History,
  Save,
  Search,
} from "lucide-react";
import {
  PageHeader,
  StatisticsCard,
  StatusBadge,
  DataTable,
  CreateEditModal,
  DetailDrawer,
  ConfirmDialog,
  FormField,
  Tabs,
} from "../../components/common/index.js";
import { useProjectContext } from "../../contexts/ProjectContext.jsx";
import api from "../../services/api.js";

const RESOURCE_CATEGORIES = [
  { value: "ALL", label: "All Categories" },
  { value: "LABOR", label: "Labor" },
  { value: "MATERIAL", label: "Materials" },
  { value: "EQUIPMENT", label: "Equipment" },
  { value: "OTHER", label: "Other Costs" },
];

const DOC_CATEGORIES = ["BOQ", "DRAWING", "SPECIFICATION", "SUPPORTING", "OTHER"];
const EXPENSE_CATEGORIES = ["LABOR", "MATERIALS", "EQUIPMENT", "TRANSPORTATION", "SUBCONTRACTOR", "OVERHEAD", "OTHER"];

export default function PMPlanningBudgetPage() {
  const { selectedProjectId, selectedProject } = useProjectContext();
  const [activeTab, setActiveTab] = useState("info");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [feedback, setFeedback] = useState(null);

  // Tab A: Project Info & Docs
  const [overview, setOverview] = useState(null);
  const [infoModal, setInfoModal] = useState({ isOpen: false, clientName: "", contractValue: "", scopeSummary: "", description: "" });
  const [docModal, setDocModal] = useState({ isOpen: false, title: "", category: "BOQ", fileUrl: "", version: "1.0", description: "" });
  const [savingInfo, setSavingInfo] = useState(false);

  // Tab B: Resource Plan
  const [resources, setResources] = useState([]);
  const [resourceTotals, setResourceTotals] = useState({ LABOR: 0, MATERIAL: 0, EQUIPMENT: 0, OTHER: 0, GRAND_TOTAL: 0 });
  const [resCategoryFilter, setResCategoryFilter] = useState("ALL");
  const [resStatusFilter, setResStatusFilter] = useState("ACTIVE");
  const [resSearch, setResSearch] = useState("");
  const [resModal, setResModal] = useState({
    isOpen: false,
    isEdit: false,
    id: null,
    category: "LABOR",
    subCategory: "",
    name: "",
    specification: "",
    unit: "workers",
    plannedQuantity: "",
    expectedDuration: "",
    durationUnit: "DAYS",
    ownershipType: "OWNED",
    estimatedUnitRate: "",
    requiredDate: "",
    notes: "",
    revisionReason: "",
  });
  const [savingRes, setSavingRes] = useState(false);
  const [viewResHistory, setViewResHistory] = useState(null);

  // Tab C: Cost Estimation & Budget
  const [budgetSummary, setBudgetSummary] = useState(null);
  const [allocForm, setAllocForm] = useState({
    laborBudget: 0,
    materialsBudget: 0,
    equipmentBudget: 0,
    transportationBudget: 0,
    subcontractorBudget: 0,
    overheadBudget: 0,
    otherBudget: 0,
    contingencyReserve: 0,
    reason: "",
  });
  const [savingAlloc, setSavingAlloc] = useState(false);

  // Tab D: Expense Monitoring
  const [expenseData, setExpenseData] = useState(null);
  const [expCategoryFilter, setExpCategoryFilter] = useState("ALL");
  const [expSearch, setExpSearch] = useState("");
  const [expModal, setExpModal] = useState({
    isOpen: false,
    category: "MATERIALS",
    description: "",
    amount: "",
    expenseDate: new Date().toISOString().split("T")[0],
    referenceNumber: "",
    vendor: "",
    receiptUrl: "",
    notes: "",
  });
  const [savingExp, setSavingExp] = useState(false);

  const showToast = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  const fetchAllData = useCallback(async () => {
    if (!selectedProjectId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [ovRes, resRes, budRes, expRes] = await Promise.all([
        api.get(`/api/project-manager/planning/${selectedProjectId}/overview`),
        api.get(`/api/project-manager/planning/${selectedProjectId}/resources`, {
          params: { category: resCategoryFilter, status: resStatusFilter, search: resSearch },
        }),
        api.get(`/api/project-manager/planning/${selectedProjectId}/budget-summary`),
        api.get(`/api/project-manager/planning/${selectedProjectId}/expenses`, {
          params: { category: expCategoryFilter, search: expSearch },
        }),
      ]);

      if (ovRes.data?.success) setOverview(ovRes.data.data);
      if (resRes.data?.success) {
        setResources(resRes.data.data.items || []);
        setResourceTotals(resRes.data.data.totals || {});
      }
      if (budRes.data?.success) {
        const bd = budRes.data.data;
        setBudgetSummary(bd);
        setAllocForm({
          laborBudget: bd.allocations?.laborBudget || 0,
          materialsBudget: bd.allocations?.materialsBudget || 0,
          equipmentBudget: bd.allocations?.equipmentBudget || 0,
          transportationBudget: bd.allocations?.transportationBudget || 0,
          subcontractorBudget: bd.allocations?.subcontractorBudget || 0,
          overheadBudget: bd.allocations?.overheadBudget || 0,
          otherBudget: bd.allocations?.otherBudget || 0,
          contingencyReserve: bd.allocations?.contingencyReserve || 0,
          reason: "",
        });
      }
      if (expRes.data?.success) setExpenseData(expRes.data.data);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load project planning & budget data.");
    } finally {
      setLoading(false);
    }
  }, [selectedProjectId, resCategoryFilter, resStatusFilter, resSearch, expCategoryFilter, expSearch]);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  const currency = overview?.project?.currency || selectedProject?.currency || "ETB";
  const fmtMoney = (v) => `${Number(v || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;
  const isClosed = Boolean(overview?.project?.closedAt);

  // Handlers
  const handleSaveProjectInfo = async (e) => {
    e.preventDefault();
    setSavingInfo(true);
    try {
      await api.patch(`/api/project-manager/planning/${selectedProjectId}/info`, {
        clientName: infoModal.clientName,
        contractValue: infoModal.contractValue,
        scopeSummary: infoModal.scopeSummary,
        description: infoModal.description,
      });
      setInfoModal((p) => ({ ...p, isOpen: false }));
      showToast("success", "Project information updated.");
      fetchAllData();
    } catch (err) {
      showToast("error", err.response?.data?.message || "Failed to update project info.");
    } finally {
      setSavingInfo(false);
    }
  };

  const handleAddDocument = async (e) => {
    e.preventDefault();
    setSavingInfo(true);
    try {
      await api.post(`/api/project-manager/planning/${selectedProjectId}/documents`, docModal);
      setDocModal({ isOpen: false, title: "", category: "BOQ", fileUrl: "", version: "1.0", description: "" });
      showToast("success", "Document added to project baseline.");
      fetchAllData();
    } catch (err) {
      showToast("error", err.response?.data?.message || "Failed to add document.");
    } finally {
      setSavingInfo(false);
    }
  };

  const handleArchiveDoc = async (docId) => {
    try {
      await api.delete(`/api/project-manager/planning/${selectedProjectId}/documents/${docId}`);
      showToast("success", "Document archived.");
      fetchAllData();
    } catch (err) {
      showToast("error", err.response?.data?.message || "Failed to archive document.");
    }
  };

  const handleSaveResource = async (e) => {
    e.preventDefault();
    setSavingRes(true);
    try {
      const payload = {
        category: resModal.category,
        subCategory: resModal.subCategory,
        name: resModal.name,
        specification: resModal.specification,
        unit: resModal.unit,
        plannedQuantity: Number(resModal.plannedQuantity),
        expectedDuration: resModal.expectedDuration ? Number(resModal.expectedDuration) : null,
        durationUnit: resModal.durationUnit,
        ownershipType: resModal.category === "EQUIPMENT" ? resModal.ownershipType : null,
        estimatedUnitRate: Number(resModal.estimatedUnitRate),
        requiredDate: resModal.requiredDate || null,
        notes: resModal.notes,
        revisionReason: resModal.revisionReason,
      };
      if (resModal.isEdit) {
        await api.put(`/api/project-manager/planning/${selectedProjectId}/resources/${resModal.id}`, payload);
        showToast("success", "Resource plan item revised (audit history preserved).");
      } else {
        await api.post(`/api/project-manager/planning/${selectedProjectId}/resources`, payload);
        showToast("success", "Resource plan item added.");
      }
      setResModal((p) => ({ ...p, isOpen: false }));
      fetchAllData();
    } catch (err) {
      showToast("error", err.response?.data?.message || "Failed to save resource plan item.");
    } finally {
      setSavingRes(false);
    }
  };

  const handleToggleArchiveResource = async (itemId) => {
    try {
      await api.patch(`/api/project-manager/planning/${selectedProjectId}/resources/${itemId}/archive`);
      showToast("success", "Resource item archive status updated.");
      fetchAllData();
    } catch (err) {
      showToast("error", err.response?.data?.message || "Failed to update resource status.");
    }
  };

  const totalAllocatedInput = useMemo(() => {
    return (
      Number(allocForm.laborBudget || 0) +
      Number(allocForm.materialsBudget || 0) +
      Number(allocForm.equipmentBudget || 0) +
      Number(allocForm.transportationBudget || 0) +
      Number(allocForm.subcontractorBudget || 0) +
      Number(allocForm.overheadBudget || 0) +
      Number(allocForm.otherBudget || 0) +
      Number(allocForm.contingencyReserve || 0)
    );
  }, [allocForm]);

  const approvedBudgetLimit = budgetSummary?.project?.approvedProjectBudget || 0;
  const exceedsBudget = totalAllocatedInput > approvedBudgetLimit + 0.01;

  const handleSaveAllocations = async (e) => {
    e.preventDefault();
    if (exceedsBudget) {
      showToast("error", "Allocated total cannot exceed the approved project budget.");
      return;
    }
    setSavingAlloc(true);
    try {
      await api.post(`/api/project-manager/planning/${selectedProjectId}/budget-allocations`, allocForm);
      showToast("success", "Budget allocations saved as a new baseline version.");
      fetchAllData();
    } catch (err) {
      showToast("error", err.response?.data?.message || "Failed to save budget allocations.");
    } finally {
      setSavingAlloc(false);
    }
  };

  const handleCreateExpense = async (e) => {
    e.preventDefault();
    setSavingExp(true);
    try {
      await api.post(`/api/project-manager/planning/${selectedProjectId}/expenses`, expModal);
      setExpModal({
        isOpen: false,
        category: "MATERIALS",
        description: "",
        amount: "",
        expenseDate: new Date().toISOString().split("T")[0],
        referenceNumber: "",
        vendor: "",
        receiptUrl: "",
        notes: "",
      });
      showToast("success", "Expense recorded and reconciled.");
      fetchAllData();
    } catch (err) {
      showToast("error", err.response?.data?.message || "Failed to record expense.");
    } finally {
      setSavingExp(false);
    }
  };

  if (!selectedProjectId) {
    return (
      <div className="p-8 text-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <Building2 className="w-10 h-10 mx-auto text-slate-400 mb-3" />
        <h3 className="text-lg font-bold">No Project Selected</h3>
        <p className="text-sm text-slate-500 mt-1">Select an active project from the top bar to manage planning and budget.</p>
      </div>
    );
  }

  const tabs = [
    { id: "info", label: "Project Information", icon: Building2 },
    { id: "resources", label: "Resource Plan", icon: Layers },
    { id: "budget", label: "Cost Estimation & Budget", icon: DollarSign },
    { id: "expenses", label: "Expense Monitoring", icon: Receipt },
  ];

  const resourceColumns = [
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
    {
      key: "estimatedUnitRate",
      label: "Est. Rate",
      render: (r) => <span>{fmtMoney(r.estimatedUnitRate)}</span>,
    },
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
            onClick={() => setViewResHistory(r)}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
            title="View Revision History"
          >
            <History className="w-4 h-4" />
          </button>
          {!isClosed && (
            <>
              <button
                onClick={() =>
                  setResModal({
                    isOpen: true,
                    isEdit: true,
                    id: r.id,
                    category: r.category,
                    subCategory: r.subCategory || "",
                    name: r.name,
                    specification: r.specification || "",
                    unit: r.unit,
                    plannedQuantity: r.plannedQuantity,
                    expectedDuration: r.expectedDuration || "",
                    durationUnit: r.durationUnit || "DAYS",
                    ownershipType: r.ownershipType || "OWNED",
                    estimatedUnitRate: r.estimatedUnitRate,
                    requiredDate: r.requiredDate ? r.requiredDate.split("T")[0] : "",
                    notes: r.notes || "",
                    revisionReason: "",
                  })
                }
                className="p-1.5 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-900/30 text-blue-600"
                title="Revise Resource"
              >
                <Edit2 className="w-4 h-4" />
              </button>
              <button
                onClick={() => handleToggleArchiveResource(r.id)}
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

  const expenseColumns = [
    { key: "referenceNumber", label: "Reference", render: (e) => <span className="font-mono text-xs">{e.referenceNumber || "—"}</span> },
    { key: "expenseDate", label: "Date", render: (e) => new Date(e.expenseDate).toLocaleDateString() },
    { key: "category", label: "Category", render: (e) => <StatusBadge status={e.category} /> },
    { key: "description", label: "Description" },
    { key: "amount", label: "Amount", render: (e) => <span className="font-bold">{fmtMoney(e.amount)}</span> },
    { key: "recordedBy", label: "Recorded By", render: (e) => e.recordedBy?.fullName || "System" },
    { key: "approvalStatus", label: "Status", render: (e) => <StatusBadge status={e.approvalStatus || e.status} /> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Project Planning & Budget"
        subtitle={
          overview?.project
            ? `${overview.project.projectCode} — ${overview.project.projectName}`
            : "Establish project scope, resource baseline, budget allocations, and track actual expenses."
        }
        actions={
          isClosed ? (
            <span className="px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300">
              Read-Only (Closed Project)
            </span>
          ) : null
        }
      />

      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-sm font-medium flex items-center gap-2 ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300"
              : "bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300"
          }`}
        >
          {feedback.type === "success" ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
          <span>{feedback.message}</span>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">{error}</div>
      )}

      <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 animate-pulse">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 rounded-2xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
      ) : (
        <>
          {/* TAB A: PROJECT INFORMATION */}
          {activeTab === "info" && overview?.project && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h3 className="text-lg font-bold">Project Scope & Baseline Details</h3>
                    <p className="text-xs text-slate-500">Authoritative project metadata from GM assignment</p>
                  </div>
                  {!isClosed && (
                    <button
                      onClick={() =>
                        setInfoModal({
                          isOpen: true,
                          clientName: overview.project.clientName || "",
                          contractValue: overview.project.contractValue || "",
                          scopeSummary: overview.project.scopeSummary || "",
                          description: overview.project.description || "",
                        })
                      }
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700"
                    >
                      <Edit2 className="w-3.5 h-3.5" /> Update Scope & Client Info
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                  <div>
                    <span className="text-xs text-slate-500">Project Name & Code</span>
                    <p className="font-bold">{overview.project.projectName} ({overview.project.projectCode})</p>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500">Client</span>
                    <p className="font-semibold">{overview.project.clientName || "Not specified"}</p>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500">Location</span>
                    <p className="font-semibold">{overview.project.location}</p>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500">Contract Value</span>
                    <p className="font-semibold">{overview.project.contractValue ? fmtMoney(overview.project.contractValue) : "N/A"}</p>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500">Planned Dates</span>
                    <p className="font-semibold">
                      {new Date(overview.project.startDate).toLocaleDateString()} —{" "}
                      {overview.project.endDate ? new Date(overview.project.endDate).toLocaleDateString() : "TBD"}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500">Status</span>
                    <div className="mt-0.5"><StatusBadge status={overview.project.status} /></div>
                  </div>
                </div>
                <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-xs text-slate-500">Description & Scope</span>
                    <p className="mt-1 text-slate-700 dark:text-slate-300 whitespace-pre-line">
                      {overview.project.scopeSummary || overview.project.description || "No scope summary recorded."}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500">Assigned Site Engineers ({overview.project.assignedSiteEngineers.length})</span>
                    <div className="mt-1 flex flex-wrap gap-2">
                      {overview.project.assignedSiteEngineers.length === 0 ? (
                        <span className="text-xs text-slate-400">No Site Engineers assigned yet.</span>
                      ) : (
                        overview.project.assignedSiteEngineers.map((se) => (
                          <span key={se.id} className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold">
                            {se.fullName}
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Documents */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-lg font-bold">BOQ, Drawings, Specifications & Documents</h3>
                    <p className="text-xs text-slate-500">Project planning & engineering reference documents</p>
                  </div>
                  {!isClosed && (
                    <button
                      onClick={() => setDocModal({ isOpen: true, title: "", category: "BOQ", fileUrl: "", version: "1.0", description: "" })}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Document
                    </button>
                  )}
                </div>
                {overview.documents?.length === 0 ? (
                  <p className="text-sm text-slate-500 py-6 text-center">No planning documents uploaded yet.</p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {overview.documents.map((d) => (
                      <div key={d.id} className="py-3 flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                          <FileText className="w-5 h-5 text-blue-500 shrink-0" />
                          <div>
                            <p className="text-sm font-bold">{d.title} <span className="text-xs font-normal text-slate-500">v{d.version}</span></p>
                            <p className="text-xs text-slate-500">{d.category} • Uploaded by {d.uploadedBy?.fullName || "PM"}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <a
                            href={d.fileUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold hover:bg-slate-200"
                          >
                            Open
                          </a>
                          {!isClosed && (
                            <button
                              onClick={() => handleArchiveDoc(d.id)}
                              className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                              title="Archive document"
                            >
                              <Archive className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB B: RESOURCE PLAN */}
          {activeTab === "resources" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <StatisticsCard title="Labor Est." value={fmtMoney(resourceTotals.LABOR)} icon={Layers} color="blue" />
                <StatisticsCard title="Materials Est." value={fmtMoney(resourceTotals.MATERIAL)} icon={Layers} color="emerald" />
                <StatisticsCard title="Equipment Est." value={fmtMoney(resourceTotals.EQUIPMENT)} icon={Layers} color="amber" />
                <StatisticsCard title="Other Direct" value={fmtMoney(resourceTotals.OTHER)} icon={Layers} color="purple" />
                <StatisticsCard title="Total Est. Plan" value={fmtMoney(resourceTotals.GRAND_TOTAL)} icon={DollarSign} color="indigo" />
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                      <input
                        value={resSearch}
                        onChange={(e) => setResSearch(e.target.value)}
                        placeholder="Search resources..."
                        className="pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                      />
                    </div>
                    <select
                      value={resCategoryFilter}
                      onChange={(e) => setResCategoryFilter(e.target.value)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                    >
                      {RESOURCE_CATEGORIES.map((c) => (
                        <option key={c.value} value={c.value}>{c.label}</option>
                      ))}
                    </select>
                    <select
                      value={resStatusFilter}
                      onChange={(e) => setResStatusFilter(e.target.value)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                    >
                      <option value="ACTIVE">Active Items</option>
                      <option value="ARCHIVED">Archived Items</option>
                      <option value="ALL">All</option>
                    </select>
                  </div>
                  {!isClosed && (
                    <button
                      onClick={() =>
                        setResModal({
                          isOpen: true,
                          isEdit: false,
                          id: null,
                          category: "LABOR",
                          subCategory: "",
                          name: "",
                          specification: "",
                          unit: "workers",
                          plannedQuantity: "",
                          expectedDuration: "",
                          durationUnit: "DAYS",
                          ownershipType: "OWNED",
                          estimatedUnitRate: "",
                          requiredDate: "",
                          notes: "",
                          revisionReason: "",
                        })
                      }
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700"
                    >
                      <Plus className="w-4 h-4" /> Add Resource Requirement
                    </button>
                  )}
                </div>

                <DataTable columns={resourceColumns} data={resources} emptyMessage="No resource plan items found for this filter." />
              </div>
            </div>
          )}

          {/* TAB C: COST ESTIMATION & BUDGET */}
          {activeTab === "budget" && budgetSummary && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatisticsCard title="Approved Budget" value={fmtMoney(budgetSummary.project.approvedProjectBudget)} icon={DollarSign} color="blue" />
                <StatisticsCard title="Est. Cost (from Plan)" value={fmtMoney(budgetSummary.estimatedCosts.totalEstimatedCost)} icon={Layers} color="indigo" />
                <StatisticsCard title="Total Allocated" value={fmtMoney(budgetSummary.totalAllocated)} icon={CheckCircle2} color="emerald" />
                <StatisticsCard title="Unallocated Buffer" value={fmtMoney(budgetSummary.unallocatedBudget)} icon={AlertTriangle} color="amber" />
              </div>

              <form onSubmit={handleSaveAllocations} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-bold">Budget Category Allocations</h3>
                    <p className="text-xs text-slate-500">
                      Resource plan estimates are distinct from financial allocations. Saving creates a new preserved budget version.
                    </p>
                  </div>
                  <div className={`text-sm font-bold ${exceedsBudget ? "text-rose-600" : "text-emerald-600"}`}>
                    Allocated: {fmtMoney(totalAllocatedInput)} / {fmtMoney(approvedBudgetLimit)}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    { key: "laborBudget", label: `Labor (Est: ${fmtMoney(budgetSummary.estimatedCosts.laborCost)})` },
                    { key: "materialsBudget", label: `Materials (Est: ${fmtMoney(budgetSummary.estimatedCosts.materialCost)})` },
                    { key: "equipmentBudget", label: `Equipment (Est: ${fmtMoney(budgetSummary.estimatedCosts.equipmentCost)})` },
                    { key: "transportationBudget", label: "Transportation" },
                    { key: "subcontractorBudget", label: "Subcontractors" },
                    { key: "overheadBudget", label: "Indirect / Overhead" },
                    { key: "otherBudget", label: `Other Direct (Est: ${fmtMoney(budgetSummary.estimatedCosts.otherDirectCost)})` },
                    { key: "contingencyReserve", label: "Contingency Reserve" },
                  ].map((f) => (
                    <FormField key={f.key} label={f.label}>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        disabled={isClosed}
                        value={allocForm[f.key]}
                        onChange={(e) => setAllocForm((p) => ({ ...p, [f.key]: e.target.value }))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                      />
                    </FormField>
                  ))}
                </div>

                {!isClosed && (
                  <div className="flex flex-wrap items-end justify-between gap-4 pt-2">
                    <div className="flex-1 min-w-[240px]">
                      <FormField label="Allocation / Revision Note">
                        <input
                          value={allocForm.reason}
                          onChange={(e) => setAllocForm((p) => ({ ...p, reason: e.target.value }))}
                          placeholder="e.g. Initial baseline allocation"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                        />
                      </FormField>
                    </div>
                    <button
                      type="submit"
                      disabled={savingAlloc || exceedsBudget}
                      className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-bold hover:bg-blue-700 disabled:opacity-50"
                    >
                      <Save className="w-4 h-4" /> {savingAlloc ? "Saving..." : "Save Budget Allocation"}
                    </button>
                  </div>
                )}
              </form>

              {/* Preserved Budget Versions */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
                <h3 className="text-base font-bold mb-3">Preserved Budget Versions & Revision History</h3>
                {budgetSummary.revisions?.length === 0 ? (
                  <p className="text-sm text-slate-500">No budget versions recorded yet.</p>
                ) : (
                  <div className="space-y-2">
                    {budgetSummary.revisions.map((rev) => (
                      <div key={rev.id} className="p-3 rounded-xl border border-slate-100 dark:border-slate-800 flex items-center justify-between text-sm">
                        <div>
                          <span className="font-mono text-xs px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950 text-blue-600 mr-2">
                            v{rev.version || 1}
                          </span>
                          <span className="font-semibold">{rev.reason}</span>
                          <p className="text-xs text-slate-500 mt-0.5">{new Date(rev.revisionDate).toLocaleString()}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold">{fmtMoney(rev.revisedBudget)}</p>
                          <p className="text-xs text-slate-500">Prev: {fmtMoney(rev.previousBudget)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB D: EXPENSE MONITORING */}
          {activeTab === "expenses" && expenseData && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <StatisticsCard title="Approved Budget" value={fmtMoney(expenseData.summary.approvedBudget)} icon={DollarSign} color="blue" />
                <StatisticsCard title="Actual Expenses" value={fmtMoney(expenseData.summary.actualExpenses)} icon={Receipt} color="rose" />
                <StatisticsCard title="Committed (POs)" value={fmtMoney(expenseData.summary.committedCosts)} icon={Layers} color="amber" />
                <StatisticsCard title="Remaining Budget" value={fmtMoney(expenseData.summary.remainingBudget)} icon={CheckCircle2} color="emerald" />
                <StatisticsCard title="Budget Variance" value={fmtMoney(expenseData.summary.variance)} icon={AlertTriangle} color={expenseData.summary.variance >= 0 ? "emerald" : "rose"} />
              </div>

              {/* Category Breakdown */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                <h3 className="text-base font-bold mb-3">Cost Category Breakdown (Allocated vs Actual)</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-3">
                  {expenseData.categoryBreakdown.map((c) => {
                    const pct = c.allocated > 0 ? Math.min(100, Math.round((c.actual / c.allocated) * 100)) : 0;
                    return (
                      <div key={c.category} className="p-3 rounded-xl border border-slate-100 dark:border-slate-800">
                        <div className="flex justify-between text-xs font-bold mb-1">
                          <span>{c.category}</span>
                          <span>{pct}%</span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden mb-1.5">
                          <div className={`h-full ${c.actual > c.allocated && c.allocated > 0 ? "bg-rose-500" : "bg-blue-500"}`} style={{ width: `${pct}%` }} />
                        </div>
                        <p className="text-[11px] text-slate-500">
                          Actual: {fmtMoney(c.actual)} / {fmtMoney(c.allocated)}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Expense Ledger */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      value={expSearch}
                      onChange={(e) => setExpSearch(e.target.value)}
                      placeholder="Search expenses..."
                      className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                    />
                    <select
                      value={expCategoryFilter}
                      onChange={(e) => setExpCategoryFilter(e.target.value)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                    >
                      <option value="ALL">All Categories</option>
                      {EXPENSE_CATEGORIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  {!isClosed && (
                    <button
                      onClick={() => setExpModal((p) => ({ ...p, isOpen: true }))}
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700"
                    >
                      <Plus className="w-4 h-4" /> Record Expense
                    </button>
                  )}
                </div>

                <DataTable columns={expenseColumns} data={expenseData.expenses || []} emptyMessage="No expenses recorded for this project yet." />
              </div>
            </div>
          )}
        </>
      )}

      {/* Modals */}
      <CreateEditModal
        isOpen={infoModal.isOpen}
        onClose={() => setInfoModal((p) => ({ ...p, isOpen: false }))}
        title="Update Project Scope & Client Info"
        onSubmit={handleSaveProjectInfo}
        loading={savingInfo}
      >
        <div className="space-y-3">
          <FormField label="Client Name">
            <input
              value={infoModal.clientName}
              onChange={(e) => setInfoModal((p) => ({ ...p, clientName: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
            />
          </FormField>
          <FormField label={`Contract Value (${currency})`}>
            <input
              type="number"
              min="0"
              step="0.01"
              value={infoModal.contractValue}
              onChange={(e) => setInfoModal((p) => ({ ...p, contractValue: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
            />
          </FormField>
          <FormField label="Scope Summary">
            <textarea
              rows={3}
              value={infoModal.scopeSummary}
              onChange={(e) => setInfoModal((p) => ({ ...p, scopeSummary: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
            />
          </FormField>
        </div>
      </CreateEditModal>

      <CreateEditModal
        isOpen={docModal.isOpen}
        onClose={() => setDocModal((p) => ({ ...p, isOpen: false }))}
        title="Add Planning Document"
        onSubmit={handleAddDocument}
        loading={savingInfo}
      >
        <div className="space-y-3">
          <FormField label="Document Title" required>
            <input
              required
              value={docModal.title}
              onChange={(e) => setDocModal((p) => ({ ...p, title: e.target.value }))}
              placeholder="e.g. Structural BOQ Rev 1"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
            />
          </FormField>
          <FormField label="Category" required>
            <select
              value={docModal.category}
              onChange={(e) => setDocModal((p) => ({ ...p, category: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
            >
              {DOC_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </FormField>
          <FormField label="File URL / Reference" required>
            <input
              required
              value={docModal.fileUrl}
              onChange={(e) => setDocModal((p) => ({ ...p, fileUrl: e.target.value }))}
              placeholder="https://... or /uploads/..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
            />
          </FormField>
          <FormField label="Version">
            <input
              value={docModal.version}
              onChange={(e) => setDocModal((p) => ({ ...p, version: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
            />
          </FormField>
        </div>
      </CreateEditModal>

      <CreateEditModal
        isOpen={resModal.isOpen}
        onClose={() => setResModal((p) => ({ ...p, isOpen: false }))}
        title={resModal.isEdit ? "Revise Resource Requirement" : "Add Resource Requirement"}
        onSubmit={handleSaveResource}
        loading={savingRes}
      >
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Category" required>
              <select
                disabled={resModal.isEdit}
                value={resModal.category}
                onChange={(e) => setResModal((p) => ({ ...p, category: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
              >
                <option value="LABOR">Labor</option>
                <option value="MATERIAL">Material</option>
                <option value="EQUIPMENT">Equipment</option>
                <option value="OTHER">Other Cost</option>
              </select>
            </FormField>
            <FormField label="Name / Trade / Type" required>
              <input
                required
                value={resModal.name}
                onChange={(e) => setResModal((p) => ({ ...p, name: e.target.value }))}
                placeholder="e.g. Masons, Portland Cement, Excavator"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
              />
            </FormField>
          </div>
          <FormField label="Specification / Sub-category">
            <input
              value={resModal.specification}
              onChange={(e) => setResModal((p) => ({ ...p, specification: e.target.value }))}
              placeholder="Grade 42.5N, 20-ton crawler, etc."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
            />
          </FormField>
          <div className="grid grid-cols-3 gap-3">
            <FormField label="Quantity" required>
              <input
                type="number"
                min="0.01"
                step="0.01"
                required
                value={resModal.plannedQuantity}
                onChange={(e) => setResModal((p) => ({ ...p, plannedQuantity: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
              />
            </FormField>
            <FormField label="Unit" required>
              <input
                required
                value={resModal.unit}
                onChange={(e) => setResModal((p) => ({ ...p, unit: e.target.value }))}
                placeholder="bags, m3, workers"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
              />
            </FormField>
            <FormField label={`Unit Rate (${currency})`} required>
              <input
                type="number"
                min="0"
                step="0.01"
                required
                value={resModal.estimatedUnitRate}
                onChange={(e) => setResModal((p) => ({ ...p, estimatedUnitRate: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
              />
            </FormField>
          </div>
          {(resModal.category === "LABOR" || resModal.category === "EQUIPMENT") && (
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Expected Duration (Days)">
                <input
                  type="number"
                  min="1"
                  value={resModal.expectedDuration}
                  onChange={(e) => setResModal((p) => ({ ...p, expectedDuration: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                />
              </FormField>
              {resModal.category === "EQUIPMENT" && (
                <FormField label="Ownership">
                  <select
                    value={resModal.ownershipType}
                    onChange={(e) => setResModal((p) => ({ ...p, ownershipType: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                  >
                    <option value="OWNED">Owned</option>
                    <option value="RENTED">Rented</option>
                    <option value="LEASED">Leased</option>
                    <option value="SUBCONTRACTOR">Subcontractor-Provided</option>
                  </select>
                </FormField>
              )}
            </div>
          )}
          {resModal.isEdit && (
            <FormField label="Revision Reason" required>
              <input
                required
                value={resModal.revisionReason}
                onChange={(e) => setResModal((p) => ({ ...p, revisionReason: e.target.value }))}
                placeholder="Reason for revising baseline estimate"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
              />
            </FormField>
          )}
        </div>
      </CreateEditModal>

      <CreateEditModal
        isOpen={expModal.isOpen}
        onClose={() => setExpModal((p) => ({ ...p, isOpen: false }))}
        title="Record Project Expense"
        onSubmit={handleCreateExpense}
        loading={savingExp}
      >
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Category" required>
              <select
                value={expModal.category}
                onChange={(e) => setExpModal((p) => ({ ...p, category: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
              >
                {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </FormField>
            <FormField label="Expense Date" required>
              <input
                type="date"
                required
                value={expModal.expenseDate}
                onChange={(e) => setExpModal((p) => ({ ...p, expenseDate: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
              />
            </FormField>
          </div>
          <FormField label="Description" required>
            <input
              required
              value={expModal.description}
              onChange={(e) => setExpModal((p) => ({ ...p, description: e.target.value }))}
              placeholder="Expense description"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label={`Amount (${currency})`} required>
              <input
                type="number"
                min="0.01"
                step="0.01"
                required
                value={expModal.amount}
                onChange={(e) => setExpModal((p) => ({ ...p, amount: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
              />
            </FormField>
            <FormField label="Reference / Receipt No.">
              <input
                value={expModal.referenceNumber}
                onChange={(e) => setExpModal((p) => ({ ...p, referenceNumber: e.target.value }))}
                placeholder="INV-2026-001"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
              />
            </FormField>
          </div>
        </div>
      </CreateEditModal>

      <DetailDrawer
        isOpen={Boolean(viewResHistory)}
        onClose={() => setViewResHistory(null)}
        title={viewResHistory ? `Revision History: ${viewResHistory.name}` : ""}
      >
        {viewResHistory && (
          <div className="space-y-3">
            {(Array.isArray(viewResHistory.revisionHistory) ? viewResHistory.revisionHistory : []).map((h, i) => (
              <div key={i} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-sm">
                <div className="flex justify-between font-bold">
                  <span>v{h.version} — {h.action}</span>
                  <span>{fmtMoney(h.estimatedTotalCost)}</span>
                </div>
                <p className="text-xs text-slate-500 mt-1">{h.reason}</p>
                <p className="text-[11px] text-slate-400 mt-1">{new Date(h.changedAt).toLocaleString()}</p>
              </div>
            ))}
          </div>
        )}
      </DetailDrawer>
    </div>
  );
}
