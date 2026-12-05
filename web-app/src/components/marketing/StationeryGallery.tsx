import { AnimatePresence, motion } from "motion/react";
import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { useStationeryCatalog } from "../../hooks/useMarketing";
import type { Stationery } from "../../models/marketing";
import { useTransition } from "../../motion";
import { cx, FOCUS_RING, TARGET } from "../ui/classes";
import { ErrorState } from "../ui/ErrorState";
import { Skeleton } from "../ui/Skeleton";
import { TextField } from "../ui/TextField";

/** A category key as a heading: `valentines-2022` becomes `Valentines 2022`. */
export const categoryName = (category: string): string =>
  category.replace(/-/g, " ").replace(/^\w/, (first) => first.toUpperCase());

function Card({ item }: { item: Stationery }): ReactNode {
  const transition = useTransition();
  return (
    <motion.li
      layout
      transition={transition}
      initial={false}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.92 }}
    >
      <Link
        to={`/write?stationery=${encodeURIComponent(item.key)}`}
        className={cx(
          "group flex flex-col gap-3 rounded-card bg-white p-2.5 shadow-soft transition duration-300",
          "hover:-translate-y-1 hover:shadow-lift motion-reduce:transition-none motion-reduce:hover:translate-y-0",
          FOCUS_RING,
        )}
      >
        <div
          aria-hidden="true"
          className="aspect-[1545/2000] w-full rounded-control bg-paper bg-cover bg-center"
          style={{ backgroundImage: `url("${item.imagePath}")` }}
        />
        <span className="flex items-center justify-between gap-2 px-1 pb-1 font-medium">
          {item.name}
          {item.tier === "PREMIUM" ? (
            <span className="rounded-full bg-blush px-2.5 py-0.5 text-xs font-semibold text-primary-strong">
              Premium
            </span>
          ) : null}
        </span>
      </Link>
    </motion.li>
  );
}

/** The category chips: All, then each collection; the chosen one is pressed. */
function CategoryChips({
  categories,
  chosen,
  onChoose,
}: {
  categories: readonly string[];
  chosen: string;
  onChoose: (category: string) => void;
}): ReactNode {
  return (
    <div role="group" aria-label="Collections" className="flex flex-wrap gap-2">
      {["all", ...categories].map((category) => (
        <button
          key={category}
          type="button"
          aria-pressed={chosen === category}
          onClick={() => {
            onChoose(category);
          }}
          className={cx(
            "rounded-full px-4 py-2 text-sm font-semibold transition-colors duration-200 motion-reduce:transition-none",
            chosen === category
              ? "bg-primary text-white shadow-soft"
              : "bg-white text-ink shadow-soft hover:bg-blush",
            TARGET,
            FOCUS_RING,
          )}
        >
          {category === "all" ? "All" : categoryName(category)}
        </button>
      ))}
    </div>
  );
}

/**
 * The stationery catalog by category with search by name (issue #99). Selecting a
 * design starts a letter on it. Images are CSS backgrounds (issue #102).
 */
export function StationeryGallery(): ReactNode {
  const catalog = useStationeryCatalog();
  const [query, setQuery] = useState("");
  const [chosen, setChosen] = useState("all");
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
    .filter((group) => group.items.length > 0 && (chosen === "all" || group.category === chosen));
  return (
    <div className="flex flex-col gap-8">
      <CategoryChips
        categories={catalog.data.categories.map((group) => group.category)}
        chosen={chosen}
        onChoose={setChosen}
      />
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
          <h2 id={`cat-${group.category}`} className="text-2xl font-semibold">
            {categoryName(group.category)}
          </h2>
          <ul className="mt-4 grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-5">
            <AnimatePresence initial={false}>
              {group.items.map((item) => (
                <Card key={item.id} item={item} />
              ))}
            </AnimatePresence>
          </ul>
        </section>
      ))}
    </div>
  );
}
