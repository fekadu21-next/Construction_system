// hooks/useServiceAction.js
// Runs a service call: busy flag, success/error toast, reload on success.
import { useCallback, useState } from "react";

export function useServiceAction({ toast, onDone }) {
  const [busy, setBusy] = useState(false);

  const run = useCallback(
    async (action, { success, failure }) => {
      setBusy(true);
      try {
        const res = await action();
        if (res?.success) {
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
    [toast, onDone]
  );

  return { run, busy };
}