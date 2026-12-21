import React, { useState } from "react";
import { FileText, ListChecks, ShieldCheck, Upload } from "lucide-react";
import {
  Button,
  EmptyState,
  PageShell,
  RefreshButton,
  StatGrid,
  StatusBadge,
  Tabs,
} from "../../components/common/index.js";
import { formatDate } from "../../lib/format.js";
import { useProjectHandover } from "./project-handover/useProjectHandover.js";
import { ActivityTable, DocumentsTable, InspectionTable } from "./project-handover/HandoverTables.jsx";
import DefectsList from "./project-handover/DefectsList.jsx";
import UploadDocumentModal from "./project-handover/UploadDocumentModal.jsx";

export default function SEProjectHandoverPage() {
  const [activeTab, setActiveTab] = useState("completion");
  const {
    selectedProjectId,
    query,
    project,
    activities,
    inspections,
    defects,
    handoverDocs,
    isClosed,
    kpis,
    dialog,
    toast,
    dismissToast,
    busy,
    uploadDocument,
  } = useProjectHandover();

  if (!selectedProjectId) {
    return (
      <PageShell title="Project Handover" subtitle="Final completion, inspections and handover documents.">
        <EmptyState
          icon={FileText}
          tone="neutral"
          title="No project selected"
          description="Choose a project from the project switcher to prepare the handover."
        />
      </PageShell>
    );
  }

  const submitDocument = async (payload) => {
    if (await uploadDocument(payload)) dialog.close();
  };

  const tabs = [
    { id: "completion", label: "Final work completion", icon: ListChecks, count: activities.length || undefined },
    { id: "inspection", label: "Final inspection support", icon: ShieldCheck, count: inspections.length || undefined },
    { id: "documents", label: "Handover documents", icon: FileText, count: handoverDocs.length || undefined },
  ];

  const actions = (
    <>
      <RefreshButton onClick={query.reload} loading={query.loading} />
      {!isClosed && (
        <Button icon={Upload} onClick={() => dialog.open("upload")}>
          Upload document
        </Button>
      )}
    </>
  );

  return (
    <PageShell
      title="Project Handover"
      subtitle={
        isClosed
          ? `Project closed on ${formatDate(project?.closedAt)}. This view is read-only.`
          : "Confirm final work completion, support inspections, and upload handover documentation."
      }
      badge={isClosed ? <StatusBadge status="CLOSED" /> : null}
      actions={actions}
      toast={toast}
      onDismissToast={dismissToast}
      query={query}
    >
      <StatGrid items={kpis} />
      <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} label="Handover sections" />

      {activeTab === "completion" && (
        <ActivityTable
          activities={activities}
          loading={query.loading}
          error={query.error}
          onRetry={query.reload}
        />
      )}
      {activeTab === "inspection" && (
        <div className="space-y-5">
          <InspectionTable
            inspections={inspections}
            loading={query.loading}
            error={query.error}
            onRetry={query.reload}
          />
          <DefectsList defects={defects} />
        </div>
      )}
      {activeTab === "documents" && (
        <DocumentsTable
          documents={handoverDocs}
          loading={query.loading}
          error={query.error}
          onRetry={query.reload}
        />
      )}

      {dialog.type === "upload" && (
        <UploadDocumentModal submitting={busy} onClose={dialog.close} onSubmit={submitDocument} />
      )}
    </PageShell>
  );
}