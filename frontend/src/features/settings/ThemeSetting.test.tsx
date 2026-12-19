import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { THEME_KEY } from "../../lib/theme";
import { ThemeSetting } from "./ThemeSetting";

beforeEach(() => {
  window.localStorage.clear();
  document.documentElement.className = "";
});

describe("ThemeSetting", () => {
  it("shows light as the default choice", () => {
    render(<ThemeSetting />);
    expect(screen.getByRole("button", { name: "Light" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Dark" })).toHaveAttribute("aria-pressed", "false");
  });

  it("switches to dark, saves it and updates the page", () => {
    render(<ThemeSetting />);
    fireEvent.click(screen.getByRole("button", { name: "Dark" }));
    expect(screen.getByRole("button", { name: "Dark" })).toHaveAttribute("aria-pressed", "true");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(window.localStorage.getItem(THEME_KEY)).toBe("dark");
  });

  it("starts from the saved choice", () => {
    window.localStorage.setItem(THEME_KEY, "system");
    render(<ThemeSetting />);
    expect(screen.getByRole("button", { name: "System" })).toHaveAttribute("aria-pressed", "true");
  });
});
