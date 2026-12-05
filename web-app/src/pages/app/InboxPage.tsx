import type { ReactNode } from "react";
import { Link } from "react-router";
import { relativeTime } from "../../components/library/badges";
import { ListSkeleton } from "../../components/library/ListSkeleton";
import { Button } from "../../components/ui/Button";
import { cx, FOCUS_RING } from "../../components/ui/classes";
import { EmptyState } from "../../components/ui/EmptyState";
import { ErrorState } from "../../components/ui/ErrorState";
import { useInbox } from "../../hooks/useLibrary";
import { usePageMeta } from "../../hooks/usePageMeta";
import { PageTop } from "../../components/workspace/PageTop";
import type { InboxItem } from "../../models/library";

/** A received letter: sealed ones show as an envelope with the author and the code prompt. */
function InboxEntry({ letter }: { letter: InboxItem }): ReactNode {
  const title = letter.title.length > 0 ? letter.title : "Untitled letter";
  return (
    <Link
      to={`/letters/${encodeURIComponent(letter.id)}`}
      className={cx("flex h-full flex-col gap-2 rounded-2xl bg-white p-4 shadow-sm", FOCUS_RING)}
    >
      <p className="text-sm text-ink/70">
        From {letter.authorName}, {relativeTime(letter.sentTimestamp)}
      </p>
      <h2 className="text-lg font-bold break-words">{title}</h2>
      {letter.locked ? (
        <p className="flex items-center gap-2 font-semibold text-amber-900">
          <span aria-hidden="true" className="text-2xl">
            &#9993;
          </span>
          Enter the code to open
        </p>
      ) : (
        <p className="line-clamp-3 text-ink/80">{letter.preview}</p>
      )}
    </Link>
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
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <div className="mt-6 flex flex-col gap-4">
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
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
