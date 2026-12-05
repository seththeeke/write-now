import { act, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ShellSession } from "../../../../src/components/layout/session";
import { initials } from "../../../../src/components/workspace/AccountMenu";
import { PageTop } from "../../../../src/components/workspace/PageTop";
import { readCollapsed, SIDEBAR_KEY } from "../../../../src/components/workspace/WorkspaceContext";
import { WorkspaceShell } from "../../../../src/components/workspace/WorkspaceShell";
import { fakeServices, renderRoutes } from "../../support/render";

const SESSION: ShellSession = { displayName: "Ada Lovelace", isAdmin: false, unreadCount: 3 };

function renderShell(path = "/library", session: ShellSession = SESSION, onSignOut = vi.fn()) {
  const page = (
    <PageTop
      title="Your letters"
      crumbs={[{ label: "Library", to: "/library" }, { label: "Plain" }]}
    >
      <button type="button">Action</button>
    </PageTop>
  );
  return {
    onSignOut,
    ...renderRoutes(
      [
        {
          element: <WorkspaceShell session={session} onSignOut={onSignOut} />,
          children: [
            { path: "/library", element: page },
            { path: "/write", element: <p>Editor</p> },
            { path: "/inbox", element: <p>Inbox page</p> },
            { path: "/account", element: <p>Account page</p> },
            { path: "/admin", element: <p>Admin page</p> },
          ],
        },
      ],
      path,
      fakeServices(),
    ),
  };
}

afterEach(() => {
  window.localStorage.clear();
});

describe("workspace shell", () => {
  it("lists the places with the unread count, New letter, the folders and the account", () => {
    renderShell();
    const sidebar = screen.getByRole("complementary", { name: "Sidebar" });
    expect(within(sidebar).getByRole("link", { name: "New letter" })).toHaveAttribute(
      "href",
      "/write",
    );
    expect(within(sidebar).getByRole("link", { name: "Inbox, 3 unread" })).toHaveAttribute(
      "href",
      "/inbox",
    );
    expect(within(sidebar).getByRole("link", { name: "Library" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(within(sidebar).getByRole("navigation", { name: "Folders" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Your letters" })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Breadcrumb" })).toHaveTextContent(
      "Library/Plain/Your letters",
    );
    expect(screen.getByRole("navigation", { name: "Tabs" })).toBeInTheDocument();
  });

  it("collapses to a rail from the toggle and Ctrl+B, and keeps the choice", async () => {
    renderShell();
    await userEvent.click(screen.getByRole("button", { name: "Collapse sidebar" }));
    expect(window.localStorage.getItem(SIDEBAR_KEY)).toBe("collapsed");
    const sidebar = screen.getByRole("complementary", { name: "Sidebar" });
    expect(within(sidebar).queryByRole("navigation", { name: "Folders" })).toBeNull();
    expect(within(sidebar).getByRole("link", { name: "New letter" })).toHaveAttribute(
      "title",
      "New letter",
    );
    act(() => {
      fireEvent.keyDown(window, { key: "b", ctrlKey: true });
    });
    expect(window.localStorage.getItem(SIDEBAR_KEY)).toBe("expanded");
    expect(screen.getByRole("button", { name: "Collapse sidebar" })).toBeInTheDocument();
    act(() => {
      fireEvent.keyDown(window, { key: "x", ctrlKey: true });
    });
    expect(window.localStorage.getItem(SIDEBAR_KEY)).toBe("expanded");
  });

  it("opens the editor with the sidebar as a rail", () => {
    renderShell("/write");
    expect(screen.getByText("Editor")).toBeInTheDocument();
    const sidebar = screen.getByRole("complementary", { name: "Sidebar" });
    expect(sidebar).toHaveClass("w-20");
  });

  it("opens the drawer, closes it from the backdrop and on navigating", async () => {
    const { router } = renderShell();
    await userEvent.click(screen.getByRole("button", { name: "Open sidebar" }));
    const drawer = screen.getByRole("dialog", { name: "Sidebar" });
    fireEvent.click(screen.getByRole("button", { name: "Close sidebar" }));
    expect(screen.queryByRole("dialog", { name: "Sidebar" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Open sidebar" }));
    expect(drawer).not.toBeInTheDocument();
    await userEvent.click(
      within(screen.getByRole("dialog", { name: "Sidebar" })).getByRole("link", {
        name: "Inbox, 3 unread",
      }),
    );
    expect(router.state.location.pathname).toBe("/inbox");
    expect(screen.queryByRole("dialog", { name: "Sidebar" })).toBeNull();
  });

  it("holds Account, Blocked senders, Admin for admins and Sign out in the account menu", async () => {
    const { onSignOut, router } = renderShell("/library", {
      ...SESSION,
      isAdmin: true,
      unreadCount: 0,
    });
    const sidebar = screen.getByRole("complementary", { name: "Sidebar" });
    await userEvent.click(
      within(sidebar).getByRole("button", { name: "Account menu for Ada Lovelace" }),
    );
    expect(screen.getAllByRole("menuitem").map((item) => item.textContent)).toEqual([
      "Account",
      "Blocked senders",
      "Admin",
      "Sign out",
    ]);
    await userEvent.click(screen.getByRole("menuitem", { name: "Sign out" }));
    expect(onSignOut).toHaveBeenCalledOnce();
    await userEvent.click(
      within(sidebar).getByRole("button", { name: "Account menu for Ada Lovelace" }),
    );
    await userEvent.click(screen.getByRole("menuitem", { name: "Account" }));
    expect(router.state.location.pathname).toBe("/account");
    await userEvent.click(
      within(sidebar).getByRole("button", { name: "Account menu for Ada Lovelace" }),
    );
    await userEvent.click(screen.getByRole("menuitem", { name: "Blocked senders" }));
    expect(router.state.location.hash).toBe("#blocked");
    await userEvent.click(
      within(sidebar).getByRole("button", { name: "Account menu for Ada Lovelace" }),
    );
    await userEvent.click(screen.getByRole("menuitem", { name: "Admin" }));
    expect(router.state.location.pathname).toBe("/admin");
    expect(within(sidebar).getByRole("link", { name: "Inbox" })).toBeInTheDocument();
  });

  it("names initials and reads the kept state safely", () => {
    expect(initials("Ada Lovelace")).toBe("AL");
    expect(initials("dev-author@writenow.test")).toBe("DA");
    expect(readCollapsed({ getItem: () => "collapsed" })).toBe(true);
    expect(
      readCollapsed({
        getItem: () => {
          throw new Error("blocked");
        },
      }),
    ).toBe(false);
  });
});
