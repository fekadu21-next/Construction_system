// hooks/useDialogState.js
// One active overlay per page: dialog.open("review", item) / dialog.close()
import { useCallback, useState } from "react";

export function useDialogState() {
  const [state, setState] = useState({ type: null, item: null });
  const open = useCallback((type, item = null) => setState({ type, item }), []);
  const close = useCallback(() => setState({ type: null, item: null }), []);
  return { type: state.type, item: state.item, open, close };
}