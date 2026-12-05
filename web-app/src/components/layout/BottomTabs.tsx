import type { ReactNode } from "react";
import { NavLink } from "react-router";
import { cx, FOCUS_RING } from "../ui/classes";
import { InboxIcon, LibraryIcon, PenIcon, StationeryIcon, UserIcon } from "../ui/icons";

const TABS = [
  { to: "/library", label: "Library", icon: <LibraryIcon /> },
  { to: "/inbox", label: "Inbox", icon: <InboxIcon /> },
  { to: "/write", label: "Write", icon: <PenIcon /> },
  { to: "/stationery", label: "Stationery", icon: <StationeryIcon /> },
  { to: "/account", label: "Account", icon: <UserIcon /> },
];

/** The signed-in navigation on small screens (docs/specs/04-web-app.md section 2.4 rule 2). */
export function BottomTabs({ unreadCount }: { unreadCount: number }): ReactNode {
  return (
    <nav
      data-app-chrome
      aria-label="Tabs"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-ink/10 bg-paper md:hidden"
    >
      <ul className="grid grid-cols-5">
        {TABS.map((tab) => (
          <li key={tab.to}>
            <NavLink
              to={tab.to}
              className={cx(
                "flex min-h-14 flex-col items-center justify-center text-xs font-semibold text-ink/80",
                "aria-[current=page]:text-primary",
                FOCUS_RING,
              )}
            >
              {tab.icon}
              <span>
                {tab.label}
                {tab.to === "/inbox" && unreadCount > 0 ? ` (${String(unreadCount)} unread)` : ""}
              </span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
