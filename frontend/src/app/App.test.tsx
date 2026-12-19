import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useBackend } from "../hooks/useBackend";
import App from "./App";

vi.mock("../hooks/useBackend", () => ({ useBackend: vi.fn() }));
vi.mock("../components/CommandBar", () => ({ CommandBar: () => null }));
vi.mock("../components/UpdateBanner", () => ({ UpdateBanner: () => null }));
vi.mock("../components/UsageConsentBanner", () => ({ UsageConsentBanner: () => null }));
vi.mock("./Workspace", () => ({
  Workspace: ({ starting }: { starting: boolean }) => (
    <div data-testid="workspace" data-starting={String(starting)} />
  ),
}));

const backend = (state: "connecting" | "ready" | "failed") => ({
  state,
  attempt: 1,
  maxAttempts: 40,
  online: true,
  retry: vi.fn(),
});

beforeEach(() => {
  vi.mocked(useBackend).mockReset();
});

describe("App startup", () => {
  it("renders the Workspace while the backend is still connecting", () => {
    vi.mocked(useBackend).mockReturnValue(backend("connecting"));
    render(<App />);
    const workspace = screen.getByTestId("workspace");
    expect(workspace).toBeInTheDocument();
    expect(workspace).toHaveAttribute("data-starting", "true");
    expect(screen.queryByText("Starting Cold Open…")).not.toBeInTheDocument();
  });

  it("marks the Workspace as no longer starting once the backend is ready", () => {
    vi.mocked(useBackend).mockReturnValue(backend("ready"));
    render(<App />);
    expect(screen.getByTestId("workspace")).toHaveAttribute("data-starting", "false");
  });

  it("keeps the Workspace visible when the backend failed, with the failure message", () => {
    vi.mocked(useBackend).mockReturnValue(backend("failed"));
    render(<App />);
    expect(screen.getByTestId("workspace")).toBeInTheDocument();
    expect(screen.getByText("The backend didn't start")).toBeInTheDocument();
  });
});
