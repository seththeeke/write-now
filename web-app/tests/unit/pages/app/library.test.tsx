import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { VIEW_KEY } from "../../../../src/hooks/useLibraryBrowse";
import { failing, inWorkspace, signedIn } from "../../support/library";

const grid = () => screen.getByRole("list", { name: "Letters" });
const titles = () =>
  within(grid())
    .getAllByRole("heading", { level: 3 })
    .map((node) => node.textContent);

afterEach(() => {
  window.localStorage.clear();
});

describe("LibraryPage browsing", () => {
  it("shows Recent and every letter with badges, filters, sorts and searches", async () => {
    inWorkspace(await signedIn("dev-author"));
    const recent = await screen.findByRole("region", { name: "Recent" });
    expect(within(recent).getAllByRole("heading", { level: 3 })).toHaveLength(5);
    expect(within(grid()).getByText("Sealed with code K7MPQ2XA")).toBeInTheDocument();
    expect(within(grid()).getByText("QR code")).toBeInTheDocument();
    expect(await within(grid()).findByText(/^Scheduled for /)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Import a photo" })).toHaveAttribute("href", "/import");

    await userEvent.click(screen.getByRole("button", { name: "Drafts" }));
    await waitFor(() => {
      expect(titles()).toEqual(["Notes for Grandma"]);
    });
    expect(screen.queryByRole("region", { name: "Recent" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Shared" }));
    await waitFor(() => {
      expect(titles()).toHaveLength(4);
    });
    await userEvent.click(screen.getByRole("button", { name: "All" }));
    await userEvent.selectOptions(screen.getByLabelText("Sort by"), "created");
    expect(titles()[0]).toBe("Happy birthday, Jo");
    expect(within(grid()).getAllByText(/^Created /).length).toBeGreaterThan(0);
    await userEvent.selectOptions(screen.getByLabelText("Sort by"), "title");
    expect(titles()[0]).toBe("A secret for Riley");

    await userEvent.type(screen.getByRole("searchbox", { name: "Search letters" }), "garden");
    await waitFor(() => {
      expect(titles()).toEqual(["Notes for Grandma"]);
    });
    expect(screen.getByRole("heading", { name: "Search results" })).toBeInTheDocument();
    expect(within(grid()).getByText("garden", { selector: "mark" })).toBeInTheDocument();
    await userEvent.type(screen.getByRole("searchbox"), " nothing-like-this");
    expect(await screen.findByRole("heading", { name: "Nothing here" })).toBeInTheDocument();
  });

  it("switches to the list, keeps the choice, and sorts by its columns", async () => {
    inWorkspace(await signedIn("dev-author"));
    await screen.findByRole("list", { name: "Letters" });
    await userEvent.click(screen.getByRole("button", { name: "List view" }));
    expect(window.localStorage.getItem(VIEW_KEY)).toBe("list");
    const table = screen.getByRole("table", { name: "Letters" });
    const rows = () =>
      within(table)
        .getAllByRole("rowheader")
        .map((cell) => cell.textContent);
    expect(rows()[0]).toBe("Notes for Grandma");
    expect(within(table).getAllByText("Family")).toHaveLength(1);
    await userEvent.click(within(table).getByRole("button", { name: "Title" }));
    expect(rows()[0]).toBe("A secret for Riley");
    expect(within(table).getByRole("columnheader", { name: "Title" })).toHaveAttribute(
      "aria-sort",
      "ascending",
    );
    await userEvent.click(within(table).getByRole("button", { name: "Title" }));
    expect(rows()[0]).toBe("Welcome to the neighborhood");
    expect(within(table).getByRole("columnheader", { name: "Title" })).toHaveAttribute(
      "aria-sort",
      "descending",
    );
    await userEvent.click(within(table).getByRole("button", { name: "Created" }));
    expect(rows()[0]).toBe("Happy birthday, Jo");
    await userEvent.click(within(table).getByRole("button", { name: "Last edited" }));
    expect(rows()[0]).toBe("Notes for Grandma");
    await userEvent.click(screen.getByRole("button", { name: "Grid view" }));
    expect(window.localStorage.getItem(VIEW_KEY)).toBe("grid");
  });

  it("keeps the view for the visit when the store is blocked", async () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    inWorkspace(await signedIn("dev-author"));
    await userEvent.click(await screen.findByRole("button", { name: "List view" }));
    expect(screen.getByRole("table", { name: "Letters" })).toBeInTheDocument();
    setItem.mockRestore();
  });

  it("searches every page of the library", async () => {
    const services = await signedIn("dev-author");
    const all = (await services.library.letters({})).letters;
    const letters = vi.fn(({ cursor }: { cursor?: string }) =>
      Promise.resolve(
        cursor === undefined
          ? { letters: all.slice(0, 2), cursor: "next" }
          : { letters: all.slice(2) },
      ),
    );
    inWorkspace({ ...services, library: { ...services.library, letters } });
    expect(await screen.findByRole("button", { name: "Load more letters" })).toBeInTheDocument();
    await userEvent.type(screen.getByRole("searchbox"), "neighborhood");
    await waitFor(() => {
      expect(titles()).toEqual(["Welcome to the neighborhood"]);
    });
    expect(letters).toHaveBeenLastCalledWith({ cursor: "next" });
  });

  it("shows the empty state, the error state with retry, and loads more pages", async () => {
    const { unmount } = inWorkspace(await signedIn("dev-recipient"));
    expect(await screen.findByRole("heading", { name: "No letters yet" })).toBeInTheDocument();
    unmount();

    const services = await signedIn("dev-author");
    const letters = vi.fn(failing);
    inWorkspace({ ...services, library: { ...services.library, letters } });
    await userEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(letters.mock.calls.length).toBeGreaterThan(1);
  });

  it("pages through letters with a cursor", async () => {
    const services = await signedIn("dev-author");
    const all = (await services.library.letters({})).letters;
    const letters = vi.fn(({ cursor }: { cursor?: string }) =>
      Promise.resolve(
        cursor === undefined
          ? { letters: all.slice(0, 2), cursor: "next" }
          : { letters: all.slice(2) },
      ),
    );
    inWorkspace({ ...services, library: { ...services.library, letters } });
    await userEvent.click(await screen.findByRole("button", { name: "Load more letters" }));
    await waitFor(() => {
      expect(titles()).toHaveLength(all.length);
    });
  });
});
