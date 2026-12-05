import type { MeResponse } from "../../models/account";
import type { AccountService, AuthService } from "../types";

/** `/v1/me` in memory: one account per signed-in dev user, kept on the instance. */
export function createMemoryAccountService(
  auth: Pick<AuthService, "currentUser" | "devUsers">,
): AccountService {
  const accounts = new Map<string, MeResponse>();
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
