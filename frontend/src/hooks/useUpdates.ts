import { useEffect, useSyncExternalStore } from "react";
import { RECHECK_MS, type UpdateStore, updates } from "../lib/updateStore";

/** Reads the shared update state. With `poll`, also checks now and every few hours. */
export function useUpdates(poll = false, store: UpdateStore = updates) {
  const state = useSyncExternalStore(store.subscribe, store.getState);
  useEffect(() => {
    if (!poll) return;
    store.check();
    const id = window.setInterval(() => store.check(), RECHECK_MS);
    return () => window.clearInterval(id);
  }, [poll, store]);
  return { ...state, check: store.check, dismiss: store.dismiss };
}
