import { mark } from "../lib/timing";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../api";
import { configureBackend } from "../lib/http";

export type BackendState = "connecting" | "ready" | "failed";
const MAX_ATTEMPTS = 40;
const MAX_PASSES = 2; // the first window, plus one automatic restart

/** Waits for the backend sidecar to come up, then keeps a light heartbeat. */
export function useBackend() {
  const [state, setState] = useState<BackendState>("connecting");
  const [attempt, setAttempt] = useState(0);
  const [online, setOnline] = useState(true);
  const generation = useRef(0);

  const connect = useCallback(async () => {
    const run = ++generation.current;
    setState("connecting");
    await configureBackend().catch(() => undefined); // no config: the polls below fail and show the failure banner
    // One automatic restart: a full window of polls, then one more full window.
    for (let pass = 1; pass <= MAX_PASSES; pass++) {
      for (let i = 1; i <= MAX_ATTEMPTS; i++) {
        if (run !== generation.current) return;
        setAttempt(i);
        try {
          if (await api.health()) {
            setOnline(true);
            setState("ready");
            mark("backend-ready");
            return;
          }
        } catch {
          await new Promise((r) => setTimeout(r, Math.min(300 * i, 1500)));
        }
      }
    }
    if (run === generation.current) setState("failed");
  }, []);

  useEffect(() => {
    connect();
    return () => {
      generation.current++;
    };
  }, [connect]);

  useEffect(() => {
    if (state !== "ready") return;
    const id = window.setInterval(() => {
      api
        .health()
        .then(setOnline)
        .catch(() => setOnline(false));
    }, 15000);
    return () => window.clearInterval(id);
  }, [state]);

  return { state, attempt, maxAttempts: MAX_ATTEMPTS, online, retry: connect };
}
