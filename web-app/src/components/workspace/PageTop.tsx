import { Fragment, type ReactNode } from "react";
import { Link } from "react-router";
import { cx, FOCUS_RING } from "../ui/classes";
import { MenuIcon, SidebarIcon } from "../ui/icons";
import { IconButton } from "../ui/IconButton";
import { useWorkspace } from "./WorkspaceContext";

export interface Crumb {
  label: string;
  to?: string;
}

/**
 * A page's top bar in the workspace (docs/specs/10-web-experience.md section 2.4
 * rule 4): the drawer and collapse toggles, the breadcrumb ending in the page's
 * heading, and the page's own actions and search.
 */
export function PageTop({
  title,
  crumbs = [],
  children,
}: {
  /** The page's heading, the breadcrumb's last item. */
  title: ReactNode;
  crumbs?: readonly Crumb[];
  /** Search and actions, on the right. */
  children?: ReactNode;
}): ReactNode {
  const workspace = useWorkspace();
  return (
    <div
      data-app-chrome
      className="sticky top-0 z-20 flex flex-wrap items-center gap-3 bg-paper/85 px-4 py-3 backdrop-blur-md sm:px-6"
    >
      <IconButton
        label="Open sidebar"
        icon={<MenuIcon />}
        className="lg:hidden"
        onClick={workspace.openDrawer}
      />
      <IconButton
        label={workspace.collapsed ? "Expand sidebar" : "Collapse sidebar"}
        icon={<SidebarIcon />}
        className="hidden lg:inline-flex"
        pressed={workspace.collapsed}
        onClick={workspace.toggleSidebar}
      />
      <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
        <ol className="flex min-w-0 items-center gap-2">
          {crumbs.map((crumb) => (
            <Fragment key={crumb.label}>
              <li className="hidden shrink-0 sm:block">
                {crumb.to === undefined ? (
                  <span className="text-muted">{crumb.label}</span>
                ) : (
                  <Link
                    to={crumb.to}
                    className={cx("rounded-full px-1 text-muted hover:text-ink", FOCUS_RING)}
                  >
                    {crumb.label}
                  </Link>
                )}
              </li>
              <li aria-hidden="true" className="hidden text-rose sm:block">
                /
              </li>
            </Fragment>
          ))}
          <li className="min-w-0">
            <h1 className="truncate font-display text-2xl font-semibold tracking-tight sm:text-3xl">
              {title}
            </h1>
          </li>
        </ol>
      </nav>
      {children === undefined ? null : (
        <div className="flex flex-wrap items-center gap-2">{children}</div>
      )}
    </div>
  );
}
