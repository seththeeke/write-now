/**
 * Content each stage's distribution serves besides the web app
 * (docs/specs/02-infrastructure.md section 2.3). Stationery keeps the legacy
 * key layout `stationary/<key>` in every stage, so legacy `stationaryKey`
 * values resolve unchanged.
 */
export const STATIONERY_PREFIX = "stationary/";

/** QR images, public by design, linked from letters through `/media/qr/`. */
export const QR_PREFIX = "public/qr/";

/** Where clients upload images and photos (docs/specs/03-backend.md section 2.11). */
export const UPLOADS_PREFIX = "uploads/";

export interface ContentPath {
  /** The CloudFront path pattern. */
  pathPattern: string;
  /** The URL prefix the viewer request carries, removed before the origin path is added. */
  urlPrefix: string;
  /** The bucket key prefix the URL maps to, as an origin path. */
  originPath: string;
}

export const STATIONERY_PATH: ContentPath = {
  pathPattern: "/stationery/*",
  urlPrefix: "/stationery",
  originPath: `/${STATIONERY_PREFIX.slice(0, -1)}`,
};

export const QR_PATH: ContentPath = {
  pathPattern: "/media/qr/*",
  urlPrefix: "/media",
  originPath: "/public",
};

/**
 * Marketing paths the web build prerenders (web-app/src/routes/pageMeta.ts
 * `MARKETING_META`); tests/unit/content.test.ts keeps the two lists equal.
 */
export const PRERENDERED_PATHS = [
  "/",
  "/how-it-works",
  "/pricing",
  "/stationery",
  "/faq",
  "/contact",
  "/support",
  "/privacy",
  "/terms",
] as const;
