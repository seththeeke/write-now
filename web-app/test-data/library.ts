import type { Folder, InboxItem, LetterSummary, ScheduledShare } from "../src/models/library";

/** Memory-mode library data (docs/specs/04-web-app.md section 2.7), owned by `dev-author`. */

const DAY = 86_400_000;
const BASE = Date.UTC(2026, 10, 20, 15);

const draft = { shareType: "DRAFT", authorization: "PRIVATE", locked: false } as const;

export const LIBRARY_FOLDERS: Folder[] = [
  { id: "folder-family", name: "Family", createdAt: BASE - 30 * DAY },
  { id: "folder-thanks", name: "Thank-you notes", createdAt: BASE - 20 * DAY },
];

export const LIBRARY_LETTERS: LetterSummary[] = [
  {
    id: "letter-draft",
    title: "Notes for Grandma",
    preview: "Dear Grandma, the garden finally bloomed this week and I thought of you.",
    fontFamily: "Caveat",
    stationeryKey: "spring-2022/blossum-tree-pink.png",
    folderId: "folder-family",
    createdTimestamp: BASE - 6 * DAY,
    lastModifiedTimestamp: BASE - DAY,
    share: draft,
  },
  {
    id: "letter-link",
    title: "Thank you, Sam",
    preview: "Thank you for the wonderful dinner and the even better company.",
    fontFamily: "Dancing Script",
    stationeryKey: "alphabet/T.png",
    folderId: "folder-thanks",
    createdTimestamp: BASE - 10 * DAY,
    lastModifiedTimestamp: BASE - 3 * DAY,
    share: {
      shareType: "URL",
      authorization: "PRIVATE",
      receiverEmail: "sam@example.com",
      sentTimestamp: BASE - 3 * DAY,
      locked: false,
    },
  },
  {
    id: "letter-code",
    title: "A secret for Riley",
    preview: "Open this when you need a reminder of how far you have come.",
    fontFamily: "Homemade Apple",
    createdTimestamp: BASE - 12 * DAY,
    lastModifiedTimestamp: BASE - 4 * DAY,
    share: {
      shareType: "SECRET_CODE",
      authorization: "PRIVATE",
      receiverEmail: "recipient@writenow.test",
      sentTimestamp: BASE - 4 * DAY,
      locked: true,
      letterCode: "K7MPQ2XA",
    },
  },
  {
    id: "letter-qr",
    title: "Welcome to the neighborhood",
    preview: "We are so glad you moved in next door.",
    fontFamily: "Caveat",
    stationeryKey: "alphabet/W.png",
    createdTimestamp: BASE - 15 * DAY,
    lastModifiedTimestamp: BASE - 7 * DAY,
    share: {
      shareType: "QR_CODE",
      authorization: "PUBLIC",
      sentTimestamp: BASE - 7 * DAY,
      locked: false,
    },
  },
  {
    id: "letter-scheduled",
    title: "Happy birthday, Jo",
    preview: "Another year of adventures begins today.",
    fontFamily: "Dancing Script",
    createdTimestamp: BASE - 2 * DAY,
    lastModifiedTimestamp: BASE - 2 * DAY,
    share: draft,
  },
];

export const LIBRARY_SCHEDULED: ScheduledShare[] = [
  {
    letterId: "letter-scheduled",
    title: "Happy birthday, Jo",
    mode: "LINK",
    visibility: "PRIVATE",
    receiverEmail: "jo@example.com",
    sendAt: "2026-12-24T09:00",
    timeZone: "America/Chicago",
  },
];

/** Letters `dev-author` sent `dev-recipient`. */
export const RECIPIENT_INBOX: InboxItem[] = [
  {
    id: "letter-code",
    title: "A secret for Riley",
    authorAccountId: "account-dev-author",
    authorName: "Avery",
    fontFamily: "Homemade Apple",
    sentTimestamp: BASE - 4 * DAY,
    locked: true,
  },
  {
    id: "letter-inbox-open",
    title: "Coffee next week?",
    authorAccountId: "account-dev-author",
    authorName: "Avery",
    preview: "I found a new place downtown that I think you would love.",
    fontFamily: "Caveat",
    stationeryKey: "alphabet/C.png",
    sentTimestamp: BASE - 9 * DAY,
    locked: false,
  },
];
