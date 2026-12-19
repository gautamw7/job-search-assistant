import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { Spinner } from "../components/ui";

it("renders the Spinner in the document", () => {
  const { container } = render(<Spinner />);
  expect(container.querySelector("svg.animate-spin")).toBeInTheDocument();
});
