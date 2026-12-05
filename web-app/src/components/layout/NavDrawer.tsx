import { useRef, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { Wordmark } from "../art/Wordmark";
import { cx, FOCUS_RING, TARGET } from "../ui/classes";
import { CloseIcon, MenuIcon } from "../ui/icons";
import { IconButton } from "../ui/IconButton";
import { useFocusTrap } from "../ui/useFocusTrap";

export interface DrawerLink {
  to: string;
  label: string;
}

/**
 * The marketing links on small screens: a drawer that slides in from the right
 * (docs/specs/10-web-experience.md section 2.2 rule 1), with focus kept inside
 * and Escape, the backdrop or a link to close.
 */
export function NavDrawer({ links }: { links: readonly DrawerLink[] }): ReactNode {
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const close = (): void => {
    setOpen(false);
  };
  useFocusTrap(panel, open, close);
  return (
    <>
      <IconButton
        label="Open menu"
        icon={<MenuIcon />}
        className="md:hidden"
        aria-expanded={open}
        onClick={() => {
          setOpen(true);
        }}
      />
      {open ? (
        <div className="backdrop-in fixed inset-0 z-50 bg-ink/30 backdrop-blur-sm md:hidden">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Close menu"
            className="absolute inset-0 cursor-default"
            onClick={close}
          />
          <div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            className="sheet-in absolute inset-y-0 right-0 flex w-[min(20rem,85vw)] flex-col gap-2 rounded-l-panel bg-paper p-6 shadow-float"
          >
            <div className="mb-4 flex items-center justify-between">
              <Wordmark className="text-4xl" />
              <IconButton label="Close menu" icon={<CloseIcon />} onClick={close} />
            </div>
            {links.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                onClick={close}
                className={cx(
                  "flex items-center rounded-control px-4 text-lg font-medium hover:bg-blush",
                  TARGET,
                  FOCUS_RING,
                )}
              >
                {link.label}
              </Link>
            ))}
          </div>
        </div>
      ) : null}
    </>
  );
}
