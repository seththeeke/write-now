import type { Account, AccountChanges } from "../../models/account";

/** The Library email claim item that makes an email belong to at most one account. */
export const emailClaimKey = (email: string): { PK: string; SK: string } => ({
  PK: `EMAIL#${email.toLowerCase()}`,
  SK: "CLAIM",
});

/** Accounts in `AccountTable` (docs/specs/03-backend.md sections 2.1 and 3.1). */
export interface AccountDao {
  get(id: string): Promise<Account | undefined>;
  findByAuthReference(sub: string): Promise<Account | undefined>;
  findByEmail(email: string): Promise<Account | undefined>;
  /**
   * Creates the account and its email claim in one transaction; throws
   * `ConflictError` `EMAIL_TAKEN` when the email is already claimed.
   */
  createWithClaim(account: Account): Promise<void>;
  /** Writes a claim for an existing account, keeping any claim already present. */
  ensureClaim(account: Pick<Account, "id" | "email">): Promise<void>;
  /**
   * Applies changes to an existing account. With `expectAuthReference`, the
   * update succeeds only while the account's reference still holds that value
   * (or is absent when it is undefined); otherwise it throws `ConflictError`.
   */
  /** Deletes the account and its email claim, as account deletion does last. */
  delete(account: Pick<Account, "id" | "email">): Promise<void>;
  update(
    id: string,
    changes: AccountChanges,
    expectAuthReference?: string | null,
  ): Promise<Account>;
}
