import type { ReactNode } from "react";
import { Link } from "react-router";
import { relativeTime } from "../../components/library/badges";
import { ListSkeleton } from "../../components/library/ListSkeleton";
import { Button } from "../../components/ui/Button";
import { EnvelopeArt } from "../../components/art/EnvelopeArt";
import { Thumbnail } from "../../components/library/Thumbnail";
import { cx, EASE, FOCUS_RING } from "../../components/ui/classes";
import { EmptyState } from "../../components/ui/EmptyState";
import { ErrorState } from "../../components/ui/ErrorState";
import { useInbox } from "../../hooks/useLibrary";
import { usePageMeta } from "../../hooks/usePageMeta";
import { PageTop } from "../../components/workspace/PageTop";
import type { InboxItem } from "../../models/library";

/** A received letter as a thumbnail; a sealed one is an envelope with its author and the code prompt. */
function InboxEntry({ letter }: { letter: InboxItem }): ReactNode {
  const title = letter.title.length > 0 ? letter.title : "Untitled letter";
  return (
    <article
      className={cx(
        "group relative flex h-full flex-col overflow-hidden rounded-card bg-white shadow-soft hover:-translate-y-0.5 hover:shadow-lift",
        EASE,
      )}
    >
      {letter.locked ? (
        <div aria-hidden="true" className="flex h-36 items-center justify-center bg-blush">
          <EnvelopeArt className="w-28" />
        </div>
      ) : (
        <Thumbnail letter={letter} />
      )}
      <div className="flex flex-1 flex-col gap-1 p-4">
        <h2 className="font-display text-lg font-semibold break-words">
          <Link
            to={`/letters/${encodeURIComponent(letter.id)}`}
            className={cx("after:absolute after:inset-0 after:content-['']", FOCUS_RING)}
          >
            {title}
          </Link>
        </h2>
        <p className="text-sm text-muted">
          From {letter.authorName}, {relativeTime(letter.sentTimestamp)}
        </p>
        {letter.locked ? (
          <p className="mt-auto pt-2 font-semibold text-warning">Enter the code to open</p>
        ) : null}
      </div>
    </article>
  );
}

/** `/inbox` (docs/specs/04-web-app.md section 2.7 rule 3): letters others sent the user, newest first. */
export function InboxPage(): ReactNode {
  usePageMeta({ title: "Inbox", description: "Letters sent to you on WriteNow." });
  const inbox = useInbox();
  const letters = (inbox.data?.pages ?? []).flatMap((page) => page.letters);
  return (
    <div>
      <PageTop title="Inbox" />
      <div className="px-4 py-6 pb-32 sm:px-6">
        <div className="flex flex-col gap-4">
          {inbox.isPending ? (
            <ListSkeleton label="Loading your inbox" />
          ) : inbox.isError ? (
            <ErrorState
              message="We could not load your inbox."
              onRetry={() => {
                void inbox.refetch();
              }}
            />
          ) : letters.length === 0 ? (
            <EmptyState
              title="Your inbox is empty"
              message="Letters people send you appear here. Write one to someone and start the conversation."
              action={
                <Link
                  to="/write"
                  className={cx(
                    "rounded-full bg-primary px-5 py-3 font-semibold text-white",
                    FOCUS_RING,
                  )}
                >
                  Write a letter
                </Link>
              }
            />
          ) : (
            <ul
              aria-label="Letters"
              className="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-5"
            >
              {letters.map((letter) => (
                <li key={letter.id}>
                  <InboxEntry letter={letter} />
                </li>
              ))}
            </ul>
          )}
          {inbox.hasNextPage ? (
            <Button
              variant="secondary"
              busy={inbox.isFetchingNextPage}
              onClick={() => {
                void inbox.fetchNextPage();
              }}
            >
              Load more letters
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
