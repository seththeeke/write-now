import type { ReactNode } from "react";
import { cx } from "./classes";

export interface SpinnerProps {
  label?: string;
  size?: "sm" | "md";
}

/** An indeterminate progress indicator announced as a status. */
export function Spinner({ label = "Loading", size = "md" }: SpinnerProps): ReactNode {
  return (
    <span role="status" className="inline-flex items-center">
      <span
        aria-hidden="true"
        className={cx(
          "animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none",
          size === "sm" ? "size-4" : "size-6",
        )}
      />
      <span className="sr-only">{label}</span>
    </span>
  );
}
