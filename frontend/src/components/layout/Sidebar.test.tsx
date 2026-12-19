import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Sidebar } from "./Sidebar";

describe("Sidebar", () => {
  it("has no Jobs entry (the Jobs section is paused)", () => {
    render(
      <Sidebar
        activeTab="generator"
        onChange={vi.fn()}
        online
        attention={[]}
        badges={{ tracker: 0 }}
      />,
    );
    expect(
      screen.queryByRole("button", { name: /jobs/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /tracker/i }),
    ).toBeInTheDocument();
  });
});
