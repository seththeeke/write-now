import type { AccountDao } from "../../dao/account/accountDao";
import type { Account } from "../../models/account";

/** How a letter names its author: first and last name, else the username, else a plain phrase. */
export function authorNameOf(account: Account | undefined): string {
  const full = [account?.firstName, account?.lastName]
    .filter((part) => part !== undefined && part.length > 0)
    .join(" ");
  if (full.length > 0) return full;
  if (account !== undefined && account.username.length > 0) return account.username;
  return "A WriteNow writer";
}

/** Looks up each author once for a page of letters, and names them by account id. */
export async function authorNames(
  accounts: AccountDao,
  ids: readonly string[],
): Promise<(id: string) => string> {
  const unique = [...new Set(ids)];
  const found = new Map(
    await Promise.all(
      unique.map(async (id) => [id, authorNameOf(await accounts.get(id))] as const),
    ),
  );
  return (id) => found.get(id) ?? authorNameOf(undefined);
}
