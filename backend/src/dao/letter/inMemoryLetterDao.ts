import { ConflictError, NotFoundError } from "../../models/errors";
import type { LetterItem } from "../../models/letter";
import { decodeCursor, encodeCursor } from "../shared/dynamo";
import type { LetterDao } from "./letterDao";

/** The attributes `AccountLettersIndex` projects (cdk/lib/legacyTables.ts `LETTER_LIST_FIELDS`). */
export const LIST_FIELDS = [
  "id",
  "accountId",
  "lastModifiedTimestamp",
  "title",
  "preview",
  "body",
  "type",
  "fontFamily",
  "stationaryId",
  "stationeryKey",
  "shareType",
  "receiverEmail",
  "sentTimestamp",
  "lockStatus",
  "folderId",
  "createdTimestamp",
  "contentVersion",
  "moderationStatus",
  "authorization",
  "letterCode",
  "openCount",
  "qrPath",
] as const;

const project = (letter: LetterItem): LetterItem =>
  Object.fromEntries(
    Object.entries(structuredClone(letter)).filter(([key]) =>
      (LIST_FIELDS as readonly string[]).includes(key),
    ),
  ) as LetterItem;

/** `LetterDao` in memory; listing projects like the index, so tests see what DynamoDB returns. */
export function createInMemoryLetterDao(): LetterDao & { reset(): void } {
  const letters = new Map<string, LetterItem>();
  return {
    get: (id) => Promise.resolve(letters.has(id) ? structuredClone(letters.get(id)) : undefined),
    listByAccount(accountId, { limit = 50, cursor } = {}) {
      const owned = [...letters.values()]
        .filter((letter) => letter.accountId === accountId)
        .sort(
          (a, b) => b.lastModifiedTimestamp - a.lastModifiedTimestamp || a.id.localeCompare(b.id),
        );
      const after = decodeCursor(cursor)?.["id"];
      const start = after === undefined ? 0 : owned.findIndex((letter) => letter.id === after) + 1;
      const page = owned.slice(start, start + limit);
      const last = page[page.length - 1];
      const next =
        start + limit < owned.length && last !== undefined
          ? encodeCursor({ id: last.id })
          : undefined;
      return Promise.resolve({
        items: page.map(project),
        ...(next === undefined ? {} : { cursor: next }),
      });
    },
    create(letter) {
      if (letters.has(letter.id))
        return Promise.reject(new ConflictError("The letter already exists."));
      letters.set(letter.id, structuredClone(letter));
      return Promise.resolve();
    },
    update(id, changes, expectedRevision, now) {
      const current = letters.get(id);
      if (current === undefined) return Promise.reject(new NotFoundError("Not found."));
      if (current.revision !== expectedRevision) {
        return Promise.reject(
          new ConflictError("The letter changed since it was loaded.", "REVISION_CONFLICT", {
            revision: current.revision,
          }),
        );
      }
      const next: LetterItem = {
        ...current,
        revision: expectedRevision + 1,
        lastModifiedTimestamp: now,
      };
      for (const [key, value] of Object.entries(changes)) {
        if (value === undefined) Reflect.deleteProperty(next, key);
        else Object.assign(next, { [key]: value });
      }
      letters.set(id, next);
      return Promise.resolve({ revision: next.revision, lastModifiedTimestamp: now });
    },
    delete(id) {
      letters.delete(id);
      return Promise.resolve();
    },
    reset() {
      letters.clear();
    },
  };
}
