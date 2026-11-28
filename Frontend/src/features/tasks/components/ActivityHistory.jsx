import React, { useCallback } from "react";
import { useAsyncData } from "../../../hooks/useAsyncData.js";
import { formatDate } from "../../../lib/format.js";

const asList = (res) =>
  res?.success ? { success: true, data: Array.isArray(res.data) ? res.data : res.data?.history ?? [] } : res;

/** `load(taskId)` must be a stable function (declare it at module level). */
export default function ActivityHistory({ taskId, load,  fallback = []  }) {
  const fetchHistory = useCallback(async () => asList(await load(taskId)), [load, taskId]);
  const { data, loading, error } = useAsyncData(fetchHistory, "Could not load the progress history.");
  const items = data?.length ? data : fallback;

  return (
    <section aria-live="polite">
      <h5 className="mb-2 text-xs font-bold text-slate-900 dark:text-white">Progress history</h5>
      {loading && !data && items.length === 0 ? (
        <p className="text-xs text-slate-400">Loading history…</p>
        ) : error && items.length === 0 ? (
        <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">{error}</p>
        ) : items.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-200 p-3 text-center text-xs text-slate-400 dark:border-slate-800">
          No progress updates logged yet.
        </p>
      ) : (
        <ol className="space-y-2">
          {data.map((item, i) => (
            <li
              key={item.id ?? i}
              className="space-y-1 rounded-lg border border-slate-200/80 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-blue-600 dark:text-cyan-400">{item.progressPercent}%</span>
                <span className="text-xs text-slate-400">{formatDate(item.createdAt)}</span>
              </div>
              {item.notes && <p className="text-xs text-slate-600 dark:text-slate-400">{item.notes}</p>}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}