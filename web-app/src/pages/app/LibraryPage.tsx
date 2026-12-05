import type { ReactNode } from "react";
import { EmptyState } from "../../components/ui/EmptyState";
import { usePageMeta } from "../../hooks/usePageMeta";

/** `/library`: the signed-in home; leg WEB-5 fills it with the user's letters. */
export function LibraryPage(): ReactNode {
  usePageMeta({ title: "Your letters", description: "Your WriteNow library." });
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="font-display text-5xl text-primary uppercase">Your letters</h1>
      <div className="mt-6">
        <EmptyState title="No letters yet" message="Letters you write and receive appear here." />
      </div>
    </div>
  );
}
