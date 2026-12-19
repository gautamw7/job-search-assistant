import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { BootScreen } from "./BootScreen";

describe("BootScreen failure message", () => {
  it("names what failed, offers Retry, and shows the log folder path", () => {
    const onRetry = vi.fn();
    render(
      <BootScreen
        failed
        attempt={80}
        maxAttempts={40}
        onRetry={onRetry}
        logDir="/home/user/.local/share/com.gautamw.jobsearchassistant/logs"
      />,
    );
    expect(screen.getByText("The backend didn't start")).toBeInTheDocument();
    expect(
      screen.getByText("/home/user/.local/share/com.gautamw.jobsearchassistant/logs"),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("shows progress while still connecting", () => {
    render(<BootScreen failed={false} attempt={3} maxAttempts={40} onRetry={() => {}} />);
    expect(screen.getByText("Waiting for the backend (3/40)")).toBeInTheDocument();
  });
});
