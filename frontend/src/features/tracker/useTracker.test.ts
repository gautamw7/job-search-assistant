import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../../api";
import { useTracker } from "./useTracker";

const toast = vi.hoisted(() => ({
  error: vi.fn(),
  success: vi.fn(),
  info: vi.fn(),
}));

vi.mock("../../context/ToastContext", () => ({ useToast: () => toast }));
vi.mock("../../api", () => ({
  api: { contacts: vi.fn(), updateContact: vi.fn() },
}));

const URL = "https://www.linkedin.com/in/someone";

function contact(status: string) {
  return {
    linkedin_url: URL,
    status,
    notes: "",
    followup_sent: false,
    latest_message: "hi",
    latest_kind: "outreach",
    latest_at: null,
    original_message: "hi",
    messages: [],
    message_count: 1,
    followup_due: false,
    followup_due_at: null,
    days_since_contact: null,
  } as never;
}

describe("useTracker.update (optimistic)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.contacts).mockResolvedValue({
      contacts: [contact("drafted")],
      statuses: ["drafted", "sent"],
      followup_after_days: 4,
    } as never);
  });

  it("shows the new status before the API resolves", async () => {
    let resolve: (v: unknown) => void = () => undefined;
    vi.mocked(api.updateContact).mockReturnValue(
      new Promise((r) => (resolve = r)) as never,
    );

    const { result } = renderHook(() => useTracker(true));
    await waitFor(() => expect(result.current.contacts).toHaveLength(1));

    act(() => {
      void result.current.update(URL, { status: "sent" });
    });

    // Still pending: the screen already shows the change.
    expect(result.current.contacts[0].status).toBe("sent");
    await act(async () => resolve({ status: "sent" }));
  });

  it("rolls back to the old status and toasts once when the API rejects", async () => {
    vi.mocked(api.updateContact).mockRejectedValue(new Error("boom"));

    const { result } = renderHook(() => useTracker(true));
    await waitFor(() => expect(result.current.contacts).toHaveLength(1));

    let ok = true;
    await act(async () => {
      ok = await result.current.update(URL, { status: "sent" });
    });

    expect(ok).toBe(false);
    expect(result.current.contacts[0].status).toBe("drafted");
    expect(toast.error).toHaveBeenCalledTimes(1);
  });
});
