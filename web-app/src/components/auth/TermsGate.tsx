import type { ReactNode } from "react";
import { Link } from "react-router";
import { Button } from "../ui/Button";
import { AuthCard, FormError } from "./AuthCard";

/**
 * Shown before anything else to a user who has not accepted the current Terms of
 * Use (docs/specs/04-web-app.md section 2.3 rule 3).
 */
export function TermsGate({
  version,
  busy,
  error,
  onAccept,
}: {
  version: string;
  busy: boolean;
  error: string | undefined;
  onAccept: () => void;
}): ReactNode {
  return (
    <AuthCard
      title="Terms of use"
      intro="Before you continue, please read and accept the WriteNow terms."
    >
      <p>
        WriteNow does not tolerate objectionable content or abusive users. Anyone can block a sender
        or report a letter, and we close the accounts responsible.
      </p>
      <p>
        <Link to="/terms" className="font-semibold text-primary underline">
          Read the terms of use
        </Link>
      </p>
      <FormError message={error} />
      <Button busy={busy} onClick={onAccept}>
        I accept the terms ({version})
      </Button>
    </AuthCard>
  );
}
