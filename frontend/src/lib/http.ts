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

/** Folder where the desktop shell writes its logs; "" outside the desktop app. */
export function getLogDir(): string {
  return logDir;
}

export function configureBackend(): Promise<void> {
  if (!configured) {
    configured = (async () => {
      const invoke = (window as unknown as TauriWindow).__TAURI__?.core?.invoke;
      if (!invoke) return;
      try {
        const cfg = await invoke<{ baseUrl: string; token: string; logDir: string }>("get_backend_config");
        http.defaults.baseURL = cfg.baseUrl;
        http.defaults.headers.common["X-API-Token"] = cfg.token;
        logDir = cfg.logDir;
      } catch (err) {
        console.error("Could not read backend config from the desktop shell", err);
      }
    })();
  }
  return configured;
}

// Every request waits until the desktop shell has given us the backend address and token,
// so a page that fetches on mount cannot call the wrong address.
http.interceptors.request.use(async (config) => {
  await configureBackend();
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
