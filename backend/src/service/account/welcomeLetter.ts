import type { LetterItem } from "../../models/letter";

const paragraph = (text: string) => ({
  type: "paragraph" as const,
  align: "LEFT" as const,
  runs: [{ text }],
});

/** The letter every new account receives from WriteNow (docs/specs/03-backend.md section 2.1 rule 2). */
export function welcomeLetter(
  id: string,
  systemAccountId: string,
  email: string,
  now: number,
): LetterItem {
  const text = [
    "Welcome to WriteNow.",
    "This is your first letter. Write your own on any stationery, in any of our handwriting fonts, and share it by link, secret code or QR code.",
    "Every letter you receive arrives in your inbox, and stays there for you to keep.",
  ];
  return {
    id,
    accountId: systemAccountId,
    title: "Welcome to WriteNow",
    type: "DOCUMENT",
    authorization: "PRIVATE",
    fontFamily: "La Belle Aurore",
    stationeryKey: "spring-2022/basic-blue.png",
    content: {
      version: 1,
      blocks: [...text.map(paragraph), { type: "closing", runs: [{ text: "The WriteNow team" }] }],
    },
    contentVersion: 1,
    preview: text.join(" ").slice(0, 200),
    shareType: "URL",
    receiverEmail: email,
    sentTimestamp: now,
    createdTimestamp: now,
    lastModifiedTimestamp: now,
    revision: 1,
  };
}
