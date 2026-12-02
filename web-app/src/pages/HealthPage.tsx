import type { ReactNode } from "react";
import { useHealth } from "../hooks/useHealth";

/** `/health`: the stage's health check, kept after the skeleton (docs/specs/01-baseline-infra.md section 2.2). */
export function HealthPage(): ReactNode {
  const health = useHealth();
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-4 p-6">
      <h1 className="text-3xl font-bold text-ink">WriteNow health</h1>
      {health.isPending && <p role="status">Checking the API...</p>}
      {health.isError && (
        <p role="alert" className="text-danger">
          The API is not answering: {health.error.message}
        </p>
      )}
      {health.isSuccess && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-lg">
          <dt className="font-semibold">Status</dt>
          <dd data-testid="health-status">{health.data.status}</dd>
          <dt className="font-semibold">Stage</dt>
          <dd data-testid="health-stage">{health.data.stage}</dd>
        </dl>
      )}
    </main>
  );
}
