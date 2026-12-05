import type { ReactNode } from "react";
import { Link } from "react-router";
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

/** The site footer with every marketing and legal page (docs/specs/04-web-app.md section 2.1 rule 5). */
export function Footer(): ReactNode {
  return (
    <footer data-app-chrome className="border-t border-ink/10 bg-paper pb-20 md:pb-0">
      <nav aria-label="Footer" className="mx-auto max-w-6xl px-4 py-8">
        <ul className="flex flex-wrap gap-x-2 gap-y-1">
          {LINKS.map((link) => (
            <li key={link.to}>
              <Link
                to={link.to}
                className={cx(
                  "inline-flex min-h-11 items-center px-2 text-ink/80 underline",
                  FOCUS_RING,
                )}
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-4 px-2 text-sm text-ink/80">WriteNow. Write a letter worth keeping.</p>
      </nav>
    </footer>
  );
}
