import type { ReactNode } from "react";
import { Link } from "react-router";
import type { LetterSummary } from "../../models/library";
import { cx, EASE, FOCUS_RING } from "../ui/classes";
import { relativeTime, shareBadge } from "./badges";
import { letterHandlers, letterTitle, useBrowser } from "./browserContext";
import { Highlight } from "./Highlight";
import { Thumbnail } from "./Thumbnail";
import { LetterMenu, RenameField } from "./LetterMenu";
import { ShareBadgeLabel } from "./ShareBadgeLabel";

/** The checkbox that selects a letter by touch, shown on hover, focus and once anything is selected. */
export function SelectBox({
  letter,
  className,
}: {
  letter: LetterSummary;
  className?: string;
}): ReactNode {
  const browser = useBrowser();
  const selected = browser.selection.has(letter.id);
  return (
    <input
      type="checkbox"
      aria-label={`Select ${letterTitle(letter)}`}
      checked={selected}
      onChange={() => {
        browser.selection.toggle(letter.id);
      }}
      className={cx(
        "z-10 size-5 shrink-0 cursor-pointer rounded accent-primary",
        FOCUS_RING,
        className,
      )}
    />
  );
}

/** The time a letter shows: when it was created or last edited, by the sort in use. */
export const letterTime = (letter: LetterSummary, key: string): string =>
  key === "created"
    ? `Created ${relativeTime(letter.createdTimestamp)}`
    : `Edited ${relativeTime(letter.lastModifiedTimestamp)}`;

/**
 * One letter in the grid (docs/specs/10-web-experience.md section 2.5 rule 1): its
 * stationery with the first lines in its font, the title, badge and time. The
 * title's link covers the tile, so a click anywhere selects it.
 */
export function LetterTile({ letter }: { letter: LetterSummary }): ReactNode {
  const browser = useBrowser();
  const selected = browser.selection.has(letter.id);
  const handlers = letterHandlers(browser, letter.id);
  const anySelected = browser.selection.ids.size > 0;
  return (
    <article
      draggable
      onDragStart={handlers.onDragStart}
      onContextMenu={handlers.onContextMenu}
      className={cx(
        "group relative flex h-full flex-col overflow-hidden rounded-card bg-white shadow-soft hover:-translate-y-0.5 hover:shadow-lift",
        EASE,
        selected && "ring-3 ring-primary",
      )}
    >
      <Thumbnail letter={letter} terms={browser.terms} />
      <div className="flex flex-1 flex-col gap-1 p-4">
        {browser.renaming === letter.id ? (
          <RenameField letter={letter} />
        ) : (
          <h3 className="font-display text-lg font-semibold break-words">
            <Link
              to={`/write/${encodeURIComponent(letter.id)}`}
              onClick={handlers.onClick}
              draggable={false}
              className={cx(
                "after:absolute after:inset-0 after:rounded-card after:content-['']",
                FOCUS_RING,
              )}
            >
              <Highlight text={letterTitle(letter)} terms={browser.terms} />
            </Link>
          </h3>
        )}
        <p className="text-sm text-muted">{letterTime(letter, browser.sortKey)}</p>
        <div className="mt-auto flex items-center justify-between gap-2 pt-2">
          <ShareBadgeLabel badge={shareBadge(letter.share, browser.pending.get(letter.id))} />
          <LetterMenu letter={letter} />
        </div>
      </div>
      <SelectBox
        letter={letter}
        className={cx(
          "absolute top-2 right-2 shadow-soft opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100",
          (selected || anySelected) && "opacity-100",
        )}
      />
    </article>
  );
}
