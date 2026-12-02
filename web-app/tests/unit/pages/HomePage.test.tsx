import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HomePage } from "../../../src/pages/HomePage";
import { createMemoryServices } from "../../../src/services/memory/createMemoryServices";
import { renderWithServices } from "../support/render";

describe("HomePage", () => {
  it("names the product and links to the health check", () => {
    renderWithServices(<HomePage />, createMemoryServices());
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("WriteNow");
    expect(screen.getByRole("link", { name: "Service health" })).toHaveAttribute("href", "/health");
  });
});
