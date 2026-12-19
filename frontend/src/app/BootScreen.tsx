import { RefreshCw, ServerCrash } from "lucide-react";
import { Spinner } from "../components/ui";

export function BootScreen({
  failed,
  attempt,
  maxAttempts,
  onRetry,
  logDir = "",
}: {
  failed: boolean;
  attempt: number;
  maxAttempts: number;
  onRetry: () => void;
  logDir?: string;
}) {
  if (failed) {
    // A banner above the workspace, not a full-screen block: the app stays usable.
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3 border-b border-rose-900/60 bg-rose-950/40 px-4 py-2 text-sm text-slate-200">
        <ServerCrash className="h-5 w-5 shrink-0 text-rose-400" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-slate-100">The backend didn't start</p>
          <p className="text-xs text-slate-400">
            The local service that fetches profiles and writes messages isn't responding. Check the latest file in the
            logs folder{logDir && <>: </>}
            {logDir && <code className="break-all rounded bg-slate-800 px-1">{logDir}</code>}
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={onRetry}>
          <RefreshCw className="h-4 w-4" aria-hidden /> Try again
        </button>
      </div>
    );
  }
  return (
    <div className="flex h-full w-full items-center justify-center bg-[#080b12] p-6 text-slate-300">
      <div className="flex max-w-sm flex-col items-center gap-4 text-center" role="status" aria-live="polite">
        <Spinner className="h-8 w-8 text-indigo-500" />
        <p className="text-sm font-medium">Starting Cold Open…</p>
        <p className="font-mono text-xs text-slate-500">
          Waiting for the backend ({Math.min(attempt, maxAttempts)}/{maxAttempts})
        </p>
      </div>
    </div>
  );
}
