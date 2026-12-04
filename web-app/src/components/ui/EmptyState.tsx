import type { ReactNode } from "react";

export interface EmptyStateProps {
  title: string;
  message: string;
  /** The next action, usually a button or link (docs/specs/04-web-app.md section 2.7 rule 5). */
  action?: ReactNode;
}

/** What a list shows when it has nothing yet, with the next thing to do. */
export function EmptyState({ title, message, action }: EmptyStateProps): ReactNode {
  return (
    <section className="flex flex-col items-center gap-3 rounded-2xl bg-white p-8 text-center">
      <h2 className="text-xl font-bold">{title}</h2>
      <p className="max-w-md text-ink/80">{message}</p>
      {action}
    </section>
  );
}
