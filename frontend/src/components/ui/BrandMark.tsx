/** Cold Open CO mark (thin monoline). Uses currentColor so it follows the theme. */
export function BrandMark({ className = "h-5 w-auto" }: { className?: string }) {
  return (
    <svg
      viewBox="42 44 182 92"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={5}
      strokeLinecap="round"
      role="img"
      aria-label="Cold Open"
    >
      <path d="M 112 53.63 A 42 42 0 1 0 112 126.37" />
      <circle cx="176" cy="90" r="42" />
    </svg>
  );
}
