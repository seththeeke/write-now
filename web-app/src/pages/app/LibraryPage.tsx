import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { isDraft, shareBadge } from "../../components/library/badges";
import { FolderPanel, type FolderChoice } from "../../components/library/FolderPanel";
import { LetterCard } from "../../components/library/LetterCard";
import { ListSkeleton } from "../../components/library/ListSkeleton";
import { Button } from "../../components/ui/Button";
import { cx, FOCUS_RING, TARGET } from "../../components/ui/classes";
import { EmptyState } from "../../components/ui/EmptyState";
import { ErrorState } from "../../components/ui/ErrorState";
import { Select } from "../../components/ui/Select";
import { useFolders, useLetters, useMoveLetter, useScheduledShares } from "../../hooks/useLibrary";
import { usePageMeta } from "../../hooks/usePageMeta";

type Filter = "all" | "drafts" | "shared";
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "drafts", label: "Drafts" },
  { id: "shared", label: "Shared" },
];

const WRITE = (
  <Link
    to="/write"
    className={cx("rounded-full bg-primary px-5 py-3 font-semibold text-white", FOCUS_RING)}
  >
    Write a letter
  </Link>
);

/** `/library` (docs/specs/04-web-app.md section 2.7): the user's letters, filtered, sorted and filed in folders. */
export function LibraryPage(): ReactNode {
  usePageMeta({ title: "Your letters", description: "Your WriteNow library." });
  const [folder, setFolder] = useState<FolderChoice>("all");
  const [filter, setFilter] = useState<Filter>("all");
  const [sortBy, setSortBy] = useState<"edited" | "created">("edited");
  const letters = useLetters(folder === "all" ? undefined : folder);
  const folders = useFolders();
  const scheduled = useScheduledShares();
  const move = useMoveLetter();
  const pending = new Map((scheduled.data?.shares ?? []).map((share) => [share.letterId, share]));
  const shown = (letters.data?.pages ?? [])
    .flatMap((page) => page.letters)
    .filter((letter) => {
      if (filter === "all") return true;
      const draft = isDraft(letter.share) && !pending.has(letter.id);
      return filter === "drafts" ? draft : !draft;
    })
    .sort((a, b) =>
      sortBy === "edited"
        ? b.lastModifiedTimestamp - a.lastModifiedTimestamp
        : b.createdTimestamp - a.createdTimestamp,
    );
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-5xl font-semibold tracking-tight text-ink">
          Your letters
        </h1>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/scheduled"
            className={cx("rounded-full px-4 py-3 text-primary underline", FOCUS_RING)}
          >
            Scheduled
          </Link>
          <Link
            to="/import"
            className={cx("rounded-full px-4 py-3 text-primary underline", FOCUS_RING)}
          >
            Import a photo
          </Link>
          {WRITE}
        </div>
      </div>
      <div className="mt-6 grid gap-6 md:grid-cols-[14rem_1fr]">
        <FolderPanel folders={folders.data?.folders ?? []} selected={folder} onSelect={setFolder} />
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div role="group" aria-label="Show" className="flex gap-1 rounded-full bg-white p-1">
              {FILTERS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={filter === option.id}
                  className={cx(
                    "rounded-full px-4",
                    TARGET,
                    FOCUS_RING,
                    filter === option.id ? "bg-primary text-white" : "hover:bg-ink/5",
                  )}
                  onClick={() => {
                    setFilter(option.id);
                  }}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <Select
              label="Sort by"
              value={sortBy}
              options={[
                { value: "edited", label: "Last edited" },
                { value: "created", label: "Date created" },
              ]}
              onChange={(event) => {
                setSortBy(event.target.value === "created" ? "created" : "edited");
              }}
            />
          </div>
          {move.error === null ? null : (
            <p role="alert" className="text-danger">
              {move.error.message}
            </p>
          )}
          {letters.isPending ? (
            <ListSkeleton label="Loading your letters" />
          ) : letters.isError ? (
            <ErrorState
              message="We could not load your letters."
              onRetry={() => {
                void letters.refetch();
              }}
            />
          ) : shown.length === 0 ? (
            <EmptyState
              title={folder === "all" && filter === "all" ? "No letters yet" : "Nothing here"}
              message={
                folder === "all" && filter === "all"
                  ? "Letters you write appear here. Start your first one."
                  : "No letters match. Try another folder or filter."
              }
              action={WRITE}
            />
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {shown.map((letter) => (
                <li key={letter.id}>
                  <LetterCard
                    letter={letter}
                    badge={shareBadge(letter.share, pending.get(letter.id))}
                    folders={folders.data?.folders ?? []}
                    sortBy={sortBy}
                    onMove={(folderId) => {
                      move.mutate({ id: letter.id, folderId });
                    }}
                  />
                </li>
              ))}
            </ul>
          )}
          {letters.hasNextPage ? (
            <Button
              variant="secondary"
              busy={letters.isFetchingNextPage}
              onClick={() => {
                void letters.fetchNextPage();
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
