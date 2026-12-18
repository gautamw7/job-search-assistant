import { useMemo, type CSSProperties } from "react";

/** Sparkles that drift in from the left edge of a result card, like a fairy trail
 *  leading the eye to the message. Runs once when the card appears. CSS-only. */
export function FairyDust({ count = 16 }: { count?: number }) {
  const sparks = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const r = (n: number) =>
          Math.abs(Math.sin((i + 1) * n * 12.9898) * 43758.5453) % 1;
        return {
          key: i,
          y: `${8 + r(1) * 80}%`,
          size: `${4 + r(2) * 6}px`,
          x: `${120 + r(3) * 220}px`,
          wob: `${(r(4) - 0.5) * 60}`,
          wob2: `${(r(5) - 0.5) * 40}px`,
          duration: `${1.6 + r(6) * 1.2}s`,
          delay: `${r(7) * 0.9}s`,
        };
      }),
    [count],
  );
  return (
    <div className="fairy-dust" aria-hidden>
      {sparks.map((s) => (
        <span
          key={s.key}
          className="fairy-dust__spark"
          style={
            {
              "--y": s.y,
              "--s": s.size,
              "--x": s.x,
              "--wob": s.wob,
              "--wob2": s.wob2,
              "--d": s.duration,
              "--delay": s.delay,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
