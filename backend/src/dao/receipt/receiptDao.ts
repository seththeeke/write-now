/** Read receipts (`LETTER#<letterId>` / `READ#<accountId>`, docs/specs/03-backend.md section 2.7). */
export interface ReceiptDao {
  /** Records the first read by an account; false when it read the letter before. */
  record(letterId: string, accountId: string, readAt: number): Promise<boolean>;
  /** The earliest read of a letter, if anyone has read it. */
  firstRead(letterId: string): Promise<number | undefined>;
  /** Removes a letter's receipts, as deleting the letter does. */
  deleteAll(letterId: string): Promise<void>;
}
