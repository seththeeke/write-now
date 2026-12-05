import type { ReactNode } from "react";

/*
 * Inline SVG icons. Each is decorative; the control holding it carries the text
 * alternative (docs/specs/04-web-app.md section 2.2 rule 3).
 */
function Icon({ path }: { path: string }): ReactNode {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 24 24"
      className="size-6"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={path} />
    </svg>
  );
}

export const CloseIcon = (): ReactNode => <Icon path="M6 6l12 12M18 6L6 18" />;
export const LibraryIcon = (): ReactNode => <Icon path="M4 4h6v16H4zM14 4h6v16h-6z" />;
export const InboxIcon = (): ReactNode => (
  <Icon path="M4 13l2-8h12l2 8M4 13v6h16v-6M4 13h5l1 2h4l1-2h5" />
);
export const StationeryIcon = (): ReactNode => <Icon path="M5 3h14v18H5zM8 7h8M8 11h8M8 15h5" />;
export const PenIcon = (): ReactNode => <Icon path="M4 20l4-1 11-11-3-3L5 16l-1 4z" />;
export const UserIcon = (): ReactNode => (
  <Icon path="M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c1-4 4-6 8-6s7 2 8 6" />
);
export const AlertIcon = (): ReactNode => <Icon path="M12 3l10 18H2L12 3zM12 10v4M12 17v.5" />;
export const MenuIcon = (): ReactNode => <Icon path="M4 7h16M4 12h16M4 17h16" />;
