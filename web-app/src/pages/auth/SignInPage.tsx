import { useState, type ReactNode, type SubmitEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { AuthCard, authErrorMessage, FormError } from "../../components/auth/AuthCard";
import { DevUserPicker } from "../../components/auth/DevUserPicker";
import { Button } from "../../components/ui/Button";
import { TextField } from "../../components/ui/TextField";
import { useAuthActions } from "../../hooks/useSession";
import { usePageMeta } from "../../hooks/usePageMeta";

const META = {
  title: "Sign in to WriteNow",
  description: "Sign in to write, share and read your letters.",
};

/** Where to go after sign-in: the page the visitor came from, or the library (section 2.3 rule 5). */
export function returnPath(state: unknown): string {
  const from = (state as { from?: unknown } | null)?.from;
  return typeof from === "string" && from.startsWith("/") && !from.startsWith("//")
    ? from
    : "/library";
}

/** `/signin` (docs/specs/04-web-app.md section 2.3). */
export function SignInPage(): ReactNode {
  usePageMeta(META);
  const actions = useAuthActions();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const done = returnPath(location.state);
  const notice = (location.state as { notice?: string } | null)?.notice;
  const onSubmit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    actions.signIn.mutate(
      { email, password },
      {
        onSuccess: (result) => {
          const query = `?email=${encodeURIComponent(email)}`;
          if (result.status === "CONFIRM_SIGN_UP") void navigate(`/verify-email${query}`);
          else if (result.status === "RESET_REQUIRED")
            void navigate(`/reset-password${query}&migrated=1`);
          else void navigate(done, { replace: true });
        },
      },
    );
  };
  return (
    <AuthCard title="Sign in" intro="Welcome back. Your letters are waiting.">
      {notice === undefined ? null : <p role="status">{notice}</p>}
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
          }}
        />
        <TextField
          label="Password"
          type="password"
          revealable
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
          }}
        />
        <FormError message={authErrorMessage(actions.signIn.error)} />
        {actions.signIn.error === null ? null : (
          <p className="rounded-control bg-blush p-3 text-sm">
            Had an account before WriteNow moved to its new home? Your letters are here. Choose a
            new password with{" "}
            <Link to="/forgot-password" className="font-semibold text-primary underline">
              Forgot your password
            </Link>
            .
          </p>
        )}
        <Button type="submit" busy={actions.signIn.isPending}>
          Sign in
        </Button>
      </form>
      <p className="flex flex-wrap justify-between gap-2">
        <Link to="/forgot-password" className="text-primary underline">
          Forgot your password?
        </Link>
        <Link to="/signup" className="text-primary underline">
          Create an account
        </Link>
      </p>
      <DevUserPicker
        users={actions.devUsers}
        onPick={(user) => {
          actions.signInAs.mutate(user, {
            onSuccess: () => void navigate(done, { replace: true }),
          });
        }}
      />
    </AuthCard>
  );
}
