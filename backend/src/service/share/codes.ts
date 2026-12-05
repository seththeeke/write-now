import { randomInt } from "node:crypto";

/** The code alphabet leaves out 0, O, 1, I and L, which readers confuse (section 2.5 rule 3). */
export const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const CODE_LENGTH = 8;

/** A secret code from a cryptographic generator. */
export const newLetterCode = (): string =>
  Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join(
    "",
  );

/** Codes match without regard to case or surrounding space; legacy five character codes still work. */
export const codesMatch = (stored: string | undefined, entered: string): boolean =>
  stored !== undefined && stored.trim().toUpperCase() === entered.trim().toUpperCase();
