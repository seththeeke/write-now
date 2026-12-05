import type { BlockListResponse, MeResponse } from "../../models/account";
import type { AccountService, AuthService } from "../types";

/**
 * `/v1/me` and blocks in memory: one account per signed-in dev user, kept on the
 * instance. Each account starts with one blocked sender, so the blocked list has
 * something to unblock without letters from other people.
 */
export function createMemoryAccountService(
  auth: Pick<AuthService, "currentUser" | "devUsers">,
): AccountService {
  const accounts = new Map<string, MeResponse>();
  const blocked = new Map<string, BlockListResponse["blocks"]>();
  const blocksOf = async (): Promise<BlockListResponse["blocks"]> => {
    const me = await current();
    const list = blocked.get(me.id) ?? [
      {
        accountId: "account-blocked",
        name: "unwanted@example.test",
        createdAt: Date.UTC(2026, 10, 2),
      },
    ];
    blocked.set(me.id, list);
    return list;
  };
  const current = async (): Promise<MeResponse> => {
    const user = await auth.currentUser();
    if (user === null) throw new Error("Sign in to continue.");
    const existing = accounts.get(user.id);
    if (existing !== undefined) return existing;
    const created: MeResponse = {
      id: `account-${user.id}`,
      email: user.email,
      tier: user.id === "dev-premium" ? "PREMIUM" : "FREE",
      isAdmin: auth.devUsers().some((dev) => dev.id === user.id && dev.tier === "ADMIN"),
      preferences: { emailOnShareConfirmation: true, emailOnReceived: true, emailOnOpened: true },
      termsAcceptedVersion: "2026-12-01",
      currentTermsVersion: "2026-12-01",
      createdTimestamp: Date.UTC(2026, 10, 1),
    };
    accounts.set(user.id, created);
    return created;
  };
  return {
    me: current,
    blocks: async () => ({ blocks: [...(await blocksOf())] }),
    async unblock(accountId) {
      const me = await current();
      blocked.set(
        me.id,
        (await blocksOf()).filter((block) => block.accountId !== accountId),
      );
    },
    async deleteAccount() {
      const user = await auth.currentUser();
      if (user === null) return;
      blocked.delete(`account-${user.id}`);
      accounts.delete(user.id);
    },
    async update(changes) {
      const me = await current();
      const { firstName, lastName, termsAcceptedVersion, ...flags } = changes;
      const next: MeResponse = {
        ...me,
        ...(firstName === undefined ? {} : { firstName }),
        ...(lastName === undefined ? {} : { lastName }),
        ...(termsAcceptedVersion === undefined ? {} : { termsAcceptedVersion }),
        preferences: {
          emailOnShareConfirmation:
            flags.emailOnShareConfirmation ?? me.preferences.emailOnShareConfirmation,
          emailOnReceived: flags.emailOnReceived ?? me.preferences.emailOnReceived,
          emailOnOpened: flags.emailOnOpened ?? me.preferences.emailOnOpened,
        },
      };
      const user = await auth.currentUser();
      if (user !== null) accounts.set(user.id, next);
      return next;
    },
  };
}
