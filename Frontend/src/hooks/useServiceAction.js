// hooks/useServiceAction.js
// Runs a service call: busy flag, success/error toast, cache invalidation, reload on success.
import { useCallback, useState } from "react";
import { invalidateQueryCache } from "../lib/queryCache.js";

export function useServiceAction({ toast, onDone, invalidate }) {
  const [busy, setBusy] = useState(false);

  const run = useCallback(
    async (action, { success, failure, invalidate: actionInvalidate } = {}) => {
      setBusy(true);
      try {
        const res = await action();
        if (res?.success) {
          const keys = actionInvalidate ?? invalidate;
          if (Array.isArray(keys)) {
            keys.forEach((k) => invalidateQueryCache(k));
          } else if (keys) {
            invalidateQueryCache(keys);
          }
          toast("success", res.message || success);
          onDone?.();
          return true;
        }
        toast("error", res?.error || failure);
        return false;
      } catch (err) {
        console.error(err);
        toast("error", failure);
        return false;
      } finally {
        setBusy(false);
      }
    },
    [toast, onDone, invalidate]
  );

  return { run, busy };
}
