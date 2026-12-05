import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { LetterResponse } from "../../../../src/models/library";
import { EditorPage } from "../../../../src/pages/app/EditorPage";
import { LetterPage } from "../../../../src/pages/letters/LetterPage";
import { PublicLetterPage } from "../../../../src/pages/letters/PublicLetterPage";
import { legacyRedirects } from "../../../../src/routes/legacyRedirects";
import { createDevAuthService, memoryStore } from "../../../../src/services/dev/devAuthService";
import { ApiError } from "../../../../src/services/live/http";
import { createMemoryServices } from "../../../../src/services/memory/createMemoryServices";
import type { Services } from "../../../../src/services/types";
import { renderRoutes } from "../../support/render";

const content = {
  version: 1 as const,
  blocks: [{ type: "paragraph" as const, align: "LEFT" as const, runs: [{ text: "Dear Bob" }] }],
};
const letter = (overrides: Partial<LetterResponse> = {}): LetterResponse => ({
  id: "l1",
  accountId: "a",
  isAuthor: false,
  title: "For Bob",
  content,
  fontFamily: "Caveat",
  revision: 0,
  createdTimestamp: 1,
  lastModifiedTimestamp: 1,
  share: { shareType: "SECRET_KEY", authorization: "PRIVATE", locked: true },
  imageUrls: {},
  ...overrides,
});

async function services(): Promise<Services> {
  const base = createMemoryServices(createDevAuthService(memoryStore()));
  await base.auth.signInAs({
    id: "dev-author",
    email: "a@writenow.test",
    label: "a",
    tier: "USER",
  });
  return base;
}

const TABLE = [
  { path: "/letters/:id", element: <LetterPage /> },
  { path: "/view/:id", element: <PublicLetterPage /> },
  { path: "/write/:id", element: <EditorPage /> },
  { path: "/library", element: <p>Library page</p> },
  { path: "/inbox", element: <p>Inbox page</p> },
  { path: "/scheduled", element: <p>Scheduled page</p> },
  { path: "/stationery", element: <p>Stationery page</p> },
  ...legacyRedirects,
];

describe("LetterPage", () => {
  it("shows the author their letter, its open state and Edit", async () => {
    const base = await services();
    base.letters.get = () =>
      Promise.resolve(letter({ isAuthor: true, readAt: Date.UTC(2026, 11, 1), title: "" }));
    const { unmount } = renderRoutes(TABLE, "/letters/l1", base);
    expect(await screen.findByText(/^Opened /)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Untitled letter" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Edit" })).toHaveAttribute("href", "/write/l1");
    unmount();
    base.letters.get = () =>
      Promise.resolve(letter({ isAuthor: true, stationeryKey: "alphabet/A.png" }));
    renderRoutes(TABLE, "/letters/l1", base);
    expect(await screen.findByText("Not opened yet")).toBeInTheDocument();
  });

  it("opens a sealed letter for its recipient with the code, with a reveal", async () => {
    const base = await services();
    base.letters.get = () => Promise.resolve(letter());
    const unlock = vi
      .fn()
      .mockRejectedValueOnce(new ApiError(404, "NOT_FOUND", "Not found."))
      .mockRejectedValueOnce(
        new ApiError(429, "RATE_LIMITED", "Too many tries. Wait an hour and try again."),
      )
      .mockResolvedValueOnce(
        letter({
          share: { shareType: "SECRET_KEY", authorization: "PRIVATE", locked: false },
          title: "",
        }),
      );
    base.inbox.unlock = unlock;
    renderRoutes(TABLE, "/letters/l1", base);
    expect(await screen.findByRole("heading", { name: "For Bob" })).toBeInTheDocument();
    const field = screen.getByLabelText("Code");
    await userEvent.type(field, "WRONG{Enter}");
    expect(await screen.findByText(/That code does not open this letter/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Open the letter" }));
    expect(
      await screen.findByText("Too many tries. Wait an hour and try again."),
    ).toBeInTheDocument();
    await userEvent.clear(field);
    await userEvent.type(field, " k7mpq2xa ");
    await userEvent.click(screen.getByRole("button", { name: "Open the letter" }));
    expect(await screen.findByRole("article", { name: "Your letter" })).toBeInTheDocument();
    expect(unlock).toHaveBeenLastCalledWith("l1", "k7mpq2xa");
    expect(document.querySelector(".letter-reveal")).not.toBeNull();
  });

  it("names an untitled sealed letter and ignores an empty code", async () => {
    const base = await services();
    base.letters.get = () => Promise.resolve(letter({ title: "" }));
    const unlock = vi.fn();
    base.inbox.unlock = unlock;
    renderRoutes(TABLE, "/letters/l1", base);
    expect(await screen.findByRole("heading", { name: "A letter for you" })).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Code"), "   {Enter}");
    expect(unlock).not.toHaveBeenCalled();
  });

  it("explains a letter that is not available, and retries", async () => {
    const base = await services();
    const get = vi.fn(() => Promise.reject(new ApiError(404, "NOT_FOUND", "Not found.")));
    base.letters.get = get;
    renderRoutes(TABLE, "/letters/l1", base);
    await userEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(get.mock.calls.length).toBeGreaterThanOrEqual(2);
  });
});

describe("PublicLetterPage", () => {
  it("shows a public letter with its author and an invitation to write", async () => {
    const base = await services();
    base.letters.readPublic = () =>
      Promise.resolve({
        id: "p1",
        title: "",
        authorName: "Ada",
        content,
        fontFamily: "Caveat",
        stationeryKey: "alphabet/A.png",
        imageUrls: {},
      });
    const { unmount } = renderRoutes(TABLE, "/view/p1", base);
    expect(await screen.findByText("From Ada")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "A letter", level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Write your own letter" })).toHaveAttribute(
      "href",
      "/write",
    );
    unmount();
    base.letters.readPublic = () =>
      Promise.resolve({
        id: "p1",
        title: "Hi",
        authorName: "Ada",
        content,
        fontFamily: "Caveat",
        imageUrls: {},
      });
    const second = renderRoutes(TABLE, "/view/p1", base);
    expect(await screen.findByRole("heading", { name: "Hi", level: 1 })).toBeInTheDocument();
    second.unmount();
    base.letters.readPublic = () => Promise.reject(new ApiError(404, "NOT_FOUND", "Not found."));
    renderRoutes(TABLE, "/view/p1", base);
    expect(
      await screen.findByRole("heading", { name: "This letter is not available" }),
    ).toBeInTheDocument();
  });
});

describe("legacy redirects", () => {
  it.each([
    ["/edit/l%201", "/write/l%201", ""],
    ["/share/l1", "/write/l1", "?share=1"],
    ["/profile", "/library", ""],
    ["/profile/letters", "/library", ""],
    ["/profile/inbox", "/inbox", ""],
    ["/profile/scheduled-shares", "/scheduled", ""],
    ["/profile/stationery", "/stationery", ""],
  ])("sends %s to %s", async (from, to, search) => {
    const { router } = renderRoutes(TABLE, from, await services());
    await waitFor(() => {
      expect(router.state.location.pathname).toBe(to);
    });
    expect(router.state.location.search).toBe(search);
  });
});

describe("sharing from the editor", () => {
  it("opens the share flow from the Share button and from ?share=1, then returns to the library", async () => {
    const base = await services();
    const { unmount } = renderRoutes(TABLE, "/write/letter-draft", base);
    await userEvent.click(await screen.findByRole("button", { name: "Share" }));
    expect(await screen.findByRole("dialog", { name: "Share your letter" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    unmount();
    const { router } = renderRoutes(TABLE, "/write/letter-draft?share=1", base);
    const dialog = await screen.findByRole("dialog", { name: "Share your letter" });
    await userEvent.click(within(dialog).getByLabelText(/Anyone with the link/));
    for (let step = 0; step < 3; step += 1)
      await userEvent.click(within(dialog).getByRole("button", { name: "Next" }));
    await userEvent.click(within(dialog).getByRole("button", { name: "Share" }));
    await userEvent.click(await screen.findByRole("button", { name: "Done" }));
    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/library");
    });
  });
});
