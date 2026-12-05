import { useEffect, useRef, useState, type ReactNode } from "react";
import type { LetterSummary } from "../../models/library";
import { cx, FOCUS_RING } from "../ui/classes";
import { MoreIcon } from "../ui/icons";
import { Menu } from "../ui/Menu";
import { letterTitle, useBrowser } from "./browserContext";

/** A letter's menu, from its "More" button or a right-click (docs/specs/10-web-experience.md section 2.5 rule 6). */
export function LetterMenu({ letter }: { letter: LetterSummary }): ReactNode {
  const browser = useBrowser();
  return (
    <Menu
      label={`More actions for ${letterTitle(letter)}`}
      trigger={<MoreIcon />}
      triggerClassName="relative z-10 inline-flex items-center justify-center rounded-full text-muted hover:bg-blush hover:text-ink"
      items={[
        {
          label: "Open",
          onSelect: () => {
            browser.open(letter.id);
          },
        },
        {
          label: "Share",
          onSelect: () => {
            browser.open(letter.id, true);
          },
        },
        {
          label: "Rename",
          onSelect: () => {
            browser.startRename(letter.id);
          },
        },
        {
          label: "Move to",
          onSelect: () => {
            browser.requestMove([letter.id]);
          },
        },
        {
          label: "Delete",
          tone: "danger",
          onSelect: () => {
            browser.requestDelete([letter.id]);
          },
        },
      ]}
    />
  );
}

/** The title edited in place: Enter or leaving the field saves, Escape keeps the old title. */
export function RenameField({
  letter,
  className,
}: {
  letter: LetterSummary;
  className?: string;
}): ReactNode {
  const browser = useBrowser();
  const [title, setTitle] = useState(letter.title);
  const field = useRef<HTMLInputElement>(null);
  /* Escape leaves the field and keeps the old title; every other way out saves. */
  const cancelled = useRef(false);
  /* Rename moves focus to the field it opens, with the old title selected. */
  useEffect(() => {
    field.current?.focus();
    field.current?.select();
  }, []);
  return (
    <input
      aria-label="Letter title"
      value={title}
      maxLength={200}
      ref={field}
      onChange={(event) => {
        setTitle(event.target.value);
      }}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key !== "Enter" && event.key !== "Escape") return;
        cancelled.current = event.key === "Escape";
        event.currentTarget.blur();
      }}
      onBlur={() => {
        browser.finishRename(letter, cancelled.current ? null : title);
      }}
      className={cx(
        "relative z-10 w-full rounded-control border border-rose bg-white px-2 py-1 font-display text-lg",
        FOCUS_RING,
        className,
      )}
    />
  );
}
