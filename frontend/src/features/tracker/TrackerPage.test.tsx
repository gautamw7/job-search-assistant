import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../../context/ToastContext";
import { TrackerPage } from "./TrackerPage";
import type { useTracker } from "./useTracker";

type Tracker = ReturnType<typeof useTracker>;

function trackerWith(overrides: Partial<Tracker>): Tracker {
  return {
    contacts: [],
    followupDays: 4,
    loading: false,
    refresh: vi.fn(),
    update: vi.fn(async () => true),
    dueCount: 0,
    ...overrides,
  } as Tracker;
}

describe("TrackerPage loading", () => {
  it("shows 3 skeleton rows and no empty text while loading", () => {
    const { container } = render(
      <ToastProvider>
        <TrackerPage
          tracker={trackerWith({ loading: true })}
          cards={{}}
          copiedKey={null}
          onCopy={() => undefined}
          onHistoryChanged={() => undefined}
        />
      </ToastProvider>,
    );
    expect(container.querySelectorAll('[aria-busy="true"]')).toHaveLength(3);
    expect(screen.queryByText("No contacts yet")).not.toBeInTheDocument();
  });
});
