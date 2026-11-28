import React, { useState } from "react";
import { CreateEditModal, FIELD, FormField } from "../../../components/common/index.js";

const DOC_CATEGORIES = [
  { value: "HANDOVER_REPORT", label: "Final handover report" },
  { value: "AS_BUILT_DRAWING", label: "As-built drawings" },
  { value: "INSPECTION_CERT", label: "Inspection certificate" },
  { value: "PHOTO_EVIDENCE", label: "Completion photographs" },
  { value: "OTHER", label: "Other handover document" },
];

export default function UploadDocumentModal({ submitting, onClose, onSubmit }) {
  const [values, setValues] = useState({
    title: "",
    category: "HANDOVER_REPORT",
    fileUrl: "",
    description: "",
  });
  const [error, setError] = useState(null);
  const set = (patch) => setValues((prev) => ({ ...prev, ...patch }));

  const submit = () => {
    if (!values.title.trim() || !values.fileUrl.trim()) {
      setError("Document title and file URL are required.");
      return;
    }
    setError(null);
    onSubmit({
      title: values.title.trim(),
      category: values.category,
      fileUrl: values.fileUrl.trim(),
      description: values.description.trim(),
    });
  };

  return (
    <CreateEditModal
      isOpen
      onClose={onClose}
      title="Upload handover document"
      subtitle="The document is submitted for project manager review."
      submitLabel="Submit document"
      submitting={submitting}
      onSubmit={submit}
    >
      <FormField label="Document title" required error={error}>
        <input
          type="text"
          value={values.title}
          onChange={(e) => set({ title: e.target.value })}
          placeholder="e.g. As-built structural drawings, final revision"
          className={`w-full ${FIELD}`}
        />
      </FormField>
      <FormField label="Category">
        <select value={values.category} onChange={(e) => set({ category: e.target.value })} className={`w-full ${FIELD}`}>
          {DOC_CATEGORIES.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </FormField>
      <FormField label="Document file URL" required helperText="Paste a link to the file in your document storage.">
        <input
          type="url"
          value={values.fileUrl}
          onChange={(e) => set({ fileUrl: e.target.value })}
          placeholder="https://storage.example.com/handover/as-built.pdf"
          className={`w-full ${FIELD}`}
        />
      </FormField>
      <FormField label="Notes">
        <textarea
          rows={2}
          value={values.description}
          onChange={(e) => set({ description: e.target.value })}
          placeholder="Optional notes for the project manager…"
          className={`w-full ${FIELD}`}
        />
      </FormField>
    </CreateEditModal>
  );
}