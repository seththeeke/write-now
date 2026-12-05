import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { inWorkspace, signedIn } from "../../support/library";

describe("the sidebar's folders", () => {
  it("filters by the sidebar's folders and manages them", async () => {
    const { router } = inWorkspace(await signedIn("dev-author"));
    const folders = await screen.findByRole("navigation", { name: "Folders" });
    await userEvent.click(await within(folders).findByRole("link", { name: /^Family/ }));
    expect(router.state.location.search).toBe("?folder=folder-family");
    expect(await screen.findByRole("heading", { level: 1, name: "Family" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Library", current: false })).toHaveAttribute(
      "href",
      "/library",
    );
    expect(await screen.findByRole("heading", { name: "Notes for Grandma" })).toBeInTheDocument();
    expect(await within(folders).findByText("3")).toBeInTheDocument();
    await userEvent.click(within(folders).getByRole("link", { name: /^Unfiled/ }));
    expect(await screen.findByRole("heading", { level: 1, name: "Unfiled" })).toBeInTheDocument();

    await userEvent.click(within(folders).getByRole("button", { name: "New folder" }));
    const create = screen.getByRole("dialog", { name: "New folder" });
    await userEvent.type(within(create).getByLabelText("Folder name"), "  Letters to self ");
    await userEvent.click(within(create).getByRole("button", { name: "Save" }));
    const created = await within(folders).findByRole("link", { name: "Letters to self" });
    /* The link appears a moment before the navigation to its folder lands. */
    await waitFor(() => {
      expect(created).toHaveAttribute("aria-current", "page");
    });

    await userEvent.click(
      screen.getByRole("button", { name: "Folder actions for Letters to self" }),
    );
    await userEvent.click(screen.getByRole("menuitem", { name: "Rename" }));
    const rename = screen.getByRole("dialog", { name: "Rename folder" });
    await userEvent.clear(within(rename).getByLabelText("Folder name"));
    await userEvent.type(within(rename).getByLabelText("Folder name"), "Journal");
    await userEvent.click(within(rename).getByRole("button", { name: "Save" }));
    expect(await within(folders).findByRole("link", { name: "Journal" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Folder actions for Journal" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    const confirm = screen.getByRole("dialog", { name: "Delete folder" });
    expect(confirm).toHaveTextContent("Delete Journal?");
    await userEvent.click(within(confirm).getByRole("button", { name: "Delete folder" }));
    await waitFor(() => {
      expect(within(folders).queryByRole("link", { name: "Journal" })).toBeNull();
    });
    expect(router.state.location.search).toBe("");
  });

  it("closes folder dialogs without saving, and shows a folder error", async () => {
    const services = await signedIn("dev-author");
    services.library.createFolder = () => Promise.reject(new Error("Too many folders."));
    inWorkspace(services);
    const folders = await screen.findByRole("navigation", { name: "Folders" });
    await userEvent.click(within(folders).getByRole("button", { name: "New folder" }));
    const create = screen.getByRole("dialog", { name: "New folder" });
    await userEvent.click(within(create).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    await userEvent.click(within(folders).getByRole("button", { name: "New folder" }));
    await userEvent.type(screen.getByLabelText("Folder name"), "One more");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Too many folders.")).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await userEvent.click(
      await within(folders).findByRole("button", { name: "Folder actions for Family" }),
    );
    await userEvent.click(screen.getByRole("menuitem", { name: "Rename" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await userEvent.click(
      within(folders).getByRole("button", { name: "Folder actions for Family" }),
    );
    await userEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    await userEvent.click(
      within(folders).getByRole("button", { name: "Folder actions for Family" }),
    );
    await userEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete folder" }));
    await waitFor(() => {
      expect(within(folders).queryByRole("link", { name: /^Family/ })).toBeNull();
    });
    await userEvent.click(within(folders).getByRole("button", { name: "New folder" }));
    await userEvent.type(screen.getByLabelText("Folder name"), "   {Enter}");
    expect(screen.getByRole("dialog", { name: "New folder" })).toBeInTheDocument();
  });
});
