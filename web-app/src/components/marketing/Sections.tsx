import type { ReactNode } from "react";
import { Link } from "react-router";
import { cx, FOCUS_RING, TARGET } from "../ui/classes";
import { reveal } from "./home/reveal";

/** A marketing section with a display heading, revealed as it scrolls into view (docs/specs/10-web-experience.md section 2.2). */
export function MarketingSection({
  id,
  title,
  intro,
  eyebrow,
  children,
  tone = "paper",
}: {
  id: string;
  title: string;
  intro?: string;
  /** A short line above the heading. */
  eyebrow?: string;
  children: ReactNode;
  tone?: "paper" | "blush";
}): ReactNode {
  return (
    <section aria-labelledby={`${id}-title`} className="px-4 py-10 sm:py-14">
      <div
        className={cx(
          "mx-auto max-w-6xl",
          tone === "blush" && "rounded-panel bg-blush/70 px-6 py-14 sm:px-12",
        )}
      >
        <div {...reveal()} className="max-w-3xl">
          {eyebrow === undefined ? null : (
            <p className="mb-3 text-sm font-semibold tracking-wide text-primary uppercase">
              {eyebrow}
            </p>
          )}
          <h2
            id={`${id}-title`}
            className="font-display text-4xl font-semibold tracking-tight text-ink md:text-5xl"
          >
            {title}
          </h2>
          {intro === undefined ? null : (
            <p className="mt-4 text-lg leading-relaxed text-muted">{intro}</p>
          )}
        </div>
        <div className="mt-10">{children}</div>
      </div>
    </section>
  );
}

/** A link styled as a call to action: a coral pill, or a white one. */
export function ActionLink({
  to,
  children,
  variant = "primary",
}: {
  to: string;
  children: ReactNode;
  variant?: "primary" | "secondary";
}): ReactNode {
  return (
    <Link
      to={to}
      className={cx(
        "inline-flex items-center justify-center rounded-full px-6 py-3 font-semibold",
        "transition duration-200 ease-out hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0",
        variant === "primary"
          ? "bg-primary text-white shadow-lift hover:bg-primary-strong"
          : "bg-white text-primary-strong shadow-soft ring-1 ring-rose hover:bg-blush",
        TARGET,
        FOCUS_RING,
      )}
    >
      {children}
    </Link>
  );
}

/** The page title block of an inner marketing page. */
export function PageHeading({ title, intro }: { title: string; intro: string }): ReactNode {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-12 pb-4">
      <h1 className="font-display text-5xl font-semibold tracking-tight text-ink md:text-6xl">
        {title}
      </h1>
      <p className="mt-3 max-w-2xl text-lg">{intro}</p>
    </div>
  );
}
