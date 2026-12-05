import { NO_STATS, type StatsRecorder } from "../stats/statsService";
import { randomUUID } from "node:crypto";
import type { AccountDao } from "../../dao/account/accountDao";
import type { LetterDao } from "../../dao/letter/letterDao";
import type { Logger } from "../../logger";
import type { Account, AccountChanges } from "../../models/account";
import type { Caller } from "../../models/caller";
import type { EmailPreferences, MeResponse } from "../../models/api/me";
import type { UpdateMeRequest } from "../../models/api/updateMeRequest";
import { ConflictError, UnauthorizedError } from "../../models/errors";
import { welcomeLetter } from "./welcomeLetter";

/** The Terms of Use version clients must have accepted; runtime configuration takes it over in leg ADM-3. */
export const CURRENT_TERMS_VERSION = "2026-12-01";
const CACHE_MILLISECONDS = 5 * 60 * 1000;
const PREFERENCE_KEYS = ["emailOnShareConfirmation", "emailOnReceived", "emailOnOpened"] as const;

export interface AccountServiceDeps {
  accounts: AccountDao;
  letters: LetterDao;
  now: () => number;
  newId?: () => string;
  /** The account welcome letters come from; none are written without one. */
  systemAccountId: string | undefined;
  log: Logger;
  /** Counts new accounts (section 2.10 rule 4). */
  stats?: StatsRecorder;
}

export interface AccountService {
  /** The caller's account, found by sub, linked by verified email, or created (section 2.1 rule 2). */
  resolve(caller: Caller): Promise<Account>;
  me(account: Account, caller: Caller): MeResponse;
  updateMe(account: Account, caller: Caller, request: UpdateMeRequest): Promise<MeResponse>;
}

/** Email preferences: the new map where present, else the legacy string for all three. */
export function emailPreferences(account: Account): EmailPreferences {
  const legacy = account.emailPreferences !== "false";
  const stored = account.preferences ?? {};
  return Object.fromEntries(
    PREFERENCE_KEYS.map((key) => [key, stored[key] ?? legacy]),
  ) as EmailPreferences;
}

export function createAccountService(deps: AccountServiceDeps): AccountService {
  const cache = new Map<string, { account: Account; at: number }>();
  const newId = deps.newId ?? randomUUID;

  const remember = (sub: string, account: Account): Account => {
    cache.set(sub, { account, at: deps.now() });
    return account;
  };

  const link = async (caller: Caller, account: Account): Promise<Account> => {
    const linked = await deps.accounts.update(
      account.id,
      { authenticationReferenceId: caller.sub, linkedAt: deps.now() },
      account.authenticationReferenceId ?? null,
    );
    await deps.accounts.ensureClaim(linked);
    deps.log.info("account linked by email", { accountId: linked.id });
    return linked;
  };

  const create = async (caller: Caller, email: string): Promise<Account> => {
    const account: Account = {
      id: newId(),
      username: email,
      email,
      membershipType: "FREE",
      emailPreferences: "true",
      authenticationReferenceId: caller.sub,
      createdTimestamp: deps.now(),
    };
    try {
      await deps.accounts.createWithClaim(account);
      await (deps.stats ?? NO_STATS).record("accountsCreated");
    } catch (error: unknown) {
      if (!(error instanceof ConflictError)) throw error;
      const winner = await deps.accounts.findByEmail(email);
      if (winner === undefined) throw error;
      return winner.authenticationReferenceId === caller.sub ? winner : link(caller, winner);
    }
    deps.log.info("account created", { accountId: account.id });
    if (deps.systemAccountId !== undefined) {
      await deps.letters.create(welcomeLetter(newId(), deps.systemAccountId, email, deps.now()));
    }
    return account;
  };

  const toMe = (account: Account, caller: Caller): MeResponse => ({
    id: account.id,
    email: account.email ?? caller.email ?? "",
    ...(account.firstName === undefined ? {} : { firstName: account.firstName }),
    ...(account.lastName === undefined ? {} : { lastName: account.lastName }),
    tier: account.membershipType === "PREMIUM" ? "PREMIUM" : "FREE",
    isAdmin: caller.tier === "ADMIN",
    preferences: emailPreferences(account),
    ...(account.termsAcceptedVersion === undefined
      ? {}
      : { termsAcceptedVersion: account.termsAcceptedVersion }),
    currentTermsVersion: CURRENT_TERMS_VERSION,
    createdTimestamp: account.createdTimestamp,
  });

  return {
    async resolve(caller) {
      const cached = cache.get(caller.sub);
      if (cached !== undefined && deps.now() - cached.at < CACHE_MILLISECONDS)
        return cached.account;
      const bySub = await deps.accounts.findByAuthReference(caller.sub);
      if (bySub !== undefined) return remember(caller.sub, bySub);
      const email = caller.email;
      if (email === undefined || !caller.emailVerified) {
        throw new UnauthorizedError("Verify your email address to continue.");
      }
      const byEmail = await deps.accounts.findByEmail(email);
      return remember(
        caller.sub,
        byEmail === undefined ? await create(caller, email) : await link(caller, byEmail),
      );
    },
    me: toMe,
    async updateMe(account, caller, request) {
      const { firstName, lastName, termsAcceptedVersion, ...rest } = request;
      const flags = Object.fromEntries(
        Object.entries(rest).filter(([, value]) => typeof value === "boolean"),
      ) as Partial<EmailPreferences>;
      const changes: AccountChanges = {
        ...(firstName === undefined ? {} : { firstName }),
        ...(lastName === undefined ? {} : { lastName }),
        ...(termsAcceptedVersion === undefined ? {} : { termsAcceptedVersion }),
      };
      if (Object.keys(flags).length > 0) {
        const preferences = { ...emailPreferences(account), ...flags };
        changes.preferences = { ...account.preferences, ...preferences };
        changes.emailPreferences = String(preferences.emailOnReceived);
      }
      const updated =
        Object.keys(changes).length === 0
          ? account
          : await deps.accounts.update(account.id, changes);
      remember(caller.sub, updated);
      return toMe(updated, caller);
    },
  };
}
