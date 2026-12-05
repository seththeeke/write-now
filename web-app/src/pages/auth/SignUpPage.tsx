import { useState, type ReactNode, type SubmitEvent } from "react";
import { Link, useNavigate } from "react-router";
import {
  AuthCard,
  authErrorMessage,
  FormError,
  formText,
  meetsPasswordRules,
  PASSWORD_HINT,
} from "../../components/auth/AuthCard";
import { Button } from "../../components/ui/Button";
import { Checkbox } from "../../components/ui/Checkbox";
import { TextField } from "../../components/ui/TextField";
import { useAuthActions } from "../../hooks/useSession";
import { usePageMeta } from "../../hooks/usePageMeta";

const META = {
  title: "Create a WriteNow account",
  description: "Create a free account and write your first letter.",
};

/** `/signup`: email, password, optional names and the Terms (section 2.3 rule 3). */
export function SignUpPage(): ReactNode {
  usePageMeta(META);
  const actions = useAuthActions();
  const navigate = useNavigate();
  const [error, setError] = useState<string | undefined>(undefined);
  const onSubmit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const text = (name: string): string => formText(data, name).trim();
    const email = text("email");
    const password = formText(data, "password");
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setError("Enter a valid email address.");
      return;
    }
    if (!meetsPasswordRules(password)) {
      setError(`Choose a stronger password: ${PASSWORD_HINT}`);
      return;
    }
    if (data.get("terms") === null) {
      setError("Accept the terms of use to continue.");
      return;
    }
    setError(undefined);
    const firstName = text("firstName");
    const lastName = text("lastName");
    actions.signUp.mutate(
      {
        email,
        password,
        ...(firstName.length > 0 ? { firstName } : {}),
        ...(lastName.length > 0 ? { lastName } : {}),
      },
      { onSuccess: () => void navigate(`/verify-email?email=${encodeURIComponent(email)}`) },
    );
  };
  return (
    <AuthCard title="Start writing" intro="A free account writes three new letters a month.">
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <TextField label="Email" name="email" type="email" autoComplete="email" required />
        <TextField
          label="Password"
          name="password"
          type="password"
          revealable
          autoComplete="new-password"
          required
          hint={PASSWORD_HINT}
        />
        <TextField
          label="First name (optional)"
          name="firstName"
          autoComplete="given-name"
          maxLength={50}
        />
        <TextField
          label="Last name (optional)"
          name="lastName"
          autoComplete="family-name"
          maxLength={50}
        />
        <Checkbox
          name="terms"
          label={
            <>
              I accept the{" "}
              <Link to="/terms" className="text-primary underline">
                terms of use
              </Link>
              , which do not tolerate objectionable content or abusive users.
            </>
          }
        />
        <FormError message={error ?? authErrorMessage(actions.signUp.error)} />
        <Button type="submit" busy={actions.signUp.isPending}>
          Create account
        </Button>
      </form>
      <p>
        Already have an account?{" "}
        <Link to="/signin" className="text-primary underline">
          Sign in
        </Link>
      </p>
    </AuthCard>
  );
}
