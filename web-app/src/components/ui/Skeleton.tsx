import type { ReactNode } from "react";
import { cx } from "./classes";

/** A placeholder block shown while content loads; hidden from assistive technology. */
export function Skeleton({ className }: { className?: string }): ReactNode {
  return (
    <div
      aria-hidden="true"
      data-testid="skeleton"
      className={cx("animate-pulse rounded-md bg-ink/10 motion-reduce:animate-none", className)}
    />
  );
}
