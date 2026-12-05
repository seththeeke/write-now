import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BrandBoard } from "../../../../src/components/art/BrandBoard";
import { EnvelopeArt } from "../../../../src/components/art/EnvelopeArt";
import { Wordmark } from "../../../../src/components/art/Wordmark";

describe("brand art", () => {
  it("names the wordmark WriteNow and hides its script letters from screen readers", () => {
    render(<Wordmark className="text-4xl" />);
    expect(screen.getByText("WriteNow")).toHaveClass("sr-only");
    expect(screen.getByText("Write Now")).toHaveAttribute("aria-hidden", "true");
  });

  it("draws the envelope as decoration and lists the palette", () => {
    const { container } = render(<EnvelopeArt className="w-20" />);
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    render(<BrandBoard />);
    expect(screen.getByRole("list", { name: "Palette" }).children).toHaveLength(8);
  });
});
