import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { VIEW_KEY } from "../../../../src/hooks/useLibraryBrowse";
import { inWorkspace, signedIn } from "../../support/library";

const grid = () => screen.getByRole("list", { name: "Letters" });
const more = (name: string) =>
  screen.getAllByRole("button", { name: `More actions for ${name}` }).at(-1) as HTMLElement;
const choose = async (name: string, item: string) => {
  await userEvent.click(more(name));
  await userEvent.click(screen.getByRole("menuitem", { name: item }));
};

afterEach(() => {
  window.localStorage.clear();
});

describe("a letter's menu", () => {
  it("opens from a right-click and opens or shares the letter", async () => {
    const { router } = inWorkspace(await signedIn("dev-author"));
    await screen.findByRole("list", { name: "Letters" });
    const tile = within(grid()).getByRole("link", { name: "Thank you, Sam" }).closest("article");
    fireEvent.contextMenu(tile as HTMLElement);
    expect(
      screen.getByRole("menu", { name: "More actions for Thank you, Sam" }),
    ).toBeInTheDocument();
    expect(within(grid()).getByRole("checkbox", { name: "Select Thank you, Sam" })).toBeChecked();
    await userEvent.click(screen.getByRole("menuitem", { name: "Share" }));
    expect(router.state.location.pathname).toBe("/write/letter-link");
    expect(router.state.location.search).toBe("?share=1");
    await router.navigate("/library");
    await screen.findByRole("list", { name: "Letters" });
    await choose("Thank you, Sam", "Open");
    expect(router.state.location.search).toBe("");
  });

  it("renames in place: Enter and leaving save, Escape and no change keep the title", async () => {
    const services = await signedIn("dev-author");
    let fail = false;
    const update: typeof services.letters.update = (id, request) =>
      fail ? Promise.reject(new Error("Offline.")) : services.letters.update(id, request);
    inWorkspace({ ...services, letters: { ...services.letters, update } }, "/library?folder=none");
    await screen.findByRole("list", { name: "Letters" });
    await choose("A secret for Riley", "Rename");
    const field = screen.getByRole("textbox", { name: "Letter title" });
    expect(field).toHaveFocus();
    await userEvent.clear(field);
    await userEvent.type(field, "For Riley, sealed{Enter}");
    expect(
      await within(grid()).findByRole("link", { name: "For Riley, sealed" }),
    ).toBeInTheDocument();

    await choose("For Riley, sealed", "Rename");
    await userEvent.type(screen.getByRole("textbox", { name: "Letter title" }), " again{Escape}");
    expect(within(grid()).getByRole("link", { name: "For Riley, sealed" })).toBeInTheDocument();

    await choose("For Riley, sealed", "Rename");
    fireEvent.blur(screen.getByRole("textbox", { name: "Letter title" }));
    expect(within(grid()).getByRole("link", { name: "For Riley, sealed" })).toBeInTheDocument();

    fail = true;
    await choose("Welcome to the neighborhood", "Rename");
    await userEvent.type(screen.getByRole("textbox", { name: "Letter title" }), "!");
    fireEvent.blur(screen.getByRole("textbox", { name: "Letter title" }));
    expect(
      await screen.findByText("Could not rename Welcome to the neighborhood: Offline."),
    ).toBeInTheDocument();
  });

  it("moves one letter with Move to from the keyboard, and deletes one after asking", async () => {
    window.localStorage.setItem(VIEW_KEY, "list");
    inWorkspace(await signedIn("dev-author"), "/library?folder=none");
    const table = await screen.findByRole("table", { name: "Letters" });
    await choose("A secret for Riley", "Move to");
    const dialog = screen.getByRole("dialog", { name: "Move 1 letter to" });
    await userEvent.keyboard("{Escape}");
    expect(dialog).not.toBeInTheDocument();
    await choose("A secret for Riley", "Move to");
    await userEvent.click(screen.getByRole("button", { name: "Thank-you notes" }));
    expect(await screen.findByText("Moved 1 letter to Thank-you notes.")).toBeInTheDocument();
    await waitFor(() => {
      expect(within(table).queryByRole("link", { name: "A secret for Riley" })).toBeNull();
    });

    fireEvent.contextMenu(
      within(table)
        .getByRole("link", { name: "Welcome to the neighborhood" })
        .closest("tr") as HTMLElement,
    );
    await userEvent.click(screen.getByRole("menuitem", { name: "Rename" }));
    expect(screen.getByRole("textbox", { name: "Letter title" })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await choose("Welcome to the neighborhood", "Delete");
    const confirm = screen.getByRole("dialog", { name: "Delete letter" });
    expect(confirm).toHaveTextContent("Delete Welcome to the neighborhood?");
    await userEvent.click(within(confirm).getByRole("button", { name: "Delete" }));
    expect(await screen.findByText("Deleted 1 letter.")).toBeInTheDocument();
    await waitFor(() => {
      expect(within(table).queryByRole("link", { name: "Welcome to the neighborhood" })).toBeNull();
    });
  });
});
