import type { LetterContent } from "../models/letter";

/** A letter shown on the marketing site; product content, not test data. */
export interface ExampleLetter {
  id: string;
  label: string;
  font: string;
  stationeryKey: string;
  content: LetterContent;
}

/**
 * The three live example letters of the home page (docs/specs/04-web-app.md
 * section 2.1 rule 2), each on different stationery and in a different hand.
 */
export const HERO_LETTER: ExampleLetter = {
  id: "thank-you",
  label: "Example letter: a thank you to a teacher",
  font: "Caveat",
  stationeryKey: "spring-2022/blossum-tree-pink.png",
  content: {
    version: 1,
    blocks: [
      { type: "paragraph", align: "LEFT", runs: [{ text: "Dear Ms. Alvarez," }] },
      {
        type: "paragraph",
        align: "LEFT",
        runs: [
          { text: "You told me my stories were " },
          { text: "worth finishing", bold: true },
          { text: ". I finished one. It is about a lighthouse, and it is yours." },
        ],
      },
      { type: "closing", runs: [{ text: "With thanks, Sam" }] },
    ],
  },
};

const ANNIVERSARY: ExampleLetter = {
  id: "anniversary",
  label: "Example letter: an anniversary note",
  font: "La Belle Aurore",
  stationeryKey: "twig-crest/twig-crest-green.png",
  content: {
    version: 1,
    blocks: [
      { type: "heading", level: 1, align: "CENTER", runs: [{ text: "Ten years" }] },
      {
        type: "paragraph",
        align: "LEFT",
        runs: [{ text: "Three things I still love most:" }],
      },
      {
        type: "list",
        style: "NUMBER",
        items: [
          [{ text: "Your terrible puns" }],
          [{ text: "Sunday pancakes" }],
          [{ text: "The way you sing in the car", italic: true }],
        ],
      },
      { type: "closing", runs: [{ text: "Always, J", color: "INK_RED" }] },
    ],
  },
};

const FAR_AWAY: ExampleLetter = {
  id: "far-away",
  label: "Example letter: news to a friend far away",
  font: "Homemade Apple",
  stationeryKey: "valentines-2022/basic-pink.png",
  content: {
    version: 1,
    blocks: [
      { type: "paragraph", align: "LEFT", runs: [{ text: "Hi Priya," }] },
      {
        type: "paragraph",
        align: "LEFT",
        runs: [
          { text: "The garden finally bloomed. I pressed a flower for you, and " },
          { text: "the tomatoes are winning", color: "INK_GREEN" },
          { text: "." },
        ],
      },
      { type: "closing", runs: [{ text: "Miss you, Lena", color: "INK_BLUE" }] },
    ],
  },
};

export const EXAMPLE_LETTERS: readonly ExampleLetter[] = [HERO_LETTER, ANNIVERSARY, FAR_AWAY];
