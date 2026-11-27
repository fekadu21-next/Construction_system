import React, { useState, useEffect, useCallback } from "react";
import {
  ShieldCheck,
  AlertTriangle,
  Plus,
  Eye,
  Search,
  RefreshCw,
  CheckCircle2,
  ClipboardCheck,
  XCircle,
} from "lucide-react";
import {
  PageHeader,
  StatisticsCard,
  StatusBadge,
  DataTable,
  Tabs,
  DetailDrawer,
  CreateEditModal,
  FormField,
} from "../../components/common/index.js";
import { useProjectContext } from "../../contexts/ProjectContext.jsx";
import siteEngineerService from "../../services/site-engineer/siteEngineerService.js";

const INSPECTION_TYPES = [
  { value: "ROUTINE", label: "Routine Inspection" },
  { value: "MILESTONE", label: "Milestone Inspection" },
  { value: "FINAL", label: "Final Inspection" },
  { value: "SAFETY_AUDIT", label: "Safety Audit" },
];

const INSPECTION_STATUSES = [
  { value: "PENDING", label: "Pending" },
  { value: "PASSED", label: "Passed" },
  { value: "FAILED", label: "Failed" },
  { value: "CONDITIONAL", label: "Conditional Pass" },
];

const ISSUE_CATEGORIES = [
  { value: "SAFETY", label: "Safety Incident" },
  { value: "QUALITY", label: "Quality Defect" },
  { value: "DELAY", label: "Schedule Delay" },
  { value: "MATERIAL_SHORTAGE", label: "Material Shortage" },
  { value: "EQUIPMENT_BREAKDOWN", label: "Equipment Breakdown" },
  { value: "OTHER", label: "Other" },
];

const SEVERITIES = [
  { value: "LOW", label: "Low" },
  { value: "MEDIUM", label: "Medium" },
  { value: "HIGH", label: "High" },
  { value: "CRITICAL", label: "Critical" },
];

export default function SEQualitySafetyPage() {
  const { selectedProjectId } = useProjectContext();
  const [activeTab, setActiveTab] = useState("inspections");
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const [inspections, setInspections] = useState([]);
  const [issues, setIssues] = useState([]);
  const [search, setSearch] = useState("");
  const [selectedItem, setSelectedItem] = useState(null);

  const [inspModal, setInspModal] = useState({
    isOpen: false,
    title: "",
    inspectionType: "ROUTINE",
    status: "PASSED",
    findings: "",
    correctiveActionRequired: false,
    submitting: false,
  });

  const [issueModal, setIssueModal] = useState({
    isOpen: false,
    title: "",
    category: "SAFETY",
    severity: "MEDIUM",
    location: "",
    description: "",
    submitting: false,
  });

  const clearFeedback = () => setTimeout(() => setFeedback(null), 4000);

  const fetchData = useCallback(async () => {
    if (!selectedProjectId) return;
    setLoading(true);
    const res = await siteEngineerService.getQualityAndSafety(selectedProjectId);
    if (res.success && res.data) {
      setInspections(res.data.inspections || []);
      setIssues(res.data.issues || []);
    } else {
      setFeedback({ type: "error", message: res.error || "Failed to load quality and safety records." });
      clearFeedback();
    }
    setLoading(false);
  }, [selectedProjectId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleCreateInspection = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    if (!inspModal.title.trim()) {
      setFeedback({ type: "error", message: "Inspection title is required." });
      clearFeedback();
      return;
    }
    setInspModal((p) => ({ ...p, submitting: true }));
    const res = await siteEngineerService.createInspection(selectedProjectId, {
      title: inspModal.title,
      inspectionType: inspModal.inspectionType,
      status: inspModal.status,
      findings: inspModal.findings,
      correctiveActionRequired: inspModal.correctiveActionRequired,
    });
    if (res.success) {
      setFeedback({ type: "success", message: "Quality inspection recorded successfully." });
      setInspModal({ isOpen: false, title: "", inspectionType: "ROUTINE", status: "PASSED", findings: "", correctiveActionRequired: false, submitting: false });
      await fetchData();
    } else {
      setFeedback({ type: "error", message: res.error || "Failed to record inspection." });
      setInspModal((p) => ({ ...p, submitting: false }));
    }
    clearFeedback();
  };

  const handleReportIssue = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    if (!issueModal.title.trim() || !issueModal.description.trim()) {
      setFeedback({ type: "error", message: "Issue title and description are required." });
      clearFeedback();
      return;
    }
    setIssueModal((p) => ({ ...p, submitting: true }));
    const res = await siteEngineerService.reportIssue(selectedProjectId, {
      title: issueModal.title,
      category: issueModal.category,
      severity: issueModal.severity,
      location: issueModal.location,
      description: issueModal.description,
    });
    if (res.success) {
      setFeedback({ type: "success", message: "Issue reported to Project Manager." });
      setIssueModal({ isOpen: false, title: "", category: "SAFETY", severity: "MEDIUM", location: "", description: "", submitting: false });
      await fetchData();
    } else {
      setFeedback({ type: "error", message: res.error || "Failed to report issue." });
      setIssueModal((p) => ({ ...p, submitting: false }));
    }
    clearFeedback();
  };

  const tabs = [
    { id: "inspections", label: "Quality Inspections", icon: ShieldCheck, count: inspections.length || undefined },
    { id: "issues", label: "Safety & Site Issues", icon: AlertTriangle, count: issues.length || undefined },
  ];

  const filteredInspections = inspections.filter((i) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (i.title || "").toLowerCase().includes(q) || (i.inspectionNumber || "").toLowerCase().includes(q) || (i.findings || "").toLowerCase().includes(q);
  });

  const filteredIssues = issues.filter((i) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (i.title || "").toLowerCase().includes(q) || (i.description || "").toLowerCase().includes(q) || (i.category || "").toLowerCase().includes(q);
  });

  const inspCols = [
    { key: "inspectionNumber", label: "Ref #", render: (r) => <span className="font-mono text-xs font-bold">{r.inspectionNumber || "—"}</span> },
    { key: "title", label: "Inspection Title", render: (r) => <span className="font-bold text-sm">{r.title}</span> },
    { key: "inspectionType", label: "Type", render: (r) => <StatusBadge status={r.inspectionType || "ROUTINE"} /> },
    { key: "status", label: "Result", render: (r) => <StatusBadge status={r.status || "PENDING"} /> },
    { key: "inspectedDate", label: "Date", render: (r) => r.inspectedDate ? new Date(r.inspectedDate).toLocaleDateString() : "—" },
    { key: "inspector", label: "Inspector", render: (r) => r.inspector?.fullName || r.createdBy?.fullName || "—" },
    {
      key: "actions",
      label: "",
      render: (r) => (
        <button onClick={() => setSelectedItem({ type: "inspection", data: r })} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-blue-600 dark:text-cyan-400">
          <Eye className="w-4 h-4" />
        </button>
      ),
    },
  ];

  const issueCols = [
    { key: "title", label: "Issue / Incident", render: (r) => <span className="font-bold text-sm">{r.title}</span> },
    { key: "category", label: "Category", render: (r) => <StatusBadge status={r.category || "OTHER"} /> },
    { key: "severity", label: "Severity", render: (r) => <StatusBadge status={r.severity || "MEDIUM"} /> },
    { key: "status", label: "Status", render: (r) => <StatusBadge status={r.status || "OPEN"} /> },
    { key: "incidentDate", label: "Date", render: (r) => r.incidentDate ? new Date(r.incidentDate).toLocaleDateString() : "—" },
    {
      key: "actions",
      label: "",
      render: (r) => (
        <button onClick={() => setSelectedItem({ type: "issue", data: r })} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-blue-600 dark:text-cyan-400">
          <Eye className="w-4 h-4" />
        </button>
      ),
    },
  ];

  if (!selectedProjectId) {
    return (
      <div className="space-y-6">
        <PageHeader title="Quality & Safety" subtitle="Select a project from the top bar to manage quality inspections and safety issues." />
        <div className="flex items-center justify-center h-64 text-slate-400 text-sm">Please select a project.</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <PageHeader title="Quality & Safety" subtitle="Record site quality inspections, report safety incidents, and track corrective actions." />
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setInspModal((p) => ({ ...p, isOpen: true }))}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition-colors"
          >
            <Plus className="w-4 h-4" />
            Record Inspection
          </button>
          <button
            onClick={() => setIssueModal((p) => ({ ...p, isOpen: true }))}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-xs transition-colors"
          >
            <AlertTriangle className="w-4 h-4" />
            Report Issue
          </button>
        </div>
      </div>

      {feedback && (
        <div className={`px-4 py-3 rounded-xl text-sm font-semibold ${feedback.type === "success" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800" : "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300 border border-red-200 dark:border-red-800"}`}>
          {feedback.message}
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatisticsCard title="Total Inspections" value={inspections.length} icon={ClipboardCheck} />
        <StatisticsCard title="Passed" value={inspections.filter((i) => i.status === "PASSED").length} icon={CheckCircle2} color="emerald" />
        <StatisticsCard title="Open Issues" value={issues.filter((i) => i.status === "OPEN" || i.status === "IN_PROGRESS").length} icon={AlertTriangle} color="amber" />
        <StatisticsCard title="Safety Incidents" value={issues.filter((i) => i.category === "SAFETY").length} icon={XCircle} color="red" />
      </div>

      <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder={activeTab === "inspections" ? "Search inspections..." : "Search safety & site issues..."}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          />
        </div>
        <button onClick={fetchData} className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300">
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[...Array(4)].map((_, i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />)}
        </div>
      ) : activeTab === "inspections" ? (
        <DataTable columns={inspCols} data={filteredInspections} emptyMessage="No quality inspections recorded yet." />
      ) : (
        <DataTable columns={issueCols} data={filteredIssues} emptyMessage="No safety or site issues reported yet." />
      )}

      {/* Record Inspection Modal */}
      <CreateEditModal
        isOpen={inspModal.isOpen}
        onClose={() => setInspModal((p) => ({ ...p, isOpen: false }))}
        title="Record Quality Inspection"
        onSubmit={handleCreateInspection}
        submitLabel={inspModal.submitting ? "Saving..." : "Save Inspection"}
      >
        <div className="space-y-4">
          <FormField label="Inspection Title" required>
            <input
              type="text"
              value={inspModal.title}
              onChange={(e) => setInspModal((p) => ({ ...p, title: e.target.value }))}
              placeholder="e.g., Foundation Rebar & Concrete Slump Check"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Inspection Type">
              <select
                value={inspModal.inspectionType}
                onChange={(e) => setInspModal((p) => ({ ...p, inspectionType: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              >
                {INSPECTION_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </FormField>
            <FormField label="Result Status">
              <select
                value={inspModal.status}
                onChange={(e) => setInspModal((p) => ({ ...p, status: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              >
                {INSPECTION_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </FormField>
          </div>
          <FormField label="Findings & Observations">
            <textarea
              value={inspModal.findings}
              onChange={(e) => setInspModal((p) => ({ ...p, findings: e.target.value }))}
              rows={3}
              placeholder="Describe inspection findings, measurements, or defects..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            />
          </FormField>
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={inspModal.correctiveActionRequired}
              onChange={(e) => setInspModal((p) => ({ ...p, correctiveActionRequired: e.target.checked }))}
              className="rounded border-slate-300 text-blue-600"
            />
            Corrective action required
          </label>
        </div>
      </CreateEditModal>

      {/* Report Issue Modal */}
      <CreateEditModal
        isOpen={issueModal.isOpen}
        onClose={() => setIssueModal((p) => ({ ...p, isOpen: false }))}
        title="Report Site Issue / Safety Incident"
        onSubmit={handleReportIssue}
        submitLabel={issueModal.submitting ? "Submitting..." : "Submit Issue"}
      >
        <div className="space-y-4">
          <FormField label="Issue Title" required>
            <input
              type="text"
              value={issueModal.title}
              onChange={(e) => setIssueModal((p) => ({ ...p, title: e.target.value }))}
              placeholder="e.g., Missing guardrail on 2nd floor scaffolding"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Category">
              <select
                value={issueModal.category}
                onChange={(e) => setIssueModal((p) => ({ ...p, category: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              >
                {ISSUE_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </FormField>
            <FormField label="Severity">
              <select
                value={issueModal.severity}
                onChange={(e) => setIssueModal((p) => ({ ...p, severity: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              >
                {SEVERITIES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </FormField>
          </div>
          <FormField label="Location on Site">
            <input
              type="text"
              value={issueModal.location}
              onChange={(e) => setIssueModal((p) => ({ ...p, location: e.target.value }))}
              placeholder="e.g., Block B, Level 2"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            />
          </FormField>
          <FormField label="Description" required>
            <textarea
              value={issueModal.description}
              onChange={(e) => setIssueModal((p) => ({ ...p, description: e.target.value }))}
              rows={3}
              placeholder="Provide detailed description of the issue, impact, and immediate actions taken..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            />
          </FormField>
        </div>
      </CreateEditModal>

      {/* Detail Drawer */}
      {selectedItem && (
        <DetailDrawer
          isOpen={true}
          onClose={() => setSelectedItem(null)}
          title={selectedItem.data?.title || "Record Details"}
        >
          {selectedItem.type === "inspection" ? (
            <div className="space-y-3 text-sm">
              <div><span className="font-bold text-slate-500 text-xs">Ref #:</span><p className="font-mono font-bold">{selectedItem.data.inspectionNumber}</p></div>
              <div><span className="font-bold text-slate-500 text-xs">Type:</span><div className="mt-1"><StatusBadge status={selectedItem.data.inspectionType} /></div></div>
              <div><span className="font-bold text-slate-500 text-xs">Status:</span><div className="mt-1"><StatusBadge status={selectedItem.data.status} /></div></div>
              <div><span className="font-bold text-slate-500 text-xs">Findings:</span><p className="whitespace-pre-wrap">{selectedItem.data.findings || "No findings recorded."}</p></div>
              <div><span className="font-bold text-slate-500 text-xs">Corrective Action Required:</span><p>{selectedItem.data.correctiveActionRequired ? "Yes" : "No"}</p></div>
            </div>
          ) : (
            <div className="space-y-3 text-sm">
              <div><span className="font-bold text-slate-500 text-xs">Category:</span><div className="mt-1"><StatusBadge status={selectedItem.data.category || "OTHER"} /></div></div>
              <div><span className="font-bold text-slate-500 text-xs">Severity:</span><div className="mt-1"><StatusBadge status={selectedItem.data.severity || "MEDIUM"} /></div></div>
              <div><span className="font-bold text-slate-500 text-xs">Status:</span><div className="mt-1"><StatusBadge status={selectedItem.data.status || "OPEN"} /></div></div>
              {selectedItem.data.location && <div><span className="font-bold text-slate-500 text-xs">Location:</span><p>{selectedItem.data.location}</p></div>}
              <div><span className="font-bold text-slate-500 text-xs">Description:</span><p className="whitespace-pre-wrap">{selectedItem.data.description || "—"}</p></div>
              {selectedItem.data.pmDecision && <div><span className="font-bold text-slate-500 text-xs">PM Decision:</span><p>{selectedItem.data.pmDecision}</p></div>}
              {selectedItem.data.correctiveAction && <div><span className="font-bold text-slate-500 text-xs">Corrective Action:</span><p>{selectedItem.data.correctiveAction}</p></div>}
            </div>
          )}
        </DetailDrawer>
      )}
    </div>
  );
}
