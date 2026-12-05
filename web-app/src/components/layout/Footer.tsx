import type { ReactNode } from "react";
import { Link } from "react-router";
import { Wordmark } from "../art/Wordmark";
import { cx, FOCUS_RING } from "../ui/classes";

const LINKS = [
  { to: "/how-it-works", label: "How it works" },
  { to: "/pricing", label: "Pricing" },
  { to: "/stationery", label: "Stationery" },
  { to: "/faq", label: "FAQ" },
  { to: "/contact", label: "Contact" },
  { to: "/support", label: "Support" },
  { to: "/privacy", label: "Privacy" },
  { to: "/terms", label: "Terms" },
];

/** The site footer on a wave-shaped blush band, with every marketing and legal page (docs/specs/10-web-experience.md section 2.2 rule 2.8). */
export function Footer(): ReactNode {
  return (
    <footer data-app-chrome className="relative mt-10 pb-20 md:pb-0">
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 80"
        preserveAspectRatio="none"
        className="block h-12 w-full sm:h-16"
      >
        <path d="M0 48C240 8 480 8 720 40s480 40 720 0V80H0Z" fill="var(--color-blush)" />
      </svg>
      <div className="bg-blush">
        <nav
          aria-label="Footer"
          className="mx-auto flex max-w-6xl flex-col gap-6 px-4 pt-4 pb-10 sm:flex-row sm:items-start sm:justify-between"
        >
          <div className="flex flex-col gap-2">
            <Wordmark className="text-5xl" />
            <p className="max-w-xs text-sm text-muted">Write a letter worth keeping.</p>
          </div>
          <ul className="grid grid-cols-2 gap-x-6 gap-y-1 sm:grid-cols-4">
            {LINKS.map((link) => (
              <li key={link.to}>
                <Link
                  to={link.to}
                  className={cx(
                    "inline-flex min-h-11 items-center rounded-full px-2 text-ink hover:text-primary-strong hover:underline",
                    FOCUS_RING,
                  )}
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
