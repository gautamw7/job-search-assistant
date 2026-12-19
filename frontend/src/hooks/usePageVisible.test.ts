import { act, renderHook } from "@testing-library/react";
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

describe("usePageVisible reacts to tab changes", () => {
  afterEach(() => setVisibility("visible"));

  it("turns false when the page is hidden and true again when shown", () => {
    setVisibility("visible");
    const { result } = renderHook(() => usePageVisible());
    expect(result.current).toBe(true);

    act(() => {
      setVisibility("hidden");
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(result.current).toBe(false);

    act(() => {
      setVisibility("visible");
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(result.current).toBe(true);
  });
});
