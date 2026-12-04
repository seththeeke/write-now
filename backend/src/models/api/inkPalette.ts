import { z } from "zod";

/** Ink keys a letter's text may use (docs/specs/03-backend.md section 2.3). */
export const InkKeySchema = z.enum([
  "INK_BLACK",
  "INK_BLUE",
  "INK_NAVY",
  "INK_RED",
  "INK_GREEN",
  "INK_BROWN",
  "INK_PURPLE",
  "INK_GRAY",
]);
export type InkKey = z.infer<typeof InkKeySchema>;

/**
 * The color of each ink, shared by the web and iOS renderers so a letter looks
 * the same everywhere. Every ink reaches 4.5:1 against the paper color.
 */
export const INK_PALETTE: Readonly<Record<InkKey, string>> = {
  INK_BLACK: "#1A1A1A",
  INK_BLUE: "#1F4FA3",
  INK_NAVY: "#1B2A4A",
  INK_RED: "#A3242B",
  INK_GREEN: "#2F6B3A",
  INK_BROWN: "#5C3B1E",
  INK_PURPLE: "#5B2A86",
  INK_GRAY: "#4A4F57",
};

/** The ink of text that names none. */
export const DEFAULT_INK: InkKey = "INK_BLACK";
