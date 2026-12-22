import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StartupScreen } from "./StartupScreen";

describe("StartupScreen", () => {
  it("lists every step with its state", () => {
    render(
      <StartupScreen
        steps={[
          { label: "Start the local service", state: "done" },
          { label: "Check your API keys", state: "now" },
          { label: "Load your tracker and history", state: "waiting" },
        ]}
      />,
    );
    expect(screen.getByText("Start the local service").closest("li")).toHaveAttribute("data-state", "done");
    expect(screen.getByText("Check your API keys").closest("li")).toHaveAttribute("data-state", "now");
    expect(screen.queryByText(/Taking longer/)).not.toBeInTheDocument();
  });

  it("shows the hint and a retry link when a step failed", () => {
    render(<StartupScreen steps={[{ label: "Start the local service", state: "failed" }]} onRetry={() => {}} />);
    expect(screen.getByText(/Taking longer than usual/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });
});
