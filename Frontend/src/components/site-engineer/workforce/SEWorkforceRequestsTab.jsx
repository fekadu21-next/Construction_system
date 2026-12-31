import { useState } from "react";
import { Loader2, Package, Plus, RefreshCw, Trash2, X } from "lucide-react";
import { siteEngineerService } from "../../../services/siteEngineerService.js";
import Pagination, { usePagination } from "../../common/Pagination.jsx";

const tradeLabel = (value) =>
  String(value || "").toLowerCase().replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());

const STATUS_STYLES = {
  PENDING: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900",
  APPROVED: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900",
  REJECTED: "bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-900",
  PARTIALLY_APPROVED: "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-900",
};

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
};

const inputClass = (isDark) =>
  `w-full rounded-lg border px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500/30 ${
    isDark ? "bg-[#091426] border-slate-700 text-slate-100" : "bg-white border-slate-300 text-slate-900"
  }`;

function RequestWorkforceModal({ isDark, activities = [], planOptions = [], onClose, onSubmitted }) {
  const [activityId, setActivityId] = useState(activities[0]?.id || "");
  const [rows, setRows] = useState([{ trade: planOptions[0]?.trade || "", quantity: "1" }]);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const updateRow = (index, field, value) =>
    setRows((prev) => prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row)));

  const addRow = () =>
    setRows((prev) => [...prev, { trade: planOptions[0]?.trade || "", quantity: "1" }]);

  const removeRow = (index) =>
    setRows((prev) => prev.filter((_, idx) => idx !== index));

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (!activityId) return setError("Select an activity.");
    const items = [];
    for (const row of rows) {
      const t = String(row.trade || "").trim();
      const count = Number(row.quantity);
      if (!t) return setError("Select a planned workforce type for every row.");
      if (!Number.isInteger(count) || count <= 0) {
        return setError("Number of workers must be a whole number greater than 0.");
      }
      items.push({
        type: "WORKFORCE",
        resourceId: t,
        resourceName: t,
        unit: "workers",
        quantity: count,
        requestedQuantity: count,
      });
    }
    if (items.length === 0) return setError("Add at least one workforce item.");
    if (!notes.trim() || notes.trim().length < 3) {
      return setError("Enter at least 3 characters of notes / reason for this workforce request.");
    }

    setSaving(true);
    const res = await siteEngineerService.createActivityResourceRequest(activityId, {
      items,
      reason: notes.trim(),
    });
    setSaving(false);

    if (res.success) {
      onSubmitted?.();
      onClose();
    } else {
      setError(res.error || "Unable to submit workforce request.");
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={saving ? undefined : onClose} />
      <form
        onSubmit={submit}
        className={`relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border shadow-2xl p-5 ${
          isDark ? "bg-[#0b172d] border-slate-700 text-slate-100" : "bg-white border-slate-200 text-slate-900"
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-black">Request Workforce</h2>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
              Select an activity and add one or more planned workforce types.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 mt-4">
          <label className="block">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Activity</span>
            <select
              value={activityId}
              onChange={(event) => setActivityId(event.target.value)}
              className={`mt-1 ${inputClass(isDark)}`}
              disabled={saving}
              required
            >
              <option value="">{activities.length ? "Select an activity…" : "No assigned activities"}</option>
              {activities.map((act) => (
                <option key={act.id} value={act.id}>
                  {act.title}
                </option>
              ))}
            </select>
          </label>

          <div className="space-y-2">
            {rows.map((row, index) => (
              <div
                key={index}
                className={`rounded-xl border p-3 grid grid-cols-1 sm:grid-cols-12 gap-2 items-end ${
                  isDark ? "border-slate-800" : "border-slate-200"
                }`}
              >
                <label className="sm:col-span-7 block">
                  <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Workforce Type</span>
                  <select
                    value={row.trade}
                    onChange={(event) => updateRow(index, "trade", event.target.value)}
                    className={`mt-1 ${inputClass(isDark)}`}
                    disabled={saving}
                    required
                  >
                    <option value="">
                      {planOptions.length ? "Select from plan…" : "No planned trades"}
                    </option>
                    {planOptions.map((opt) => (
                      <option key={opt.id || opt.trade} value={opt.trade}>
                        {tradeLabel(opt.trade)} ({opt.plannedWorkers} planned)
                      </option>
                    ))}
                  </select>
                </label>

                <label className="sm:col-span-3 block">
                  <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Quantity</span>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={row.quantity}
                    onChange={(event) => updateRow(index, "quantity", event.target.value)}
                    className={`mt-1 ${inputClass(isDark)} tabular-nums`}
                    disabled={saving}
                    required
                  />
                </label>

                <div className="sm:col-span-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => removeRow(index)}
                    disabled={rows.length === 1 || saving}
                    title="Delete row"
                    className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-[11px] font-bold border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-40"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={addRow}
            disabled={saving || planOptions.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" /> Add Workforce
          </button>

          <label className="block">
            <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">Notes</span>
            <textarea
              rows={3}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs font-semibold outline-none focus:ring-2 focus:ring-blue-500/30 ${
                isDark ? "bg-[#091426] border-slate-700" : "bg-white border-slate-300"
              }`}
              placeholder="Explain why these workers are needed..."
              disabled={saving}
              required
            />
          </label>

          {error && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">{error}</p>}
        </div>

        <div className="flex justify-end gap-2 mt-5">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || activities.length === 0 || planOptions.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Submit Request
          </button>
        </div>
      </form>
    </div>
  );
}

export default function SEWorkforceRequestsTab({ isDark, requests, activities = [], planOptions = [], onRefresh }) {
  const [modalOpen, setModalOpen] = useState(false);
  const items = requests || [];
  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalPages,
    paginatedItems,
  } = usePagination(items, {
    initialPageSize: 5,
    resetKey: `${items.length}|${items[0]?.id || ""}`,
  });
  const mutedText = isDark ? "text-slate-400" : "text-slate-500";
  const headClass = `text-[10px] font-black uppercase tracking-wide ${mutedText}`;

  return (
    <div className="space-y-4">
      <div className={`rounded-2xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${isDark ? "bg-slate-900/60 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
        <div className="flex items-center gap-2">
          <Package className="w-4 h-4 text-slate-400" />
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            {items.length} workforce request{items.length === 1 ? "" : "s"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold bg-blue-600 text-white hover:bg-blue-700"
          >
            <Plus className="w-3.5 h-3.5" /> Request Workforce
          </button>
          <button
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>
      </div>

      <div className={`rounded-2xl border overflow-hidden ${isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}>
        <div className="px-5 py-4 border-b border-slate-200/70 dark:border-slate-800">
          <h2 className="text-sm font-black tracking-tight">My workforce requests</h2>
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Workforce requests you raised to the Project Manager.</p>
        </div>

        {items.length === 0 ? (
          <div className="p-10 text-center">
            <Package className={`w-6 h-6 mx-auto ${mutedText}`} />
            <p className="text-sm font-bold mt-2">No workforce requests</p>
            <p className={`text-xs ${mutedText} mt-1`}>Click Request Workforce above to request workers for an activity.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className={`border-b ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                  <th className={`px-5 py-2.5 ${headClass}`}>Request</th>
                  <th className={`px-3 py-2.5 ${headClass}`}>Activity</th>
                  <th className={`px-3 py-2.5 ${headClass}`}>Workforce</th>
                  <th className={`px-3 py-2.5 ${headClass}`}>Status</th>
                  <th className={`px-3 py-2.5 ${headClass}`}>Date</th>
                </tr>
              </thead>
              <tbody>
                {paginatedItems.map((request) => (
                  <tr key={request.id} className={`border-b last:border-0 ${isDark ? "border-slate-800/70" : "border-slate-100"}`}>
                    <td className="px-5 py-3">
                      <p className="font-mono text-[11px] font-bold">{request.requestNumber}</p>
                    </td>
                    <td className="px-3 py-3 text-xs font-semibold">
                      <p className="max-w-[200px] truncate">{request.activityTitle || "Project request"}</p>
                    </td>
                    <td className="px-3 py-3 text-xs">
                      <p className="font-semibold">
                        {(request.items || [])
                          .filter((i) => i.type === "WORKFORCE")
                          .map((i) => `${i.requestedQuantity} × ${i.resourceName}`)
                          .join(", ") || `${request.items?.length || 0} item(s)`}
                      </p>
                    </td>
                    <td className="px-3 py-3">
                      <span className={`inline-block px-2 py-0.5 rounded-full border text-[9px] font-black uppercase tracking-wide ${STATUS_STYLES[request.status] || "bg-slate-100 text-slate-600 border-slate-200"}`}>
                        {request.status.replaceAll("_", " ")}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-[11px] font-semibold text-slate-500 whitespace-nowrap">{formatDate(request.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {items.length > 0 && (
          <div className="px-4 border-t border-slate-200/70 dark:border-slate-800">
            <Pagination
              page={page}
              totalPages={totalPages}
              totalItems={items.length}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
              itemLabel="workforce requests"
              isDark={isDark}
            />
          </div>
        )}
      </div>

      {modalOpen && (
        <RequestWorkforceModal
          isDark={isDark}
          activities={activities}
          planOptions={planOptions}
          onClose={() => setModalOpen(false)}
          onSubmitted={onRefresh}
        />
      )}
    </div>
  );
}
