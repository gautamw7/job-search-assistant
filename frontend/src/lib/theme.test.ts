import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  THEME_KEY,
  WINDOW_BACKGROUND,
  applyTheme,
  getStoredTheme,
  initTheme,
  resolveTheme,
  setTheme,
} from "./theme";

function mockSystem(dark: boolean) {
  const listeners: Array<() => void> = [];
  window.matchMedia = vi.fn().mockImplementation(() => ({
    matches: dark,
    addEventListener: (_: string, fn: () => void) => listeners.push(fn),
    removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia;
  return { listeners, setDark: (v: boolean) => mockSystem(v) };
}

type TauriWin = { __TAURI__?: unknown };

beforeEach(() => {
  window.localStorage.clear();
  document.documentElement.className = "";
  delete (window as unknown as TauriWin).__TAURI__;
  mockSystem(false);
});
afterEach(() => vi.restoreAllMocks());

describe("theme choice", () => {
  it("defaults to light when nothing is saved or the value is not valid", () => {
    expect(getStoredTheme()).toBe("light");
    window.localStorage.setItem(THEME_KEY, "purple");
    expect(getStoredTheme()).toBe("light");
  });

  it("reads a saved choice", () => {
    window.localStorage.setItem(THEME_KEY, "dark");
    expect(getStoredTheme()).toBe("dark");
  });

  it("resolves 'system' from the operating system setting", () => {
    mockSystem(true);
    expect(resolveTheme("system")).toBe("dark");
    mockSystem(false);
    expect(resolveTheme("system")).toBe("light");
    expect(resolveTheme("dark")).toBe("dark");
  });
});

describe("applying the theme", () => {
  it("adds and removes the dark class and saves the choice", () => {
    setTheme("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(window.localStorage.getItem(THEME_KEY)).toBe("dark");
    setTheme("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });

  it("uses dark for 'system' when the system is dark", () => {
    mockSystem(true);
    applyTheme("system");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });

  it("applies the saved choice at startup and follows later system changes", () => {
    const sys = mockSystem(false);
    window.localStorage.setItem(THEME_KEY, "system");
    initTheme();
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    sys.setDark(true);
    // The change handler registered on the first matchMedia call re-reads the system.
    sys.listeners.forEach((fn) => fn());
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });
});

describe("native window", () => {
  function withTauri() {
    const win = {
      setTheme: vi.fn().mockResolvedValue(undefined),
      setBackgroundColor: vi.fn().mockResolvedValue(undefined),
    };
    (window as unknown as TauriWin).__TAURI__ = { window: { getCurrentWindow: () => win } };
    return win;
  }

  it("sets the window theme and background to match", () => {
    const win = withTauri();
    setTheme("dark");
    expect(win.setTheme).toHaveBeenCalledWith("dark");
    expect(win.setBackgroundColor).toHaveBeenCalledWith(WINDOW_BACKGROUND.dark);
    setTheme("light");
    expect(win.setTheme).toHaveBeenLastCalledWith("light");
    expect(win.setBackgroundColor).toHaveBeenLastCalledWith(WINDOW_BACKGROUND.light);
  });

  it("lets the window follow the system for 'system'", () => {
    const win = withTauri();
    setTheme("system");
    expect(win.setTheme).toHaveBeenCalledWith(null);
  });

  it("does not throw when a window call fails", () => {
    const win = withTauri();
    win.setTheme.mockRejectedValue(new Error("not allowed"));
    expect(() => setTheme("dark")).not.toThrow();
  });
});
