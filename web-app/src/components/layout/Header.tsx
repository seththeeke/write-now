import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, useNavigate } from "react-router";
import { Wordmark } from "../art/Wordmark";
import { cx, FOCUS_RING, TARGET } from "../ui/classes";
import { UserIcon } from "../ui/icons";
import { Menu, type MenuItem } from "../ui/Menu";
import { NavDrawer } from "./NavDrawer";
import type { ShellSession } from "./session";

const LINK = cx("rounded-full px-3 py-2 font-medium hover:bg-blush", TARGET, FOCUS_RING);
const ACTIVE = "aria-[current=page]:text-primary";
const PRIMARY = cx(
  "inline-flex items-center rounded-full bg-primary px-5 font-semibold text-white shadow-soft hover:bg-primary-strong",
  TARGET,
  FOCUS_RING,
);

/** The marketing pages in the small-screen drawer. */
const DRAWER_LINKS = [
  { to: "/how-it-works", label: "How it works" },
  { to: "/pricing", label: "Pricing" },
  { to: "/stationery", label: "Stationery" },
  { to: "/faq", label: "FAQ" },
  { to: "/signup", label: "Start writing" },
];

/** Whether the page has scrolled past its top, so the header turns solid. */
function useScrolled(): boolean {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const update = (): void => {
      setScrolled(window.scrollY > 8);
    };
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      window.removeEventListener("scroll", update);
    };
  }, []);
  return scrolled;
}

export interface HeaderProps {
  session: ShellSession | null;
  onSignOut: () => void;
}

/**
 * The top bar (docs/specs/04-web-app.md section 2.4). Signed in: Library, Inbox
 * with its unread count, Stationery, Write a letter and the user menu, which
 * alone holds Sign out. Signed out: the marketing links, Sign in and Start writing.
 * On small screens the signed-in links move to the bottom tab bar.
 */
export function Header({ session, onSignOut }: HeaderProps): ReactNode {
  const navigate = useNavigate();
  const scrolled = useScrolled();
  const menu: MenuItem[] =
    session === null
      ? []
      : [
          { label: "Account", onSelect: () => void navigate("/account") },
          { label: "Blocked senders", onSelect: () => void navigate("/account#blocked") },
          ...(session.isAdmin ? [{ label: "Admin", onSelect: () => void navigate("/admin") }] : []),
          { label: "Sign out", onSelect: onSignOut, tone: "danger" as const },
        ];
  return (
    <header
      data-app-chrome
      className={cx(
        "sticky top-0 z-40 transition duration-300 motion-reduce:transition-none",
        scrolled ? "bg-paper/80 shadow-soft backdrop-blur-md" : "bg-transparent",
      )}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2">
        <Link to={session === null ? "/" : "/library"} className={cx(LINK, "text-4xl")}>
          <Wordmark />
        </Link>
        {session === null ? (
          <nav aria-label="Main" className="flex items-center gap-1">
            <span className="hidden items-center gap-1 md:flex">
              <NavLink to="/how-it-works" className={cx(LINK, ACTIVE)}>
                How it works
              </NavLink>
              <NavLink to="/pricing" className={cx(LINK, ACTIVE)}>
                Pricing
              </NavLink>
              <NavLink to="/stationery" className={cx(LINK, ACTIVE)}>
                Stationery
              </NavLink>
            </span>
            <NavLink to="/signin" className={cx(LINK, ACTIVE)}>
              Sign in
            </NavLink>
            <Link to="/signup" className={cx(PRIMARY, "hidden sm:inline-flex")}>
              Start writing
            </Link>
            <NavDrawer links={DRAWER_LINKS} />
          </nav>
        ) : (
          <nav aria-label="Main" className="flex items-center gap-1">
            <span className="hidden items-center gap-1 md:flex">
              <NavLink to="/library" className={cx(LINK, ACTIVE)}>
                Library
              </NavLink>
              <NavLink
                to="/inbox"
                className={cx(LINK, ACTIVE)}
                aria-label={
                  session.unreadCount > 0 ? `Inbox, ${String(session.unreadCount)} unread` : "Inbox"
                }
              >
                Inbox
                {session.unreadCount > 0 ? (
                  <span
                    aria-hidden="true"
                    className="ml-2 rounded-full bg-primary px-2 text-sm text-white"
                  >
                    {session.unreadCount}
                  </span>
                ) : null}
              </NavLink>
              <NavLink to="/stationery" className={cx(LINK, ACTIVE)}>
                Stationery
              </NavLink>
              <Link to="/write" className={PRIMARY}>
                Write a letter
              </Link>
            </span>
            <Menu
              label={`Account menu for ${session.displayName}`}
              trigger={<UserIcon />}
              items={menu}
            />
          </nav>
        )}
      </div>
    </header>
  );
}
