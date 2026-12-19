import { beforeEach, describe, expect, it, vi } from "vitest";
import { http } from "./http";

type TauriWin = { __TAURI__?: { core: { invoke: (cmd: string) => Promise<unknown> } } };

describe("http requests wait for the desktop backend config", () => {
  beforeEach(() => {
    const invoke = vi.fn(
      () => new Promise((resolve) => setTimeout(() => resolve({ baseUrl: "http://127.0.0.1:4321", token: "tok", logDir: "" }), 20)),
    );
    (window as unknown as TauriWin).__TAURI__ = { core: { invoke } };
  });

  it("sends the first request to the configured address with the token", async () => {
    let seen: { baseURL?: string; headers?: Record<string, unknown> } = {};
    http.defaults.adapter = async (config) => {
      seen = { baseURL: config.baseURL, headers: config.headers as Record<string, unknown> };
      return { data: {}, status: 200, statusText: "OK", headers: {}, config };
    };
    await http.get("/resume/");
    expect(seen.baseURL).toBe("http://127.0.0.1:4321");
    expect(String(seen.headers?.["X-API-Token"])).toBe("tok");
  });
});
