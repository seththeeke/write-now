import type { ReactNode } from "react";
import { Button } from "./Button";
import { AlertIcon } from "./icons";

export interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

/** A failed load, announced as an alert, with a retry when one helps. */
export function ErrorState({
  title = "Something went wrong",
  message,
  onRetry,
}: ErrorStateProps): ReactNode {
  return (
    <section
      role="alert"
      className="flex flex-col items-center gap-3 rounded-2xl border border-danger/40 bg-white p-8 text-center"
    >
      <span className="text-danger">
        <AlertIcon />
      </span>
      <h2 className="text-xl font-bold">{title}</h2>
      <p className="max-w-md text-ink/80">{message}</p>
      {onRetry === undefined ? null : (
        <Button variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      )}
    </section>
  );
}
