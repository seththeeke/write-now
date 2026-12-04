import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { ToastProvider } from "../../../src/components/ui/Toast";
import { GalleryPage } from "../../../src/pages/GalleryPage";

describe("GalleryPage", () => {
  it("shows every component and opens its overlays", async () => {
    render(
      <MemoryRouter>
        <ToastProvider>
          <GalleryPage />
        </ToastProvider>
      </MemoryRouter>,
    );
    expect(
      screen.getByRole("heading", { level: 1, name: "Component gallery" }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Open dialog" }));
    await userEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Delete" }),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Open dialog" }));
    await userEvent.keyboard("{Escape}");
    await userEvent.click(screen.getByRole("button", { name: "Open sheet" }));
    expect(screen.getByRole("dialog", { name: "Stationery and font" })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await userEvent.click(screen.getByRole("button", { name: "Show toast" }));
    expect(screen.getByText("Letter saved.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("switch", { name: "Weekly statistics email" }));
    expect(screen.getByRole("switch", { name: "Weekly statistics email" })).toHaveAttribute(
      "aria-checked",
      "false",
    );
    await userEvent.click(screen.getByRole("tab", { name: "Shared" }));
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Shared letters appear here.");
    await userEvent.selectOptions(screen.getByLabelText("Folder"), "family");
    expect(screen.getByLabelText("Folder")).toHaveValue("family");
    await userEvent.click(screen.getByRole("button", { name: "Letter actions" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Move to folder" }));
    await userEvent.click(screen.getByRole("button", { name: "Letter actions" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  });
});
