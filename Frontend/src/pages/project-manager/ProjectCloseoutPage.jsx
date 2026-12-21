import React, { useState } from "react";
import { AlertTriangle, Boxes, CheckCircle2, DollarSign, FileText, Lock, Shield } from "lucide-react";
import {
  ConfirmDialog,
  EmptyState,
  PageShell,
  RefreshButton,
  StatusBadge,
  Tabs,
} from "../../components/common/index.js";
import { formatDate } from "../../lib/format.js";
import { useCloseout } from "./closeout/useCloseout.js";
import CompletionTab from "./closeout/CompletionTab.jsx";
import QualityTab from "./closeout/QualityTab.jsx";
import ResourcesTab from "./closeout/ResourcesTab.jsx";
import FinancialTab from "./closeout/FinancialTab.jsx";
import DocumentsTab from "./closeout/DocumentsTab.jsx";
import ClosureTab from "./closeout/ClosureTab.jsx";

const CLOSEOUT_TABS = [
  { id: "completion", label: "Completion Review", icon: CheckCircle2 },
  { id: "quality", label: "Quality & Defects", icon: Shield },
  { id: "resources", label: "Resource Reconciliation", icon: Boxes },
  { id: "financial", label: "Financial Closeout", icon: DollarSign },
  { id: "documents", label: "Handover Documents", icon: FileText },
  { id: "closure", label: "Project Closure", icon: Lock },
];

function BlockersBanner({ blockers }) {
  return (
    <div className="p-4 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/20">
      <div className="flex items-center gap-2 mb-2">
        <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
        <span className="text-sm font-bold text-amber-700 dark:text-amber-300">Closure blockers</span>
      </div>
      <ul className="list-disc list-inside space-y-1 text-xs text-amber-700 dark:text-amber-300">
        {blockers.map((blocker, index) => (
          <li key={index}>{blocker}</li>
        ))}
      </ul>
    </div>
  );
}

export default function PMProjectCloseoutPage() {
  const [activeTab, setActiveTab] = useState("completion");
  const [confirmClose, setConfirmClose] = useState(false);
  const {
    selectedProjectId,
    query,
    data,
    project,
    isClosed,
    checklist,
    setChecklist,
    notes,
    setNotes,
    toast,
    dismissToast,
    busy,
    saveChecklist,
    closeProject,
  } = useCloseout();

  if (!selectedProjectId) {
    return (
      <PageShell title="Project Closeout" subtitle="Formal completion review and handover.">
        <EmptyState
          icon={Boxes}
          tone="neutral"
          title="No project selected"
          description="Choose a project from the project switcher to begin the closeout process."
        />
      </PageShell>
    );
  }

  const blockers = data?.blockers || [];
  const canClose = Boolean(data?.canClose);

  return (
    <PageShell
      title="Project Closeout"
      subtitle={
        isClosed
          ? `Project formally closed on ${formatDate(project?.closedAt)}.`
          : "Complete every closeout step before formally closing the project."
      }
      badge={isClosed ? <StatusBadge status="CLOSED" /> : null}
      actions={<RefreshButton onClick={query.reload} loading={query.loading} />}
      toast={toast}
      onDismissToast={dismissToast}
      query={query}
    >
      {!isClosed && blockers.length > 0 && <BlockersBanner blockers={blockers} />}

      <Tabs tabs={CLOSEOUT_TABS} activeTab={activeTab} onChange={setActiveTab} label="Closeout sections" />

      {activeTab === "completion" && <CompletionTab review={data?.completionReview} />}
      {activeTab === "quality" && <QualityTab quality={data?.qualityAndDefects} />}
      {activeTab === "resources" && <ResourcesTab resources={data?.resourceReconciliation} />}
      {activeTab === "financial" && (
        <FinancialTab financial={data?.financialCloseout} currency={project?.currency || "ETB"} />
      )}
      {activeTab === "documents" && <DocumentsTab documents={data?.handoverDocuments} />}
      {activeTab === "closure" && (
        <ClosureTab
          isClosed={isClosed}
          project={project}
          canClose={canClose}
          checklist={checklist}
          onToggle={(key, value) => setChecklist((prev) => ({ ...prev, [key]: value }))}
          notes={notes}
          onNotesChange={setNotes}
          onSave={saveChecklist}
          onRequestClose={() => setConfirmClose(true)}
          busy={busy}
        />
      )}

      <ConfirmDialog
        isOpen={confirmClose}
        onClose={() => setConfirmClose(false)}
        onConfirm={() => {
          setConfirmClose(false);
          closeProject();
        }}
        title="Formally close project"
        message={`This permanently marks “${project?.projectName || "this project"}” as completed and cannot be undone. Make sure all closeout requirements have been met.`}
        confirmLabel="Yes, close project"
        type="warning"
        loading={busy}
      />
    </PageShell>
  );
}