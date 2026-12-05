import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Dialog } from "../../../../src/components/ui/Dialog";
import { Sheet } from "../../../../src/components/ui/Sheet";
import { ToastProvider, useToast } from "../../../../src/components/ui/Toast";

function Harness({ side = false, empty = false }: { side?: boolean; empty?: boolean }): ReactNode {
  const [open, setOpen] = useState(false);
  const Overlay = side ? Sheet : Dialog;
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
        }}
      >
        Open
      </button>
      <Overlay
        open={open}
        title="Delete this letter?"
        onClose={() => {
          setOpen(false);
        }}
        {...(empty ? {} : { footer: <button type="button">Confirm</button> })}
      >
        <p>Body</p>
      </Overlay>
    </>
  );
}

function TypingHarness(): ReactNode {
  const [value, setValue] = useState("");
  return (
    <Dialog open title="Type here" onClose={() => undefined}>
      <button type="button">First</button>
      <label>
        Word
        <input
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
          }}
        />
      </label>
    </Dialog>
  );
}

describe("Dialog and Sheet", () => {
  it("keep focus in a field while each keystroke re-renders with a new onClose", async () => {
    render(<TypingHarness />);
    await userEvent.type(screen.getByLabelText("Word"), "DELETE");
    expect(screen.getByLabelText("Word")).toHaveValue("DELETE");
  });

  it("open titled, keep focus inside, and return focus on Escape", async () => {
    render(<Harness />);
    const opener = screen.getByRole("button", { name: "Open" });
    await userEvent.click(opener);
    const dialog = screen.getByRole("dialog", { name: "Delete this letter?" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    const close = screen.getAllByRole("button", { name: "Close" })[1];
    expect(close).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Confirm" })).toHaveFocus();
    await userEvent.tab();
    expect(close).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(screen.getByRole("button", { name: "Confirm" })).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(opener).toHaveFocus();
  });

  it("close from the backdrop and the close button", async () => {
    render(<Harness side />);
    await userEvent.click(screen.getByRole("button", { name: "Open" }));
    await userEvent.click(screen.getAllByRole("button", { name: "Close" })[0] as HTMLElement);
    expect(screen.queryByRole("dialog")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Open" }));
    await userEvent.click(screen.getAllByRole("button", { name: "Close" })[1] as HTMLElement);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("let other keys through", async () => {
    render(<Harness empty />);
    await userEvent.click(screen.getByRole("button", { name: "Open" }));
    await userEvent.keyboard("a");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});

function Notifier(): ReactNode {
  const notify = useToast();
  return (
    <>
      <button
        type="button"
        onClick={() => {
          notify("Saved.", "success");
        }}
      >
        Save
      </button>
      <button
        type="button"
        onClick={() => {
          notify("Heads up.");
        }}
      >
        Info
      </button>
    </>
  );
}

describe("Toast", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("announces messages politely, dismisses on request and after its duration", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(
      <ToastProvider duration={1000}>
        <Notifier />
      </ToastProvider>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await userEvent.click(screen.getByRole("button", { name: "Info" }));
    expect(screen.getByText("Saved.").closest("[aria-live]")).toHaveAttribute(
      "aria-live",
      "polite",
    );
    await userEvent.click(screen.getAllByRole("button", { name: "Dismiss" })[0] as HTMLElement);
    expect(screen.queryByText("Saved.")).toBeNull();
    act(() => {
      vi.advanceTimersByTime(1500);
    });
    expect(screen.queryByText("Heads up.")).toBeNull();
  });

  it("needs a provider", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(() => render(<Notifier />)).toThrow("useToast needs a ToastProvider.");
  });
});
