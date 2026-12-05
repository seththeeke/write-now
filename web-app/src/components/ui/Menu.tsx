import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cx, FOCUS_RING, TARGET } from "./classes";

export interface MenuItem {
  label: string;
  onSelect: () => void;
  tone?: "default" | "danger";
}

export interface MenuProps {
  /** The trigger's content and accessible name. */
  label: string;
  trigger?: ReactNode;
  items: MenuItem[];
}

/** A button that opens a menu of actions, operable with arrows, Home, End, Enter and Escape. */
export function Menu({ label, trigger, items }: MenuProps): ReactNode {
  const id = useId();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const entries = useRef<(HTMLButtonElement | null)[]>([]);
  const close = (): void => {
    setOpen(false);
    button.current?.focus();
  };
  const focusAt = (position: number): void => {
    entries.current[(position + items.length) % items.length]?.focus();
  };
  const onMenuKey = (event: KeyboardEvent, position: number): void => {
    const moves: Record<string, number> = {
      ArrowDown: position + 1,
      ArrowUp: position - 1,
      Home: 0,
      End: items.length - 1,
    };
    const target = moves[event.key];
    if (target !== undefined) {
      event.preventDefault();
      focusAt(target);
    } else if (event.key === "Escape") {
      event.preventDefault();
      close();
    }
  };
  return (
    <div className="relative">
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        aria-label={trigger === undefined ? undefined : label}
        onClick={() => {
          setOpen(!open);
          if (!open)
            setTimeout(() => {
              focusAt(0);
            }, 0);
        }}
        className={cx(
          "inline-flex items-center gap-2 rounded-full px-2 hover:bg-blush",
          TARGET,
          FOCUS_RING,
        )}
      >
        {trigger ?? label}
      </button>
      {open ? (
        <div
          id={id}
          role="menu"
          aria-label={label}
          className="menu-pop absolute right-0 z-30 mt-2 flex min-w-52 flex-col rounded-card bg-white p-1.5 shadow-float ring-1 ring-rose/60"
        >
          {items.map((item, position) => (
            <button
              key={item.label}
              ref={(element) => {
                entries.current[position] = element;
              }}
              type="button"
              role="menuitem"
              tabIndex={-1}
              onKeyDown={(event) => {
                onMenuKey(event, position);
              }}
              onClick={() => {
                close();
                item.onSelect();
              }}
              className={cx(
                "rounded-control px-3 text-left hover:bg-blush",
                item.tone === "danger" ? "text-danger" : "text-ink",
                TARGET,
                FOCUS_RING,
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
