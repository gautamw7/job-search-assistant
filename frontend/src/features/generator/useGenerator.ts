import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "../../api";
import type { GeneratedResult, TargetPayload } from "../../api";
import { useToast } from "../../context/ToastContext";
import { canonicalLinkedin, extractLinkedinUrls } from "../../lib/format";
import { usePageVisible } from "../../hooks/usePageVisible";
import { errorMessage } from "../../lib/http";
import type { Job, JobTarget, Length, TargetRow, Tone } from "../../types";

const ROWS_KEY = "jsa.rows.v1";
const JOB_KEY = "jsa.job.v1";
// Every outreach card made in this browser session, keyed by profile URL.
// sessionStorage: kept across reloads, cleared when the tab is closed.
const CARDS_KEY = "jsa.cards.v1";
const POLL_MS = 1200;
const FINISHED = new Set(["success", "failed", "cancelled"]);

let rowSeq = 0;
const newRow = (url = ""): TargetRow => ({
  id: `r${Date.now().toString(36)}${rowSeq++}`,
  url,
  note: "",
});

function loadRows(): TargetRow[] {
  try {
    const raw = localStorage.getItem(ROWS_KEY);
    const parsed = raw ? (JSON.parse(raw) as TargetRow[]) : [];
    if (Array.isArray(parsed) && parsed.length) return parsed;
  } catch {
    /* storage unavailable or corrupt: start fresh */
  }
  return [newRow()];
}

function toPayload(row: TargetRow, url: string): TargetPayload {
  const prefs = { length: row.length, tone: row.tone };
  const hasPrefs = Boolean(row.length || row.tone);
  return {
    linkedin_url: url,
    additional_note: row.note.trim() || undefined,
    additional_preferences: hasPrefs ? prefs : undefined,
    refresh_profile: row.refresh || undefined,
  };
}

function loadCards(): Record<string, JobTarget> {
  try {
    const raw = sessionStorage.getItem(CARDS_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, JobTarget>) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function useGenerator(onFinished: () => void) {
  const toast = useToast();
  const [rows, setRows] = useState<TargetRow[]>(loadRows);
  const [cardsByUrl, setCardsByUrl] =
    useState<Record<string, JobTarget>>(loadCards);
  const [jobId, setJobId] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem(JOB_KEY);
    } catch {
      return null;
    }
  });
  const [job, setJob] = useState<Job | null>(null);
  const [busy, setBusy] = useState<Record<string, boolean>>({});
  const [starting, setStarting] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const finishedRef = useRef(onFinished);
  finishedRef.current = onFinished;
  const rowsRef = useRef(rows);
  rowsRef.current = rows;

  useEffect(() => {
    try {
      localStorage.setItem(ROWS_KEY, JSON.stringify(rows));
    } catch {
      /* ignore */
    }
  }, [rows]);

  useEffect(() => {
    try {
      sessionStorage.setItem(CARDS_KEY, JSON.stringify(cardsByUrl));
    } catch {
      /* ignore: storage full or unavailable */
    }
  }, [cardsByUrl]);

  const isRunning = job?.status === "running" || starting;

  // Rows waiting for the current run to finish, and a snapshot of every row sent
  // (so a failed one can be put back in the list with its note and preferences).
  const queueRef = useRef<TargetRow[]>([]);
  const sentRowsRef = useRef<Record<string, TargetRow>>({});
  const runningRef = useRef(false);
  const startBatchRef = useRef<(items: TargetRow[]) => void>(() => {});
  const [queuedCount, setQueuedCount] = useState(0);

  /** Put rows back in the list, skipping any profile already listed. */
  const restoreRows = useCallback((items: TargetRow[]) => {
    if (!items.length) return;
    setRows((prev) => {
      const have = new Set(
        prev
          .map((r) => canonicalLinkedin(r.url)?.toLowerCase())
          .filter(Boolean) as string[],
      );
      const back = items.filter((r) => {
        const key = canonicalLinkedin(r.url)?.toLowerCase();
        if (!key || have.has(key)) return false;
        have.add(key);
        return true;
      });
      const kept = prev.filter((r) => r.url.trim() || r.note.trim());
      return back.length ? [...kept, ...back] : prev;
    });
  }, []);

  const startBatch = useCallback(
    async (items: TargetRow[]) => {
      runningRef.current = true;
      setStarting(true);
      setJob(null); // progress bar tracks the current run only; old cards stay below
      for (const r of items) sentRowsRef.current[canonicalLinkedin(r.url)!] = r;
      try {
        const payload = items.map((r) =>
          toPayload(r, canonicalLinkedin(r.url)!),
        );
        const id = await api.startJob(payload);
        setStartedAt(Date.now());
        setNow(Date.now());
        try {
          sessionStorage.setItem(JOB_KEY, id);
        } catch {
          /* ignore */
        }
        setJobId(id);
      } catch (err) {
        runningRef.current = false;
        restoreRows(items);
        toast.error(
          errorMessage(
            err,
            "Could not start generation. Rows are back in the list.",
          ),
        );
      } finally {
        setStarting(false);
      }
    },
    [restoreRows, toast],
  );
  startBatchRef.current = startBatch;

  // Poll the running job. Real per-target stages come from the backend.
  // Paused while the window is hidden; it resumes (and polls at once) when shown again.
  const pageVisible = usePageVisible();
  useEffect(() => {
    if (!jobId || !pageVisible) return;
    let stopped = false;
    const tick = async () => {
      try {
        const state = await api.getJob(jobId);
        if (stopped) return;
        setJob(state);
        setCardsByUrl((prev) => ({
          ...prev,
          ...Object.fromEntries(state.targets.map((t) => [t.linkedin_url, t])),
        }));
        if (state.status !== "running") {
          stopped = true;
          window.clearInterval(timer);
          try {
            sessionStorage.removeItem(JOB_KEY);
          } catch {
            /* ignore */
          }
          const ok = state.targets.filter((t) => t.status === "success").length;
          const failed = state.targets.filter(
            (t) => t.status === "failed",
          ).length;
          if (state.status === "cancelled")
            toast.info(`Cancelled. ${ok} message(s) finished before stopping.`);
          else if (failed)
            toast.error(
              `${ok} generated, ${failed} failed. See the cards for details.`,
            );
          else toast.success(`${ok} message${ok === 1 ? "" : "s"} ready.`);
          const back = state.targets
            .filter((t) => t.status === "failed" || t.status === "cancelled")
            .map((t) => sentRowsRef.current[t.linkedin_url])
            .filter((r): r is TargetRow => Boolean(r));
          restoreRows(back);
          runningRef.current = false;
          finishedRef.current();
          const next = queueRef.current.splice(0);
          setQueuedCount(0);
          if (next.length) startBatchRef.current(next);
        }
      } catch (err) {
        if (stopped) return;
        stopped = true;
        window.clearInterval(timer);
        runningRef.current = false;
        setJobId(null);
        setJob(null);
        toast.error(errorMessage(err, "Lost track of the generation job."));
      }
    };
    const timer = window.setInterval(tick, POLL_MS);
    tick();
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [jobId, toast, pageVisible]);

  // Elapsed-time display only; progress itself is real.
  useEffect(() => {
    if (!isRunning) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [isRunning]);

  const issues = useMemo(() => {
    const seen = new Map<string, number>();
    const out: Record<string, string> = {};
    rows.forEach((row, i) => {
      if (!row.url.trim()) return;
      const canon = canonicalLinkedin(row.url);
      if (!canon) {
        out[row.id] = "Use a profile link like linkedin.com/in/jane-doe";
        return;
      }
      const key = canon.toLowerCase();
      if (seen.has(key))
        out[row.id] = `Same profile as row ${seen.get(key)! + 1}`;
      else seen.set(key, i);
    });
    return out;
  }, [rows]);

  const readyRows = useMemo(
    () =>
      rows.filter(
        (r) => r.url.trim() && canonicalLinkedin(r.url) && !issues[r.id],
      ),
    [rows, issues],
  );

  const updateRow = useCallback(
    (id: string, patch: Partial<TargetRow>) =>
      setRows((prev) =>
        prev.map((r) => (r.id === id ? { ...r, ...patch } : r)),
      ),
    [],
  );
  const addRow = useCallback(() => setRows((prev) => [...prev, newRow()]), []);
  const removeRow = useCallback(
    (id: string) =>
      setRows((prev) => {
        const next = prev.filter((r) => r.id !== id);
        return next.length ? next : [newRow()];
      }),
    [],
  );
  const clearRows = useCallback(() => setRows([newRow()]), []);
  /** Add a row with a pre-filled note (e.g. "about the ML Engineer role at X"). */
  const addNoteRow = useCallback((note: string) => {
    const kept = rowsRef.current.filter((r) => r.url.trim() || r.note.trim());
    setRows([...kept, { ...newRow(), note }]);
  }, []);

  /** Paste any text containing profile links; returns how many new rows were added. */
  const addUrls = useCallback((text: string): number => {
    const current = rowsRef.current;
    const existing = new Set(
      current
        .map((r) => canonicalLinkedin(r.url)?.toLowerCase())
        .filter(Boolean) as string[],
    );
    const fresh: string[] = [];
    for (const url of extractLinkedinUrls(text)) {
      const key = url.toLowerCase();
      if (!existing.has(key)) {
        existing.add(key);
        fresh.push(url);
      }
    }
    if (fresh.length) {
      // Drop untouched empty rows so pasted links replace the blank starter row.
      const kept = current.filter((r) => r.url.trim() || r.note.trim());
      setRows([...kept, ...fresh.map((u) => newRow(u))]);
    }
    return fresh.length;
  }, []);

  const generate = useCallback(() => {
    if (readyRows.length === 0) return;
    // Skip profiles already running or waiting in the queue.
    const busy = new Set<string>([
      ...(job?.targets ?? [])
        .filter((t) => !FINISHED.has(t.status))
        .map((t) => t.linkedin_url),
      ...queueRef.current.map((r) => canonicalLinkedin(r.url)!),
    ]);
    const items = readyRows.filter((r) => !busy.has(canonicalLinkedin(r.url)!));
    if (items.length === 0) {
      toast.info("Those profiles are already running or queued.");
      return;
    }
    // Rows leave the list while they run; failed ones come back.
    const ids = new Set(items.map((r) => r.id));
    setRows((prev) => {
      const kept = prev.filter((r) => !ids.has(r.id));
      return kept.length ? kept : [newRow()];
    });
    if (runningRef.current) {
      queueRef.current.push(...items);
      setQueuedCount(queueRef.current.length);
      toast.info(
        `Queued ${items.length}. They start when the current run finishes.`,
      );
      return;
    }
    startBatch(items);
  }, [job, readyRows, startBatch, toast]);

  const cancel = useCallback(async () => {
    if (!jobId) return;
    restoreRows(queueRef.current.splice(0));
    setQueuedCount(0);
    try {
      setJob(await api.cancelJob(jobId));
    } catch (err) {
      toast.error(errorMessage(err, "Could not cancel."));
    }
  }, [jobId, restoreRows, toast]);

  const runOne = useCallback(
    async (
      url: string,
      work: () => Promise<GeneratedResult>,
      failure: string,
    ) => {
      setBusy((b) => ({ ...b, [url]: true }));
      try {
        const r = await work();
        setCardsByUrl((c) => ({
          ...c,
          [url]: {
            ...(c[url] ?? { linkedin_url: url }),
            status: "success",
            generated_message: r.generated_message,
            generated_at: r.generated_at,
            error: null,
            fact_check: r.fact_check ?? null,
            shared_background: r.shared_background ?? [],
          } as JobTarget,
        }));
        finishedRef.current();
      } catch (err) {
        const message = errorMessage(err, failure);
        setCardsByUrl((c) => ({
          ...c,
          [url]: {
            ...(c[url] ?? { linkedin_url: url }),
            error: message,
          } as JobTarget,
        }));
        toast.error(message);
      } finally {
        setBusy((b) => ({ ...b, [url]: false }));
      }
    },
    [toast],
  );

  const retry = useCallback(
    (url: string) => {
      const row = rows.find((r) => canonicalLinkedin(r.url) === url);
      const payload = row ? toPayload(row, url) : { linkedin_url: url };
      return runOne(url, () => api.generateOne(payload), "Retry failed.");
    },
    [rows, runOne],
  );

  const regenerate = useCallback(
    (url: string, note: string, prefs?: { length?: Length; tone?: Tone }) =>
      runOne(
        url,
        () => api.regenerate(url, note, prefs),
        "Regeneration failed.",
      ),
    [runOne],
  );

  const cards = useMemo(() => Object.values(cardsByUrl), [cardsByUrl]);
  const currentTargets = job?.targets ?? [];
  const done = currentTargets.filter((t) => FINISHED.has(t.status)).length;
  const elapsed =
    startedAt && isRunning
      ? Math.max(0, Math.round((now - startedAt) / 1000))
      : 0;

  return {
    rows,
    issues,
    readyCount: readyRows.length,
    updateRow,
    addRow,
    removeRow,
    clearRows,
    addNoteRow,
    addUrls,
    job,
    cards,
    busy,
    isRunning,
    queuedCount,
    progress: { done, total: currentTargets.length },
    elapsed,
    generate,
    cancel,
    retry,
    regenerate,
  };
}
