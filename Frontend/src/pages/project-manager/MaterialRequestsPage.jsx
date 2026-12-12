// pages/project-manager/MaterialRequestsPage.jsx
import React from "react";
import { Eye } from "lucide-react";
import { Button, PageShell, RefreshButton } from "../../components/common/index.js";
import { useProjectContext } from "../../contexts/ProjectContext.jsx";
import { useDialogState } from "../../hooks/useDialogState.js";
import { useServiceAction } from "../../hooks/useServiceAction.js";
import { useToast } from "../../hooks/useToast.js";
import {
  CAN_REVIEW,
  MaterialRequestDrawer,
  RequestStatCards,
  RequestsTable,
  ReviewRequestModal,
  useMaterialRequestList,
  useRequestDecisions,
} from "../../features/material-requests/index.js";
import { projectManagerService } from "../../services/project-manager/projectManagerService.js";

export default function PMMaterialRequestsPage({ embedded = false }) {
  const { projects } = useProjectContext();
  const list = useMaterialRequestList(projectManagerService);
  const { toast, show, dismiss } = useToast();
  const { run, busy } = useServiceAction({ toast: show, onDone: list.query.reload });
  const { decide } = useRequestDecisions(run);
  const dialog = useDialogState();

  const viewing = dialog.type === "view" ? dialog.item : null;
  const review = (request) => dialog.open("review", { request, decision: "APPROVE" });
  const finish = async (pending) => {
    if (await pending) dialog.close();
  };

  const renderActions = (request) => (
    <>
      <Button
        variant="outline"
        size="sm"
        icon={Eye}
        aria-label={`View requisition #${request.number}`}
        onClick={() => dialog.open("view", request)}
      />
      {CAN_REVIEW.has(request.status) && (
        <Button size="sm" onClick={() => review(request)}>
          Review
        </Button>
      )}
    </>
  );

  return (
    <PageShell
      embedded={embedded}
      title="Material Requests"
      subtitle="Review and track requisitions from your site engineers"
      actions={<RefreshButton onClick={list.query.reload} loading={list.query.loading} />}
      toast={toast}
      onDismissToast={dismiss}
      query={list.query}
    >
      <RequestStatCards
        counts={list.counts}
        active={list.filters.statusGroup}
        onSelect={list.setStatusGroup}
        pendingTitle="Pending approval"
      />

      <RequestsTable
        list={list}
        projects={projects}
        showRequester
        onOpen={(request) => dialog.open("view", request)}
        renderActions={renderActions}
      />

      <MaterialRequestDrawer
        request={viewing}
        showRequester
        onClose={dialog.close}
        actions={
          viewing && CAN_REVIEW.has(viewing.status) ? (
            <Button onClick={() => review(viewing)}>Make decision</Button>
          ) : undefined
        }
      />

      {dialog.type === "review" && (
        <ReviewRequestModal
          key={dialog.item.request.id}
          request={dialog.item.request}
          initialDecision={dialog.item.decision}
          submitting={busy}
          onClose={dialog.close}
          onSubmit={(payload) => finish(decide(dialog.item.request, payload))}
        />
      )}
    </PageShell>
  );
}