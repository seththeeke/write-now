/**
 * Title and description of every marketing page (docs/specs/04-web-app.md section
 * 2.1 rule 1). The build prerenders each path into `dist/<path>/index.html` with
 * these tags, and the app sets them again on client-side navigation.
 */
export interface PageMeta {
  title: string;
  description: string;
}

/** Absolute, as link previews require; one build serves every stage, so it names the Prod site. */
export const OG_IMAGE = "https://writenow.social/og/writenow.png";
export const SITE_NAME = "WriteNow";

export const MARKETING_META = {
  "/": {
    title: "WriteNow: write a letter worth keeping",
    description:
      "Write a letter on designed stationery in a handwriting font and share it by link, secret code or QR code.",
  },
  "/how-it-works": {
    title: "How WriteNow works",
    description:
      "Write, choose stationery and a font, share by link, code or QR, and they read and keep it.",
  },
  "/pricing": {
    title: "WriteNow pricing: Free and Premium",
    description:
      "Free writes three new letters a month. Premium adds premium stationery, unlimited letters, photo import and writing help.",
  },
  "/stationery": {
    title: "WriteNow stationery",
    description: "Browse every WriteNow stationery design and start a letter on the one you like.",
  },
  "/faq": {
    title: "WriteNow questions and answers",
    description:
      "What WriteNow costs, who can see a letter, how sealed letters and photo import work, and how to delete an account.",
  },
  "/contact": {
    title: "Contact WriteNow",
    description: "Send the WriteNow team a message.",
  },
  "/support": {
    title: "WriteNow support",
    description: "Help with signing in, sharing, sealed letters and your account.",
  },
  "/privacy": {
    title: "WriteNow privacy policy",
    description:
      "What WriteNow collects, why, who can see your letters, and how to delete your data.",
  },
  "/terms": {
    title: "WriteNow terms of use",
    description:
      "The terms for using WriteNow, including the content and conduct rules every account accepts.",
  },
} as const satisfies Record<string, PageMeta>;

export type MarketingPath = keyof typeof MARKETING_META;

/** Every prerendered path, which the CloudFront rewrite serves from `<path>/index.html`. */
export const PRERENDERED_PATHS = Object.keys(MARKETING_META) as MarketingPath[];
