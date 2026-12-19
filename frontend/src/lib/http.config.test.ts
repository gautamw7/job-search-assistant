import { afterEach, describe, expect, it, vi } from "vitest";

type W = { __TAURI__?: { core: { invoke: (c: string) => Promise<unknown> } } };
const CFG = { baseUrl: "http://127.0.0.1:6666", token: "tok", logDir: "/logs" };

/** Fresh copy of the module, so the remembered config state starts empty for each case. */
async function freshHttp() {
  vi.resetModules();
  const mod = await import("./http");
  const sent: string[] = [];
  mod.http.defaults.adapter = (async (config: { baseURL?: string; url?: string }) => {
    sent.push(`${config.baseURL}${config.url}`);
    return { data: {}, status: 200, statusText: "OK", headers: {}, config } as never;
  }) as never;
  return { ...mod, sent };
}

afterEach(() => {
  delete (window as unknown as W).__TAURI__;
  vi.unstubAllEnvs();
});

describe("backend config read is retried until it works", () => {
  it("retries a failed config read, then uses the configured address", async () => {
    const { http, configureBackend, sent } = await freshHttp();
    let calls = 0;
    (window as unknown as W).__TAURI__ = {
      core: {
        invoke: vi.fn(async () => {
          calls++;
          if (calls <= 2) throw new Error("shell not ready");
          return CFG;
        }),
      },
    };
    await configureBackend();
    await http.get("/resume/");
    expect(calls).toBe(3);
    expect(sent[sent.length - 1]).toBe("http://127.0.0.1:6666/resume/");
  });

  it("waits for the Tauri bridge if it is not there on the first call", async () => {
    vi.stubEnv("DEV", false); // a packaged app, where a missing bridge means "not loaded yet"
    const { http, configureBackend, sent } = await freshHttp();
    setTimeout(() => {
      (window as unknown as W).__TAURI__ = { core: { invoke: vi.fn(async () => CFG) } };
    }, 300);
    await configureBackend();
    await http.get("/resume/");
    expect(sent[sent.length - 1]).toBe("http://127.0.0.1:6666/resume/");
  });

  it("a request sent before the config is read still goes to the configured address", async () => {
    const { http, sent } = await freshHttp();
    (window as unknown as W).__TAURI__ = {
      core: {
        invoke: vi.fn(async () => {
          await new Promise((r) => setTimeout(r, 100));
          return CFG;
        }),
      },
    };
    await http.get("/tracker/");
    expect(sent[sent.length - 1]).toBe("http://127.0.0.1:6666/tracker/");
  });
});
