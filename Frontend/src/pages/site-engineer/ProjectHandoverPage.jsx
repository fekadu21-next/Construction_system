import React, { useState, useEffect, useCallback } from "react";
import {
  ClipboardCheck,
  ShieldCheck,
  FileText,
  Upload,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  ExternalLink,
  ListChecks,
} from "lucide-react";
import {
  PageHeader,
  StatisticsCard,
  StatusBadge,
  DataTable,
  Tabs,
  CreateEditModal,
  FormField,
} from "../../components/common/index.js";
import { useProjectContext } from "../../contexts/ProjectContext.jsx";
import siteEngineerService from "../../services/site-engineer/siteEngineerService.js";

const DOC_CATEGORIES = [
  { value: "HANDOVER_REPORT", label: "Final Handover Report" },
  { value: "AS_BUILT_DRAWING", label: "As-Built Drawings" },
  { value: "INSPECTION_CERT", label: "Inspection Certificate" },
  { value: "PHOTO_EVIDENCE", label: "Completion Photographs" },
  { value: "OTHER", label: "Other Handover Document" },
];

export default function SEProjectHandoverPage() {
  const { selectedProjectId } = useProjectContext();
  const [activeTab, setActiveTab] = useState("completion");
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const [docModal, setDocModal] = useState({
    isOpen: false,
    title: "",
    category: "HANDOVER_REPORT",
    fileUrl: "",
    description: "",
    submitting: false,
  });

  const clearFeedback = () => setTimeout(() => setFeedback(null), 4000);

  const fetchData = useCallback(async () => {
    if (!selectedProjectId) return;
    setLoading(true);
    const res = await siteEngineerService.getHandoverOverview(selectedProjectId);
    if (res.success && res.data) {
      setData(res.data);
    } else {
      setFeedback({ type: "error", message: res.error || "Failed to load handover overview." });
      clearFeedback();
    }
    setLoading(false);
  }, [selectedProjectId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleUploadDoc = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    if (!docModal.title.trim() || !docModal.fileUrl.trim()) {
      setFeedback({ type: "error", message: "Document title and file URL are required." });
      clearFeedback();
      return;
    }
    setDocModal((p) => ({ ...p, submitting: true }));
    const res = await siteEngineerService.uploadHandoverDocument(selectedProjectId, {
      title: docModal.title,
      category: docModal.category,
      fileUrl: docModal.fileUrl,
      description: docModal.description,
    });
    if (res.success) {
      setFeedback({ type: "success", message: "Handover document submitted for PM review." });
      setDocModal({ isOpen: false, title: "", category: "HANDOVER_REPORT", fileUrl: "", description: "", submitting: false });
      await fetchData();
    } else {
      setFeedback({ type: "error", message: res.error || "Failed to upload document." });
      setDocModal((p) => ({ ...p, submitting: false }));
    }
    clearFeedback();
  };

  if (!selectedProjectId) {
    return (
      <div className="space-y-6">
        <PageHeader title="Project Handover" subtitle="Select a project from the top bar to manage final completion and handover." />
        <div className="flex items-center justify-center h-64 text-slate-400 text-sm">Please select a project.</div>
      </div>
    );
  }

  const activities = data?.activities || [];
  const inspections = data?.inspections || [];
  const defects = data?.defects || [];
  const handoverDocs = data?.handoverDocs || [];
  const isClosed = Boolean(data?.project?.closedAt);

  const tabs = [
    { id: "completion", label: "Final Work Completion", icon: ListChecks, count: activities.length || undefined },
    { id: "inspection", label: "Final Inspection Support", icon: ShieldCheck, count: inspections.length || undefined },
    { id: "documents", label: "Handover Documents", icon: FileText, count: handoverDocs.length || undefined },
  ];

  const activityCols = [
    { key: "taskName", label: "Activity", render: (r) => <span className="font-bold text-sm">{r.taskName}</span> },
    { key: "milestone", label: "Milestone", render: (r) => r.milestone?.milestoneName || "—" },
    { key: "plannedQuantity", label: "Planned Qty", render: (r) => r.plannedQuantity ? `${r.plannedQuantity} ${r.unit || ""}` : "—" },
    { key: "progressPercent", label: "Progress", render: (r) => `${r.progressPercent || 0}%` },
    { key: "status", label: "Status", render: (r) => <StatusBadge status={r.status} /> },
  ];

  const inspCols = [
    { key: "inspectionNumber", label: "Ref #", render: (r) => <span className="font-mono text-xs font-bold">{r.inspectionNumber || "—"}</span> },
    { key: "title", label: "Inspection", render: (r) => <span className="font-bold text-sm">{r.title}</span> },
    { key: "inspectionType", label: "Type", render: (r) => <StatusBadge status={r.inspectionType || "ROUTINE"} /> },
    { key: "status", label: "Status", render: (r) => <StatusBadge status={r.status || "PENDING"} /> },
    { key: "findings", label: "Findings", render: (r) => <span className="text-xs line-clamp-2">{r.findings || "—"}</span> },
  ];

  const docCols = [
    { key: "title", label: "Document Title", render: (r) => <span className="font-bold text-sm">{r.title}</span> },
    { key: "category", label: "Category", render: (r) => <StatusBadge status={r.category || "OTHER"} /> },
    { key: "reviewStatus", label: "PM Review", render: (r) => <StatusBadge status={r.reviewStatus || "PENDING"} /> },
    { key: "createdAt", label: "Submitted", render: (r) => r.createdAt ? new Date(r.createdAt).toLocaleDateString() : "—" },
    {
      key: "fileUrl",
      label: "Link",
      render: (r) =>
        r.fileUrl ? (
          <a href={r.fileUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 dark:text-cyan-400 hover:underline">
            Open <ExternalLink className="w-3 h-3" />
          </a>
        ) : (
          "—"
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <PageHeader
          title="Project Handover"
          subtitle={isClosed ? `Project closed on ${new Date(data.project.closedAt).toLocaleDateString()} (Read-only)` : "Confirm final work completion, support inspections, and upload handover documentation."}
        />
        <div className="flex items-center gap-2 shrink-0">
          <button onClick={fetchData} className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300">
            <RefreshCw className="w-4 h-4" />
          </button>
          {!isClosed && (
            <button
              onClick={() => setDocModal((p) => ({ ...p, isOpen: true }))}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition-colors"
            >
              <Upload className="w-4 h-4" />
              Upload Handover Document
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div className={`px-4 py-3 rounded-xl text-sm font-semibold ${feedback.type === "success" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800" : "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300 border border-red-200 dark:border-red-800"}`}>
          {feedback.message}
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatisticsCard title="Assigned Activities" value={activities.length} icon={ClipboardCheck} />
        <StatisticsCard title="Completed Activities" value={activities.filter((a) => a.status === "COMPLETED").length} icon={CheckCircle2} color="emerald" />
        <StatisticsCard title="Open Defects" value={defects.filter((d) => d.status === "OPEN" || d.status === "IN_PROGRESS").length} icon={AlertTriangle} color="amber" />
        <StatisticsCard title="Handover Docs" value={handoverDocs.length} icon={FileText} color="blue" />
      </div>

      <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {loading ? (
        <div className="space-y-3">
          {[...Array(4)].map((_, i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />)}
        </div>
      ) : (
        <>
          {activeTab === "completion" && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="mb-3">
                <h3 className="text-sm font-bold">Assigned Activities Status</h3>
                <p className="text-xs text-slate-500">All assigned activities must be submitted and approved by the Project Manager before closeout.</p>
              </div>
              <DataTable columns={activityCols} data={activities} emptyMessage="No activities assigned to you on this project." />
            </div>
          )}

          {activeTab === "inspection" && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                <h3 className="text-sm font-bold mb-3">Project Inspections</h3>
                <DataTable columns={inspCols} data={inspections} emptyMessage="No inspections recorded yet." />
              </div>
              {defects.length > 0 && (
                <div className="rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50/40 dark:bg-amber-950/10 p-5">
                  <h3 className="text-sm font-bold text-amber-800 dark:text-amber-300 mb-3">Outstanding Quality & Defect Records ({defects.length})</h3>
                  <div className="space-y-2">
                    {defects.map((d) => (
                      <div key={d.id} className="flex items-center justify-between p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs">
                        <div>
                          <span className="font-bold text-sm">{d.title}</span>
                          <p className="text-slate-500 mt-0.5">{d.description}</p>
                        </div>
                        <StatusBadge status={d.status} />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === "documents" && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <DataTable columns={docCols} data={handoverDocs} emptyMessage="No handover documents uploaded yet." />
            </div>
          )}
        </>
      )}

      <CreateEditModal
        isOpen={docModal.isOpen}
        onClose={() => setDocModal((p) => ({ ...p, isOpen: false }))}
        title="Upload Handover Document"
        onSubmit={handleUploadDoc}
        submitLabel={docModal.submitting ? "Uploading..." : "Submit Document"}
      >
        <div className="space-y-4">
          <FormField label="Document Title" required>
            <input
              type="text"
              value={docModal.title}
              onChange={(e) => setDocModal((p) => ({ ...p, title: e.target.value }))}
              placeholder="e.g., As-Built Structural Drawings Rev Final"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            />
          </FormField>
          <FormField label="Category">
            <select
              value={docModal.category}
              onChange={(e) => setDocModal((p) => ({ ...p, category: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            >
              {DOC_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
          </FormField>
          <FormField label="Document File URL" required>
            <input
              type="url"
              value={docModal.fileUrl}
              onChange={(e) => setDocModal((p) => ({ ...p, fileUrl: e.target.value }))}
              placeholder="https://storage.example.com/handover/as-built.pdf"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            />
          </FormField>
          <FormField label="Notes / Description">
            <textarea
              value={docModal.description}
              onChange={(e) => setDocModal((p) => ({ ...p, description: e.target.value }))}
              rows={2}
              placeholder="Optional notes for the Project Manager..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            />
          </FormField>
        </div>
      </CreateEditModal>
    </div>
  );
}
