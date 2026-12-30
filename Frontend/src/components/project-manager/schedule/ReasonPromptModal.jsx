import { useState } from "react";
import { fieldClass, Modal } from "../../schedule/scheduleUi.jsx";

export default function ReasonPromptModal({
  isDark,
  title,
  description,
  placeholder = "Write your notesâ€¦",
  confirmLabel = "Confirm",
  required = true,
  tone = "blue",
  submitting = false,
  submitError = "",
  onCancel,
  onSubmit,
}) {
  const [value, setValue] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async () => {
    if (required && !value.trim()) {
      setError("This field is required.");
      return;
    }
    setError("");
    await onSubmit(value.trim());
  };

  const confirmClass =
    tone === "rose"
      ? "bg-rose-600 hover:bg-rose-700"
      : tone === "emerald"
      ? "bg-emerald-600 hover:bg-emerald-700"
      : "bg-teal-600 hover:bg-teal-700";

  return (
    <Modal
      isDark={isDark}
      title={title}
      subtitle={description}
      onClose={onCancel}
      maxWidth="max-w-lg"
      footer={
        <>
          <button
            onClick={onCancel}
            className="px-3.5 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={submitting}
            className={`px-4 py-2 rounded-xl text-xs font-bold text-white disabled:opacity-60 ${confirmClass}`}
          >
            {submitting ? "Please waitâ€¦" : confirmLabel}
          </button>
        </>
      }
    >
      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
        Notes {required ? <span className="text-rose-500">*</span> : <span className="text-slate-400">(optional)</span>}
      </label>
      <textarea
        value={value}
        onChange={(event) => setValue(event.target.value)}
        rows={4}
        placeholder={placeholder}
        className={fieldClass(isDark)}
        autoFocus
      />
      {(error || submitError) && (
        <p className="text-xs font-semibold text-rose-500 mt-2">{error || submitError}</p>
      )}
    </Modal>
  );
}
