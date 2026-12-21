import React, { useState } from "react";
import { AlertTriangle, Plus, ShieldCheck } from "lucide-react";
import {
  Button,
  EmptyState,
  PageShell,
  RefreshButton,
  StatGrid,
  Tabs,
} from "../../components/common/index.js";
import { useQualitySafety } from "./quality-safety/useQualitySafety.js";
import InspectionTable from "./quality-safety/InspectionTable.jsx";
import IssueTable from "./quality-safety/IssueTable.jsx";
import RecordDrawer from "./quality-safety/RecordDrawer.jsx";
import { InspectionModal, IssueModal } from "./quality-safety/RecordModals.jsx";

export default function SEQualitySafetyPage() {
  const [activeTab, setActiveTab] = useState("inspections");
  const {
    selectedProjectId,
    query,
    inspections,
    issues,
    kpis,
    dialog,
    toast,
    dismissToast,
    busy,
    createInspection,
    reportIssue,
  } = useQualitySafety();

  if (!selectedProjectId) {
    return (
      <PageShell title="Quality & Safety" subtitle="Inspections, defects and safety incidents.">
        <EmptyState
          icon={ShieldCheck}
          tone="neutral"
          title="No project selected"
          description="Choose a project from the project switcher to manage quality and safety records."
        />
      </PageShell>
    );
  }

  const submitInspection = async (payload) => {
    if (await createInspection(payload)) dialog.close();
  };

  const submitIssue = async (payload) => {
    if (await reportIssue(payload)) dialog.close();
  };

  const tabs = [
    { id: "inspections", label: "Quality inspections", icon: ShieldCheck, count: inspections.length || undefined },
    { id: "issues", label: "Safety & site issues", icon: AlertTriangle, count: issues.length || undefined },
  ];

  return (
    <PageShell
      title="Quality & Safety"
      subtitle="Record quality inspections, report safety incidents, and track corrective actions."
      actions={
        <>
          <RefreshButton onClick={query.reload} loading={query.loading} />
          <Button icon={Plus} onClick={() => dialog.open("inspection")}>
            Record inspection
          </Button>
          <Button variant="warning" icon={AlertTriangle} onClick={() => dialog.open("issue")}>
            Report issue
          </Button>
        </>
      }
      toast={toast}
      onDismissToast={dismissToast}
      query={query}
    >
      <StatGrid items={kpis} />
      <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} label="Quality and safety sections" />

      {activeTab === "inspections" ? (
        <InspectionTable
          inspections={inspections}
          loading={query.loading}
          error={query.error}
          onRetry={query.reload}
          onView={(data) => dialog.open("view", { type: "inspection", data })}
        />
      ) : (
        <IssueTable
          issues={issues}
          loading={query.loading}
          error={query.error}
          onRetry={query.reload}
          onView={(data) => dialog.open("view", { type: "issue", data })}
        />
      )}

      {dialog.type === "inspection" && (
        <InspectionModal submitting={busy} onClose={dialog.close} onSubmit={submitInspection} />
      )}
      {dialog.type === "issue" && <IssueModal submitting={busy} onClose={dialog.close} onSubmit={submitIssue} />}
      {dialog.type === "view" && <RecordDrawer record={dialog.item} onClose={dialog.close} />}
    </PageShell>
  );
}