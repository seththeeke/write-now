import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRef, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { useFocusTrap } from "../../../../src/components/ui/useFocusTrap";

function Empty({ onEscape }: { onEscape: () => void }): ReactNode {
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(ref, true, onEscape);
  return (
    <div ref={ref} tabIndex={-1} data-testid="panel">
      Nothing to focus
    </div>
  );
}

describe("useFocusTrap", () => {
  it("focuses the container itself when it holds nothing focusable, and keeps Tab there", async () => {
    const onEscape = vi.fn();
    render(<Empty onEscape={onEscape} />);
    expect(screen.getByTestId("panel")).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByTestId("panel")).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    expect(onEscape).toHaveBeenCalledOnce();
  });
});
