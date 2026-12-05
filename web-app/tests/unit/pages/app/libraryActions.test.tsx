import { createEvent, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { LETTERS_DRAG } from "../../../../src/components/library/browserContext";
import { inWorkspace, signedIn } from "../../support/library";

const grid = () => screen.getByRole("list", { name: "Letters" });
const link = (name: string) => within(grid()).getByRole("link", { name });
const box = (name: string) => within(grid()).getByRole("checkbox", { name: `Select ${name}` });
const bar = () => screen.queryByRole("region", { name: "Selected letters" });

describe("LibraryPage selection", () => {
  it("selects by click, Shift, Ctrl and checkbox, selects all, and clears", async () => {
    const user = userEvent.setup();
    inWorkspace(await signedIn("dev-author"));
    await screen.findByRole("list", { name: "Letters" });
    await user.click(link("Notes for Grandma"));
    expect(box("Notes for Grandma")).toBeChecked();
    expect(bar()).toHaveTextContent("1 letter selected");
    await user.keyboard("{Shift>}");
    await user.click(link("Thank you, Sam"));
    await user.keyboard("{/Shift}");
    expect(bar()).toHaveTextContent("3 letters selected");
    await user.keyboard("{Control>}");
    await user.click(link("Happy birthday, Jo"));
    await user.keyboard("{/Control}");
    expect(bar()).toHaveTextContent("2 letters selected");
    await userEvent.click(box("Welcome to the neighborhood"));
    expect(bar()).toHaveTextContent("3 letters selected");
    link("Notes for Grandma").focus();
    await userEvent.keyboard("{Control>}a{/Control}");
    expect(bar()).toHaveTextContent("5 letters selected");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => {
      expect(bar()).toBeNull();
    });
    await userEvent.click(box("Notes for Grandma"));
    await userEvent.click(within(bar() as HTMLElement).getByRole("button", { name: "Clear" }));
    expect(box("Notes for Grandma")).not.toBeChecked();
    await waitFor(() => {
      expect(bar()).toBeNull();
    });
    await user.type(screen.getByRole("searchbox"), "{Control>}a{/Control}");
    expect(bar()).toBeNull();
  });

  it("opens a letter on double click or Enter", async () => {
    const { router } = inWorkspace(await signedIn("dev-author"));
    await screen.findByRole("list", { name: "Letters" });
    await userEvent.dblClick(link("Notes for Grandma"));
    expect(router.state.location.pathname).toBe("/write/letter-draft");
    await router.navigate("/library");
    (
      await within(await screen.findByRole("list", { name: "Letters" })).findByRole("link", {
        name: "Thank you, Sam",
      })
    ).focus();
    await userEvent.keyboard("{Enter}");
    expect(router.state.location.pathname).toBe("/write/letter-link");
  });

  it("moves and deletes the selection from the action bar, and reports failures", async () => {
    const services = await signedIn("dev-author");
    const remove = (id: string) =>
      id === "letter-qr"
        ? Promise.reject(new Error("Still sending."))
        : services.letters.remove(id);
    inWorkspace({ ...services, letters: { ...services.letters, remove } }, "/library?folder=none");
    await screen.findByRole("list", { name: "Letters" });
    await userEvent.click(box("A secret for Riley"));
    await userEvent.click(box("Welcome to the neighborhood"));
    await userEvent.click(within(bar() as HTMLElement).getByRole("button", { name: "Move to" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Family" }));
    expect(await screen.findByText("Moved 2 letters to Family.")).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByRole("link", { name: "A secret for Riley" })).toBeNull();
    });

    await userEvent.click(screen.getByRole("link", { name: /^Family/ }));
    await waitFor(() => {
      expect(within(grid()).getAllByRole("heading", { level: 3 })).toHaveLength(3);
    });
    await userEvent.click(box("Notes for Grandma"));
    await userEvent.click(box("Welcome to the neighborhood"));
    await userEvent.click(within(bar() as HTMLElement).getByRole("button", { name: "Delete" }));
    const confirm = screen.getByRole("dialog", { name: "Delete letters" });
    expect(confirm).toHaveTextContent("Delete 2 letters?");
    await userEvent.click(within(confirm).getByRole("button", { name: "Cancel" }));
    await userEvent.click(within(bar() as HTMLElement).getByRole("button", { name: "Delete" }));
    await userEvent.click(
      within(screen.getByRole("dialog", { name: "Delete letters" })).getByRole("button", {
        name: "Delete",
      }),
    );
    expect(
      await screen.findByText("Could not delete 1 letter: Still sending."),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByRole("link", { name: "Notes for Grandma" })).toBeNull();
    });
  });

  it("files dragged letters on a sidebar folder", async () => {
    inWorkspace(await signedIn("dev-author"));
    await screen.findByRole("list", { name: "Letters" });
    await userEvent.click(box("A secret for Riley"));
    const tile = link("A secret for Riley").closest("article") as HTMLElement;
    const data = new Map<string, string>();
    const dataTransfer = {
      types: [] as string[],
      effectAllowed: "",
      dropEffect: "",
      setData: (type: string, value: string) => {
        data.set(type, value);
        dataTransfer.types.push(type);
      },
      getData: (type: string) => data.get(type) ?? "",
    };
    fireEvent.dragStart(tile, { dataTransfer });
    expect(JSON.parse(data.get(LETTERS_DRAG) ?? "[]")).toEqual(["letter-code"]);
    const folders = screen.getByRole("navigation", { name: "Folders" });
    const family = within(folders).getByRole("link", { name: /^Family/ });
    const ignored = createEvent.dragOver(family, { dataTransfer: { types: ["text/plain"] } });
    fireEvent(family, ignored);
    expect(ignored.defaultPrevented).toBe(false);
    fireEvent.dragOver(family, { dataTransfer });
    expect(family).toHaveClass("ring-2");
    fireEvent.dragLeave(within(folders).getByRole("link", { name: /^Unfiled/ }));
    fireEvent.dragLeave(family);
    expect(family).not.toHaveClass("ring-2");
    fireEvent.drop(within(folders).getByRole("link", { name: /^Unfiled/ }), {
      dataTransfer: { getData: () => "" },
    });
    fireEvent.drop(family, { dataTransfer });
    expect(await screen.findByText("Moved 1 letter to Family.")).toBeInTheDocument();
    fireEvent.drop(within(folders).getByRole("link", { name: /^Unfiled/ }), { dataTransfer });
    expect(await screen.findByText("Moved 1 letter to Unfiled.")).toBeInTheDocument();
    fireEvent.dragStart(link("Thank you, Sam").closest("article") as HTMLElement, {
      dataTransfer,
    });
    expect(box("Thank you, Sam")).toBeChecked();
    expect(box("A secret for Riley")).not.toBeChecked();
  });
});
