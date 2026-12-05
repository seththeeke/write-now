import type { ReactNode } from "react";
import { Link, useParams } from "react-router";
import { LetterSurface } from "../../components/letter/LetterSurface";
import { ListSkeleton } from "../../components/library/ListSkeleton";
import { cx, FOCUS_RING } from "../../components/ui/classes";
import { EmptyState } from "../../components/ui/EmptyState";
import { usePageMeta } from "../../hooks/usePageMeta";
import { usePublicLetter } from "../../hooks/useSharing";

const CTA = cx("rounded-full bg-primary px-5 py-3 font-semibold text-white", FOCUS_RING);

/** `/view/<id>`: a public letter for anyone (docs/specs/04-web-app.md section 2.9 rule 1). */
export function PublicLetterPage(): ReactNode {
  const { id = "" } = useParams();
  const letter = usePublicLetter(id);
  usePageMeta({ title: "A letter on WriteNow", description: "A letter written on WriteNow." });
  if (letter.isPending) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <ListSkeleton label="Opening the letter" />
      </div>
    );
  }
  if (letter.isError) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <EmptyState
          title="This letter is not available"
          message="It may have been deleted, or its author made it private."
          action={
            <Link to="/" className={CTA}>
              Go to WriteNow
            </Link>
          }
        />
      </div>
    );
  }
  const current = letter.data;
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-4 px-4 py-10">
      <div>
        <h1 className="text-3xl font-bold break-words">
          {current.title.length > 0 ? current.title : "A letter"}
        </h1>
        <p className="text-ink/80">From {current.authorName}</p>
      </div>
      <LetterSurface
        label={current.title.length > 0 ? current.title : "A letter"}
        content={current.content}
        font={current.fontFamily}
        {...(current.stationeryKey === undefined ? {} : { stationeryKey: current.stationeryKey })}
        imageUrls={current.imageUrls}
      />
      <section className="flex flex-col items-center gap-3 rounded-2xl bg-white p-6 text-center">
        <h2 className="text-xl font-bold">Write a letter of your own</h2>
        <p>Choose stationery and a handwriting font, and send it to someone you love.</p>
        <Link to="/write" className={CTA}>
          Write your own letter
        </Link>
      </section>
    </div>
  );
}
