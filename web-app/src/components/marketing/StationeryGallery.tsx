import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { useStationeryCatalog } from "../../hooks/useMarketing";
import type { Stationery } from "../../models/marketing";
import { cx, FOCUS_RING } from "../ui/classes";
import { ErrorState } from "../ui/ErrorState";
import { Skeleton } from "../ui/Skeleton";
import { TextField } from "../ui/TextField";

/** A category key as a heading: `valentines-2022` becomes `Valentines 2022`. */
export const categoryName = (category: string): string =>
  category.replace(/-/g, " ").replace(/^\w/, (first) => first.toUpperCase());

function Card({ item }: { item: Stationery }): ReactNode {
  return (
    <li>
      <Link
        to={`/write?stationery=${encodeURIComponent(item.key)}`}
        className={cx("group flex flex-col gap-2 rounded-xl p-2 hover:bg-white", FOCUS_RING)}
      >
        <div
          aria-hidden="true"
          className="aspect-[1545/2000] w-full rounded-lg bg-white bg-cover bg-center shadow"
          style={{ backgroundImage: `url("${item.imagePath}")` }}
        />
        <span className="font-semibold">
          {item.name}
          {item.tier === "PREMIUM" ? (
            <span className="ml-2 rounded bg-primary px-2 text-sm text-white">Premium</span>
          ) : null}
        </span>
      </Link>
    </li>
  );
}

/**
 * The stationery catalog by category with search by name (issue #99). Selecting a
 * design starts a letter on it. Images are CSS backgrounds (issue #102).
 */
export function StationeryGallery(): ReactNode {
  const catalog = useStationeryCatalog();
  const [query, setQuery] = useState("");
  if (catalog.isPending) {
    return (
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4" aria-busy="true">
        {[0, 1, 2, 3].map((key) => (
          <Skeleton key={key} className="aspect-[1545/2000]" />
        ))}
      </div>
    );
  }
  if (catalog.isError) {
    return (
      <ErrorState
        message="The stationery could not be loaded."
        onRetry={() => {
          void catalog.refetch();
        }}
      />
    );
  }
  const needle = query.trim().toLowerCase();
  const groups = catalog.data.categories
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => item.name.toLowerCase().includes(needle)),
    }))
    .filter((group) => group.items.length > 0);
  return (
    <div className="flex flex-col gap-8">
      <TextField
        label="Search stationery"
        type="search"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
        }}
        className="max-w-sm"
      />
      {groups.length === 0 ? <p role="status">No stationery matches “{query}”.</p> : null}
      {groups.map((group) => (
        <section key={group.category} aria-labelledby={`cat-${group.category}`}>
          <h2 id={`cat-${group.category}`} className="text-2xl font-bold">
            {categoryName(group.category)}
          </h2>
          <ul className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
            {group.items.map((item) => (
              <Card key={item.id} item={item} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
