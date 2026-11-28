// features/material-requests/se/CancelRequestDialog.jsx
import React, { useState } from "react";
import { ConfirmDialog, FIELD, FormField } from "../../../components/common/index.js";

export default function CancelRequestDialog({ request, loading, onClose, onConfirm }) {
  const [reason, setReason] = useState("");

  return (
    <ConfirmDialog
      isOpen
      type="danger"
      title="Cancel this requisition?"
      message={`Requisition #${request.number} will be withdrawn from the project manager's queue.`}
      confirmLabel="Cancel requisition"
      cancelLabel="Keep it"
      loading={loading}
      onClose={onClose}
      onConfirm={() => onConfirm(reason.trim())}
    >
      <FormField label="Reason (optional)">
        <input
          type="text"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="e.g. Schedule revised, materials no longer needed"
          className={`${FIELD} w-full`}
        />
      </FormField>
    </ConfirmDialog>
  );
}