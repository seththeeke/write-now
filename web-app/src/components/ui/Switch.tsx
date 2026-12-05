import { useId, type ReactNode } from "react";
import { cx, FOCUS_RING, TARGET } from "./classes";

export interface SwitchProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

/** An on and off control with role switch. */
export function Switch({ label, checked, onChange, disabled = false }: SwitchProps): ReactNode {
  const id = useId();
  return (
    <div className="flex min-h-11 items-center justify-between gap-3">
      <span id={id}>{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={id}
        disabled={disabled}
        onClick={() => {
          onChange(!checked);
        }}
        className={cx(
          "inline-flex items-center rounded-full disabled:opacity-60",
          TARGET,
          FOCUS_RING,
        )}
      >
        <span
          aria-hidden="true"
          className={cx(
            "flex h-7 w-12 items-center rounded-full p-1 transition-colors motion-reduce:transition-none",
            checked ? "bg-primary" : "bg-muted/50",
          )}
        >
          <span
            className={cx(
              "size-5 rounded-full bg-white shadow-soft transition-transform motion-reduce:transition-none",
              checked ? "translate-x-5" : "translate-x-0",
            )}
          />
        </span>
      </button>
    </div>
  );
}
