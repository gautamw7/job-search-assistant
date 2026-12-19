import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../../context/ToastContext";
import { SettingsPage } from "./SettingsPage";

vi.mock("../../api", () => ({
  api: new Proxy(
    {},
    {
      get: () =>
        vi.fn(async () => ({
          masked: null,
          message: "",
          usage: {},
          settings: {},
        })),
    },
  ),
}));

describe("SettingsPage", () => {
  it("has no Adzuna or Apify key card (job search is paused)", () => {
    render(
      <ToastProvider>
        <SettingsPage
          masked={{ brightdata: null, gemini: null, adzuna: null, apify: null }}
          onChanged={() => undefined}
        />
      </ToastProvider>,
    );
    expect(screen.queryByText("Adzuna")).not.toBeInTheDocument();
    expect(screen.queryByText("Apify")).not.toBeInTheDocument(); // job search keys are paused
  });
});
