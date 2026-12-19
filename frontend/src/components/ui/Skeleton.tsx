type Variant = "line" | "card" | "row";

const SHAPE: Record<Variant, string> = {
  line: "h-4 w-full rounded-md",
  card: "card h-24 w-full",
  row: "card flex h-16 w-full items-center gap-3 p-4",
};

/** True when the OS asks for less motion. Missing matchMedia (tests, old engines) counts as "allowed". */
function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** Placeholder block shown while data loads. Pulses unless the user asked for reduced motion. */
export function Skeleton({
  variant = "line",
  className = "",
}: {
  variant?: Variant;
  className?: string;
}) {
  const pulse = prefersReducedMotion() ? "" : "animate-pulse";
  return (
    <div
      aria-busy="true"
      aria-label="Loading"
      className={`bg-surface-raised/40 ${SHAPE[variant]} ${pulse} ${className}`.trim()}
    />
  );
}
