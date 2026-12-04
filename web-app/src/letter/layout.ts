import type { Align, RunSize } from "../models/letter";

/**
 * The letter surface (docs/specs/04-web-app.md section 2.9 rule 3): every letter
 * is laid out on one fixed-size page in design units and scaled as a whole to the
 * width it is shown at, so line breaks are the same in the editor, the views and
 * on every screen. The page has the stationery's 1545 by 2000 proportions.
 */
export const PAGE_WIDTH = 800;
export const PAGE_HEIGHT = Math.round((PAGE_WIDTH * 2000) / 1545);
export const PAGE_PADDING = { top: 120, side: 96, bottom: 96 };
export const BASE_FONT_SIZE = 26;

export const RUN_SIZES: Readonly<Record<RunSize, number>> = {
  SMALL: 20,
  NORMAL: BASE_FONT_SIZE,
  LARGE: 34,
  TITLE: 46,
};

export const ALIGN_CLASS: Readonly<Record<Align, string>> = {
  LEFT: "text-left",
  CENTER: "text-center",
  RIGHT: "text-right",
};

/** The scale that fits the page to a container width, never above 1.5. */
export const scaleFor = (width: number): number => Math.min(1.5, Math.max(0, width) / PAGE_WIDTH);

/** The stationery image URL for a catalog key, served by the stage's CloudFront. */
export const stationeryUrl = (key: string): string =>
  `/stationery/${key.split("/").map(encodeURIComponent).join("/")}`;
