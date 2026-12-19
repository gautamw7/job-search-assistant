import { useEffect, useState } from "react";
import { relaunch as realRelaunch } from "@tauri-apps/plugin-process";
import { check as realCheck, type Update } from "@tauri-apps/plugin-updater";

type Props = {
  /** Injected for tests; the app uses the Tauri updater. */
  checkFn?: () => Promise<Update | null>;
  relaunchFn?: () => Promise<void>;
};

/** Looks for a newer version once at start. Shows a prompt; never installs without a click. */
export function UpdateBanner({
  checkFn = realCheck,
  relaunchFn = realRelaunch,
}: Props) {
  const [update, setUpdate] = useState<Update | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    checkFn()
      .then((found) => alive && setUpdate(found))
      .catch(() => undefined); // not running inside the desktop app, or offline: stay silent
    return () => {
      alive = false;
    };
    // checkFn is stable for the app's lifetime
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
      className="fixed bottom-4 right-4 z-40 max-w-sm rounded-xl border border-indigo-500/40 bg-slate-900 p-4 text-sm text-slate-100 shadow-lg"
    >
      <p className="font-semibold">Version {update.version} is available</p>
      <p className="mt-1 text-xs text-slate-400">
        Your work is saved. The app restarts once the update is installed.
      </p>
      {error && <p className="mt-2 text-xs text-rose-300">{error}</p>}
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
          onClick={() => setUpdate(null)}
          disabled={busy}
        >
          Later
        </button>
      </div>
    </div>
  );
}
