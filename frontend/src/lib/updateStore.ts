import { check as realCheck, type Update } from "@tauri-apps/plugin-updater";

export type CheckStatus = "idle" | "checking" | "uptodate" | "error";
export interface UpdateState {
  update: Update | null;
  status: CheckStatus;
  lastChecked: number | null;
}

/** How often an open app looks again for a newer release. */
export const RECHECK_MS = 4 * 60 * 60 * 1000;

/**
 * One shared place for "is there a newer release?", so the pop-up and the Settings
 * button always agree. `checkFn` is injected for tests; the app uses the Tauri updater.
 */
export function createUpdateStore(checkFn: () => Promise<Update | null> = realCheck) {
  let state: UpdateState = { update: null, status: "idle", lastChecked: null };
  const listeners = new Set<() => void>();
  const set = (next: Partial<UpdateState>) => {
    state = { ...state, ...next };
    listeners.forEach((l) => l());
  };

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async check() {
      if (state.status === "checking") return;
      set({ status: "checking" });
      try {
        const found = await checkFn();
        // A pop-up the user dismissed stays dismissed until the next check finds something.
        set({ update: found, status: found ? "idle" : "uptodate", lastChecked: Date.now() });
      } catch {
        set({ status: "error", lastChecked: Date.now() }); // offline, or not in the desktop app
      }
    },
    dismiss() {
      set({ update: null });
    },
  };
}

export type UpdateStore = ReturnType<typeof createUpdateStore>;
export const updates = createUpdateStore();
