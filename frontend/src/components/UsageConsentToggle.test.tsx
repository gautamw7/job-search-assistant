import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../api";
import { UsageConsentToggle } from "./UsageConsentToggle";

vi.mock("../api", () => ({ api: { getUsageConsent: vi.fn(), setUsageConsent: vi.fn() } }));

const get = vi.mocked(api.getUsageConsent);
const set = vi.mocked(api.setUsageConsent);

beforeEach(() => {
  get.mockReset();
  set.mockReset();
});

describe("UsageConsentToggle", () => {
  it("shows the saved answer", async () => {
    get.mockResolvedValue({ answered: true, enabled: true });
    render(<UsageConsentToggle />);
    expect(await screen.findByRole("checkbox")).toBeChecked();
  });

  it("saves a change the user makes", async () => {
    get.mockResolvedValue({ answered: true, enabled: true });
    set.mockResolvedValue({ answered: true, enabled: false });
    render(<UsageConsentToggle />);
    const box = await screen.findByRole("checkbox");
    fireEvent.click(box);
    expect(set).toHaveBeenCalledWith(false);
    await waitFor(() => expect(box).not.toBeChecked());
  });

  it("shows an error when saving fails", async () => {
    get.mockResolvedValue({ answered: true, enabled: false });
    set.mockRejectedValue(new Error("down"));
    render(<UsageConsentToggle />);
    fireEvent.click(await screen.findByRole("checkbox"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not save this setting.");
  });
});
