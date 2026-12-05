import type { ReactNode } from "react";
import { cx } from "../ui/classes";

/**
 * The "Write Now" wordmark in Moon Dance, the legacy logo face, in coral
 * (docs/specs/10-web-experience.md section 2.1 rule 2).
 */
export function Wordmark({ className }: { className?: string }): ReactNode {
  return (
    <span className={cx("font-script leading-none whitespace-nowrap text-coral", className)}>
      <span aria-hidden="true">Write Now</span>
      <span className="sr-only">WriteNow</span>
    </span>
  );
}
