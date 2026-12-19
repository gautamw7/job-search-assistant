import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../api";
import { UsageConsentBanner } from "./UsageConsentBanner";

vi.mock("../api", () => ({
  api: { getUsageConsent: vi.fn(), setUsageConsent: vi.fn() },
}));

const get = vi.mocked(api.getUsageConsent);
const set = vi.mocked(api.setUsageConsent);

beforeEach(() => {
  get.mockReset();
  set.mockReset();
});

describe("UsageConsentBanner", () => {
  it("asks when the user has not answered yet", async () => {
    get.mockResolvedValue({ answered: false, enabled: false });
    render(<UsageConsentBanner />);
    expect(await screen.findByText(/track how you use the app over a rolling 7 days/i)).toBeInTheDocument();
  });

  it("saves yes and hides the question", async () => {
    get.mockResolvedValue({ answered: false, enabled: false });
    set.mockResolvedValue({ answered: true, enabled: true });
    render(<UsageConsentBanner />);
    fireEvent.click(await screen.findByRole("button", { name: "Yes, track" }));
    expect(set).toHaveBeenCalledWith(true);
    await waitFor(() => expect(screen.queryByText(/rolling 7 days/i)).not.toBeInTheDocument());
  });

  it("saves no and hides the question", async () => {
    get.mockResolvedValue({ answered: false, enabled: false });
    set.mockResolvedValue({ answered: true, enabled: false });
    render(<UsageConsentBanner />);
    fireEvent.click(await screen.findByRole("button", { name: "No thanks" }));
    expect(set).toHaveBeenCalledWith(false);
    await waitFor(() => expect(screen.queryByText(/rolling 7 days/i)).not.toBeInTheDocument());
  });

  it("does not ask again once answered", async () => {
    get.mockResolvedValue({ answered: true, enabled: true });
    const { container } = render(<UsageConsentBanner />);
    await waitFor(() => expect(get).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });
});
