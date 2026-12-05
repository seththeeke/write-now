import { z } from "zod";
import { AccountSchema, type Account } from "../models/account";
import { LetterItemSchema, type LetterItem } from "../models/letter";
import type { Storage } from "./storage";

/**
 * `POST /local/seed` fixture sets (docs/specs/03-backend.md section 6 rule 1).
 * `demo` holds the system account, an author, a recipient, a Premium writer and
 * an admin with letters in each share state; `legacy` holds items in every shape
 * the legacy tables contain, including the malformed ones.
 */
export const SeedSetSchema = z.enum(["empty", "demo", "legacy"]);
export type SeedSet = z.infer<typeof SeedSetSchema>;

/** The local system account that sends welcome letters (`WRITENOW_SYSTEM_ACCOUNT_ID`). */
export const LOCAL_SYSTEM_ACCOUNT_ID = "00000000-0000-4000-8000-000000000000";
const T0 = Date.UTC(2026, 10, 1);

const account = (id: string, email: string, extra: Record<string, unknown> = {}): Account =>
  AccountSchema.parse({
    id,
    username: email,
    email,
    membershipType: "FREE",
    createdTimestamp: T0,
    emailPreferences: "true",
    ...extra,
  });

const paragraph = (text: string) => ({ type: "paragraph", align: "LEFT", runs: [{ text }] });

const letter = (id: string, accountId: string, extra: Record<string, unknown>): LetterItem =>
  LetterItemSchema.parse({
    id,
    accountId,
    title: id,
    fontFamily: "Caveat",
    stationeryKey: "spring-2022/basic-blue.png",
    authorization: "PRIVATE",
    type: "DOCUMENT",
    createdTimestamp: T0,
    lastModifiedTimestamp: T0,
    content: { version: 1, blocks: [paragraph(`This is ${id}.`)] },
    contentVersion: 1,
    preview: `This is ${id}.`,
    revision: 1,
    ...extra,
  });

/** Demo users; their `sub` is the `x-dev-caller` id the local user picker sends. */
export const DEMO_USERS = {
  system: account(LOCAL_SYSTEM_ACCOUNT_ID, "hello@writenow.social"),
  author: account("demo-author", "author@writenow.test", {
    authenticationReferenceId: "dev-author",
    firstName: "Avery",
  }),
  recipient: account("demo-recipient", "recipient@writenow.test", {
    authenticationReferenceId: "dev-recipient",
    firstName: "Riley",
  }),
  premium: account("demo-premium", "premium@writenow.test", {
    authenticationReferenceId: "dev-premium",
    membershipType: "PREMIUM",
  }),
  admin: account("demo-admin", "admin@writenow.test", { authenticationReferenceId: "dev-admin" }),
} as const;

function demo(): { accounts: Account[]; letters: LetterItem[] } {
  const { author, recipient } = DEMO_USERS;
  const sent = { sentTimestamp: T0 + 60_000, receiverEmail: recipient.email };
  return {
    accounts: Object.values(DEMO_USERS),
    letters: [
      letter("demo-draft", author.id, { title: "A draft" }),
      letter("demo-link", author.id, { title: "Shared by link", shareType: "URL", ...sent }),
      letter("demo-public", author.id, {
        title: "For anyone",
        shareType: "URL",
        authorization: "PUBLIC",
        sentTimestamp: T0 + 60_000,
      }),
      letter("demo-sealed", author.id, {
        title: "Sealed",
        shareType: "SECRET_CODE",
        letterCode: "ABCD2345",
        lockStatus: "LOCKED",
        ...sent,
      }),
      letter("demo-qr", author.id, {
        title: "By QR code",
        shareType: "QR_CODE",
        qrPath: "public/qr/demo-qr.png",
        ...sent,
      }),
      letter("demo-welcome", LOCAL_SYSTEM_ACCOUNT_ID, {
        title: "Welcome to WriteNow",
        shareType: "URL",
        ...sent,
      }),
    ],
  };
}

/** Raw legacy items, parsed exactly as reads from the legacy tables are. */
function legacy(): { accounts: Account[]; letters: LetterItem[] } {
  const raw = {
    authorizationReferenceId: "legacy-sub-1",
    body: "Dear friend,\n\nThis was written in 2022.\n\nYours",
    fontFamily: "Snell Roundhand, cursive",
    stationaryId: "https://stationary-bucket.s3.amazonaws.com/stationary/alphabet/A.png",
    type: "DOCUMENT",
    createdTimestamp: 1650000000000,
    lastModifiedTimestamp: 1650000100000,
  };
  return {
    accounts: [
      AccountSchema.parse({
        id: "legacy-1",
        username: "legacy",
        email: "Legacy@WriteNow.test",
        membershipType: "FREE",
        createdTimestamp: "1650000000000",
        authenticationReferenceId: "legacy-sub-1",
      }),
      AccountSchema.parse({
        id: "legacy-2",
        username: "legacy2",
        email: "legacy2@writenow.test",
        membershipType: "FREE",
        createdTimestamp: 1650000000000,
        authenticationReferenceId: "legacy-sub-2",
        emailPreferences: "false",
      }),
      DEMO_USERS.system,
    ],
    letters: [
      LetterItemSchema.parse({
        id: "legacy-draft",
        accountId: "legacy-1",
        title: "Old draft",
        authorization: "PRIVATE",
        ...raw,
      }),
      LetterItemSchema.parse({
        id: "legacy-sealed",
        accountId: "legacy-1",
        title: "Old sealed",
        authorization: "PRIVATE",
        shareType: "SECRET_KEY",
        letterCode: "a1b2c",
        lockStatus: "LOCKED",
        receiverEmail: "LEGACY2@writenow.test",
        sentTimestamp: 1650000200000,
        notifyReceiver: "true",
        ...raw,
      }),
      LetterItemSchema.parse({
        id: "legacy-public",
        accountId: "legacy-1",
        title: "Old public",
        authorization: "PUBLIC",
        shareType: "URL",
        sentTimestamp: 1650000200000,
        notifyReceiver: "function () { [native code] }",
        imageUrl: "https://write-now-import-letter-bucket.s3.amazonaws.com/x.jpg",
        ...raw,
      }),
      LetterItemSchema.parse({
        id: "legacy-noshare",
        accountId: "legacy-2",
        title: "No share type",
        authorization: "PRIVATE",
        receiverEmail: "legacy@writenow.test",
        sentTimestamp: 1650000300000,
        ...raw,
      }),
    ],
  };
}

/** Replaces the in-memory state with a seed set. Never writes to AWS. */
export async function seed(
  storage: Storage,
  set: SeedSet,
): Promise<{ accounts: number; letters: number }> {
  if (!storage.inMemory) throw new Error("Seeds load into in-memory storage only.");
  storage.reset();
  const data = set === "empty" ? { accounts: [], letters: [] } : set === "demo" ? demo() : legacy();
  for (const item of data.accounts) await storage.accounts.createWithClaim(item);
  for (const item of data.letters) await storage.letters.create(item);
  return { accounts: data.accounts.length, letters: data.letters.length };
}
