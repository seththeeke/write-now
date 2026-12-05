import type { ReactNode } from "react";
import { EnvelopeArt } from "../art/EnvelopeArt";

export interface EmptyStateProps {
  title: string;
  message: string;
  /** The next action, usually a button or link (docs/specs/04-web-app.md section 2.7 rule 5). */
  action?: ReactNode;
}

/** What a list shows when it has nothing yet, with the next thing to do. */
export function EmptyState({ title, message, action }: EmptyStateProps): ReactNode {
  return (
    <section className="flex flex-col items-center gap-3 rounded-panel bg-white p-10 text-center shadow-soft">
      <EnvelopeArt className="w-28" />
      <h2 className="text-2xl font-semibold">{title}</h2>
      <p className="max-w-md text-muted">{message}</p>
      {action}
    </section>
  );
}
