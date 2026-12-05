/** Who is calling, from the verified token (docs/specs/03-backend.md section 2.1 rule 1). */
export interface Caller {
  /** The Cognito `sub`. */
  sub: string;
  /** Lowercase; absent when the token carries none. */
  email?: string;
  emailVerified: boolean;
  groups: string[];
  tier: "USER" | "ADMIN";
}
