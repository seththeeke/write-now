/** The signed-in user as the auth provider knows them. */
export interface AuthUser {
  /** The Cognito `sub`, or the dev user's id locally. */
  id: string;
  email: string;
}

/** What a sign-in attempt needs next. */
export type SignInResult =
  | { status: "SIGNED_IN" }
  /** The email is not verified yet; a code was sent. */
  | { status: "CONFIRM_SIGN_UP" }
  /** A migrated legacy user must set a new password with an emailed code (section 2.3 rule 4). */
  | { status: "RESET_REQUIRED" };

export interface SignUpInput {
  email: string;
  password: string;
  firstName?: string;
  lastName?: string;
}

/** A user the local sign-in picker offers (docs/specs/04-web-app.md section 6 rule 2). */
export interface DevUser {
  id: string;
  email: string;
  label: string;
  tier: "USER" | "ADMIN";
}
