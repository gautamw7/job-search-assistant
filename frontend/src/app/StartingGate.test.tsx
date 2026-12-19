import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StartingGate } from "./Workspace";

describe("StartingGate", () => {
  it("disables buttons inside while the backend is starting", () => {
    render(
      <StartingGate starting>
        <button type="button">Generate</button>
      </StartingGate>,
    );
    expect(screen.getByRole("button", { name: "Generate" })).toBeDisabled();
  });

  it("leaves buttons enabled once the backend is ready", () => {
    render(
      <StartingGate starting={false}>
        <button type="button">Generate</button>
      </StartingGate>,
    );
    expect(screen.getByRole("button", { name: "Generate" })).toBeEnabled();
  });
});
