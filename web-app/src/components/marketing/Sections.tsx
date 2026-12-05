import type { ReactNode } from "react";
import { Link } from "react-router";
import { cx, FOCUS_RING, TARGET } from "../ui/classes";

/** A marketing section with a display heading. */
export function MarketingSection({
  id,
  title,
  intro,
  children,
  tone = "paper",
}: {
  id: string;
  title: string;
  intro?: string;
  children: ReactNode;
  tone?: "paper" | "white";
}): ReactNode {
  return (
    <section aria-labelledby={`${id}-title`} className={tone === "white" ? "bg-white" : "bg-paper"}>
      <div className="mx-auto max-w-6xl px-4 py-16">
        <h2
          id={`${id}-title`}
          className="font-display text-4xl font-semibold tracking-tight text-ink md:text-5xl"
        >
          {title}
        </h2>
        {intro === undefined ? null : <p className="mt-3 max-w-2xl text-lg">{intro}</p>}
        <div className="mt-8">{children}</div>
      </div>
    </section>
  );
}

/** A link styled as the primary call to action. */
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
        "inline-flex items-center justify-center rounded-lg px-5 py-2 font-semibold",
        variant === "primary"
          ? "bg-primary text-white hover:bg-primary/90"
          : "border border-primary bg-white text-primary",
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
