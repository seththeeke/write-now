/** A user of the legacy pool, as the migration reads it. */
export interface LegacyUser {
  email: string;
  emailVerified: boolean;
}

/**
 * The identity provider capability (docs/specs/03-backend.md section 6): Cognito
 * admin APIs in the stages, an in-memory directory locally and in tests. Users
 * are named by email, the stage pool's sign-in name.
 */
export interface IdentityProvider {
  /** Stops a user from signing in, as suspending their account does. */
  disableUser(email: string): Promise<void>;
  /** Deletes a user; a user already gone is not an error. */
  deleteUser(email: string): Promise<void>;
  /** Whether the stage pool has a user with this email. */
  hasUser(email: string): Promise<boolean>;
  /**
   * Creates a verified user with no invitation and a random permanent password,
   * then requires a reset code at the next sign-in; returns the user's `sub`.
   */
  createMigratedUser(email: string): Promise<string>;
  /** Every user of the legacy pool. */
  legacyUsers(legacyPoolId: string): Promise<LegacyUser[]>;
  status(): Promise<{ available: boolean; detail: string }>;
}

/** The in-memory directory: users by email with their `sub`, the disabled ones, and a seeded legacy pool. */
export function createInMemoryIdentityProvider(): IdentityProvider & {
  users: Map<string, string>;
  disabled: Set<string>;
  legacy: LegacyUser[];
} {
  const users = new Map<string, string>();
  const disabled = new Set<string>();
  const legacy: LegacyUser[] = [];
  return {
    users,
    disabled,
    legacy,
    disableUser: (email) => {
      disabled.add(email.toLowerCase());
      return Promise.resolve();
    },
    deleteUser: (email) => {
      users.delete(email.toLowerCase());
      return Promise.resolve();
    },
    hasUser: (email) => Promise.resolve(users.has(email.toLowerCase())),
    createMigratedUser: (email) => {
      const sub = `migrated-${String(users.size + 1)}-${email.toLowerCase()}`;
      users.set(email.toLowerCase(), sub);
      return Promise.resolve(sub);
    },
    legacyUsers: () => Promise.resolve(legacy.map((user) => ({ ...user }))),
    status: () => Promise.resolve({ available: true, detail: "An in-memory user directory." }),
  };
}
