import type { ReactNode } from "react";
import type { Filter, Sort, View } from "../../hooks/useLibraryBrowse";
import { cx, FOCUS_RING, TARGET } from "../ui/classes";
import { GridIcon, ListIcon, SearchIcon } from "../ui/icons";
import { Select } from "../ui/Select";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "drafts", label: "Drafts" },
  { id: "shared", label: "Shared" },
];

const SEGMENT = "flex gap-1 rounded-full bg-white p-1 shadow-soft";
const segmentButton = (on: boolean): string =>
  cx(
    "inline-flex items-center justify-center rounded-full px-4",
    TARGET,
    FOCUS_RING,
    on ? "bg-primary text-white" : "hover:bg-blush",
  );

/** The grid or list choice, for the top bar (docs/specs/10-web-experience.md section 2.5 rule 1). */
export function ViewToggle({
  view,
  onView,
}: {
  view: View;
  onView: (view: View) => void;
}): ReactNode {
  return (
    <div role="group" aria-label="View" className={SEGMENT}>
      {(["grid", "list"] as const).map((option) => (
        <button
          key={option}
          type="button"
          aria-label={option === "grid" ? "Grid view" : "List view"}
          title={option === "grid" ? "Grid view" : "List view"}
          aria-pressed={view === option}
          onClick={() => {
            onView(option);
          }}
          className={cx(segmentButton(view === option), "px-2")}
        >
          {option === "grid" ? <GridIcon /> : <ListIcon />}
        </button>
      ))}
    </div>
  );
}

/** Search, filter chips and sort above the letters (section 2.5 rules 2 and 3). */
export function LibraryToolbar({
  query,
  onQuery,
  filter,
  onFilter,
  sort,
  onSort,
}: {
  query: string;
  onQuery: (query: string) => void;
  filter: Filter;
  onFilter: (filter: Filter) => void;
  sort: Sort;
  onSort: (sort: Sort) => void;
}): ReactNode {
  return (
    <div className="flex flex-wrap items-end gap-3">
      <label className="relative flex min-w-0 flex-1 basis-64 items-center">
        <span className="sr-only">Search letters</span>
        <span className="pointer-events-none absolute left-3 text-muted">
          <SearchIcon />
        </span>
        <input
          type="search"
          value={query}
          placeholder="Search letters"
          onChange={(event) => {
            onQuery(event.target.value);
          }}
          className={cx(
            "w-full rounded-full border border-rose bg-white py-2 pr-4 pl-11 shadow-soft",
            TARGET,
            FOCUS_RING,
          )}
        />
      </label>
      <div role="group" aria-label="Show" className={SEGMENT}>
        {FILTERS.map((option) => (
          <button
            key={option.id}
            type="button"
            aria-pressed={filter === option.id}
            className={segmentButton(filter === option.id)}
            onClick={() => {
              onFilter(option.id);
            }}
          >
            {option.label}
          </button>
        ))}
      </div>
      <Select
        label="Sort by"
        value={sort.key}
        options={[
          { value: "edited", label: "Last edited" },
          { value: "created", label: "Date created" },
          { value: "title", label: "Title" },
        ]}
        onChange={(event) => {
          const key = event.target.value;
          onSort({ key: key === "created" || key === "title" ? key : "edited", descending: true });
        }}
      />
    </div>
  );
}
