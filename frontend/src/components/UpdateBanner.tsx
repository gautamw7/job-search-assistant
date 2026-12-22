import { useState } from "react";
import { relaunch as realRelaunch } from "@tauri-apps/plugin-process";
import { useUpdates } from "../hooks/useUpdates";
import { updates, type UpdateStore } from "../lib/updateStore";

type Props = {
  /** Injected for tests; the app uses the shared store. */
  store?: UpdateStore;
  relaunchFn?: () => Promise<void>;
};

/** Looks for a newer version at start and every few hours. Shows a prompt; never installs without a click. */
export function UpdateBanner({ store = updates, relaunchFn = realRelaunch }: Props) {
  const { update, dismiss } = useUpdates(true, store);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!update) return null;

  const install = async () => {
    setBusy(true);
    setError(null);
    try {
      await update.downloadAndInstall();
      await relaunchFn();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "The update could not be installed.",
      );
      setBusy(false);
    }
  };

  return (
    <div
      role="status"
      className="fixed bottom-4 right-4 z-40 max-w-sm rounded-xl border border-primary/40 bg-surface-card p-4 text-sm text-ink shadow-lg"
    >
      <p className="font-semibold">Version {update.version} is available</p>
      <p className="mt-1 text-xs text-ink-muted">
        Your work is saved. The app restarts once the update is installed.
      </p>
      {error && <p className="mt-2 text-xs text-status-danger">{error}</p>}
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          className="btn btn-primary"
          onClick={install}
          disabled={busy}
        >
          {busy ? "Installing…" : "Install and restart"}
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={dismiss}
          disabled={busy}
        >
          Later
        </button>
      </div>
    </div>
  );
}
