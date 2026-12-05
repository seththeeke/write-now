import type { LetterChanges, LetterItem } from "../../models/letter";

export interface Page<T> {
  items: T[];
  /** Opaque; absent on the last page. */
  cursor?: string;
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
}
