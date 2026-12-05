import type { ReactNode } from "react";
import { Heart, PaperPlane } from "../art/Doodles";
import { EnvelopeArt } from "../art/EnvelopeArt";

/** A letter in flight: an envelope, a paper plane on a dashed path and hearts, on a blush panel. */
function FlightArt({ compact }: { compact: boolean }): ReactNode {
  return (
    <div
      aria-hidden="true"
      className={
        compact
          ? "relative h-28 overflow-hidden rounded-panel bg-gradient-to-r from-blush to-rose/70 lg:hidden"
          : "relative hidden overflow-hidden rounded-panel bg-gradient-to-br from-blush via-rose/70 to-blush p-10 shadow-lift lg:flex lg:flex-col lg:justify-between"
      }
    >
      <svg
        viewBox="0 0 400 200"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full"
      >
        <path
          d="M20 170C120 40 220 200 380 30"
          fill="none"
          stroke="#fff"
          strokeWidth="3"
          strokeDasharray="8 10"
        />
      </svg>
      <EnvelopeArt className={compact ? "absolute bottom-4 left-6 w-20" : "relative w-48"} />
      <PaperPlane
        className={
          compact ? "drift absolute top-4 right-8 w-14" : "drift absolute top-16 right-14 w-24"
        }
      />
      <Heart
        className={
          compact ? "drift absolute top-6 left-1/2 w-6" : "drift absolute top-1/2 left-1/3 w-8"
        }
      />
      {compact ? null : (
        <p className="relative max-w-sm font-display text-3xl leading-snug font-semibold text-ink">
          A letter is a gift that waits to be opened.
        </p>
      )}
    </div>
  );
}

/**
 * The frame of every sign-in page (docs/specs/10-web-experience.md section 2.3
 * rule 3): the form on a rounded card beside a letter in flight on wide screens,
 * and below a small band of it on narrow ones.
 */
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
    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 lg:grid-cols-2 lg:py-16">
      <div className="flex flex-col gap-5">
        <FlightArt compact />
        <h1 className="font-display text-5xl font-semibold tracking-tight text-ink">{title}</h1>
        {intro === undefined ? null : <p className="text-lg text-muted">{intro}</p>}
        <div className="flex flex-col gap-4 rounded-panel bg-white p-7 shadow-lift">{children}</div>
      </div>
      <FlightArt compact={false} />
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
