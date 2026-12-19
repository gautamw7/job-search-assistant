import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { HistoryPage } from "./HistoryPage";

describe("HistoryPage loading", () => {
  it("shows skeleton rows and no 'Nothing here yet' while loading", () => {
    const { container } = render(
      <HistoryPage
        entries={{}}
        cards={{}}
        loading
        error={null}
        copiedKey={null}
        onCopy={vi.fn()}
        onRefresh={vi.fn()}
      />,
    );
    expect(container.querySelectorAll('[aria-busy="true"]')).toHaveLength(3);
    expect(screen.queryByText("Nothing here yet")).not.toBeInTheDocument();
  });
});
