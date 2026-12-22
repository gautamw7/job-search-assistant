import { useEffect, useState } from "react";

export type StepState = "waiting" | "now" | "done" | "failed";
export interface StartupStep {
  label: string;
  state: StepState;
}

/** Seconds before the "taking longer than usual" hint shows. */
const SLOW_AFTER_MS = 8000;

/**
 * The first screen: a short checklist of what is really loading, so a slow start
 * reads as progress and not as a broken app.
 */
export function StartupScreen({ steps, onRetry }: { steps: StartupStep[]; onRetry?: () => void }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => window.clearTimeout(id);
  }, []);
  const failed = steps.some((s) => s.state === "failed");

  return (
    <div className="flex h-full w-full items-center justify-center bg-surface-page p-6 text-ink">
      <div
        role="status"
        aria-live="polite"
        className="w-[330px] rounded-xl border border-border bg-surface-card p-6 shadow-md"
      >
        <p className="font-serif text-[26px] leading-none">Cold Open</p>
        <p className="mb-4 mt-1 text-xs text-ink-faint">Getting things ready</p>
        <ul className="m-0 list-none p-0">
          {steps.map((s) => (
            <li
              key={s.label}
              data-state={s.state}
              className={`flex items-center gap-2.5 py-1.5 text-[13px] ${
                s.state === "now" ? "font-semibold text-ink" : s.state === "done" ? "text-ink-muted" : "text-ink-faint"
              }`}
            >
              <span
                aria-hidden
                className={`grid h-[18px] w-[18px] flex-none place-items-center rounded-full border-2 text-[11px] text-white ${
                  s.state === "done"
                    ? "border-status-success bg-status-success"
                    : s.state === "failed"
                      ? "border-status-danger bg-status-danger"
                      : s.state === "now"
                        ? "animate-spin border-primary border-t-transparent"
                        : "border-border"
                }`}
              >
                {s.state === "done" ? "✓" : s.state === "failed" ? "!" : ""}
              </span>
              {s.label}
            </li>
          ))}
        </ul>
        <div className="mt-3 min-h-8 text-xs text-ink-faint">
          {(slow || failed) && (
            <>
              Taking longer than usual.{" "}
              {onRetry && (
                <button type="button" className="text-primary underline" onClick={onRetry}>
                  Try again
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
