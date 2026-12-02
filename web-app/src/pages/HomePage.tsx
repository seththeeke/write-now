import type { ReactNode } from "react";
import { Link } from "react-router";

/** Placeholder home page until the marketing site (leg WEB-3). */
export function HomePage(): ReactNode {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-4 p-6">
      <h1 className="text-4xl font-bold text-primary">WriteNow</h1>
      <p className="text-lg text-ink">Write a letter worth keeping.</p>
      <Link className="text-primary underline" to="/health">
        Service health
      </Link>
    </main>
  );
}
