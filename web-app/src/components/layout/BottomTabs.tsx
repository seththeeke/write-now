import type { ReactNode } from "react";
import { NavLink } from "react-router";
import { cx, FOCUS_RING } from "../ui/classes";
import { InboxIcon, LibraryIcon, PenIcon, ScheduleIcon, UserIcon } from "../ui/icons";

const TABS = [
  { to: "/library", label: "Library", icon: <LibraryIcon /> },
  { to: "/inbox", label: "Inbox", icon: <InboxIcon /> },
  { to: "/write", label: "New letter", icon: <PenIcon />, raised: true },
  { to: "/scheduled", label: "Scheduled", icon: <ScheduleIcon /> },
  { to: "/account", label: "Account", icon: <UserIcon /> },
];

/**
 * The signed-in navigation below 640 pixels (docs/specs/10-web-experience.md
 * section 2.4 rule 5): Library, Inbox, a raised "New letter", Scheduled, Account.
 */
export function BottomTabs({ unreadCount }: { unreadCount: number }): ReactNode {
  return (
    <nav
      data-app-chrome
      aria-label="Tabs"
      className="fixed inset-x-3 bottom-3 z-30 rounded-panel bg-white/90 shadow-float backdrop-blur-md sm:hidden"
    >
      <ul className="grid grid-cols-5 items-end">
        {TABS.map((tab) => (
          <li key={tab.to} className="flex justify-center">
            <NavLink
              to={tab.to}
              className={cx(
                "flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-muted",
                "aria-[current=page]:text-primary-strong",
                tab.raised === true &&
                  "-mt-6 size-16 rounded-full bg-primary text-white shadow-lift aria-[current=page]:text-white",
                FOCUS_RING,
              )}
            >
              {tab.icon}
              <span className={tab.raised === true ? "sr-only" : undefined}>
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
