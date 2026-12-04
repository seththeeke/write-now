import type { CSSProperties, ReactNode } from "react";
import { fontFamilyCss } from "../../letter/fonts";
import { RUN_SIZES } from "../../letter/layout";
import { INK_PALETTE, type Run } from "../../models/letter";

/** The inline style of a run: its size, ink and, when it names one, its own font. */
export function runStyle(run: Run): CSSProperties {
  const decorations = [
    run.underline === true ? "underline" : "",
    run.strike === true ? "line-through" : "",
  ]
    .filter((value) => value.length > 0)
    .join(" ");
  return {
    ...(run.size === undefined ? {} : { fontSize: `${String(RUN_SIZES[run.size])}px` }),
    ...(run.color === undefined ? {} : { color: INK_PALETTE[run.color] }),
    ...(run.font === undefined ? {} : { fontFamily: fontFamilyCss(run.font) }),
    ...(decorations.length > 0 ? { textDecorationLine: decorations } : {}),
    ...(run.bold === true ? { fontWeight: 700 } : {}),
    ...(run.italic === true ? { fontStyle: "italic" } : {}),
  };
}

/** One run of text with its marks; strong and em keep bold and italic meaningful to screen readers. */
export function RunText({ run }: { run: Run }): ReactNode {
  let node: ReactNode = run.text;
  if (run.italic === true) node = <em>{node}</em>;
  if (run.bold === true) node = <strong>{node}</strong>;
  return <span style={runStyle(run)}>{node}</span>;
}

/** A sequence of runs; an empty block keeps one line of height. */
export function Runs({ runs }: { runs: readonly Run[] }): ReactNode {
  if (runs.length === 0) return <br />;
  return runs.map((run, index) => <RunText key={index} run={run} />);
}
