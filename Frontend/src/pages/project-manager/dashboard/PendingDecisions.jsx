// pages/project-manager/dashboard/PendingDecisions.jsx
import React, { useState } from "react";
import { ConfirmDialog, Button, EmptyState, SectionCard, Tabs } from "../../../components/common/index.js";
import { useDialogState } from "../../../hooks/useDialogState.js";
import MaterialRequestDrawer from "../../../features/material-requests/components/MaterialRequestDrawer.jsx";
import ReportDrawer from "../../../features/progress-reports/components/ReportDrawer.jsx";
import { RequestRow, ReportRow } from "./DecisionRows.jsx";
import ReviewRequestModal from "../../../features/material-requests/pm/ReviewRequestModal.jsx";
import ReviewReportModal from "./ReviewReportModal.jsx";

const MAX_ROWS = 4;

export default function PendingDecisions({
  requests,
  reports,
  busy,
  onApproveRequest,
  onDecideRequest,
  onReviewReport,
  className = "",
}) {
  const [tab, setTab] = useState("materials");
  const dialog = useDialogState();

  const isMaterials = tab === "materials";
  const total = isMaterials ? requests.length : reports.length;
  const noun = isMaterials ? "material requests" : "progress reports";

  // Close the dialog only when the service call succeeded.
  const finish = async (pending) => {
    if (await pending) dialog.close();
  };

  return (
    <>
      <SectionCard
        className={className}
        title="Pending decisions"
        headerRight={
          <Tabs
            size="sm"
            label="Decision type"
            activeTab={tab}
            onChange={setTab}
            tabs={[
              { id: "materials", label: "Materials", count: requests.length },
              { id: "reports", label: "Reports", count: reports.length },
            ]}
          />
        }
        footerLink={{
          to: isMaterials ? "/project-manager/material-requests" : "/project-manager/progress-reports",
          label: total > MAX_ROWS ? `View all ${total} ${noun}` : `Open ${noun}`,
        }}
      >
        {total === 0 ? (
          <EmptyState title={`All ${noun} reviewed`} description="Nothing is waiting for your decision." />
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {isMaterials
              ? requests.slice(0, MAX_ROWS).map((request) => (
                  <RequestRow
                    key={request.id}
                    request={request}
                    busy={busy}
                    onView={() => dialog.open("view-request", request)}
                    onApprove={() => dialog.open("approve", request)}
                    onModify={() => dialog.open("review-request", { request, decision: "PARTIAL_APPROVE" })}
                    onReject={() => dialog.open("review-request", { request, decision: "REJECT" })}
                  />
                ))
              : reports.slice(0, MAX_ROWS).map((report) => (
                  <ReportRow
                    key={report.id}
                    report={report}
                    onView={() => dialog.open("view-report", report)}
                    onReview={() => dialog.open("review-report", report)}
                  />
                ))}
          </ul>
        )}
      </SectionCard>

      <ConfirmDialog
        isOpen={dialog.type === "approve"}
        type="success"
        title="Approve this requisition?"
        message={`Requisition #${dialog.item?.number ?? ""} will be approved and sent to procurement.`}
        confirmLabel="Approve"
        loading={busy}
        onClose={dialog.close}
        onConfirm={() => finish(onApproveRequest(dialog.item))}
      />

      {dialog.type === "review-request" && (
        <ReviewRequestModal
          key={dialog.item.request.id}
          request={dialog.item.request}
          initialDecision={dialog.item.decision}
          submitting={busy}
          onClose={dialog.close}
          onSubmit={(payload) => finish(onDecideRequest(dialog.item.request, payload))}
        />
      )}

      {dialog.type === "review-report" && (
        <ReviewReportModal
          key={dialog.item.id}
          report={dialog.item}
          submitting={busy}
          onClose={dialog.close}
          onSubmit={(payload) => finish(onReviewReport(dialog.item, payload))}
        />
      )}

      <MaterialRequestDrawer
        request={dialog.type === "view-request" ? dialog.item : null}
        showRequester
        onClose={dialog.close}
        actions={
          <Button onClick={() => dialog.open("review-request", { request: dialog.item, decision: "APPROVE" })}>
            Review requisition
          </Button>
        }
      />

      <ReportDrawer
        report={dialog.type === "view-report" ? dialog.item : null}
        onClose={dialog.close}
        actions={<Button onClick={() => dialog.open("review-report", dialog.item)}>Review report</Button>}
      />
    </>
  );
}