import { useEffect, useState, type ReactNode } from "react";
import type { ExampleLetter } from "../../content/exampleLetters";
import { blockRuns, type Block, type LetterContent } from "../../models/letter";
import { LetterSurface } from "../letter/LetterSurface";

/** The content with only its first `count` characters, keeping each block's structure. */
export function truncateContent(content: LetterContent, count: number): LetterContent {
  let left = count;
  const take = <T extends { text: string }>(run: T): T[] => {
    if (left <= 0) return [];
    const text = run.text.slice(0, left);
    left -= text.length;
    return [{ ...run, text }];
  };
  const blocks = content.blocks.map((block): Block => {
    switch (block.type) {
      case "list":
        return { ...block, items: block.items.map((item) => item.flatMap(take)) };
      case "image":
        return block;
      default:
        return { ...block, runs: block.runs.flatMap(take) };
    }
  });
  return { ...content, blocks };
}

/** Whether the visitor asked for reduced motion. */
export function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export interface TypingLetterProps {
  letter: ExampleLetter;
  /** Milliseconds per character. */
  interval?: number;
}

/**
 * The hero letter that types itself once (docs/specs/04-web-app.md section 2.1
 * rule 2), shown complete at once when reduced motion is set. Screen readers get
 * the whole letter from the start; the typing is visual only.
 */
export function TypingLetter({ letter, interval = 45 }: TypingLetterProps): ReactNode {
  const total = letter.content.blocks
    .flatMap(blockRuns)
    .reduce((sum, run) => sum + run.text.length, 0);
  const [shown, setShown] = useState(() => (prefersReducedMotion() ? total : 0));
  useEffect(() => {
    if (shown >= total) return undefined;
    const timer = setTimeout(() => {
      setShown((value) => value + 1);
    }, interval);
    return () => {
      clearTimeout(timer);
    };
  }, [shown, total, interval]);
  return (
    <div>
      <div aria-hidden="true">
        <LetterSurface
          label={letter.label}
          font={letter.font}
          stationeryKey={letter.stationeryKey}
          content={truncateContent(letter.content, shown)}
        />
      </div>
      <p className="sr-only">
        {letter.label}:{" "}
        {letter.content.blocks
          .flatMap(blockRuns)
          .map((run) => run.text)
          .join(" ")}
      </p>
    </div>
  );
}
