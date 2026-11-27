import React, { useState, useEffect, useCallback } from "react";
import {
  CheckCircle2,
  AlertTriangle,
  Shield,
  DollarSign,
  FileText,
  Lock,
  RefreshCw,
  Eye,
  Boxes,
  Truck,
  Users,
  ClipboardCheck,
  Calendar,
  XCircle,
} from "lucide-react";
import {
  PageHeader,
  StatisticsCard,
  StatusBadge,
  DataTable,
  Tabs,
  DetailDrawer,
  ConfirmDialog,
  FormField,
} from "../../components/common/index.js";
import { useProjectContext } from "../../contexts/ProjectContext.jsx";
import api from "../../services/api.js";

const CLOSEOUT_TABS = [
  { id: "completion", label: "Completion Review", icon: CheckCircle2 },
  { id: "quality", label: "Quality & Defects", icon: Shield },
  { id: "resources", label: "Resource Reconciliation", icon: Boxes },
  { id: "financial", label: "Financial Closeout", icon: DollarSign },
  { id: "documents", label: "Handover Documents", icon: FileText },
  { id: "closure", label: "Project Closure", icon: Lock },
];

export default function PMProjectCloseoutPage() {
  const { selectedProjectId } = useProjectContext();
  const [activeTab, setActiveTab] = useState("completion");
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [closureConfirm, setClosureConfirm] = useState(false);
  const [closureNotes, setClosureNotes] = useState("");
  const [savingChecklist, setSavingChecklist] = useState(false);
  const [checklist, setChecklist] = useState({
    completionVerified: false,
    qualityVerified: false,
    resourcesReconciled: false,
    financialsReconciled: false,
    documentsVerified: false,
  });
  const [selectedItem, setSelectedItem] = useState(null);

  const clearFeedback = () => setTimeout(() => setFeedback(null), 4000);

  const fetchData = useCallback(async () => {
    if (!selectedProjectId) return;
    setLoading(true);
    try {
      const res = await api.get(`/api/project-manager/closeout/${selectedProjectId}`);
      if (res.data?.success) {
        setData(res.data.data);
        const co = res.data.data.closeout || {};
        setChecklist({
          completionVerified: Boolean(co.completionVerified),
          qualityVerified: Boolean(co.qualityVerified),
          resourcesReconciled: Boolean(co.resourcesReconciled),
          financialsReconciled: Boolean(co.financialsReconciled),
          documentsVerified: Boolean(co.documentsVerified),
        });
        setClosureNotes(co.closureNotes || "");
      }
    } catch (err) {
      setFeedback({ type: "error", message: err.response?.data?.message || "Failed to load closeout data" });
      clearFeedback();
    } finally {
      setLoading(false);
    }
  }, [selectedProjectId]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleSaveChecklist = async () => {
    setSavingChecklist(true);
    try {
      await api.patch(`/api/project-manager/closeout/${selectedProjectId}/checklist`, { ...checklist, closureNotes });
      setFeedback({ type: "success", message: "Closeout checklist saved." });
      await fetchData();
    } catch (err) {
      setFeedback({ type: "error", message: err.response?.data?.message || "Failed to save checklist" });
    } finally {
      setSavingChecklist(false);
      clearFeedback();
    }
  };

  const handleCloseProject = async () => {
    setClosureConfirm(false);
    try {
      const res = await api.post(`/api/project-manager/closeout/${selectedProjectId}/close`, { closureNotes });
      if (res.data?.success) {
        setFeedback({ type: "success", message: "Project formally closed!" });
        await fetchData();
      }
    } catch (err) {
      setFeedback({ type: "error", message: err.response?.data?.message || "Failed to close project" });
    }
    clearFeedback();
  };

  const fmt = (n) => Number(n || 0).toLocaleString();
  const currency = data?.project?.currency || "ETB";

  if (!selectedProjectId) {
    return (
      <div className="space-y-6">
        <PageHeader title="Project Closeout" subtitle="Select a project to begin the closeout process." />
        <div className="flex items-center justify-center h-64 text-slate-400 text-sm">Please select a project.</div>
      </div>
    );
  }

  const Skeleton = () => <div className="space-y-3">{[...Array(4)].map((_, i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />)}</div>;

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Project Closeout" subtitle="Loading closeout data..." />
        <Skeleton />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Project Closeout" subtitle="Unable to load closeout data." />
        <div className="flex items-center justify-center h-48 text-slate-400 text-sm">No data available.</div>
      </div>
    );
  }

  const isClosed = Boolean(data.project?.closedAt);
  const cr = data.completionReview || {};
  const qd = data.qualityAndDefects || {};
  const rr = data.resourceReconciliation || {};
  const fc = data.financialCloseout || {};
  const hd = data.handoverDocuments || [];

  // ── Columns ──
  const activityCols = [
    { key: "taskName", label: "Activity", render: (r) => <span className="font-bold text-sm">{r.taskName}</span> },
    { key: "milestone", label: "Milestone", render: (r) => r.milestone?.milestoneName || "—" },
    { key: "assignedTo", label: "Assigned To", render: (r) => r.assignedTo?.fullName || "—" },
    { key: "status", label: "Status", render: (r) => <StatusBadge status={r.status} /> },
    { key: "progressPercent", label: "Progress", render: (r) => `${r.progressPercent || 0}%` },
  ];

  const milestoneCols = [
    { key: "milestoneName", label: "Milestone", render: (r) => <span className="font-bold text-sm">{r.milestoneName}</span> },
    { key: "status", label: "Status", render: (r) => <StatusBadge status={r.status} /> },
    { key: "progressPercent", label: "Progress", render: (r) => `${r.progressPercent || 0}%` },
    { key: "dueDate", label: "Due Date", render: (r) => r.dueDate ? new Date(r.dueDate).toLocaleDateString() : "—" },
  ];

  const inspectionCols = [
    { key: "inspectionNumber", label: "Ref", render: (r) => <span className="font-mono text-xs font-bold">{r.inspectionNumber || "—"}</span> },
    { key: "title", label: "Title", render: (r) => <span className="font-bold text-sm">{r.title}</span> },
    { key: "inspectionType", label: "Type", render: (r) => <StatusBadge status={r.inspectionType || "ROUTINE"} /> },
    { key: "status", label: "Status", render: (r) => <StatusBadge status={r.status || "PENDING"} /> },
    { key: "inspectedDate", label: "Date", render: (r) => r.inspectedDate ? new Date(r.inspectedDate).toLocaleDateString() : "—" },
  ];

  const defectCols = [
    { key: "title", label: "Issue", render: (r) => <span className="font-bold text-sm">{r.title}</span> },
    { key: "category", label: "Category", render: (r) => <StatusBadge status={r.category || "OTHER"} /> },
    { key: "severity", label: "Severity", render: (r) => <StatusBadge status={r.severity || "MEDIUM"} /> },
    { key: "status", label: "Status", render: (r) => <StatusBadge status={r.status || "OPEN"} /> },
  ];

  const docCols = [
    { key: "title", label: "Document", render: (r) => <span className="font-bold text-sm">{r.title}</span> },
    { key: "category", label: "Category", render: (r) => <StatusBadge status={r.category || "OTHER"} /> },
    { key: "uploadedBy", label: "Uploaded By", render: (r) => r.uploadedBy?.fullName || "—" },
    { key: "createdAt", label: "Date", render: (r) => r.createdAt ? new Date(r.createdAt).toLocaleDateString() : "—" },
    { key: "reviewStatus", label: "Status", render: (r) => <StatusBadge status={r.reviewStatus || "PENDING"} /> },
    {
      key: "actions",
      label: "",
      render: (r) => r.fileUrl ? (
        <a href={r.fileUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 dark:text-cyan-400 text-xs font-bold hover:underline">View</a>
      ) : null,
    },
  ];

  const equipCols = [
    { key: "name", label: "Equipment", render: (r) => <span className="font-bold text-sm">{r.name}</span> },
    { key: "equipmentType", label: "Type", render: (r) => r.equipmentType || "—" },
    { key: "status", label: "Status", render: (r) => <StatusBadge status={r.status || "—"} /> },
    { key: "condition", label: "Condition", render: (r) => r.condition || "—" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Project Closeout"
        subtitle={isClosed ? `Project formally closed on ${new Date(data.project.closedAt).toLocaleDateString()}` : "Complete all closeout steps before formally closing the project."}
      />

      {feedback && (
        <div className={`px-4 py-3 rounded-xl text-sm font-semibold ${feedback.type === "success" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800" : "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300 border border-red-200 dark:border-red-800"}`}>
          {feedback.message}
        </div>
      )}

      {/* Blockers warning */}
      {!isClosed && data.blockers && data.blockers.length > 0 && (
        <div className="p-4 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/20">
          <div className="flex items-center gap-2 mb-2">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            <span className="text-sm font-bold text-amber-700 dark:text-amber-300">Closure Blockers</span>
          </div>
          <ul className="list-disc list-inside text-xs text-amber-700 dark:text-amber-300 space-y-1">
            {data.blockers.map((b, i) => <li key={i}>{b}</li>)}
          </ul>
        </div>
      )}

      <Tabs tabs={CLOSEOUT_TABS} activeTab={activeTab} onChange={setActiveTab} />

      {/* ── Tab 1: Completion Review ── */}
      {activeTab === "completion" && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <StatisticsCard title="Total Activities" value={cr.totalActivities || 0} icon={ClipboardCheck} />
            <StatisticsCard title="Completed" value={cr.completedActivities || 0} icon={CheckCircle2} color="emerald" />
            <StatisticsCard title="Incomplete" value={cr.incompleteActivities?.length || 0} icon={AlertTriangle} color="amber" />
            <StatisticsCard title="Milestones" value={cr.milestones?.length || 0} icon={Calendar} />
          </div>
          {cr.milestones && cr.milestones.length > 0 && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <h3 className="text-sm font-bold mb-3">Milestones</h3>
              <DataTable columns={milestoneCols} data={cr.milestones} emptyMessage="No milestones." />
            </div>
          )}
          {cr.incompleteActivities && cr.incompleteActivities.length > 0 && (
            <div className="rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/10 p-5">
              <h3 className="text-sm font-bold text-amber-700 dark:text-amber-300 mb-3">Incomplete Activities ({cr.incompleteActivities.length})</h3>
              <DataTable columns={activityCols} data={cr.incompleteActivities} emptyMessage="All activities completed." />
            </div>
          )}
        </div>
      )}

      {/* ── Tab 2: Quality & Defects ── */}
      {activeTab === "quality" && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <StatisticsCard title="Total Inspections" value={qd.inspections?.length || 0} icon={Shield} />
            <StatisticsCard title="Issues / Defects" value={qd.issues?.length || 0} icon={AlertTriangle} color="amber" />
            <StatisticsCard title="Unresolved" value={qd.unresolvedCount || 0} icon={XCircle} color="red" />
          </div>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <h3 className="text-sm font-bold mb-3">Quality Inspections</h3>
            <DataTable columns={inspectionCols} data={qd.inspections || []} emptyMessage="No quality inspections recorded." />
          </div>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <h3 className="text-sm font-bold mb-3">Issues & Defects</h3>
            <DataTable columns={defectCols} data={qd.issues || []} emptyMessage="No issues or defects found." />
          </div>
        </div>
      )}

      {/* ── Tab 3: Resource Reconciliation ── */}
      {activeTab === "resources" && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <StatisticsCard title="Materials Delivered" value={fmt(rr.totalDeliveredMaterials)} icon={Boxes} />
            <StatisticsCard title="Materials Consumed" value={fmt(rr.totalConsumedMaterials)} icon={Boxes} color="blue" />
            <StatisticsCard title="Materials Returned" value={fmt(rr.totalReturnedMaterials)} icon={Boxes} color="emerald" />
            <StatisticsCard title="Remaining Stock Est." value={fmt(rr.remainingStockEstimate)} icon={Boxes} color="amber" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <h3 className="text-sm font-bold mb-2">Material Summary</h3>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between"><span className="text-slate-500">Damaged Materials:</span><span className="font-bold text-red-600">{fmt(rr.totalDamagedMaterials)}</span></div>
              </div>
            </div>
            <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <h3 className="text-sm font-bold mb-2">Equipment Summary</h3>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between"><span className="text-slate-500">Total Equipment:</span><span className="font-bold">{rr.equipments?.length || 0}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Not Returned:</span><span className="font-bold text-amber-600">{rr.unreturnedEquipmentCount || 0}</span></div>
              </div>
            </div>
          </div>
          {rr.equipments && rr.equipments.length > 0 && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <h3 className="text-sm font-bold mb-3">Equipment List</h3>
              <DataTable columns={equipCols} data={rr.equipments} emptyMessage="No equipment records." />
            </div>
          )}
        </div>
      )}

      {/* ── Tab 4: Financial Closeout ── */}
      {activeTab === "financial" && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <StatisticsCard title="Approved Budget" value={`${fmt(fc.approvedBudget)} ${currency}`} icon={DollarSign} />
            <StatisticsCard title="Actual Expenses" value={`${fmt(fc.actualExpenses)} ${currency}`} icon={DollarSign} color="blue" />
            <StatisticsCard title="Committed Costs" value={`${fmt(fc.committedCosts)} ${currency}`} icon={DollarSign} color="amber" />
            <StatisticsCard title="Remaining Budget" value={`${fmt(fc.remainingBudget)} ${currency}`} icon={DollarSign} color={fc.remainingBudget >= 0 ? "emerald" : "red"} />
          </div>
          <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <h3 className="text-sm font-bold mb-4">Financial Summary</h3>
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-600 dark:text-slate-400">Approved Budget</span>
                <span className="font-bold">{fmt(fc.approvedBudget)} {currency}</span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-600 dark:text-slate-400">Actual Expenses</span>
                <span className="font-bold text-blue-600 dark:text-cyan-400">{fmt(fc.actualExpenses)} {currency}</span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-600 dark:text-slate-400">Committed Costs</span>
                <span className="font-bold text-amber-600">{fmt(fc.committedCosts)} {currency}</span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-600 dark:text-slate-400">Budget Variance</span>
                <span className={`font-bold ${fc.variance >= 0 ? "text-emerald-600" : "text-red-600"}`}>{fc.variance >= 0 ? "+" : ""}{fmt(fc.variance)} {currency}</span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-slate-600 dark:text-slate-400 font-bold">Remaining Budget</span>
                <span className={`text-lg font-black ${fc.remainingBudget >= 0 ? "text-emerald-600" : "text-red-600"}`}>{fmt(fc.remainingBudget)} {currency}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Tab 5: Handover Documents ── */}
      {activeTab === "documents" && (
        <div className="space-y-4">
          <DataTable columns={docCols} data={hd} emptyMessage="No handover documents uploaded yet." />
        </div>
      )}

      {/* ── Tab 6: Project Closure ── */}
      {activeTab === "closure" && (
        <div className="space-y-5">
          {isClosed ? (
            <div className="p-6 rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/20 text-center">
              <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-3" />
              <h3 className="text-lg font-black text-emerald-700 dark:text-emerald-300">Project Formally Closed</h3>
              <p className="text-sm text-emerald-600 dark:text-emerald-400 mt-1">Closed on {new Date(data.project.closedAt).toLocaleDateString()}</p>
              {data.project.closureNotes && <p className="text-xs text-slate-600 dark:text-slate-300 mt-3 max-w-md mx-auto">"{data.project.closureNotes}"</p>}
            </div>
          ) : (
            <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <h3 className="text-sm font-bold mb-5">Closeout Verification Checklist</h3>
              <div className="space-y-3">
                {[
                  { key: "completionVerified", label: "All activities and milestones reviewed and verified" },
                  { key: "qualityVerified", label: "Quality inspections and defect resolution confirmed" },
                  { key: "resourcesReconciled", label: "Material and equipment reconciliation completed" },
                  { key: "financialsReconciled", label: "Financial records and expenses reconciled" },
                  { key: "documentsVerified", label: "Handover documents reviewed and complete" },
                ].map((item) => (
                  <label key={item.key} className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer transition-colors">
                    <input type="checkbox" checked={checklist[item.key]} onChange={(e) => setChecklist((p) => ({ ...p, [item.key]: e.target.checked }))} className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500/40" />
                    <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">{item.label}</span>
                  </label>
                ))}
              </div>
              <div className="mt-5">
                <FormField label="Closure Notes">
                  <textarea value={closureNotes} onChange={(e) => setClosureNotes(e.target.value)} rows={3} placeholder="Add any final notes about the project closure..." className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" />
                </FormField>
              </div>
              <div className="flex items-center gap-3 mt-5">
                <button onClick={handleSaveChecklist} disabled={savingChecklist} className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold transition-colors disabled:opacity-50">
                  {savingChecklist ? "Saving..." : "Save Checklist"}
                </button>
                <button onClick={() => setClosureConfirm(true)} disabled={!data.canClose} className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
                  Close Project
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <ConfirmDialog isOpen={closureConfirm} onClose={() => setClosureConfirm(false)} onConfirm={handleCloseProject} title="Formally Close Project" message={`This will permanently mark "${data?.project?.projectName}" as COMPLETED. This action cannot be undone. Are you sure all closeout requirements have been met?`} confirmLabel="Yes, Close Project" variant="warning" />
    </div>
  );
}
