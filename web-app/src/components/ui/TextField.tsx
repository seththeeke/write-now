import { useId, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { cx, EASE, FOCUS_RING, TARGET } from "./classes";

export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "id"> {
  label: string;
  /** Guidance shown under the field, such as password rules. */
  hint?: string;
  error?: string;
  /** For password fields: adds a show and hide toggle (issue #62). */
  revealable?: boolean;
}

/** A labelled input with optional hint, error and password reveal. */
export function TextField({
  label,
  hint,
  error,
  revealable = false,
  type = "text",
  className,
  ...rest
}: TextFieldProps): ReactNode {
  const id = useId();
  const [revealed, setRevealed] = useState(false);
  const described = [
    hint === undefined ? "" : `${id}-hint`,
    error === undefined ? "" : `${id}-error`,
  ]
    .filter((value) => value.length > 0)
    .join(" ");
  return (
    <div className={cx("flex flex-col gap-1", className)}>
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          {...rest}
          id={id}
          type={revealable && revealed ? "text" : type}
          aria-invalid={error === undefined ? undefined : true}
          aria-describedby={described.length > 0 ? described : undefined}
          className={cx(
            "w-full rounded-control border border-rose bg-white px-4 py-2 text-ink shadow-soft",
            "placeholder:text-muted hover:border-primary/40 aria-invalid:border-danger",
            EASE,
            TARGET,
            FOCUS_RING,
          )}
        />
        {revealable ? (
          <button
            type="button"
            onClick={() => {
              setRevealed(!revealed);
            }}
            aria-pressed={revealed}
            className={cx(
              "rounded-full px-3 text-sm font-semibold text-primary",
              TARGET,
              FOCUS_RING,
            )}
          >
            {revealed ? "Hide" : "Show"}
          </button>
        ) : null}
      </div>
      {hint === undefined ? null : (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      )}
      {error === undefined ? null : (
        <p id={`${id}-error`} className="text-sm font-semibold text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
