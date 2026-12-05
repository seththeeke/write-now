import type { ReactNode } from "react";
import type { SaveStatus } from "../../hooks/autosave";
import { blockRuns, textLength, type LetterContent } from "../../models/letter";
import { Button } from "../ui/Button";

const time = (at: number): string =>
  new Intl.DateTimeFormat(undefined, { timeStyle: "short" }).format(at);

/** The status's words (docs/specs/04-web-app.md section 2.5 rule 5); the time is the server's (issue #105). */
export function statusText(status: SaveStatus): string {
  switch (status.kind) {
    case "idle":
      return "";
    case "pending":
      return "Unsaved changes";
    case "saving":
      return "Saving";
    case "saved":
      return `Saved at ${time(status.at)}`;
    case "offline":
      return "Offline, changes kept on this device";
    case "error":
      return `Not saved: ${status.message}`;
    case "conflict":
      return "This letter changed elsewhere";
  }
}

export function counts(content: LetterContent): { words: number; characters: number } {
  const text = content.blocks
    .flatMap(blockRuns)
    .map((run) => run.text)
    .join(" ");
  return {
    words: text.split(/\s+/).filter((word) => word.length > 0).length,
    characters: textLength(content.blocks),
  };
}

export interface EditorStatusBarProps {
  status: SaveStatus;
  content: LetterContent;
  onRetry: () => void;
}

/** Save status and word and character counts (rule 6). */
export function EditorStatusBar({ status, content, onRetry }: EditorStatusBarProps): ReactNode {
  const { words, characters } = counts(content);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-ink/80">
      <p role="status" aria-live="polite" className="min-h-6">
        {statusText(status)}
      </p>
      {status.kind === "error" || status.kind === "offline" ? (
        <Button variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
      <p>
        {words.toLocaleString()} {words === 1 ? "word" : "words"}, {characters.toLocaleString()}{" "}
        {characters === 1 ? "character" : "characters"}
      </p>
    </div>
  );
}
