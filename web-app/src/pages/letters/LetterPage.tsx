import { useState, type ReactNode } from "react";
import { Link, useParams } from "react-router";
import { SealedLetter } from "../../components/letters/SealedLetter";
import { LetterSurface } from "../../components/letter/LetterSurface";
import { ListSkeleton } from "../../components/library/ListSkeleton";
import { cx, FOCUS_RING } from "../../components/ui/classes";
import { ErrorState } from "../../components/ui/ErrorState";
import { useLetter } from "../../hooks/useLetterEditing";
import { usePageMeta } from "../../hooks/usePageMeta";

const LINK = cx("rounded-full bg-primary px-5 py-3 font-semibold text-white", FOCUS_RING);
const when = (time: number): string =>
  new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(time);

/**
 * `/letters/<id>`: a private letter for its author or recipient (docs/specs/04-web-app.md
 * section 2.9 rule 2). Its recipient opens a sealed letter with the code first.
 */
export function LetterPage(): ReactNode {
  const { id = "" } = useParams();
  const letter = useLetter(id);
  const [revealed, setRevealed] = useState(false);
  usePageMeta({ title: "A letter", description: "A letter on WriteNow." });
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
        <ErrorState
          title="This letter is not available"
          message="It may have been deleted, or it was shared with someone else."
          onRetry={() => {
            void letter.refetch();
          }}
        />
      </div>
    );
  }
  const current = letter.data;
  if (!current.isAuthor && current.share.locked) {
    return (
      <div className="px-4 py-10">
        <SealedLetter
          letter={current}
          onOpened={() => {
            setRevealed(true);
          }}
        />
      </div>
    );
  }
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-4 px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold break-words">
          {current.title.length > 0 ? current.title : "Untitled letter"}
        </h1>
        {current.isAuthor ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-ink/80">
              {current.readAt === undefined ? "Not opened yet" : `Opened ${when(current.readAt)}`}
            </p>
            <Link to={`/write/${encodeURIComponent(current.id)}`} className={LINK}>
              Edit
            </Link>
          </div>
        ) : null}
      </div>
      <div className={revealed ? "letter-reveal" : undefined}>
        <LetterSurface
          label={current.title.length > 0 ? current.title : "Your letter"}
          content={current.content}
          font={current.fontFamily}
          {...(current.stationeryKey === undefined ? {} : { stationeryKey: current.stationeryKey })}
          imageUrls={current.imageUrls}
        />
      </div>
    </div>
  );
}
