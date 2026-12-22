import { afterEach, describe, expect, it, vi } from "vitest";
import { createUpdateStore, RECHECK_MS } from "./updateStore";
import { renderHook } from "@testing-library/react";
import { useUpdates } from "../hooks/useUpdates";

afterEach(() => vi.useRealTimers());

describe("update store", () => {
  it("reports up to date, a found update, and an error", async () => {
    const fn = vi.fn().mockResolvedValueOnce(null).mockResolvedValueOnce({ version: "0.3.0" }).mockRejectedValueOnce(new Error("offline"));
    const s = createUpdateStore(fn as never);
    await s.check();
    expect(s.getState().status).toBe("uptodate");
    await s.check();
    expect(s.getState().update?.version).toBe("0.3.0");
    await s.check();
    expect(s.getState().status).toBe("error");
  });

  it("re-checks every few hours while the app stays open", async () => {
    vi.useFakeTimers();
    const fn = vi.fn().mockResolvedValue(null);
    const s = createUpdateStore(fn as never);
    renderHook(() => useUpdates(true, s));
    await vi.advanceTimersByTimeAsync(0);
    expect(fn).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(RECHECK_MS);
    expect(fn).toHaveBeenCalledTimes(2);
  });
});
