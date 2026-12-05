import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cx, EASE, FOCUS_RING, TARGET } from "./classes";
import { Spinner } from "./Spinner";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "bg-primary text-white shadow-soft hover:bg-primary-strong hover:shadow-lift active:translate-y-px",
  secondary:
    "bg-white text-primary-strong shadow-soft ring-1 ring-rose hover:bg-blush hover:ring-primary/40",
  ghost: "text-ink hover:bg-blush",
  danger: "bg-danger text-white shadow-soft hover:bg-danger/90",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  /** Shows a spinner, disables the button and announces the busy state. */
  busy?: boolean;
}

/** The project button: four variants, a busy state, 44 pixel target, visible focus. */
export function Button({
  variant = "primary",
  busy = false,
  className,
  children,
  disabled,
  type = "button",
  ...rest
}: ButtonProps): ReactNode {
  return (
    <button
      {...rest}
      type={type}
      disabled={disabled === true || busy}
      aria-busy={busy || undefined}
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-full px-5 py-2 font-semibold",
        "disabled:cursor-not-allowed disabled:opacity-60 disabled:shadow-none",
        EASE,
        TARGET,
        FOCUS_RING,
        VARIANTS[variant],
        className,
      )}
    >
      {busy ? <Spinner label="Working" size="sm" /> : null}
      {children}
    </button>
  );
}
