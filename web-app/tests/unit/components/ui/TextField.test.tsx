import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { TextField } from "../../../../src/components/ui/TextField";

describe("TextField", () => {
  it("labels the input and describes it by hint and error", () => {
    render(<TextField label="Title" hint="Shown to the recipient." error="Required." />);
    const input = screen.getByLabelText("Title");
    expect(input).toHaveAttribute("type", "text");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("Shown to the recipient. Required.");
  });

  it("has no description or invalid state without hint and error", () => {
    render(<TextField label="Name" />);
    const input = screen.getByLabelText("Name");
    expect(input).not.toHaveAttribute("aria-describedby");
    expect(input).not.toHaveAttribute("aria-invalid");
  });

  it("shows and hides a password (issue #62)", async () => {
    render(<TextField label="Password" type="password" revealable />);
    const input = screen.getByLabelText("Password");
    expect(input).toHaveAttribute("type", "password");
    await userEvent.click(screen.getByRole("button", { name: "Show" }));
    expect(input).toHaveAttribute("type", "text");
    await userEvent.click(screen.getByRole("button", { name: "Hide" }));
    expect(input).toHaveAttribute("type", "password");
  });
});
