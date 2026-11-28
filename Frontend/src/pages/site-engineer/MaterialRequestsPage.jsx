// pages/site-engineer/MaterialRequestsPage.jsx
import React from "react";
import { Ban, Eye, Pencil, Plus } from "lucide-react";
import { Button, PageShell, RefreshButton } from "../../components/common/index.js";
import { useProjectContext } from "../../contexts/ProjectContext.jsx";
import { useDialogState } from "../../hooks/useDialogState.js";
import { useServiceAction } from "../../hooks/useServiceAction.js";
import { useToast } from "../../hooks/useToast.js";
import {
  CAN_CANCEL,
  CAN_EDIT,
  CancelRequestDialog,
  MaterialRequestDrawer,
  RequestFormModal,
  RequestStatCards,
  RequestsTable,
  useMaterialRequestList,
} from "../../features/material-requests/index.js";
import { siteEngineerService } from "../../services/site-engineer/siteEngineerService.js";

export default function SEMaterialRequestsPage({ embedded = false }) {
  const { projects } = useProjectContext();
  const list = useMaterialRequestList(siteEngineerService);
  const { toast, show, dismiss } = useToast();
  const { run, busy } = useServiceAction({ toast: show, onDone: list.query.reload });
  const dialog = useDialogState();

  const viewing = dialog.type === "view" ? dialog.item : null;
  const finish = async (pending) => {
    if (await pending) dialog.close();
  };

  const save = (payload) =>
    finish(
      dialog.item
        ? run(() => siteEngineerService.updateMaterialRequest(dialog.item.id, payload), {
            success: "Requisition updated.",
            failure: "Failed to update the requisition.",
          })
        : run(() => siteEngineerService.submitMaterialRequest(payload), {
            success: "Requisition submitted for Project Manager approval.",
            failure: "Failed to submit the requisition.",
          })
    );

  const cancel = (reason) =>
    finish(
      run(
        () =>
          siteEngineerService.cancelMaterialRequest(dialog.item.id, {
            cancellationReason: reason || "Cancelled by Site Engineer",
          }),
        { success: "Requisition cancelled.", failure: "Failed to cancel the requisition." }
      )
    );

  const renderActions = (request) => (
    <>
      <Button
        variant="outline"
        size="sm"
        icon={Eye}
        aria-label={`View requisition #${request.number}`}
        onClick={() => dialog.open("view", request)}
      />
      {CAN_EDIT.has(request.status) && (
        <Button
          variant="outline"
          size="sm"
          icon={Pencil}
          aria-label={`Edit requisition #${request.number}`}
          onClick={() => dialog.open("form", request)}
        />
      )}
      {CAN_CANCEL.has(request.status) && (
        <Button
          variant="outline-danger"
          size="sm"
          icon={Ban}
          aria-label={`Cancel requisition #${request.number}`}
          onClick={() => dialog.open("cancel", request)}
        />
      )}
    </>
  );

  return (
    <PageShell
      embedded={embedded}
      title="Material Requests"
      subtitle="Submit requisitions and track their approval"
      actions={
        <>
          <RefreshButton onClick={list.query.reload} loading={list.query.loading} />
          <Button icon={Plus} onClick={() => dialog.open("form", null)}>
            New request
          </Button>
        </>
      }
      toast={toast}
      onDismissToast={dismiss}
      query={list.query}
    >
      <RequestStatCards
        counts={list.counts}
        active={list.filters.statusGroup}
        onSelect={list.setStatusGroup}
        pendingTitle="Pending PM approval"
      />

      <RequestsTable
        list={list}
        projects={projects}
        emptyText="You haven't submitted any requisitions yet."
        onOpen={(request) => dialog.open("view", request)}
        renderActions={renderActions}
      />

      <MaterialRequestDrawer
        request={viewing}
        onClose={dialog.close}
        actions={
          viewing && CAN_EDIT.has(viewing.status) ? (
            <Button onClick={() => dialog.open("form", viewing)}>Edit requisition</Button>
          ) : undefined
        }
      />

      {dialog.type === "form" && (
        <RequestFormModal
          key={dialog.item?.id ?? "new"}
          request={dialog.item}
          projects={projects}
          submitting={busy}
          onClose={dialog.close}
          onSubmit={save}
        />
      )}

      {dialog.type === "cancel" && (
        <CancelRequestDialog request={dialog.item} loading={busy} onClose={dialog.close} onConfirm={cancel} />
      )}
    </PageShell>
  );
}