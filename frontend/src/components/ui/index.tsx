import { Check, Copy, Loader2 } from "lucide-react";
import type { ReactNode } from "react";
import type { TargetStatus } from "../../types";

export function Spinner({ className = "h-4 w-4" }: { className?: string }) {
  return <Loader2 className={`animate-spin ${className}`} aria-hidden />;
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex min-h-16 flex-wrap items-center justify-between gap-4">
      <div>
        <h2 className="font-serif text-[32px] leading-[1.2] tracking-[-0.015em] text-ink">{title}</h2>
        {subtitle && <p className="mt-1 text-[14px] leading-normal text-ink-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: ReactNode;
  title: string;
  body?: string;
  action?: ReactNode;
}) {
  return (
    <div className="card flex flex-col items-center gap-3 px-6 py-14 text-center">
      <div className="rounded-2xl bg-surface-raised/70 p-3 text-ink-muted">{icon}</div>
      <p className="text-sm font-semibold text-ink">{title}</p>
      {body && <p className="max-w-sm text-xs text-ink-muted">{body}</p>}
      {action}
    </div>
  );
}

export function CopyButton({
  text,
  id,
  copiedKey,
  onCopy,
  label = "Copy",
  className = "btn btn-secondary",
}: {
  text: string;
  id: string;
  copiedKey: string | null;
  onCopy: (text: string, key: string) => void;
  label?: string;
  className?: string;
}) {
  const copied = copiedKey === id;
  return (
    <button type="button" onClick={() => onCopy(text, id)} className={className} disabled={!text}>
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 text-status-success" aria-hidden /> Copied
        </>
      ) : (
        <>
          <Copy className="h-3.5 w-3.5" aria-hidden /> {label}
        </>
      )}
    </button>
  );
}

const STATUS: Record<TargetStatus, { label: string; cls: string; spin?: boolean }> = {
  queued: { label: "Queued", cls: "border-border bg-surface-raised/60 text-ink" },
  enriching: {
    label: "Fetching profile",
    cls: "border-accent/30 bg-accent/10 text-accent",
    spin: true,
  },
  drafting: {
    label: "Writing message",
    cls: "border-primary/30 bg-primary/10 text-primary dark:text-accent",
    spin: true,
  },
  checking: {
    label: "Fact-checking",
    cls: "border-primary/30 bg-primary/10 text-primary",
    spin: true,
  },
  success: { label: "Ready", cls: "border-status-success/30 bg-status-success/10 text-status-success" },
  failed: { label: "Failed", cls: "border-status-danger/30 bg-status-danger/10 text-status-danger" },
  cancelled: { label: "Cancelled", cls: "border-border bg-surface-raised/60 text-ink-muted" },
};

export function StatusChip({ status }: { status: TargetStatus }) {
  const s = STATUS[status];
  return (
    <span className={`chip ${s.cls}`}>
      {s.spin && <Spinner className="h-3 w-3" />}
      {s.label}
    </span>
  );
}

export function Avatar({ text }: { text: string }) {
  return (
    <span
      aria-hidden
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-xs font-bold text-primary dark:text-accent"
    >
      {text}
    </span>
  );
}

export function formatCost(cost: number | null | undefined, freeTierAssumed = false): string {
  if (cost === null || cost === undefined) return "cost unknown";
  const value = cost < 0.01 && cost > 0 ? "< $0.01" : `$${cost.toFixed(2)}`;
  return freeTierAssumed ? `${value} (free tier assumed)` : value;
}

export function formatTokens(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : String(n);
}
