import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ConfigErrorPage } from "../../../src/pages/ConfigErrorPage";

describe("ConfigErrorPage", () => {
  it("announces the configuration problem", () => {
    render(<ConfigErrorPage message="/config.json returned 404." />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("WriteNow could not start");
    expect(screen.getByRole("alert")).toHaveTextContent("/config.json returned 404.");
  });
});
