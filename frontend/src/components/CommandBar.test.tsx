import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CommandBar } from "./CommandBar";

describe("CommandBar", () => {
  it("Ctrl+K opens the dialog", async () => {
    const user = userEvent.setup();
    render(<CommandBar onNavigate={vi.fn()} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await user.keyboard("{Control>}k{/Control}");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("typing 'track' lists Outreach tracker", async () => {
    const user = userEvent.setup();
    render(<CommandBar onNavigate={vi.fn()} />);
    await user.keyboard("{Control>}k{/Control}");
    await user.type(screen.getByRole("textbox"), "track");
    expect(
      screen.getByRole("button", { name: "Outreach tracker" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Jobs" }),
    ).not.toBeInTheDocument();
  });

  it("does not list the paused Jobs section", async () => {
    const user = userEvent.setup();
    render(<CommandBar onNavigate={vi.fn()} />);
    await user.keyboard("{Control>}k{/Control}");
    await user.type(screen.getByRole("textbox"), "jobs");
    expect(screen.getByText("No matches")).toBeInTheDocument();
  });

  it("Enter navigates to the first match", async () => {
    const user = userEvent.setup();
    const onNavigate = vi.fn();
    render(<CommandBar onNavigate={onNavigate} />);
    await user.keyboard("{Control>}k{/Control}");
    await user.type(screen.getByRole("textbox"), "track{Enter}");
    expect(onNavigate).toHaveBeenCalledWith("tracker");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("Escape closes it and returns focus to where it was", async () => {
    const user = userEvent.setup();
    render(
      <>
        <button type="button">Before</button>
        <CommandBar onNavigate={vi.fn()} />
      </>,
    );
    const before = screen.getByRole("button", { name: "Before" });
    before.focus();
    await user.keyboard("{Control>}k{/Control}");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(before).toHaveFocus();
  });

  it("Tab moves through the list and wraps inside the dialog", async () => {
    const user = userEvent.setup();
    render(
      <>
        <button type="button">Outside</button>
        <CommandBar onNavigate={vi.fn()} />
      </>,
    );
    await user.keyboard("{Control>}k{/Control}");
    const input = screen.getByRole("textbox");
    expect(input).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("button", { name: "Generate" })).toHaveFocus();
    // Shift+Tab from the first control wraps to the last one; Tab from the last wraps back.
    await user.tab({ shift: true });
    expect(input).toHaveFocus();
    await user.tab({ shift: true });
    expect(screen.getByRole("button", { name: "Settings" })).toHaveFocus();
    await user.tab();
    expect(input).toHaveFocus();
  });
});
