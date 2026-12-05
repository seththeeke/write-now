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
      className="flex flex-col items-center gap-3 rounded-panel bg-white p-10 text-center shadow-soft ring-1 ring-danger/30"
    >
      <span className="text-danger">
        <AlertIcon />
      </span>
      <h2 className="text-2xl font-semibold">{title}</h2>
      <p className="max-w-md text-muted">{message}</p>
      {onRetry === undefined ? null : (
        <Button variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      )}
    </section>
  );
}
