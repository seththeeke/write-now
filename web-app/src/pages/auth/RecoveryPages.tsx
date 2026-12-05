import { useState, type ReactNode, type SubmitEvent } from "react";
import { useNavigate, useSearchParams } from "react-router";
import {
  AuthCard,
  authErrorMessage,
  FormError,
  formText,
  meetsPasswordRules,
  PASSWORD_HINT,
} from "../../components/auth/AuthCard";
import { Button } from "../../components/ui/Button";
import { TextField } from "../../components/ui/TextField";
import { useAuthActions } from "../../hooks/useSession";
import { usePageMeta } from "../../hooks/usePageMeta";

const field = (data: FormData, name: string): string => formText(data, name).trim();

/** `/verify-email`: the code Cognito emailed at sign-up; a verified user lands in the library. */
export function VerifyEmailPage(): ReactNode {
  usePageMeta({ title: "Verify your email", description: "Enter the code we emailed you." });
  const actions = useAuthActions();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const email = params.get("email") ?? "";
  const onSubmit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const code = field(new FormData(event.currentTarget), "code");
    actions.confirmSignUp.mutate(
      { email, code },
      { onSuccess: () => void navigate("/library", { replace: true }) },
    );
  };
  return (
    <AuthCard
      title="Verify your email"
      intro={`We sent a code to ${email}. Enter it to finish creating your account.`}
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <TextField
          label="Verification code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          required
        />
        <FormError message={authErrorMessage(actions.confirmSignUp.error)} />
        <Button type="submit" busy={actions.confirmSignUp.isPending}>
          Verify
        </Button>
      </form>
      <Button
        variant="ghost"
        busy={actions.resendCode.isPending}
        onClick={() => {
          actions.resendCode.mutate(email);
        }}
      >
        Send a new code
      </Button>
      {actions.resendCode.isSuccess ? <p role="status">A new code is on its way.</p> : null}
    </AuthCard>
  );
}

/** `/forgot-password`: sends a reset code to the email. */
export function ForgotPasswordPage(): ReactNode {
  usePageMeta({ title: "Reset your password", description: "Get a code to set a new password." });
  const actions = useAuthActions();
  const navigate = useNavigate();
  const onSubmit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const email = field(new FormData(event.currentTarget), "email");
    actions.requestReset.mutate(email, {
      onSuccess: () => void navigate(`/reset-password?email=${encodeURIComponent(email)}`),
    });
  };
  return (
    <AuthCard
      title="Forgot password"
      intro="Enter your email and we will send you a code to set a new password."
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <TextField label="Email" name="email" type="email" autoComplete="email" required />
        <FormError message={authErrorMessage(actions.requestReset.error)} />
        <Button type="submit" busy={actions.requestReset.isPending}>
          Send code
        </Button>
      </form>
    </AuthCard>
  );
}

/**
 * `/reset-password`: the emailed code and a new password. A migrated legacy user
 * arrives here from sign-in with the move notice (section 2.3 rule 4).
 */
export function ResetPasswordPage(): ReactNode {
  usePageMeta({
    title: "Set a new password",
    description: "Enter the code we emailed you and a new password.",
  });
  const actions = useAuthActions();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [error, setError] = useState<string | undefined>(undefined);
  const email = params.get("email") ?? "";
  const migrated = params.get("migrated") === "1";
  const onSubmit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const password = formText(data, "password");
    if (!meetsPasswordRules(password)) {
      setError(`Choose a stronger password: ${PASSWORD_HINT}`);
      return;
    }
    setError(undefined);
    actions.confirmReset.mutate(
      { email: field(data, "email"), code: field(data, "code"), password },
      {
        onSuccess: () =>
          void navigate("/signin", {
            state: { notice: "Your password is set. Sign in with it now." },
          }),
      },
    );
  };
  return (
    <AuthCard
      title="New password"
      intro={
        migrated
          ? "We moved WriteNow to a new home. Check your email for a reset code."
          : "Enter the code we emailed you and choose a new password."
      }
    >
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <TextField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          defaultValue={email}
          required
        />
        <TextField
          label="Reset code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          required
        />
        <TextField
          label="New password"
          name="password"
          type="password"
          revealable
          autoComplete="new-password"
          required
          hint={PASSWORD_HINT}
        />
        <FormError message={error ?? authErrorMessage(actions.confirmReset.error)} />
        <Button type="submit" busy={actions.confirmReset.isPending}>
          Set password
        </Button>
      </form>
      <Button
        variant="ghost"
        busy={actions.requestReset.isPending}
        onClick={() => {
          actions.requestReset.mutate(email);
        }}
      >
        Send a new code
      </Button>
      {actions.requestReset.isSuccess ? <p role="status">A new code is on its way.</p> : null}
    </AuthCard>
  );
}
