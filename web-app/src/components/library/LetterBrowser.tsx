import { AnimatePresence, motion } from "motion/react";
import type { KeyboardEvent, ReactNode } from "react";
import type { Sort, View } from "../../hooks/useLibraryBrowse";
import type { LetterSummary } from "../../models/library";
import { useTransition } from "../../motion";
import { useBrowser } from "./browserContext";
import { LetterTable } from "./LetterTable";
import { LetterTile } from "./LetterTile";

/** `Ctrl+A` or `Cmd+A` selects every letter shown and Escape clears, unless a field has focus. */
export function onBrowserKey(event: KeyboardEvent, selectAll: () => void, clear: () => void): void {
  const target = event.target as HTMLElement;
  if (event.defaultPrevented || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "a") {
    event.preventDefault();
    selectAll();
  } else if (event.key === "Escape") {
    clear();
  }
}

/**
 * The letters as a grid of thumbnails or a list (docs/specs/10-web-experience.md
 * section 2.5 rules 1 and 4); letters that leave, by a move or a delete, shrink away.
 */
export function LetterBrowser({
  letters,
  view,
  sort,
  onSort,
}: {
  letters: LetterSummary[];
  view: View;
  sort: Sort;
  onSort: (sort: Sort) => void;
}): ReactNode {
  const browser = useBrowser();
  const transition = useTransition();
  const { selectAll, clear } = browser.selection;
  return (
    <div
      role="presentation"
      onKeyDown={(event) => {
        onBrowserKey(event, selectAll, clear);
      }}
    >
      {view === "list" ? (
        <LetterTable letters={letters} sort={sort} onSort={onSort} />
      ) : (
        <ul
          aria-label="Letters"
          className="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-5"
        >
          <AnimatePresence initial={false}>
            {letters.map((letter) => (
              <motion.li
                key={letter.id}
                layout
                exit={{ opacity: 0, scale: 0.85 }}
                transition={transition}
              >
                <LetterTile letter={letter} />
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
    </div>
  );
}

/** "Recent": the six letters edited last, as thumbnails in one row that scrolls sideways. */
export function RecentRow({ letters }: { letters: LetterSummary[] }): ReactNode {
  if (letters.length === 0) return null;
  return (
    <section aria-labelledby="recent-heading" className="flex flex-col gap-3">
      <h2 id="recent-heading" className="text-sm font-semibold tracking-wide text-muted uppercase">
        Recent
      </h2>
      <ul className="-mx-1 flex snap-x gap-4 overflow-x-auto px-1 pt-1 pb-3">
        {letters.map((letter) => (
          <li key={letter.id} className="w-56 shrink-0 snap-start">
            <LetterTile letter={letter} />
          </li>
        ))}
      </ul>
    </section>
  );
}
