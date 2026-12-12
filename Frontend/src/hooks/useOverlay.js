import { useEffect, useRef } from "react";

let openOverlays = 0;

export function useOverlay(isOpen, onClose, { closeOnEscape = true } = {}) {
  const closeRef = useRef(onClose);
  const escapeRef = useRef(closeOnEscape);

  useEffect(() => {
    closeRef.current = onClose;
    escapeRef.current = closeOnEscape;
  });

  useEffect(() => {
    if (!isOpen) return;

    openOverlays += 1;
    document.body.style.overflow = "hidden";

    const onKey = (e) => {
      if (e.key === "Escape" && escapeRef.current) closeRef.current?.();
    };
    window.addEventListener("keydown", onKey);

    return () => {
      window.removeEventListener("keydown", onKey);
      openOverlays -= 1;
      if (openOverlays === 0) document.body.style.overflow = "";
    };
  }, [isOpen]);
}