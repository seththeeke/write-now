import type { ReactNode } from "react";

const escape = (term: string): string => term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Text with each searched word marked (docs/specs/10-web-experience.md section 2.5 rule 3). */
export function Highlight({ text, terms }: { text: string; terms: readonly string[] }): ReactNode {
  if (terms.length === 0) return text;
  const pattern = new RegExp(`(${terms.map(escape).join("|")})`, "gi");
  return text.split(pattern).map((part, index) =>
    index % 2 === 1 ? (
      <mark key={index} className="rounded-sm bg-rose/70 px-0.5 text-ink">
        {part}
      </mark>
    ) : (
      part
    ),
  );
}
