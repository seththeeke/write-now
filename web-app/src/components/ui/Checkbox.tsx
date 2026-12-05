import { useId, type InputHTMLAttributes, type ReactNode } from "react";
import { cx, FOCUS_RING } from "./classes";

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "type"> {
  label: ReactNode;
}

/** A native checkbox with its label as part of a 44 pixel target. */
export function Checkbox({ label, className, ...rest }: CheckboxProps): ReactNode {
  const id = useId();
  return (
    <div className={cx("flex min-h-11 items-center gap-3", className)}>
      <input
        {...rest}
        id={id}
        type="checkbox"
        className={cx("size-5 rounded accent-primary", FOCUS_RING)}
      />
      <label htmlFor={id}>{label}</label>
    </div>
  );
}
