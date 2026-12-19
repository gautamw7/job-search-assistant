import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ResultCard } from "./ResultCard";
import type { JobTarget } from "../../../types";

const URL = "https://www.linkedin.com/in/someone";

function target(overrides: Partial<JobTarget>): JobTarget {
  return {
    linkedin_url: URL,
    status: "checking",
    generated_message: "Hello there, I liked your post.",
    generated_at: "2026-12-19 10:00:00",
    error: null,
    fact_check: { status: "pending", issues: [] },
    shared_background: [],
    ...overrides,
  } as JobTarget;
}

describe("ResultCard while the fact check is pending", () => {
  it("shows the draft and the 'Checking facts' label", () => {
    render(
      <ResultCard
        target={target({})}
        versions={[]}
        busy={false}
        copiedKey={null}
        onCopy={vi.fn()}
        onRetry={vi.fn()}
        onRegenerate={vi.fn()}
        onAddProfiles={vi.fn()}
        onMarkSent={vi.fn()}
      />,
    );
    expect(screen.getByText("Checking facts")).toBeInTheDocument();
    expect(
      screen.getByText("Hello there, I liked your post."),
    ).toBeInTheDocument();
  });

  it("shows the fact-check result once it has arrived", () => {
    render(
      <ResultCard
        target={target({
          status: "success",
          fact_check: { status: "pass", issues: [] },
        })}
        versions={[]}
        busy={false}
        copiedKey={null}
        onCopy={vi.fn()}
        onRetry={vi.fn()}
        onRegenerate={vi.fn()}
        onAddProfiles={vi.fn()}
        onMarkSent={vi.fn()}
      />,
    );
    expect(screen.queryByText("Checking facts")).not.toBeInTheDocument();
    expect(screen.getByText(/Fact-checked/)).toBeInTheDocument();
    expect(
      screen.getByText("Hello there, I liked your post."),
    ).toBeInTheDocument();
  });
});
