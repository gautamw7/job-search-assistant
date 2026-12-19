export type ThemeChoice = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

/** Same key as the inline script in index.html, which sets the class before first paint. */
export const THEME_KEY = "cold-open-theme";
export const DEFAULT_THEME: ThemeChoice = "light";

/** Page background per theme, also used for the native window (see tauri.conf.json). */
export const WINDOW_BACKGROUND: Record<ResolvedTheme, string> = {
  light: "#F7FCFE",
  dark: "#070A3A",
};

type TauriWindow = {
  setTheme?: (theme: ResolvedTheme | null) => Promise<void>;
  setBackgroundColor?: (color: string) => Promise<void>;
};
type TauriGlobal = Window & {
  __TAURI__?: { window?: { getCurrentWindow?: () => TauriWindow } };
};

export function isThemeChoice(value: unknown): value is ThemeChoice {
  return value === "light" || value === "dark" || value === "system";
}

export function getStoredTheme(): ThemeChoice {
  try {
    const value = window.localStorage.getItem(THEME_KEY);
    return isThemeChoice(value) ? value : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

function systemPrefersDark(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function resolveTheme(choice: ThemeChoice): ResolvedTheme {
  if (choice === "system") return systemPrefersDark() ? "dark" : "light";
  return choice;
}

/** Make the native window match the page. A no-op in a plain browser. */
function syncWindow(choice: ThemeChoice, resolved: ResolvedTheme): void {
  try {
    const win = (window as TauriGlobal).__TAURI__?.window?.getCurrentWindow?.();
    if (!win) return;
    // null lets the window follow the operating system.
    void Promise.resolve(win.setTheme?.(choice === "system" ? null : resolved)).catch(() => undefined);
    void Promise.resolve(win.setBackgroundColor?.(WINDOW_BACKGROUND[resolved])).catch(() => undefined);
  } catch {
    // Never let a window call break the page.
  }
}

export function applyTheme(choice: ThemeChoice): ResolvedTheme {
  const resolved = resolveTheme(choice);
  document.documentElement.classList.toggle("dark", resolved === "dark");
  syncWindow(choice, resolved);
  return resolved;
}

/** Save the choice and apply it now. */
export function setTheme(choice: ThemeChoice): ResolvedTheme {
  try {
    window.localStorage.setItem(THEME_KEY, choice);
  } catch {
    // Private mode or blocked storage: the choice still applies until the app closes.
  }
  return applyTheme(choice);
}

let watching = false;

/** Apply the saved choice at startup and follow the system when the choice is "system". */
export function initTheme(): void {
  applyTheme(getStoredTheme());
  if (watching || typeof window.matchMedia !== "function") return;
  watching = true;
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    if (getStoredTheme() === "system") applyTheme("system");
  });
}
