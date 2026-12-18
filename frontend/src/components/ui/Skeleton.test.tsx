import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Skeleton } from "./Skeleton";

function setReducedMotion(reduce: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: reduce && query === "(prefers-reduced-motion: reduce)",
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    })),
  );
}

describe("Skeleton", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("renders busy and pulsing when motion is allowed", () => {
    setReducedMotion(false);
    const { container } = render(<Skeleton />);
    const el = container.firstElementChild;
    expect(el).toHaveAttribute("aria-busy", "true");
    expect(el).toHaveClass("animate-pulse");
  });

  it("does not pulse under reduced motion", () => {
    setReducedMotion(true);
    const { container } = render(<Skeleton />);
    const el = container.firstElementChild;
    expect(el).toHaveAttribute("aria-busy", "true");
    expect(el).not.toHaveClass("animate-pulse");
  });
});
