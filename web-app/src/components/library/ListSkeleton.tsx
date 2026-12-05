import type { ReactNode } from "react";
import { Skeleton } from "../ui/Skeleton";

/** Thumbnail placeholders that shimmer while a list loads, announced once to screen readers. */
export function ListSkeleton({ label }: { label: string }): ReactNode {
  return (
    <div
      role="status"
      aria-label={label}
      className="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-5"
    >
      {[0, 1, 2, 3].map((index) => (
        <div
          key={index}
          className="flex flex-col overflow-hidden rounded-card bg-white shadow-soft"
        >
          <Skeleton className="h-36 rounded-none" />
          <div className="flex flex-col gap-2 p-4">
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="mt-2 h-7 w-24 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}
