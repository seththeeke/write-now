import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { Menu } from "../../../../src/components/ui/Menu";
import { Tabs } from "../../../../src/components/ui/Tabs";
import { Tooltip } from "../../../../src/components/ui/Tooltip";

function TabsHarness(): ReactNode {
  const [selected, setSelected] = useState("a");
  return (
    <Tabs
      label="Letters"
      selected={selected}
      onSelect={setSelected}
      tabs={[
        { id: "a", label: "All", panel: <p>All letters</p> },
        { id: "b", label: "Drafts", panel: <p>Draft letters</p> },
        { id: "c", label: "Shared", panel: <p>Shared letters</p> },
      ]}
    />
  );
}

describe("Tabs", () => {
  it("selects by click and moves with arrows, Home and End", async () => {
    render(<TabsHarness />);
    expect(screen.getByRole("tabpanel")).toHaveTextContent("All letters");
    await userEvent.click(screen.getByRole("tab", { name: "Drafts" }));
    expect(screen.getByRole("tab", { name: "Drafts" })).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Shared" })).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("tabpanel")).toHaveTextContent("All letters");
    await userEvent.keyboard("{ArrowLeft}");
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Shared letters");
    await userEvent.keyboard("{Home}");
    expect(screen.getByRole("tab", { name: "All" })).toHaveFocus();
    await userEvent.keyboard("{End}");
    expect(screen.getByRole("tab", { name: "Shared" })).toHaveFocus();
    await userEvent.keyboard("x");
    expect(screen.getByRole("tab", { name: "Shared" })).toHaveFocus();
  });

  it("falls back to the first tab for an unknown selection, and renders nothing without tabs", () => {
    const { rerender } = render(
      <Tabs
        label="L"
        selected="zz"
        onSelect={() => undefined}
        tabs={[{ id: "a", label: "A", panel: "P" }]}
      />,
    );
    expect(screen.getByRole("tab", { name: "A" })).toHaveAttribute("aria-selected", "true");
    rerender(<Tabs label="L" selected="a" onSelect={() => undefined} tabs={[]} />);
    expect(screen.queryByRole("tabpanel")).toBeNull();
  });
});

describe("Menu", () => {
  it("opens, moves with the keyboard, selects, and closes with Escape", async () => {
    const move = vi.fn();
    const remove = vi.fn();
    render(
      <Menu
        label="Letter actions"
        items={[
          { label: "Move", onSelect: move },
          { label: "Delete", onSelect: remove, tone: "danger" },
        ]}
      />,
    );
    const trigger = screen.getByRole("button", { name: "Letter actions" });
    await userEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    await vi.waitFor(() => {
      expect(screen.getByRole("menuitem", { name: "Move" })).toHaveFocus();
    });
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitem", { name: "Delete" })).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitem", { name: "Move" })).toHaveFocus();
    await userEvent.keyboard("{ArrowUp}");
    await userEvent.keyboard("{Home}");
    await userEvent.keyboard("{End}");
    await userEvent.keyboard("x");
    expect(screen.getByRole("menuitem", { name: "Delete" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(remove).toHaveBeenCalledOnce();
    expect(screen.queryByRole("menu")).toBeNull();
    await userEvent.click(trigger);
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(trigger).toHaveFocus();
    expect(move).not.toHaveBeenCalled();
  });

  it("names an icon trigger by its label and toggles closed", async () => {
    render(<Menu label="Account menu" trigger={<span>icon</span>} items={[]} />);
    const trigger = screen.getByRole("button", { name: "Account menu" });
    await userEvent.click(trigger);
    await userEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });
});

describe("Tooltip", () => {
  it("shows on focus and hover, hides on blur, leave and Escape", async () => {
    render(
      <Tooltip text="Starts a letter">
        {(trigger) => (
          <button type="button" {...trigger}>
            Write
          </button>
        )}
      </Tooltip>,
    );
    const button = screen.getByRole("button", { name: "Write" });
    expect(button).toHaveAccessibleDescription("Starts a letter");
    const tip = screen.getByRole("tooltip", { hidden: true });
    expect(tip).not.toBeVisible();
    await userEvent.hover(button);
    expect(tip).toBeVisible();
    await userEvent.unhover(button);
    expect(tip).not.toBeVisible();
    await userEvent.tab();
    expect(tip).toBeVisible();
    await userEvent.keyboard("{Escape}");
    expect(tip).not.toBeVisible();
    await userEvent.keyboard("a");
    await userEvent.tab();
    expect(tip).not.toBeVisible();
  });
});
