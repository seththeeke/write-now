/** Joins class names, skipping empty and false values. */
export function cx(...names: (string | false | null | undefined)[]): string {
  return names.filter((name) => typeof name === "string" && name.length > 0).join(" ");
}

/** Visible focus ring shared by every interactive component (docs/specs/04-web-app.md section 2.2). */
export const FOCUS_RING =
  "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary";

/** The 44 pixel minimum touch target (web-app/README.md section 2 rule 7). */
export const TARGET = "min-h-11 min-w-11";
