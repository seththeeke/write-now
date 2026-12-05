import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { createMemoryRouter, RouterProvider } from "react-router";
import { AppShell } from "../../../../src/components/layout/AppShell";
import type { ShellSession } from "../../../../src/components/layout/session";

function renderShell(session: ShellSession | null, onSignOut = vi.fn(), path = "/library") {
  const router = createMemoryRouter(
    [
      {
        element: <AppShell session={session} onSignOut={onSignOut} />,
        children: [{ path: "*", element: <p>Page</p> }],
      },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
  return { router, onSignOut };
}

const SIGNED_IN: ShellSession = { displayName: "Ada", isAdmin: false, unreadCount: 2 };

describe("AppShell", () => {
  it("signed out: marketing links, Sign in, Start writing, footer, no tab bar", () => {
    renderShell(null, vi.fn(), "/");
    const main = screen.getByRole("navigation", { name: "Main" });
    for (const name of ["How it works", "Pricing", "Stationery", "Sign in", "Start writing"]) {
      expect(within(main).getByRole("link", { name })).toBeInTheDocument();
    }
    expect(screen.getByRole("link", { name: "WriteNow" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("navigation", { name: "Footer" })).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Tabs" })).toBeNull();
    expect(screen.getByRole("link", { name: "Skip to content" })).toHaveAttribute("href", "#main");
    expect(screen.getByRole("main")).toHaveTextContent("Page");
  });

  it("signed in: app links with the unread count, tab bar, and Sign out only in the user menu", async () => {
    const { router, onSignOut } = renderShell(SIGNED_IN);
    const main = screen.getByRole("navigation", { name: "Main" });
    expect(within(main).getByRole("link", { name: "Inbox, 2 unread" })).toBeInTheDocument();
    expect(within(main).getByRole("link", { name: "Write a letter" })).toHaveAttribute(
      "href",
      "/write",
    );
    expect(within(main).getByRole("link", { name: "Library" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    const tabs = screen.getByRole("navigation", { name: "Tabs" });
    expect(within(tabs).getByRole("link", { name: /Inbox \(2 unread\)/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();
    const menu = screen.getByRole("button", { name: "Account menu for Ada" });
    await userEvent.click(menu);
    expect(screen.queryByRole("menuitem", { name: "Admin" })).toBeNull();
    await userEvent.click(screen.getByRole("menuitem", { name: "Account" }));
    expect(router.state.location.pathname).toBe("/account");
    await userEvent.click(menu);
    await userEvent.click(screen.getByRole("menuitem", { name: "Blocked senders" }));
    expect(router.state.location.hash).toBe("#blocked");
    await userEvent.click(menu);
    await userEvent.click(screen.getByRole("menuitem", { name: "Sign out" }));
    expect(onSignOut).toHaveBeenCalledOnce();
  });

  it("shows Admin to admins and no count without unread letters", async () => {
    const { router } = renderShell({ displayName: "Root", isAdmin: true, unreadCount: 0 });
    expect(screen.getAllByRole("link", { name: /^Inbox$/ })).toHaveLength(2);
    await userEvent.click(screen.getByRole("button", { name: "Account menu for Root" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Admin" }));
    expect(router.state.location.pathname).toBe("/admin");
  });

  it("turns the header solid once the page scrolls", () => {
    renderShell(null, vi.fn(), "/");
    const header = screen.getByRole("banner");
    expect(header).toHaveClass("bg-transparent");
    act(() => {
      window.scrollY = 40;
      window.dispatchEvent(new Event("scroll"));
    });
    expect(header).toHaveClass("backdrop-blur-md");
    act(() => {
      window.scrollY = 0;
      window.dispatchEvent(new Event("scroll"));
    });
  });

  it("opens the small-screen drawer and closes it from its button, the backdrop and a link", async () => {
    renderShell(null, vi.fn(), "/");
    const open = screen.getByRole("button", { name: "Open menu" });
    await userEvent.click(open);
    const drawer = screen.getByRole("dialog", { name: "Menu" });
    expect(within(drawer).getByRole("link", { name: "FAQ" })).toHaveAttribute("href", "/faq");
    await userEvent.click(within(drawer).getByRole("button", { name: "Close menu" }));
    expect(screen.queryByRole("dialog", { name: "Menu" })).toBeNull();
    await userEvent.click(open);
    fireEvent.click(screen.getAllByRole("button", { name: "Close menu" })[0] as HTMLElement);
    expect(screen.queryByRole("dialog", { name: "Menu" })).toBeNull();
    await userEvent.click(open);
    await userEvent.click(
      within(screen.getByRole("dialog", { name: "Menu" })).getByRole("link", { name: "Pricing" }),
    );
    expect(screen.queryByRole("dialog", { name: "Menu" })).toBeNull();
  });

  it("renders given children instead of the outlet", () => {
    const router = createMemoryRouter([
      {
        path: "/",
        element: (
          <AppShell session={null} onSignOut={() => undefined}>
            <p>Child</p>
          </AppShell>
        ),
      },
    ]);
    render(<RouterProvider router={router} />);
    expect(screen.getByRole("main")).toHaveTextContent("Child");
  });
});
