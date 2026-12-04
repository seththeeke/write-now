import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Button } from "../../../../src/components/ui/Button";
import { cx } from "../../../../src/components/ui/classes";
import { Checkbox } from "../../../../src/components/ui/Checkbox";
import { EmptyState } from "../../../../src/components/ui/EmptyState";
import { ErrorState } from "../../../../src/components/ui/ErrorState";
import { IconButton } from "../../../../src/components/ui/IconButton";
import { PenIcon } from "../../../../src/components/ui/icons";
import { Select } from "../../../../src/components/ui/Select";
import { Skeleton } from "../../../../src/components/ui/Skeleton";
import { Spinner } from "../../../../src/components/ui/Spinner";
import { Switch } from "../../../../src/components/ui/Switch";

describe("cx", () => {
  it("joins only non-empty names", () => {
    expect(cx("a", false, null, undefined, "", "b")).toBe("a b");
  });
});

describe("Button", () => {
  it("is a button by default and calls onClick", async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Save</Button>);
    const button = screen.getByRole("button", { name: "Save" });
    expect(button).toHaveAttribute("type", "button");
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("is disabled and announces a spinner while busy", () => {
    render(
      <Button busy variant="danger" type="submit">
        Delete
      </Button>,
    );
    const button = screen.getByRole("button", { name: /Delete/ });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button).toHaveAttribute("type", "submit");
    expect(screen.getByRole("status")).toHaveTextContent("Working");
  });

  it.each(["primary", "secondary", "ghost"] as const)("renders the %s variant", (variant) => {
    render(<Button variant={variant}>Go</Button>);
    expect(screen.getByRole("button", { name: "Go" })).not.toHaveAttribute("aria-busy");
  });
});

describe("IconButton", () => {
  it("is named by its label and reports pressed", () => {
    render(<IconButton label="Bold" icon={<PenIcon />} pressed />);
    expect(screen.getByRole("button", { name: "Bold", pressed: true })).toBeInTheDocument();
  });
});

describe("Spinner and Skeleton", () => {
  it("announce loading and hide placeholders", () => {
    render(
      <>
        <Spinner size="sm" label="Saving" />
        <Spinner />
        <Skeleton className="h-4" />
      </>,
    );
    expect(screen.getAllByRole("status").map((s) => s.textContent)).toEqual(["Saving", "Loading"]);
    expect(screen.getByTestId("skeleton")).toHaveAttribute("aria-hidden", "true");
  });
});

describe("Select, Checkbox and Switch", () => {
  it("are labelled and change", async () => {
    const onToggle = vi.fn();
    render(
      <>
        <Select label="Folder" options={[{ value: "a", label: "Family" }]} defaultValue="a" />
        <Checkbox label="Notify them" />
        <Switch label="Weekly email" checked={false} onChange={onToggle} />
      </>,
    );
    expect(screen.getByLabelText("Folder")).toHaveValue("a");
    await userEvent.click(screen.getByLabelText("Notify them"));
    expect(screen.getByLabelText("Notify them")).toBeChecked();
    await userEvent.click(screen.getByRole("switch", { name: "Weekly email" }));
    expect(onToggle).toHaveBeenCalledWith(true);
  });

  it("shows a switch that is on", () => {
    render(<Switch label="On" checked onChange={() => undefined} />);
    expect(screen.getByRole("switch", { name: "On" })).toHaveAttribute("aria-checked", "true");
  });
});

describe("EmptyState and ErrorState", () => {
  it("offer the next action and a retry", async () => {
    const onRetry = vi.fn();
    render(
      <>
        <EmptyState title="No letters" message="Write one." action={<a href="/write">Write</a>} />
        <ErrorState message="Could not load." onRetry={onRetry} />
        <ErrorState title="Offline" message="No connection." />
      </>,
    );
    expect(screen.getByRole("heading", { name: "No letters" })).toBeInTheDocument();
    expect(screen.getAllByRole("alert")).toHaveLength(2);
    expect(screen.getByRole("heading", { name: "Offline" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});
