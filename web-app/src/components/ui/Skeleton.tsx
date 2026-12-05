import type { ReactNode } from "react";
import { cx } from "./classes";

/** A placeholder block shown while content loads; hidden from assistive technology. */
export function Skeleton({ className }: { className?: string }): ReactNode {
  return (
    <div
      aria-hidden="true"
      data-testid="skeleton"
      className={cx("skeleton-shimmer rounded-control bg-blush", className)}
    />
  );
}
