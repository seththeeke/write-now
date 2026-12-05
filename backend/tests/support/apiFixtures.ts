import type { z } from "zod";
import { BlockListResponseSchema } from "../../src/models/api/blockList";
import { ErrorResponseSchema } from "../../src/models/api/error";
import { FolderSchema } from "../../src/models/api/folder";
import { FolderListResponseSchema } from "../../src/models/api/folderList";
import { FontCatalogResponseSchema } from "../../src/models/api/fontCatalog";
import { HealthResponseSchema } from "../../src/models/api/health";
import { ImportResultSchema } from "../../src/models/api/importResult";
import { InboxResponseSchema } from "../../src/models/api/inbox";
import { LetterResponseSchema } from "../../src/models/api/letter";
import type { LetterContent } from "../../src/models/api/letterContent";
import { LetterListResponseSchema } from "../../src/models/api/letterList";
import { LetterRevisionResponseSchema } from "../../src/models/api/letterRevision";
import { MeResponseSchema } from "../../src/models/api/me";
import { PublicLetterSchema } from "../../src/models/api/publicLetter";
import { PublicStatsResponseSchema } from "../../src/models/api/publicStats";
import { ScheduledShareSchema } from "../../src/models/api/scheduledShare";
import { ScheduledShareListResponseSchema } from "../../src/models/api/scheduledShareList";
import { ShareResultSchema } from "../../src/models/api/shareResult";
import { StationeryCatalogResponseSchema } from "../../src/models/api/stationeryCatalog";
import { UploadTicketSchema } from "../../src/models/api/uploadTicket";

/** A fixture: the schema a response follows and a hand-written body with its edge cases. */
export interface ApiFixture {
  /** The model file in `src/models/api/` whose schema the body follows. */
  model: string;
  schema: z.ZodType;
  body: unknown;
}

const T = 1_764_900_000_000;

/* Every block type, every run mark, and an image. */
const content: LetterContent = {
  version: 1,
  blocks: [
    { type: "heading", level: 1, align: "CENTER", runs: [{ text: "Dear Ada", size: "TITLE" }] },
    {
      type: "paragraph",
      align: "LEFT",
      runs: [
        { text: "Plain, " },
        { text: "bold", bold: true },
        {
          text: " and every mark",
          italic: true,
          underline: true,
          strike: true,
          color: "INK_BLUE",
          font: "Caveat",
        },
      ],
    },
    { type: "paragraph", align: "RIGHT", runs: [] },
    { type: "list", style: "NUMBER", items: [[{ text: "One" }], [{ text: "Two", size: "SMALL" }]] },
    { type: "image", attachmentId: "att-1", alt: "", size: "MEDIUM" },
    { type: "closing", runs: [{ text: "Yours, Bea" }] },
  ],
};

const draftShare = { shareType: "DRAFT", authorization: "PRIVATE", locked: false };
const sentShare = {
  shareType: "SECRET_KEY",
  authorization: "PRIVATE",
  receiverEmail: "ada@example.test",
  sentTimestamp: T,
  locked: true,
  letterCode: "K7Q2-M9X4",
};
const letter = {
  id: "l-1",
  accountId: "a-1",
  isAuthor: true,
  title: "A letter",
  content,
  fontFamily: "Caveat",
  stationeryKey: "classics/linen.png",
  folderId: "f-1",
  revision: 3,
  createdTimestamp: T,
  lastModifiedTimestamp: T + 1,
  share: sentShare,
  imageUrls: { "att-1": "https://example.test/media/att-1?signature=x" },
  readAt: T + 2,
  openCount: 4,
};
const scheduled = {
  letterId: "l-2",
  title: "Later",
  mode: "LINK",
  visibility: "PRIVATE",
  receiverEmail: "ada@example.test",
  sendAt: "2026-12-24T09:00",
  timeZone: "America/Chicago",
};

/** One fixture per response body the API returns, by file name (docs/specs/03-backend.md leg BE-15). */
export const API_FIXTURES: Readonly<Record<string, ApiFixture>> = {
  health: { model: "health", schema: HealthResponseSchema, body: { status: "OK", stage: "TEST" } },
  error: {
    model: "error",
    schema: ErrorResponseSchema,
    body: {
      error: {
        code: "VALIDATION_ERROR",
        message: "Choose a time zone.",
        details: { fields: ["timeZone"] },
      },
    },
  },
  me: {
    model: "me",
    schema: MeResponseSchema,
    body: {
      id: "a-1",
      email: "ada@example.test",
      firstName: "Ada",
      tier: "FREE",
      isAdmin: false,
      preferences: { emailOnShareConfirmation: true, emailOnReceived: true, emailOnOpened: false },
      currentTermsVersion: "2026-12-01",
      createdTimestamp: T,
    },
  },
  "letter-author": { model: "letter", schema: LetterResponseSchema, body: letter },
  "letter-recipient": {
    model: "letter",
    schema: LetterResponseSchema,
    body: {
      ...letter,
      isAuthor: false,
      folderId: undefined,
      stationeryKey: undefined,
      readAt: undefined,
      openCount: undefined,
      share: { ...sentShare, letterCode: undefined, locked: false },
    },
  },
  "letter-list": {
    model: "letterList",
    schema: LetterListResponseSchema,
    body: {
      letters: [
        {
          id: "l-1",
          title: "A letter",
          preview: "Plain, bold",
          fontFamily: "Caveat",
          createdTimestamp: T,
          lastModifiedTimestamp: T,
          share: draftShare,
        },
        {
          id: "l-0",
          title: "",
          preview: "",
          fontFamily: "Caveat",
          stationeryKey: "x.png",
          folderId: "f-1",
          createdTimestamp: T,
          lastModifiedTimestamp: T,
          share: { ...sentShare, shareType: "IMPORT" },
        },
      ],
      cursor: "eyJQSyI6ImEifQ",
    },
  },
  "import-result": {
    model: "importResult",
    schema: ImportResultSchema,
    body: {
      letter: { ...letter, share: draftShare, readAt: undefined, openCount: undefined },
      confidence: 87.5,
    },
  },
  "letter-revision": {
    model: "letterRevision",
    schema: LetterRevisionResponseSchema,
    body: { revision: 4, lastModifiedTimestamp: T + 5 },
  },
  inbox: {
    model: "inbox",
    schema: InboxResponseSchema,
    body: {
      letters: [
        {
          id: "l-3",
          title: "Sealed",
          authorAccountId: "a-2",
          authorName: "Bea",
          fontFamily: "Caveat",
          sentTimestamp: T,
          locked: true,
        },
        {
          id: "l-4",
          title: "Open",
          authorAccountId: "a-2",
          authorName: "bea@example.test",
          preview: "Hi",
          fontFamily: "Caveat",
          stationeryKey: "x.png",
          sentTimestamp: T,
          locked: false,
        },
      ],
    },
  },
  "share-result": {
    model: "shareResult",
    schema: ShareResultSchema,
    body: {
      url: "https://writenow.example/letters/l-1",
      eventId: "e-1",
      share: sentShare,
      letterCode: "K7Q2-M9X4",
      qrUrl: "https://writenow.example/media/qr/l-1.png",
      previousRecipient: "cy@example.test",
    },
  },
  "public-letter": {
    model: "publicLetter",
    schema: PublicLetterSchema,
    body: {
      id: "l-1",
      title: "A letter",
      authorName: "Bea",
      content,
      fontFamily: "Caveat",
      imageUrls: {},
    },
  },
  "public-stats": {
    model: "publicStats",
    schema: PublicStatsResponseSchema,
    body: { lettersWritten: 12_345, lettersShared: 0 },
  },
  "upload-ticket": {
    model: "uploadTicket",
    schema: UploadTicketSchema,
    body: {
      uploadId: "u-1",
      url: "https://bucket.example/",
      fields: { key: "uploads/a-1/u-1", "Content-Type": "image/png" },
      expiresAt: T,
    },
  },
  folder: {
    model: "folder",
    schema: FolderSchema,
    body: { id: "f-1", name: "Family", createdAt: T },
  },
  "folder-list": { model: "folderList", schema: FolderListResponseSchema, body: { folders: [] } },
  "block-list": {
    model: "blockList",
    schema: BlockListResponseSchema,
    body: { blocks: [{ accountId: "a-9", name: "spam@example.test", createdAt: T }] },
  },
  "scheduled-share": { model: "scheduledShare", schema: ScheduledShareSchema, body: scheduled },
  "scheduled-share-list": {
    model: "scheduledShareList",
    schema: ScheduledShareListResponseSchema,
    body: {
      shares: [
        scheduled,
        {
          ...scheduled,
          letterId: "l-5",
          mode: "QR_CODE",
          visibility: "PUBLIC",
          receiverEmail: undefined,
          timeZone: "UTC",
        },
      ],
    },
  },
  "font-catalog": {
    model: "fontCatalog",
    schema: FontCatalogResponseSchema,
    body: {
      fonts: [
        { family: "Caveat", slug: "caveat", category: "HANDWRITING", file: "/fonts/caveat.woff2" },
      ],
    },
  },
  "stationery-catalog": {
    model: "stationeryCatalog",
    schema: StationeryCatalogResponseSchema,
    body: {
      categories: [
        {
          category: "classics",
          items: [
            {
              id: "s-1",
              key: "classics/linen.png",
              name: "Linen",
              category: "classics",
              tier: "FREE",
              orientation: "PORTRAIT",
              sortOrder: 0,
              imagePath: "/stationery/classics/linen.png",
            },
            {
              id: "s-2",
              key: "classics/wide.png",
              name: "Wide",
              category: "classics",
              tier: "PREMIUM",
              orientation: "LANDSCAPE",
              sortOrder: 1,
              imagePath: "/stationery/classics/wide.png",
            },
          ],
        },
      ],
    },
  },
};

/** The JSON a fixture file holds: keys without a value are left out, as the API sends them. */
export const fixtureJson = (fixture: ApiFixture): string =>
  `${JSON.stringify(fixture.body, null, 2)}\n`;
