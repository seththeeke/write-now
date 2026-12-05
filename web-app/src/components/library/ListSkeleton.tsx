import type { ReactNode } from "react";
import { Skeleton } from "../ui/Skeleton";

/** Placeholder cards while a list loads, announced once to screen readers. */
export function ListSkeleton({ label }: { label: string }): ReactNode {
  return (
    <div role="status" aria-label={label} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {[0, 1, 2].map((index) => (
        <Skeleton key={index} className="h-56 rounded-2xl" />
      ))}
    </div>
  );
}
