import type { ReactNode } from "react";
import { Outlet } from "react-router";
import { ToastProvider } from "../ui/Toast";
import { BottomTabs } from "./BottomTabs";
import { Footer } from "./Footer";
import { Header } from "./Header";
import type { ShellSession } from "./session";

export interface AppShellProps {
  session: ShellSession | null;
  onSignOut: () => void;
  /** The page; the route's outlet by default. */
  children?: ReactNode;
}

/** Header, page, footer and, when signed in, the small-screen tab bar, with a skip link first. */
export function AppShell({ session, onSignOut, children }: AppShellProps): ReactNode {
  return (
    <ToastProvider>
      <a
        href="#main"
        className="sr-only z-50 rounded bg-white p-3 focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <div className="flex min-h-screen flex-col">
        <Header session={session} onSignOut={onSignOut} />
        <main id="main" tabIndex={-1} className="flex-1">
          {children ?? <Outlet />}
        </main>
        <Footer />
      </div>
      {session === null ? null : <BottomTabs unreadCount={session.unreadCount} />}
    </ToastProvider>
  );
}
