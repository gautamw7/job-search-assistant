import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { createUpdateStore } from "../lib/updateStore";
import { UpdateBanner } from "./UpdateBanner";

function fakeUpdate(version = "0.2.0") {
  return { version, downloadAndInstall: vi.fn(async () => undefined) };
}
const storeFor = (found: unknown) => createUpdateStore((async () => found) as never);

describe("UpdateBanner", () => {
  it("shows nothing when there is no update", async () => {
    render(<UpdateBanner store={storeFor(null)} relaunchFn={vi.fn()} />);
    await new Promise((r) => setTimeout(r, 0));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("shows the new version and an install button", async () => {
    render(<UpdateBanner store={storeFor(fakeUpdate("0.2.0"))} relaunchFn={vi.fn()} />);
    expect(await screen.findByText(/Version 0\.2\.0 is available/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Install and restart" })).toBeInTheDocument();
  });

  it("downloads, installs and restarts when the user agrees", async () => {
    const update = fakeUpdate();
    const relaunchFn = vi.fn(async () => undefined);
    const user = userEvent.setup();
    render(<UpdateBanner store={storeFor(update)} relaunchFn={relaunchFn} />);
    await user.click(await screen.findByRole("button", { name: "Install and restart" }));
    expect(update.downloadAndInstall).toHaveBeenCalledTimes(1);
    expect(relaunchFn).toHaveBeenCalledTimes(1);
  });

  it("hides the prompt on Later", async () => {
    const user = userEvent.setup();
    render(<UpdateBanner store={storeFor(fakeUpdate())} relaunchFn={vi.fn()} />);
    await user.click(await screen.findByRole("button", { name: "Later" }));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("stays silent when the update check fails (for example in a plain browser)", async () => {
    const store = createUpdateStore(async () => {
      throw new Error("no updater in this window");
    });
    render(<UpdateBanner store={store} relaunchFn={vi.fn()} />);
    await new Promise((r) => setTimeout(r, 0));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(store.getState().status).toBe("error");
  });
});
