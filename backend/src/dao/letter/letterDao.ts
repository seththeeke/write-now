import type { InboxLetter, LetterChanges, LetterItem } from "../../models/letter";

export interface Page<T> {
  items: T[];
  /** Opaque; absent on the last page. */
  cursor?: string;
}

/** A condition on one attribute: it equals the value, or with `orAbsent`, it is also allowed to be missing. */
export interface Expectation {
  attribute: string;
  equals: unknown;
  orAbsent?: boolean;
}

export interface Revision {
  revision: number;
  lastModifiedTimestamp: number;
}

/** Letters in `DocumentTable` (docs/specs/03-backend.md sections 2.2 and 3.1). */
export interface LetterDao {
  get(id: string): Promise<LetterItem | undefined>;
  /**
   * An account's letters from `AccountLettersIndex`, newest edit first. Items carry
   * only the projected list fields, never `content`.
   */
  listByAccount(
    accountId: string,
    options?: { limit?: number; cursor?: string },
  ): Promise<Page<LetterItem>>;
  /** Creates a letter; throws `ConflictError` when the id exists. */
  create(letter: LetterItem): Promise<void>;
  /**
   * Applies changes when the stored revision is `expectedRevision` (a legacy item
   * without one is revision 0), increments it and stamps `now`. Throws
   * `ConflictError` `REVISION_CONFLICT` with the current revision, or
   * `NotFoundError`.
   */
  update(
    id: string,
    changes: LetterChanges,
    expectedRevision: number,
    now: number,
  ): Promise<Revision>;
  delete(id: string): Promise<void>;
  /**
   * Letters sent to an email from `ReceiverEmailIndex`, newest first. Items carry
   * only the projected inbox fields.
   */
  listByReceiver(
    email: string,
    options?: { limit?: number; cursor?: string },
  ): Promise<Page<InboxLetter>>;
  /**
   * Sets share and reading state without a new revision: sharing, unlocking and
   * counting opens change nothing the editor saves. Returns false when the letter
   * is missing or the expectation does not hold.
   */
  patch(id: string, changes: LetterChanges, expect?: Expectation): Promise<boolean>;
}
