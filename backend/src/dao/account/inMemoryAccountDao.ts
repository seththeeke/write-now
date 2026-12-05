import { ConflictError, NotFoundError } from "../../models/errors";
import type { Account } from "../../models/account";
import type { AccountDao } from "./accountDao";

/** `AccountDao` in memory, for the local server and tests; state lives on the instance. */
export function createInMemoryAccountDao(): AccountDao & { reset(): void } {
  const accounts = new Map<string, Account>();
  const claims = new Map<string, string>();
  const find = (match: (account: Account) => boolean): Account | undefined => {
    const found = [...accounts.values()].find(match);
    return found === undefined ? undefined : structuredClone(found);
  };
  return {
    get: (id) => Promise.resolve(find((account) => account.id === id)),
    findByAuthReference: (sub) =>
      Promise.resolve(find((account) => account.authenticationReferenceId === sub)),
    findByEmail: (email) =>
      Promise.resolve(find((account) => account.email === email.toLowerCase())),
    createWithClaim(account) {
      const email = (account.email ?? "").toLowerCase();
      if (accounts.has(account.id) || claims.has(email)) {
        return Promise.reject(
          new ConflictError("The email already has an account.", "EMAIL_TAKEN"),
        );
      }
      accounts.set(account.id, structuredClone(account));
      claims.set(email, account.id);
      return Promise.resolve();
    },
    delete(account) {
      accounts.delete(account.id);
      const email = (account.email ?? "").toLowerCase();
      if (claims.get(email) === account.id) claims.delete(email);
      return Promise.resolve();
    },
    ensureClaim(account) {
      const email = (account.email ?? "").toLowerCase();
      if (!claims.has(email)) claims.set(email, account.id);
      return Promise.resolve();
    },
    update(id, changes, expectAuthReference) {
      const current = accounts.get(id);
      if (current === undefined) return Promise.reject(new NotFoundError("No such account."));
      if (
        expectAuthReference !== undefined &&
        (current.authenticationReferenceId ?? null) !== expectAuthReference
      ) {
        return Promise.reject(
          new ConflictError("The account changed during the update.", "ACCOUNT_CHANGED"),
        );
      }
      const next: Account = { ...current };
      for (const [key, value] of Object.entries(changes)) {
        if (value === undefined) Reflect.deleteProperty(next, key);
        else Object.assign(next, { [key]: value });
      }
      accounts.set(id, next);
      return Promise.resolve(structuredClone(next));
    },
    reset() {
      accounts.clear();
      claims.clear();
    },
  };
}
