import type { ReactNode } from "react";
import { Link } from "react-router";
import type { Sort, SortKey } from "../../hooks/useLibraryBrowse";
import type { LetterSummary } from "../../models/library";
import { cx, FOCUS_RING, TARGET } from "../ui/classes";
import { relativeTime, shareBadge } from "./badges";
import { letterHandlers, letterTitle, useBrowser } from "./browserContext";
import { Highlight } from "./Highlight";
import { LetterMenu, RenameField } from "./LetterMenu";
import { SelectBox } from "./LetterTile";
import { ShareBadgeLabel } from "./ShareBadgeLabel";

function LetterRow({ letter }: { letter: LetterSummary }): ReactNode {
  const browser = useBrowser();
  const handlers = letterHandlers(browser, letter.id);
  const folder = browser.folders.find((candidate) => candidate.id === letter.folderId);
  return (
    <tr
      draggable
      onDragStart={handlers.onDragStart}
      onContextMenu={handlers.onContextMenu}
      className={cx(
        "relative border-t border-rose/40 hover:bg-blush/50",
        browser.selection.has(letter.id) && "bg-blush",
      )}
    >
      <td className="w-10 pl-4">
        <SelectBox letter={letter} className="relative" />
      </td>
      <th scope="row" className="py-2 pr-4 text-left font-display text-base font-semibold">
        {browser.renaming === letter.id ? (
          <RenameField letter={letter} />
        ) : (
          <Link
            to={`/write/${encodeURIComponent(letter.id)}`}
            onClick={handlers.onClick}
            draggable={false}
            className={cx("after:absolute after:inset-0 after:content-['']", FOCUS_RING)}
          >
            <Highlight text={letterTitle(letter)} terms={browser.terms} />
          </Link>
        )}
      </th>
      <td className="hidden pr-4 text-muted md:table-cell">{folder?.name ?? "Unfiled"}</td>
      <td className="hidden pr-4 sm:table-cell">
        <ShareBadgeLabel badge={shareBadge(letter.share, browser.pending.get(letter.id))} />
      </td>
      <td className="pr-4 text-sm whitespace-nowrap text-muted">
        {relativeTime(letter.lastModifiedTimestamp)}
      </td>
      <td className="hidden pr-4 text-sm whitespace-nowrap text-muted lg:table-cell">
        {relativeTime(letter.createdTimestamp)}
      </td>
      <td className="w-12 pr-2">
        <LetterMenu letter={letter} />
      </td>
    </tr>
  );
}

const COLUMNS: { key?: SortKey; label: string; className?: string }[] = [
  { key: "title", label: "Title" },
  { label: "Folder", className: "hidden md:table-cell" },
  { label: "Status", className: "hidden sm:table-cell" },
  { key: "edited", label: "Last edited" },
  { key: "created", label: "Created", className: "hidden lg:table-cell" },
];

/** The list view: letters as rows with sortable columns (docs/specs/10-web-experience.md section 2.5 rule 1). */
export function LetterTable({
  letters,
  sort,
  onSort,
}: {
  letters: LetterSummary[];
  sort: Sort;
  onSort: (sort: Sort) => void;
}): ReactNode {
  return (
    <div className="overflow-hidden rounded-card bg-white shadow-soft">
      <table className="w-full border-collapse">
        <caption className="sr-only">Letters</caption>
        <thead className="text-left text-xs font-semibold tracking-wide text-muted uppercase">
          <tr>
            <td className="w-10" />
            {COLUMNS.map((column) => (
              <th
                key={column.label}
                scope="col"
                className={cx("py-1 pr-4", column.className)}
                aria-sort={
                  column.key !== undefined && sort.key === column.key
                    ? sort.descending === (column.key !== "title")
                      ? "descending"
                      : "ascending"
                    : undefined
                }
              >
                {column.key === undefined ? (
                  column.label
                ) : (
                  <button
                    type="button"
                    className={cx("rounded-control uppercase hover:text-ink", TARGET, FOCUS_RING)}
                    onClick={() => {
                      const key = column.key as SortKey;
                      onSort({ key, descending: sort.key === key ? !sort.descending : true });
                    }}
                  >
                    {column.label}
                  </button>
                )}
              </th>
            ))}
            <td className="w-12" />
          </tr>
        </thead>
        <tbody>
          {letters.map((letter) => (
            <LetterRow key={letter.id} letter={letter} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
