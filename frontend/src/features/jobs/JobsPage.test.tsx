import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../../context/ToastContext";
import { JobsPage } from "./JobsPage";

function jobsStub(overrides: Record<string, unknown>) {
  return {
    meta: null,
    profile: null,
    questions: [],
    suggesting: false,
    run: null,
    jobs: [],
    loadingJobs: false,
    filters: {
      status: "new",
      country: "",
      startupOnly: false,
      hideGerman: false,
      hideAbove: true,
    },
    setFilters: vi.fn(),
    suggest: vi.fn(),
    saveProfile: vi.fn(),
    search: vi.fn(),
    setStatus: vi.fn(),
    refreshSetup: vi.fn(async () => undefined),
    ...overrides,
  } as never;
}

describe("JobsPage loading", () => {
  it("shows a spinner, not 'No searches yet', while the search profile is loading", () => {
    const { container } = render(
      <ToastProvider>
        <JobsPage
          jobs={jobsStub({ profile: undefined })}
          onOpenTab={vi.fn()}
          onOutreach={vi.fn()}
        />
      </ToastProvider>,
    );
    expect(container.textContent).toContain("Loading job search");
    expect(container.textContent).not.toContain("No searches yet");
  });
});
