import type { ReactNode } from "react";

/** Shown when the stage config is missing or malformed (web-app/README.md section 2 rule 4). */
export function ConfigErrorPage(props: { message: string }): ReactNode {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-4 p-6">
      <h1 className="text-3xl font-bold text-ink">WriteNow could not start</h1>
      <p role="alert">{props.message}</p>
    </main>
  );
}
