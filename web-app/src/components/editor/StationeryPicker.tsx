import { useEffect, useState, type ReactNode } from "react";
import { useStationeryCatalog } from "../../hooks/useMarketing";
import { stationeryUrl } from "../../letter/layout";
import type { Stationery } from "../../models/marketing";
import { cx, FOCUS_RING } from "../ui/classes";
import { ErrorState } from "../ui/ErrorState";
import { Spinner } from "../ui/Spinner";

/** One design as a CSS background, with a spinner until its image arrives (issue #98). */
function Thumbnail({
  item,
  selected,
  onPick,
}: {
  item: Stationery;
  selected: boolean;
  onPick: () => void;
}): ReactNode {
  const [loaded, setLoaded] = useState(false);
  const url = stationeryUrl(item.key);
  useEffect(() => {
    const image = new Image();
    image.onload = () => {
      setLoaded(true);
    };
    image.src = url;
  }, [url]);
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={item.tier === "PREMIUM" ? `${item.name}, Premium` : item.name}
      onClick={onPick}
      className={cx(
        "relative flex aspect-[1545/2000] items-center justify-center rounded-lg border-2 bg-paper bg-cover bg-center",
        selected ? "border-primary" : "border-transparent",
        FOCUS_RING,
      )}
      style={loaded ? { backgroundImage: `url("${url}")` } : undefined}
    >
      {loaded ? null : <Spinner label={`Loading ${item.name}`} size="sm" />}
      {item.tier === "PREMIUM" ? (
        <span className="absolute top-1 right-1 rounded-full bg-amber-100 px-2 text-xs font-semibold text-amber-900">
          Premium
        </span>
      ) : null}
    </button>
  );
}

export interface StationeryPickerProps {
  selected: string | undefined;
  onPick: (key: string | undefined) => void;
}

/** Stationery by category (docs/specs/04-web-app.md section 2.5 rule 4). */
export function StationeryPicker({ selected, onPick }: StationeryPickerProps): ReactNode {
  const catalog = useStationeryCatalog();
  if (catalog.isError) {
    return (
      <ErrorState
        message="We could not load the stationery."
        onRetry={() => {
          void catalog.refetch();
        }}
      />
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <button
        type="button"
        aria-pressed={selected === undefined}
        onClick={() => {
          onPick(undefined);
        }}
        className={cx(
          "rounded-lg border px-3 py-2 text-left",
          FOCUS_RING,
          selected === undefined ? "border-primary" : "border-ink/20",
        )}
      >
        Plain paper
      </button>
      {catalog.isPending ? <Spinner label="Loading stationery" /> : null}
      {(catalog.data?.categories ?? []).map((group) => (
        <section key={group.category} aria-label={group.category}>
          <h3 className="mb-2 font-semibold capitalize">{group.category.replace(/-/g, " ")}</h3>
          <div className="grid grid-cols-3 gap-2">
            {group.items.map((item) => (
              <Thumbnail
                key={item.key}
                item={item}
                selected={selected === item.key}
                onPick={() => {
                  onPick(item.key);
                }}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
