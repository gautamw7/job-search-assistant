import axios from "axios";
import { env } from "./env";

export const http = axios.create({ headers: { "Content-Type": "application/json" } });
http.defaults.baseURL = env.apiUrl;

type TauriWindow = {
  __TAURI__?: { core?: { invoke: <T>(cmd: string) => Promise<T> } };
};

/**
 * Inside the desktop app, the shell picks a free port and a per-launch secret
 * token for the backend. Fetch them once; in a plain browser (dev) we fall back
 * to the configured URL with no token.
 */
let configured: Promise<void> | null = null;
let logDir = "";
/** Tries to read the config: the shell may not be ready yet, or the bridge may still be loading. */
const CONFIG_TRIES = 12;

/** Folder where the desktop shell writes its logs; "" outside the desktop app. */
export function getLogDir(): string {
  return logDir;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function readConfig(): Promise<void> {
  let lastError: unknown = null;
  for (let i = 1; i <= CONFIG_TRIES; i++) {
    const invoke = (window as unknown as TauriWindow).__TAURI__?.core?.invoke;
    // Plain browser dev has no desktop shell at all: do not hold requests waiting for one.
    if (!invoke && import.meta.env.DEV) return;
    if (invoke) {
      try {
        const cfg = await invoke<{ baseUrl: string; token: string; logDir: string }>("get_backend_config");
        http.defaults.baseURL = cfg.baseUrl;
        http.defaults.headers.common["X-API-Token"] = cfg.token;
        logDir = cfg.logDir;
        return;
      } catch (err) {
        lastError = err;
      }
    }
    await sleep(Math.min(250 * i, 2000));
  }
  if (lastError) {
    console.error("Could not read backend config from the desktop shell", lastError);
    throw lastError;
  }
}

/**
 * Reads the backend address and token from the desktop shell. A success is remembered;
 * a failure is not, so the next call (for example "Try again") reads it again.
 */
export function configureBackend(): Promise<void> {
  if (!configured) {
    configured = readConfig().catch((err) => {
      configured = null;
      throw err;
    });
  }
  return configured;
}

// Every request waits until the desktop shell has given us the backend address and token,
// so a page that fetches on mount cannot call the wrong address.
http.interceptors.request.use(async (config) => {
  await configureBackend().catch(() => undefined); // still send: the error shows on the call
  // The request config was merged with the old defaults before this ran, so copy the new ones in.
  config.baseURL = http.defaults.baseURL;
  const token = http.defaults.headers.common["X-API-Token"];
  if (token) config.headers.set("X-API-Token", String(token));
  return config;
});

/** Turn any thrown value (axios, FastAPI 422 lists, plain Error) into one readable line. */
export function errorMessage(err: unknown, fallback = "Something went wrong."): string {
  const e = err as {
    response?: { data?: { detail?: unknown } };
    code?: string;
    message?: string;
  };
  const detail = e?.response?.data?.detail;
  if (typeof detail === "string" && detail) return detail;
  if (detail && typeof detail === "object" && "message" in detail) return String((detail as { message: unknown }).message);
  if (Array.isArray(detail) && detail.length) {
    return detail
      .map((d: { loc?: unknown[]; msg?: string }) => {
        const field = d.loc?.[d.loc.length - 1];
        return field && field !== "body" ? `${String(field)}: ${d.msg}` : d.msg;
      })
      .join("; ");
  }
  if (e?.code === "ERR_NETWORK") return "Can't reach the backend. Is it still running?";
  return e?.message || fallback;
}

export function isCancel(err: unknown): boolean {
  return axios.isCancel(err);
}
