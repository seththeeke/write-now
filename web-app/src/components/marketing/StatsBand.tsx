import type { ReactNode } from "react";
import { usePublicStats } from "../../hooks/useMarketing";

const number = new Intl.NumberFormat("en-US");

/** Letter totals from `GET /v1/stats` (issue #95); nothing shows while loading or when unavailable. */
export function StatsBand(): ReactNode {
  const stats = usePublicStats();
  if (!stats.isSuccess) return null;
  return (
    <dl className="mx-auto grid max-w-6xl gap-6 px-4 py-10 text-center sm:grid-cols-2">
      <div>
        <dt className="text-lg">Letters written</dt>
        <dd className="font-display text-6xl font-semibold text-primary">
          {number.format(stats.data.lettersWritten)}
        </dd>
      </div>
      <div>
        <dt className="text-lg">Letters shared</dt>
        <dd className="font-display text-6xl font-semibold text-primary">
          {number.format(stats.data.lettersShared)}
        </dd>
      </div>
    </dl>
  );
}
