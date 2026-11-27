import { useCallback, useEffect, useState } from "react";

const INITIAL = { fetcher: null, version: -1, data: null, error: null };

export function useAsyncData(fetcher, errorMessage = "Failed to load data.") {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState(INITIAL);

  useEffect(() => {
    let cancelled = false;

    Promise.resolve()
      .then(fetcher)
      .then((res) => {
        if (cancelled) return;
        setResult((prev) => ({
          fetcher,
          version,
          data: res?.success ? res.data : prev.data,
          error: res?.success ? null : res?.error || errorMessage,
        }));
      })
      .catch((err) => {
        if (cancelled) return;
        console.error(err);
        setResult((prev) => ({ fetcher, version, data: prev.data, error: errorMessage }));
      });

    return () => {
      cancelled = true;
    };
  }, [fetcher, version, errorMessage]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const loading = result.fetcher !== fetcher || result.version !== version;

  return { data: result.data, loading, error: result.error, reload };
}