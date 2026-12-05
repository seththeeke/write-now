import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
} from "@tanstack/react-query";
import { useEffect } from "react";
import type { ShellSession } from "../components/layout/session";
import type { MeResponse, UpdateMeRequest } from "../models/account";
import type { AuthUser, DevUser, SignInResult, SignUpInput } from "../models/auth";
import { useServices } from "../services/ServicesContext";

const PENDING_PROFILE = "writenow.pendingProfile";

export type Session =
  | { status: "loading"; shell: null }
  | { status: "signedOut"; shell: null }
  | {
      status: "signedIn";
      user: AuthUser;
      me: MeResponse;
      shell: ShellSession;
      termsCurrent: boolean;
    };

interface PendingProfile {
  firstName?: string;
  lastName?: string;
  /** The Terms were accepted on the sign-up form; the account records the current version. */
  acceptedTerms?: boolean;
}

/** Names and Terms acceptance from sign-up, applied to the account once it exists (section 2.3 rule 3). */
export function rememberPendingProfile(
  profile: PendingProfile,
  store: Pick<Storage, "setItem"> = sessionStorage,
): void {
  if (Object.keys(profile).length === 0) return;
  store.setItem(PENDING_PROFILE, JSON.stringify(profile));
}

/**
 * The signed-in user and their account. `GET /v1/me` provisions the account on
 * first use, so a new user has one as soon as they arrive.
 */
export function useSession(): Session {
  const { auth, account } = useServices();
  const user = useQuery({
    queryKey: ["authUser"],
    queryFn: () => auth.currentUser(),
    staleTime: Infinity,
  });
  const signedIn = user.data !== undefined && user.data !== null;
  const me = useQuery({
    queryKey: ["me"],
    queryFn: () => account.me(),
    enabled: signedIn,
    staleTime: 60_000,
  });
  const client = useQueryClient();
  useEffect(() => {
    if (me.data === undefined) return;
    const raw = sessionStorage.getItem(PENDING_PROFILE);
    if (raw === null) return;
    sessionStorage.removeItem(PENDING_PROFILE);
    const { acceptedTerms, ...names } = JSON.parse(raw) as PendingProfile;
    const changes: UpdateMeRequest = {
      ...names,
      ...(acceptedTerms === true ? { termsAcceptedVersion: me.data.currentTermsVersion } : {}),
    };
    void account.update(changes).then((updated) => {
      client.setQueryData(["me"], updated);
    });
  }, [me.data, account, client]);
  if (user.isPending || (signedIn && me.isPending)) return { status: "loading", shell: null };
  const current = user.data;
  if (current === undefined || current === null || me.data === undefined)
    return { status: "signedOut", shell: null };
  const data = me.data;
  return {
    status: "signedIn",
    user: current,
    me: data,
    termsCurrent:
      (data.termsAcceptedVersion ?? "") >= data.currentTermsVersion ||
      sessionStorage.getItem(PENDING_PROFILE) !== null,
    shell: { displayName: data.firstName ?? data.email, isAdmin: data.isAdmin, unreadCount: 0 },
  };
}

export interface AuthActions {
  signIn: UseMutationResult<SignInResult, Error, { email: string; password: string }>;
  signUp: UseMutationResult<void, Error, SignUpInput>;
  confirmSignUp: UseMutationResult<void, Error, { email: string; code: string }>;
  resendCode: UseMutationResult<void, Error, string>;
  requestReset: UseMutationResult<void, Error, string>;
  confirmReset: UseMutationResult<void, Error, { email: string; code: string; password: string }>;
  signInAs: UseMutationResult<void, Error, DevUser>;
  signOut: UseMutationResult<void, Error, undefined>;
  acceptTerms: UseMutationResult<MeResponse, Error, string>;
  devUsers: DevUser[];
}

/** Every sign-in action; each that changes who is signed in refreshes the session. */
export function useAuthActions(): AuthActions {
  const { auth, account } = useServices();
  const client = useQueryClient();
  const refresh = async (): Promise<void> => {
    await client.invalidateQueries({ queryKey: ["authUser"] });
    await client.invalidateQueries({ queryKey: ["me"] });
  };
  return {
    signIn: useMutation({
      mutationFn: ({ email, password }) => auth.signIn(email, password),
      onSuccess: refresh,
    }),
    signUp: useMutation({
      mutationFn: async (input: SignUpInput) => {
        rememberPendingProfile({
          acceptedTerms: true,
          ...(input.firstName === undefined ? {} : { firstName: input.firstName }),
          ...(input.lastName === undefined ? {} : { lastName: input.lastName }),
        });
        await auth.signUp(input);
      },
      onSuccess: refresh,
    }),
    confirmSignUp: useMutation({
      mutationFn: ({ email, code }) => auth.confirmSignUp(email, code),
      onSuccess: refresh,
    }),
    resendCode: useMutation({ mutationFn: (email: string) => auth.resendCode(email) }),
    requestReset: useMutation({ mutationFn: (email: string) => auth.requestPasswordReset(email) }),
    confirmReset: useMutation({
      mutationFn: ({ email, code, password }) => auth.confirmPasswordReset(email, code, password),
    }),
    signInAs: useMutation({
      mutationFn: (user: DevUser) => auth.signInAs(user),
      onSuccess: refresh,
    }),
    signOut: useMutation({
      mutationFn: () => auth.signOut(),
      onSuccess: () => {
        client.clear();
      },
    }),
    acceptTerms: useMutation({
      mutationFn: (version: string) => account.update({ termsAcceptedVersion: version }),
      onSuccess: (me) => {
        client.setQueryData(["me"], me);
      },
    }),
    devUsers: auth.devUsers(),
  };
}
