import { useId, type ReactNode, type SelectHTMLAttributes } from "react";
import { cx, FOCUS_RING, TARGET } from "./classes";

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "id"> {
  label: string;
  options: SelectOption[];
}

/** A labelled native select, which keeps keyboard and screen reader behavior native. */
export function Select({ label, options, className, ...rest }: SelectProps): ReactNode {
  const id = useId();
  return (
    <div className={cx("flex flex-col gap-1", className)}>
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      <select
        {...rest}
        id={id}
        className={cx(
          "rounded-control border border-rose bg-white px-4 py-2 shadow-soft hover:border-primary/40",
          TARGET,
          FOCUS_RING,
        )}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
