import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cx, FOCUS_RING, TARGET } from "./classes";

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  /** The accessible name; icons alone carry no text. */
  label: string;
  icon: ReactNode;
  pressed?: boolean;
}

/** A square button holding an icon, named by `label`, optionally a toggle. */
export function IconButton({
  label,
  icon,
  pressed,
  className,
  type = "button",
  ...rest
}: IconButtonProps): ReactNode {
  return (
    <button
      {...rest}
      type={type}
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      className={cx(
        "inline-flex items-center justify-center rounded-lg text-ink hover:bg-ink/5",
        "aria-pressed:bg-primary/10 aria-pressed:text-primary disabled:opacity-60",
        TARGET,
        FOCUS_RING,
        className,
      )}
    >
      {icon}
    </button>
  );
}
