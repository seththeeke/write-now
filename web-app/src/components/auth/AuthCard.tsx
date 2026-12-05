import type { ReactNode } from "react";

/** The frame of every sign-in page: a heading, an intro and the form. */
export function AuthCard({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: string;
  children: ReactNode;
}): ReactNode {
  return (
    <div className="mx-auto flex max-w-md flex-col gap-5 px-4 py-12">
      <h1 className="font-display text-5xl font-semibold tracking-tight text-ink">{title}</h1>
      {intro === undefined ? null : <p className="text-lg">{intro}</p>}
      <div className="flex flex-col gap-4 rounded-2xl bg-white p-6">{children}</div>
    </div>
  );
}

/** A form error, announced as an alert; nothing when there is none. */
export function FormError({ message }: { message: string | undefined }): ReactNode {
  if (message === undefined) return null;
  return (
    <p role="alert" className="font-semibold text-danger">
      {message}
    </p>
  );
}

/** The password rules, stated before submission (section 2.3 rule 2). */
export const PASSWORD_HINT =
  "At least 8 characters, with a lowercase letter, an uppercase letter and a digit.";

/** Whether a password meets the pool's policy (docs/specs/02-infrastructure.md section 2.4). */
export const meetsPasswordRules = (password: string): boolean =>
  password.length >= 8 && /[a-z]/.test(password) && /[A-Z]/.test(password) && /\d/.test(password);

/** A readable message from a sign-in failure. */
export const authErrorMessage = (error: Error | null): string | undefined =>
  error === null
    ? undefined
    : error.message.length > 0
      ? error.message
      : "Something went wrong. Try again.";

/** A text field's value from form data; files and absent fields read as empty. */
export function formText(data: FormData, name: string): string {
  const value = data.get(name);
  return typeof value === "string" ? value : "";
}
