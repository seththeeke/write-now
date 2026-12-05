import type { ReactNode } from "react";
import { Navigate, Outlet, useLocation } from "react-router";
import { TermsGate } from "../components/auth/TermsGate";
import { Spinner } from "../components/ui/Spinner";
import { useAuthActions, useSession } from "../hooks/useSession";

/**
 * The guard of every signed-in page: a signed-out visitor goes to sign in and
 * returns afterwards (section 2.3 rule 5), and a user on older terms sees the
 * Terms screen first (rule 3).
 */
export function RequireUser(): ReactNode {
  const session = useSession();
  const { acceptTerms } = useAuthActions();
  const location = useLocation();
  if (session.status === "loading") {
    return (
      <div className="flex justify-center py-16">
        <Spinner label="Loading your account" />
      </div>
    );
  }
  if (session.status === "signedOut") {
    return (
      <Navigate to="/signin" replace state={{ from: `${location.pathname}${location.search}` }} />
    );
  }
  if (!session.termsCurrent) {
    return (
      <TermsGate
        version={session.me.currentTermsVersion}
        busy={acceptTerms.isPending}
        error={acceptTerms.error?.message}
        onAccept={() => {
          acceptTerms.mutate(session.me.currentTermsVersion);
        }}
      />
    );
  }
  return <Outlet />;
}
