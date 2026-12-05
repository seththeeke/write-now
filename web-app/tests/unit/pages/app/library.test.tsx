import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { InboxPage } from "../../../../src/pages/app/InboxPage";
import { LibraryPage } from "../../../../src/pages/app/LibraryPage";
import { ScheduledPage } from "../../../../src/pages/app/ScheduledPage";
import { createDevAuthService, memoryStore } from "../../../../src/services/dev/devAuthService";
import { createMemoryServices } from "../../../../src/services/memory/createMemoryServices";
import type { Services } from "../../../../src/services/types";
import { WorkspaceShell } from "../../../../src/components/workspace/WorkspaceShell";
import { renderRoutes, renderWithServices } from "../../support/render";

async function signedIn(id: "dev-author" | "dev-recipient"): Promise<Services> {
  const services = createMemoryServices(createDevAuthService(memoryStore()));
  await services.auth.signInAs({ id, email: `${id}@writenow.test`, label: id, tier: "USER" });
  return services;
}

const failing = (): Promise<never> => Promise.reject(new Error("offline"));

/** The library inside the workspace, where the sidebar holds the folders. */
function inWorkspace(services: Services, path = "/library") {
  return renderRoutes(
    [
      {
        element: (
          <WorkspaceShell
            session={{ displayName: "Avery", isAdmin: false, unreadCount: 0 }}
            onSignOut={vi.fn()}
          />
        ),
        children: [{ path: "/library", element: <LibraryPage /> }],
      },
    ],
    path,
    services,
  );
}

describe("LibraryPage", () => {
  it("shows the author's letters with their share badges, filters and sorts them", async () => {
    renderWithServices(<LibraryPage />, await signedIn("dev-author"));
    expect(await screen.findByRole("heading", { name: "Notes for Grandma" })).toBeInTheDocument();
    expect(screen.getByText("Sealed with code K7MPQ2XA")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Import a photo" })).toHaveAttribute("href", "/import");
    expect(screen.getByText("QR code")).toBeInTheDocument();
    expect(screen.getByText("Shared by link")).toBeInTheDocument();
    expect(await screen.findByText(/^Scheduled for /)).toBeInTheDocument();
    const headings = () =>
      screen.getAllByRole("heading", { level: 2 }).map((node) => node.textContent);
    await userEvent.click(screen.getByRole("button", { name: "Drafts" }));
    expect(headings()).toEqual(["Notes for Grandma"]);
    await userEvent.click(screen.getByRole("button", { name: "Shared" }));
    expect(headings()).toHaveLength(4);
    await userEvent.click(screen.getByRole("button", { name: "All" }));
    await userEvent.selectOptions(screen.getByLabelText("Sort by"), "created");
    expect(headings()[0]).toBe("Happy birthday, Jo");
    expect(screen.getAllByText(/^Created /).length).toBeGreaterThan(0);
  });

  it("filters by the sidebar's folders, moves letters and manages folders", async () => {
    const { router } = inWorkspace(await signedIn("dev-author"));
    const folders = await screen.findByRole("navigation", { name: "Folders" });
    await userEvent.click(await within(folders).findByRole("link", { name: /^Family/ }));
    expect(router.state.location.search).toBe("?folder=folder-family");
    expect(await screen.findByRole("heading", { level: 1, name: "Family" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Library", current: false })).toHaveAttribute(
      "href",
      "/library",
    );
    await waitFor(() => {
      expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(1);
    });
    await userEvent.click(screen.getByRole("button", { name: "Move Notes for Grandma to" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Unfiled" }));
    expect(await screen.findByRole("heading", { name: "Nothing here" })).toBeInTheDocument();
    await userEvent.click(within(folders).getByRole("link", { name: /^Unfiled/ }));
    expect(await screen.findByRole("heading", { level: 1, name: "Unfiled" })).toBeInTheDocument();
    await userEvent.click(await screen.findByRole("button", { name: "Move Notes for Grandma to" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Thank-you notes" }));
    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: "Notes for Grandma" })).toBeNull();
    });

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

  it("reports a failed move", async () => {
    const services = await signedIn("dev-author");
    services.library.moveLetter = () => Promise.reject(new Error("Could not move the letter."));
    renderWithServices(<LibraryPage />, services);
    await userEvent.click(await screen.findByRole("button", { name: "Move Notes for Grandma to" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Thank-you notes" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not move the letter.");
  });

  it("shows the empty state, the error state with retry, and loads more pages", async () => {
    const { unmount } = renderWithServices(<LibraryPage />, await signedIn("dev-recipient"));
    expect(await screen.findByRole("heading", { name: "No letters yet" })).toBeInTheDocument();
    unmount();

    const services = await signedIn("dev-author");
    const letters = vi.fn(failing);
    renderWithServices(<LibraryPage />, { ...services, library: { ...services.library, letters } });
    await userEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(letters).toHaveBeenCalledTimes(2);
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
    renderWithServices(<LibraryPage />, { ...services, library: { ...services.library, letters } });
    await userEvent.click(await screen.findByRole("button", { name: "Load more letters" }));
    await waitFor(() => {
      expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(all.length);
    });
    expect(letters).toHaveBeenLastCalledWith({ cursor: "next" });
  });
});

describe("InboxPage", () => {
  it("shows sealed letters as envelopes and open ones with a preview", async () => {
    renderWithServices(<InboxPage />, await signedIn("dev-recipient"));
    expect(await screen.findByRole("heading", { name: "A secret for Riley" })).toBeInTheDocument();
    expect(screen.getByText("Enter the code to open")).toBeInTheDocument();
    expect(screen.getByText(/I found a new place downtown/)).toBeInTheDocument();
    expect(screen.getAllByText(/^From Avery/)).toHaveLength(2);
  });

  it("shows the empty and error states, and loads more", async () => {
    const { unmount } = renderWithServices(<InboxPage />, await signedIn("dev-author"));
    expect(await screen.findByRole("heading", { name: "Your inbox is empty" })).toBeInTheDocument();
    unmount();
    const services = await signedIn("dev-recipient");
    const list = vi.fn(failing);
    const second = renderWithServices(<InboxPage />, {
      ...services,
      inbox: { ...services.inbox, list },
    });
    await userEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(list).toHaveBeenCalledTimes(2);
    second.unmount();
    const page = await services.inbox.list();
    const paged = vi.fn((cursor?: string) =>
      Promise.resolve(
        cursor === undefined
          ? { letters: page.letters.slice(0, 1), cursor: "c" }
          : { letters: page.letters.slice(1).map((letter) => ({ ...letter, title: "" })) },
      ),
    );
    renderWithServices(<InboxPage />, { ...services, inbox: { ...services.inbox, list: paged } });
    await userEvent.click(await screen.findByRole("button", { name: "Load more letters" }));
    expect(await screen.findByRole("heading", { name: "Untitled letter" })).toBeInTheDocument();
  });
});

describe("ScheduledPage", () => {
  it("lists pending shares in local time and cancels one after confirming", async () => {
    renderWithServices(<ScheduledPage />, await signedIn("dev-author"));
    expect(await screen.findByRole("heading", { name: "Happy birthday, Jo" })).toBeInTheDocument();
    expect(screen.getByText(/by link to jo@example.com/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await userEvent.click(screen.getByRole("button", { name: "Keep it" }));
    expect(screen.getByRole("heading", { name: "Happy birthday, Jo" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancel share" }));
    expect(await screen.findByRole("heading", { name: "Nothing scheduled" })).toBeInTheDocument();
  });

  it("shows errors from loading and cancelling", async () => {
    const services = await signedIn("dev-author");
    const list = vi.fn(failing);
    const { unmount } = renderWithServices(<ScheduledPage />, {
      ...services,
      scheduled: { ...services.scheduled, list },
    });
    await userEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(list).toHaveBeenCalledTimes(2);
    unmount();
    renderWithServices(<ScheduledPage />, {
      ...services,
      scheduled: {
        list: () =>
          Promise.resolve({
            shares: [
              {
                letterId: "x",
                title: "",
                mode: "QR_CODE",
                visibility: "PUBLIC",
                sendAt: "2027-01-01T08:00",
                timeZone: "UTC",
              },
            ],
          }),
        cancel: () => Promise.reject(new Error("Too late to cancel.")),
      },
    });
    expect(await screen.findByText(/as a QR code$/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Untitled letter" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancel share" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Too late to cancel.");
  });
});
