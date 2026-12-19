import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { UpdateBanner } from "./UpdateBanner";

function fakeUpdate(version = "0.2.0") {
  return { version, downloadAndInstall: vi.fn(async () => undefined) };
}

describe("UpdateBanner", () => {
  it("shows nothing when there is no update", async () => {
    render(<UpdateBanner checkFn={async () => null} relaunchFn={vi.fn()} />);
    await new Promise((r) => setTimeout(r, 0));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("shows the new version and an install button", async () => {
    render(
      <UpdateBanner
        checkFn={async () => fakeUpdate("0.2.0") as never}
        relaunchFn={vi.fn()}
      />,
    );
    expect(
      await screen.findByText(/Version 0\.2\.0 is available/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Install and restart" }),
    ).toBeInTheDocument();
  });

  it("downloads, installs and restarts when the user agrees", async () => {
    const update = fakeUpdate();
    const relaunchFn = vi.fn(async () => undefined);
    const user = userEvent.setup();
    render(
      <UpdateBanner
        checkFn={async () => update as never}
        relaunchFn={relaunchFn}
      />,
    );
    await user.click(
      await screen.findByRole("button", { name: "Install and restart" }),
    );
    expect(update.downloadAndInstall).toHaveBeenCalledTimes(1);
    expect(relaunchFn).toHaveBeenCalledTimes(1);
  });

  it("stays silent when the update check fails (for example in a plain browser)", async () => {
    render(
      <UpdateBanner
        checkFn={async () => {
          throw new Error("no updater in this window");
        }}
        relaunchFn={vi.fn()}
      />,
    );
    await new Promise((r) => setTimeout(r, 0));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
