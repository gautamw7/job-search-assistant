import { AlertTriangle, Link2, ShieldCheck, ShieldQuestion } from "lucide-react";
import type { FactCheck } from "../types";

/** Result of the second-pass fact check, shown above a message. */
export function FactCheckNotice({
  check,
  source = "your resume or their profile",
}: {
  check?: FactCheck | null;
  /** What the claims were checked against, for the wording. */
  source?: string;
}) {
  if (!check || check.status === "skipped") return null;
  if (check.status === "pass") {
    return (
      <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-status-success">
        <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> Fact-checked: every claim matches {source}
      </p>
    );
  }
  if (check.status === "error") {
    return (
      <p className="inline-flex items-center gap-1.5 text-[11px] text-ink-faint" title={check.error ?? undefined}>
        <ShieldQuestion className="h-3.5 w-3.5" aria-hidden /> Fact check didn't run — review the facts yourself
      </p>
    );
  }
  return (
    <div role="alert" className="rounded-xl border border-status-warning/30 bg-status-warning/10 p-3 text-xs text-status-warning">
      <p className="mb-1.5 flex items-center gap-1.5 font-semibold">
        <AlertTriangle className="h-4 w-4" aria-hidden />
        {check.issues.length} claim{check.issues.length === 1 ? "" : "s"} not found in {source}
      </p>
      <ul className="space-y-1">
        {check.issues.map((issue, i) => (
          <li key={i}>
            <span className="font-medium">“{issue.claim}”</span>
            {issue.reason && <span className="text-status-warning/70"> — {issue.reason}</span>}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[11px] text-status-warning/70">Edit it before sending, or use Refine to remove it.</p>
    </div>
  );
}

/** Verified overlaps between you and the recipient that were given to the writer. */
export function SharedBackground({ hooks }: { hooks?: string[] }) {
  if (!hooks?.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="inline-flex items-center gap-1 text-[11px] text-ink-faint">
        <Link2 className="h-3 w-3" aria-hidden /> Shared:
      </span>
      {hooks.map((h) => (
        <span key={h} className="chip border-accent/30 bg-accent/10 text-accent">
          {h.replace(/\.$/, "")}
        </span>
      ))}
    </div>
  );
}
