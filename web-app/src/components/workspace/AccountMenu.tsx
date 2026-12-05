import type { ReactNode } from "react";
import { useNavigate } from "react-router";
import type { ShellSession } from "../layout/session";
import { Menu, type MenuItem } from "../ui/Menu";

/** Up to two initials of a display name or email. */
export function initials(name: string): string {
  const words = name.split(/[\s@._-]+/).filter((word) => word.length > 0);
  return words
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
}

/**
 * The account at the foot of the sidebar (docs/specs/10-web-experience.md section
 * 2.4 rule 2): initials and name, opening Account, Blocked senders, Admin for
 * admins, and Sign out, which lives only here.
 */
export function AccountMenu({
  session,
  onSignOut,
  collapsed,
}: {
  session: ShellSession;
  onSignOut: () => void;
  collapsed: boolean;
}): ReactNode {
  const navigate = useNavigate();
  const items: MenuItem[] = [
    { label: "Account", onSelect: () => void navigate("/account") },
    { label: "Blocked senders", onSelect: () => void navigate("/account#blocked") },
    ...(session.isAdmin ? [{ label: "Admin", onSelect: () => void navigate("/admin") }] : []),
    { label: "Sign out", onSelect: onSignOut, tone: "danger" as const },
  ];
  return (
    <Menu
      label={`Account menu for ${session.displayName}`}
      placement="above"
      triggerClassName="flex w-full items-center gap-3 rounded-card px-2 py-2 text-left hover:bg-white/70"
      trigger={
        <>
          <span
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-white"
          >
            {initials(session.displayName)}
          </span>
          {collapsed ? null : (
            <span className="truncate text-sm font-medium">{session.displayName}</span>
          )}
        </>
      }
      items={items}
    />
  );
}
