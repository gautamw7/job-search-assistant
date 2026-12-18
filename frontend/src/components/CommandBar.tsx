import { useCallback, useEffect, useRef, useState } from "react";
import type { ActiveTab } from "../types";

const COMMANDS: { tab: ActiveTab; label: string }[] = [
  { tab: "generator", label: "Generate" },
  { tab: "jobs", label: "Jobs" },
  { tab: "tracker", label: "Outreach tracker" },
  { tab: "history", label: "History" },
  { tab: "resume", label: "Resume" },
  { tab: "style", label: "Style" },
  { tab: "config", label: "Settings" },
];

/**
 * Ctrl/Cmd+K opens a dialog to jump to a page. Enter runs the highlighted
 * item, Escape closes it and returns focus to the element that had it.
 */
export function CommandBar({
  onNavigate,
}: {
  onNavigate: (tab: ActiveTab) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const dialogRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);

  const needle = query.trim().toLowerCase();
  const matches = COMMANDS.filter((c) =>
    c.label.toLowerCase().includes(needle),
  );

  const openBar = useCallback(() => {
    returnFocus.current = document.activeElement as HTMLElement | null;
    setQuery("");
    setActive(0);
    setOpen(true);
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    returnFocus.current?.focus();
  }, []);

  const run = (tab: ActiveTab) => {
    onNavigate(tab);
    close();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (open) close();
        else openBar();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close, openBar]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  if (!open) return null;

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!matches.length) return;
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((a) => (a + step + matches.length) % matches.length);
    } else if (e.key === "Enter") {
      const chosen = matches[active];
      if (chosen) {
        e.preventDefault();
        run(chosen.tab);
      }
    } else if (e.key === "Tab") {
      // Focus trap: Tab wraps between the first and last control inside the dialog.
      const items = Array.from(
        dialogRef.current?.querySelectorAll<HTMLElement>("input, button") ?? [],
      );
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 pt-[15vh]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Command bar"
        onKeyDown={onKeyDown}
        className="command-bar-enter card w-full max-w-md overflow-hidden p-0"
      >
        <input
          ref={inputRef}
          aria-label="Type a page or action"
          placeholder="Jump to a page or run an action…"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          className="input w-full rounded-none border-0 border-b border-slate-800 bg-transparent px-4 py-3 text-sm"
        />
        <ul className="max-h-72 overflow-y-auto p-2">
          {matches.length === 0 ? (
            <li className="px-3 py-2 text-sm text-slate-400">No matches</li>
          ) : (
            matches.map((c, i) => (
              <li key={c.tab}>
                <button
                  type="button"
                  aria-current={i === active ? "true" : undefined}
                  onClick={() => run(c.tab)}
                  className={`w-full rounded-lg px-3 py-2 text-left text-sm ${
                    i === active
                      ? "bg-slate-800 text-white"
                      : "text-slate-300 hover:bg-slate-800/60"
                  }`}
                >
                  {c.label}
                </button>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}
