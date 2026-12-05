import type { ReactNode } from "react";
import { Link, NavLink } from "react-router";
import { Wordmark } from "../art/Wordmark";
import type { ShellSession } from "../layout/session";
import { cx, FOCUS_RING, TARGET } from "../ui/classes";
import { InboxIcon, LibraryIcon, PenIcon, ScheduleIcon, StationeryIcon } from "../ui/icons";
import { AccountMenu } from "./AccountMenu";
import { FolderTree } from "./FolderTree";

const PLACES = [
  { to: "/library", label: "Library", icon: <LibraryIcon /> },
  { to: "/inbox", label: "Inbox", icon: <InboxIcon /> },
  { to: "/scheduled", label: "Scheduled", icon: <ScheduleIcon /> },
  { to: "/stationery", label: "Stationery", icon: <StationeryIcon /> },
] as const;

export interface SidebarProps {
  session: ShellSession;
  onSignOut: () => void;
  /** A rail of icons with tooltips instead of the full sidebar. */
  collapsed: boolean;
  /** Called after a link is followed, which closes the drawer. */
  onNavigate?: () => void;
}

/**
 * The workspace sidebar (docs/specs/10-web-experience.md section 2.4 rule 2):
 * the wordmark, "New letter", the places with the unread count, the folder tree
 * and the account. Collapsed, it is a rail of icons.
 */
export function Sidebar({ session, onSignOut, collapsed, onNavigate }: SidebarProps): ReactNode {
  const unread = session.unreadCount;
  return (
    <div
      className={cx("flex h-full flex-col gap-4 py-4", collapsed ? "items-center px-2" : "px-3")}
    >
      <Link to="/library" onClick={onNavigate} className={cx("rounded-full px-2", FOCUS_RING)}>
        {collapsed ? (
          <span className="font-script text-3xl text-coral">W</span>
        ) : (
          <Wordmark className="text-4xl" />
        )}
        {collapsed ? <span className="sr-only">WriteNow</span> : null}
      </Link>
      <Link
        to="/write"
        onClick={onNavigate}
        title={collapsed ? "New letter" : undefined}
        aria-label={collapsed ? "New letter" : undefined}
        className={cx(
          "inline-flex items-center justify-center gap-2 rounded-full bg-primary font-semibold text-white shadow-lift transition hover:bg-primary-strong motion-reduce:transition-none",
          collapsed ? "size-12" : "px-5 py-3",
          TARGET,
          FOCUS_RING,
        )}
      >
        <PenIcon />
        {collapsed ? null : "New letter"}
      </Link>
      <nav aria-label="Workspace" className="w-full">
        <ul className="flex flex-col gap-0.5">
          {PLACES.map((place) => (
            <li key={place.to}>
              <NavLink
                to={place.to}
                end
                onClick={onNavigate}
                title={collapsed ? place.label : undefined}
                aria-label={
                  place.to === "/inbox" && unread > 0
                    ? `Inbox, ${String(unread)} unread`
                    : collapsed
                      ? place.label
                      : undefined
                }
                className={cx(
                  "flex items-center gap-3 rounded-control px-3 font-medium text-ink transition-colors hover:bg-white/70 motion-reduce:transition-none",
                  "aria-[current=page]:bg-white aria-[current=page]:text-primary-strong aria-[current=page]:shadow-soft",
                  collapsed && "justify-center px-0",
                  TARGET,
                  FOCUS_RING,
                )}
              >
                {place.icon}
                {collapsed ? null : <span className="flex-1">{place.label}</span>}
                {place.to === "/inbox" && unread > 0 && !collapsed ? (
                  <span
                    aria-hidden="true"
                    className="rounded-full bg-primary px-2 text-xs font-semibold text-white"
                  >
                    {unread}
                  </span>
                ) : null}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <div className="w-full flex-1 overflow-y-auto">
        <FolderTree collapsed={collapsed} />
      </div>
      <div className="w-full">
        <AccountMenu session={session} onSignOut={onSignOut} collapsed={collapsed} />
      </div>
    </div>
  );
}
