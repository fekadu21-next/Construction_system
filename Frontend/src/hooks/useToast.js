import { useCallback, useEffect, useRef, useState } from "react";

export function useToast(duration = 5000) {
  const [toast, setToast] = useState(null);
  const timer = useRef();

  const dismiss = useCallback(() => {
    clearTimeout(timer.current);
    setToast(null);
  }, []);

  const show = useCallback(
    (type, message) => {
      clearTimeout(timer.current);
      setToast({ type, message });
      timer.current = setTimeout(() => setToast(null), duration);
    },
    [duration]
  );

  useEffect(() => () => clearTimeout(timer.current), []);

  return { toast, show, dismiss };
}