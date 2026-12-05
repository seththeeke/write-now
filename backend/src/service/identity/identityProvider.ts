/**
 * The identity provider capability (docs/specs/03-backend.md section 6): Cognito
 * admin APIs in the stages, an in-memory directory locally and in tests. Leg
 * BE-14 adds the Cognito implementation with account deletion and migration.
 */
export interface IdentityProvider {
  /** Stops a user from signing in, as suspending their account does. */
  disableUser(email: string): Promise<void>;
  status(): Promise<{ available: boolean; detail: string }>;
}

/** The in-memory directory: it records which users are disabled. */
export function createInMemoryIdentityProvider(): IdentityProvider & { disabled: Set<string> } {
  const disabled = new Set<string>();
  return {
    disabled,
    disableUser: (email) => {
      disabled.add(email.toLowerCase());
      return Promise.resolve();
    },
    status: () => Promise.resolve({ available: true, detail: "An in-memory user directory." }),
  };
}
