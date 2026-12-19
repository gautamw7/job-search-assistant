import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../api";
import { useBackend } from "./useBackend";

vi.mock("../api", () => ({ api: { health: vi.fn() } }));
vi.mock("../lib/http", () => ({ configureBackend: vi.fn().mockResolvedValue(undefined) }));

const health = vi.mocked(api.health);

beforeEach(() => {
  health.mockReset();
});

describe("useBackend startup", () => {
  it("becomes ready as soon as the backend answers", async () => {
    health.mockResolvedValue(true);
    const { result } = renderHook(() => useBackend());
    await waitFor(() => expect(result.current.state).toBe("ready"));
  });

  it("restarts the attempt once after 40 failed polls, and is still connecting", async () => {
    // First window: 40 failures. Then the restarted window hangs, so the state is stable.
    health.mockResolvedValueOnce(false);
    for (let i = 1; i < 40; i++) health.mockResolvedValueOnce(false);
    health.mockReturnValue(new Promise<boolean>(() => {}));
    const { result } = renderHook(() => useBackend());
    await waitFor(() => expect(health).toHaveBeenCalledTimes(41));
    expect(result.current.state).toBe("connecting");
  });

  it("reports failed only after the second window of 40 polls", async () => {
    health.mockResolvedValue(false);
    const { result } = renderHook(() => useBackend());
    await waitFor(() => expect(health).toHaveBeenCalledTimes(80));
    await waitFor(() => expect(result.current.state).toBe("failed"));
  });

  it("is ready when the backend answers on the restarted attempt", async () => {
    health.mockResolvedValueOnce(false).mockResolvedValue(true);
    const { result } = renderHook(() => useBackend());
    await waitFor(() => expect(result.current.state).toBe("ready"));
  });
});

describe("useBackend heartbeat", () => {
  it("checks health every 15 s and marks offline when a check fails", async () => {
    vi.useFakeTimers();
    try {
      health.mockResolvedValueOnce(true);
      const { result } = renderHook(() => useBackend());
      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(result.current.state).toBe("ready");

      health.mockRejectedValueOnce(new Error("down"));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(15000);
      });
      expect(health).toHaveBeenCalledTimes(2);
      expect(result.current.online).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});
