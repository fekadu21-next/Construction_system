import { useState } from "react";
import { Send, UserPlus, X } from "lucide-react";

export default function RequestSiteEngineerModal({ project, onClose, onSubmit, submitting, error, isDark }) {
  const [numberOfEngineers, setNumberOfEngineers] = useState("1");
  const [requiredSkills, setRequiredSkills] = useState("");
  const [reason, setReason] = useState("");
  const [formError, setFormError] = useState("");

  if (!project) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const count = parseInt(numberOfEngineers, 10);
    if (!Number.isInteger(count) || count < 1 || count > 50) {
      setFormError("Enter a whole number between 1 and 50.");
      return;
    }
    if (!requiredSkills.trim()) {
      setFormError("Required skills are required.");
      return;
    }
    if (!reason.trim()) {
      setFormError("Reason for the request is required.");
      return;
    }
    setFormError("");
    onSubmit({ numberOfEngineers: count, requiredSkills: requiredSkills.trim(), reason: reason.trim() });
  };

  const inputClass = `w-full p-2.5 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/30 ${
    isDark
      ? "bg-slate-900/80 border-slate-700 text-white placeholder-slate-500"
      : "bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400"
  }`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
      <form
        onSubmit={handleSubmit}
        className={`w-full max-w-lg rounded-2xl shadow-2xl border p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150 ${
          isDark ? "bg-[#0b172d] border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"
        }`}
      >
        <div className="flex items-start justify-between border-b pb-3 border-slate-200 dark:border-slate-800">
          <div>
            <h3 className="text-base font-bold flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-blue-500" />
              <span>Request Additional Site Engineer</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {project.projectName} • {project.projectCode}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg"
            aria-label="Close request form"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label htmlFor="engineer-count" className="block text-xs font-bold uppercase text-slate-400 mb-1">
              Number of Engineers Required
            </label>
            <input
              id="engineer-count"
              type="number"
              min="1"
              max="50"
              value={numberOfEngineers}
              onChange={(e) => setNumberOfEngineers(e.target.value)}
              className={inputClass}
              required
            />
          </div>

          <div>
            <label htmlFor="required-skills" className="block text-xs font-bold uppercase text-slate-400 mb-1">
              Required Skills
            </label>
            <input
              id="required-skills"
              type="text"
              value={requiredSkills}
              onChange={(e) => setRequiredSkills(e.target.value)}
              placeholder="e.g. Concrete QA/QC, MEP coordination"
              className={inputClass}
              required
            />
          </div>

          <div>
            <label htmlFor="request-reason" className="block text-xs font-bold uppercase text-slate-400 mb-1">
              Reason for the Request
            </label>
            <textarea
              id="request-reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Why are additional engineers needed?"
              className={inputClass}
              required
            />
          </div>

          {(formError || error) && (
            <p className="px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-[11px] font-semibold">
              {formError || error}
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 font-bold text-xs"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className={`px-5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-xs shadow-md inline-flex items-center gap-1.5 ${
              submitting ? "opacity-60 cursor-not-allowed" : ""
            }`}
          >
            <Send className="w-3.5 h-3.5" />
            <span>{submitting ? "Submitting..." : "Submit to General Manager"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
