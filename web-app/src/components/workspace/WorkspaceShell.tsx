import { useEffect, useRef, useState, type ReactNode } from "react";
import { Outlet, useLocation } from "react-router";
import { BottomTabs } from "../layout/BottomTabs";
import type { ShellSession } from "../layout/session";
import { cx } from "../ui/classes";
import { ToastProvider } from "../ui/Toast";
import { useFocusTrap } from "../ui/useFocusTrap";
import { Sidebar } from "./Sidebar";
import { readCollapsed, SIDEBAR_KEY, WorkspaceContext } from "./WorkspaceContext";

/** The editor opens with the sidebar as a rail (docs/specs/10-web-experience.md section 2.4 rule 3). */
const RAIL_PATHS = /^\/write(\/|$)/;

export interface WorkspaceShellProps {
  session: ShellSession;
  onSignOut: () => void;
  children?: ReactNode;
}

/**
 * Every signed-in page sits in the workspace (docs/specs/10-web-experience.md
 * section 2.4): a sidebar on wide screens that collapses to a rail with a toggle
 * or `Ctrl+B`, a drawer below 1024 pixels, and bottom tabs below 640.
 */
export function WorkspaceShell({ session, onSignOut, children }: WorkspaceShellProps): ReactNode {
  const location = useLocation();
  const [chosen, setChosen] = useState(readCollapsed);
  /* The drawer belongs to the location it opened at, so any navigation closes it. */
  const [drawerAt, setDrawerAt] = useState<string | null>(null);
  const drawer = drawerAt === location.key;
  const panel = useRef<HTMLDivElement>(null);
  const collapsed = chosen || RAIL_PATHS.test(location.pathname);
  const toggleSidebar = (): void => {
    setChosen((value) => {
      window.localStorage.setItem(SIDEBAR_KEY, value ? "expanded" : "collapsed");
      return !value;
    });
  };
  const closeDrawer = (): void => {
    setDrawerAt(null);
  };
  useFocusTrap(panel, drawer, closeDrawer);
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "b") {
        event.preventDefault();
        toggleSidebar();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, []);
  return (
    <ToastProvider>
      <WorkspaceContext
        value={{
          collapsed,
          toggleSidebar,
          openDrawer: () => {
            setDrawerAt(location.key);
          },
        }}
      >
        <a
          href="#main"
          className="sr-only z-50 rounded-full bg-white p-3 focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
        >
          Skip to content
        </a>
        <div className="flex min-h-screen bg-paper">
          <aside
            data-app-chrome
            aria-label="Sidebar"
            className={cx(
              "sticky top-0 hidden h-screen shrink-0 bg-blush/70 transition-[width] duration-300 motion-reduce:transition-none lg:block",
              collapsed ? "w-20" : "w-72",
            )}
          >
            <Sidebar session={session} onSignOut={onSignOut} collapsed={collapsed} />
          </aside>
          <main id="main" tabIndex={-1} className="min-w-0 flex-1 pb-24 sm:pb-8">
            {children ?? <Outlet />}
          </main>
        </div>
        {drawer ? (
          <div className="backdrop-in fixed inset-0 z-50 bg-ink/30 backdrop-blur-sm lg:hidden">
            <button
              type="button"
              tabIndex={-1}
              aria-label="Close sidebar"
              className="absolute inset-0 cursor-default"
              onClick={closeDrawer}
            />
            <div
              ref={panel}
              role="dialog"
              aria-modal="true"
              aria-label="Sidebar"
              className="sheet-in absolute inset-y-0 left-0 w-[min(18rem,85vw)] rounded-r-panel bg-blush shadow-float"
            >
              <Sidebar
                session={session}
                onSignOut={onSignOut}
                collapsed={false}
                onNavigate={closeDrawer}
              />
            </div>
          </div>
        ) : null}
        <BottomTabs unreadCount={session.unreadCount} />
      </WorkspaceContext>
    </ToastProvider>
  );
}
