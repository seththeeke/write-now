import { DEV_USERS } from "../../../test-data/devUsers";
import type { DevUser } from "../../models/auth";
import type { AuthService } from "../types";

const STORAGE_KEY = "writenow.devUser";

type KeyValueStore = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** A store that forgets on reload, for memory mode and tests. */
export function memoryStore(): KeyValueStore {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value);
    },
    removeItem: (key) => {
      values.delete(key);
    },
  };
}

/**
 * Sign-in for development builds (docs/specs/04-web-app.md section 6): the user
 * picks a demo user, or signs up or in with any email and password, and requests
 * carry `x-dev-caller`, which only the local server accepts. Production builds
 * never include this module (vite.config.ts `liveBundleGuard`).
 */
export function createDevAuthService(
  storage: Pick<Storage, "getItem" | "setItem" | "removeItem"> = localStorage,
): AuthService {
  const read = (): DevUser | null => {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw === null) return null;
    try {
      return JSON.parse(raw) as DevUser;
    } catch {
      return null;
    }
  };
  const remember = (user: DevUser): Promise<void> => {
    storage.setItem(STORAGE_KEY, JSON.stringify(user));
    return Promise.resolve();
  };
  const byEmail = (email: string): DevUser => {
    const lower = email.trim().toLowerCase();
    return (
      DEV_USERS.find((user) => user.email === lower) ?? {
        id: `dev-${lower}`,
        email: lower,
        label: lower,
        tier: "USER",
      }
    );
  };
  return {
    currentUser: () => {
      const user = read();
      return Promise.resolve(user === null ? null : { id: user.id, email: user.email });
    },
    signIn: async (email) => {
      await remember(byEmail(email));
      return { status: "SIGNED_IN" };
    },
    signUp: (input) => remember(byEmail(input.email)),
    confirmSignUp: () => Promise.resolve(),
    resendCode: () => Promise.resolve(),
    requestPasswordReset: () => Promise.resolve(),
    confirmPasswordReset: () => Promise.resolve(),
    signOut: () => {
      storage.removeItem(STORAGE_KEY);
      return Promise.resolve();
    },
    devUsers: () => DEV_USERS,
    signInAs: remember,
    authHeaders: () => {
      const user = read();
      return Promise.resolve(
        user === null ? {} : { "x-dev-caller": `${user.tier}:${user.id}:${user.email}` },
      );
    },
  };
}
