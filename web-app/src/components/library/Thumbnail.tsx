import type { ReactNode } from "react";
import { stationeryUrl } from "../../letter/layout";
import { Highlight } from "./Highlight";

export interface ThumbnailProps {
  letter: { stationeryKey?: string | undefined; fontFamily: string; preview?: string | undefined };
  terms?: readonly string[];
}

/** A letter in miniature: its stationery with its first lines in its own font (docs/specs/10-web-experience.md section 2.5 rule 1). */
export function Thumbnail({ letter, terms = [] }: ThumbnailProps): ReactNode {
  return (
    <div
      aria-hidden="true"
      className="relative h-36 overflow-hidden bg-paper bg-cover bg-center"
      style={
        letter.stationeryKey === undefined
          ? undefined
          : { backgroundImage: `url("${stationeryUrl(letter.stationeryKey)}")` }
      }
    >
      {letter.preview === undefined ? null : (
        <p
          className="absolute top-4 right-9 left-4 line-clamp-4 rounded-control bg-white/75 p-2 text-sm leading-snug text-ink"
          style={{ fontFamily: `"${letter.fontFamily}", cursive` }}
        >
          <Highlight text={letter.preview} terms={terms} />
        </p>
      )}
    </div>
  );
}
