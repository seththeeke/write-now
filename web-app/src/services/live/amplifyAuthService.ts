import { Amplify } from "aws-amplify";
import {
  autoSignIn,
  confirmResetPassword,
  confirmSignUp,
  fetchAuthSession,
  resendSignUpCode,
  resetPassword,
  signIn,
  signOut,
  signUp,
} from "aws-amplify/auth";
import type { AuthConfig } from "../../config";
import type { SignInResult } from "../../models/auth";
import type { AuthService } from "../types";

type CognitoAuth = Extract<AuthConfig, { mode: "cognito" }>;

/** The Amplify Auth calls this service makes, so tests can replace them. */
export interface AmplifyAuth {
  configure(config: CognitoAuth): void;
  fetchAuthSession: typeof fetchAuthSession;
  signIn: typeof signIn;
  signUp: typeof signUp;
  confirmSignUp: typeof confirmSignUp;
  autoSignIn: typeof autoSignIn;
  resendSignUpCode: typeof resendSignUpCode;
  resetPassword: typeof resetPassword;
  confirmResetPassword: typeof confirmResetPassword;
  signOut: typeof signOut;
}

export const amplify: AmplifyAuth = {
  configure: (config) => {
    Amplify.configure({
      Auth: {
        Cognito: { userPoolId: config.userPoolId, userPoolClientId: config.userPoolClientId },
      },
    });
  },
  fetchAuthSession,
  signIn,
  signUp,
  confirmSignUp,
  autoSignIn,
  resendSignUpCode,
  resetPassword,
  confirmResetPassword,
  signOut,
};

const errorName = (error: unknown): string => (error instanceof Error ? error.name : "");

/**
 * Sign-in against the stage's Cognito pool through Amplify (docs/specs/04-web-app.md
 * section 2.3). Amplify keeps and refreshes the tokens; every API call carries the
 * ID token.
 */
export function createAmplifyAuthService(
  config: CognitoAuth,
  sdk: AmplifyAuth = amplify,
): AuthService {
  sdk.configure(config);
  const idToken = async (): Promise<{ token: string; sub: string; email: string } | null> => {
    const session = await sdk.fetchAuthSession();
    const token = session.tokens?.idToken;
    if (token === undefined) return null;
    const { sub, email } = token.payload;
    return {
      token: token.toString(),
      sub: typeof sub === "string" ? sub : "",
      email: typeof email === "string" ? email : "",
    };
  };
  return {
    async currentUser() {
      const token = await idToken().catch(() => null);
      return token === null ? null : { id: token.sub, email: token.email };
    },
    async signIn(email, password): Promise<SignInResult> {
      try {
        const result = await sdk.signIn({ username: email, password });
        if (result.nextStep.signInStep === "CONFIRM_SIGN_UP") {
          await sdk.resendSignUpCode({ username: email });
          return { status: "CONFIRM_SIGN_UP" };
        }
        if (result.nextStep.signInStep === "RESET_PASSWORD") return { status: "RESET_REQUIRED" };
        return { status: "SIGNED_IN" };
      } catch (error: unknown) {
        if (errorName(error) === "PasswordResetRequiredException")
          return { status: "RESET_REQUIRED" };
        if (errorName(error) === "UserNotConfirmedException") {
          await sdk.resendSignUpCode({ username: email });
          return { status: "CONFIRM_SIGN_UP" };
        }
        throw error;
      }
    },
    async signUp(input) {
      await sdk.signUp({
        username: input.email,
        password: input.password,
        options: { userAttributes: { email: input.email }, autoSignIn: true },
      });
    },
    async confirmSignUp(email, code) {
      const result = await sdk.confirmSignUp({ username: email, confirmationCode: code });
      if (result.nextStep.signUpStep === "COMPLETE_AUTO_SIGN_IN") await sdk.autoSignIn();
    },
    async resendCode(email) {
      await sdk.resendSignUpCode({ username: email });
    },
    async requestPasswordReset(email) {
      await sdk.resetPassword({ username: email });
    },
    async confirmPasswordReset(email, code, password) {
      await sdk.confirmResetPassword({
        username: email,
        confirmationCode: code,
        newPassword: password,
      });
    },
    signOut: () => sdk.signOut(),
    devUsers: () => [],
    signInAs: () => Promise.reject(new Error("Dev users exist only in local builds.")),
    async authHeaders() {
      const token = await idToken();
      return token === null ? {} : { authorization: `Bearer ${token.token}` };
    },
  };
}
