import { useCallback, useState } from "react";

/**
 * Define `initial` OUTSIDE the component (module constant):
 *   const REQUEST_MODAL_INITIAL = { request: null, decision: "APPROVE", notes: "" };
 *   const modal = useModalState(REQUEST_MODAL_INITIAL);
 *   modal.open({ request: req });   modal.patch({ notes });   modal.close();
 */
export function useModalState(initial) {
  const [state, setState] = useState({ ...initial, isOpen: false });

  const open = useCallback(
    (values = {}) => setState({ ...initial, ...values, isOpen: true }),
    [initial]
  );
  const close = useCallback(() => setState({ ...initial, isOpen: false }), [initial]);
  const patch = useCallback((values) => setState((s) => ({ ...s, ...values })), []);

  return { state, open, close, patch };
}