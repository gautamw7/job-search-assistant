import { renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { usePageVisible } from "./usePageVisible";

function setVisibility(state: "visible" | "hidden") {
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => state,
  });
}

describe("usePageVisible", () => {
  afterEach(() => setVisibility("visible"));

  it("returns false when the document is hidden", () => {
    setVisibility("hidden");
    const { result } = renderHook(() => usePageVisible());
    expect(result.current).toBe(false);
  });

  it("returns true when the document is visible", () => {
    setVisibility("visible");
    const { result } = renderHook(() => usePageVisible());
    expect(result.current).toBe(true);
  });
});
