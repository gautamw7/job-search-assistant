type TauriWindow = {
  __TAURI__?: {
    core?: {
      invoke: (cmd: string, args?: Record<string, unknown>) => Promise<unknown>;
    };
  };
};

/** Startup timing hook: the desktop shell records the moment (only when it is
 *  asked to, via COLD_OPEN_TIMING_FILE). Silent in a plain browser. */
export function mark(label: string): void {
  const invoke = (window as unknown as TauriWindow).__TAURI__?.core?.invoke;
  invoke?.("report_mark", { label }).catch(() => undefined);
}
