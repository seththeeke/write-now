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
export const ScheduleIcon = (): ReactNode => (
  <Icon path="M12 7v5l3 2M12 21a9 9 0 100-18 9 9 0 000 18z" />
);
export const FolderIcon = (): ReactNode => (
  <Icon path="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
);
export const PlusIcon = (): ReactNode => <Icon path="M12 5v14M5 12h14" />;
export const SidebarIcon = (): ReactNode => <Icon path="M4 5h16v14H4zM9 5v14" />;
export const GridIcon = (): ReactNode => (
  <Icon path="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" />
);
export const ListIcon = (): ReactNode => (
  <Icon path="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />
);
export const SearchIcon = (): ReactNode => (
  <Icon path="M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4" />
);
export const MoreIcon = (): ReactNode => <Icon path="M5 12h.01M12 12h.01M19 12h.01" />;
