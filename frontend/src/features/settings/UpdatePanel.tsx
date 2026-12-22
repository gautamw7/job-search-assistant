import { RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { Spinner } from "../../components/ui";
import { useUpdates } from "../../hooks/useUpdates";
import { timeAgo } from "../../lib/format";

type TauriApp = { __TAURI__?: { app?: { getVersion: () => Promise<string> } } };

/** Current version and a manual "Check for updates". Installing is done by the pop-up. */
export function UpdatePanel() {
  const { update, status, lastChecked, check } = useUpdates();
  const [version, setVersion] = useState("");
  useEffect(() => {
    (window as unknown as TauriApp).__TAURI__?.app?.getVersion().then(setVersion).catch(() => undefined);
  }, []);

  const message = update
    ? `Version ${update.version} is available. Use the prompt at the bottom right to install it.`
    : status === "uptodate"
      ? "You have the latest version."
      : status === "error"
        ? "Could not check for updates. Are you online? (Updates only work in the desktop app.)"
        : "";

  return (
    <section className="card space-y-3 p-6" aria-label="App updates">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-ink">App updates</h3>
          <p className="text-xs text-ink-muted">
            {version ? `Installed version ${version}. ` : ""}
            {lastChecked ? `Last checked ${timeAgo(new Date(lastChecked).toISOString())}.` : "The app also checks every few hours."}
          </p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={check} disabled={status === "checking"}>
          {status === "checking" ? <Spinner /> : <RefreshCw className="h-4 w-4" aria-hidden />} Check for updates
        </button>
      </div>
      {message && (
        <p role="status" className={`text-xs ${status === "error" ? "text-status-danger" : "text-ink"}`}>
          {message}
        </p>
      )}
    </section>
  );
}
