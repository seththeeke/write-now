import { useEffect, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router";
import { BrowserContext } from "../../components/library/browserContext";
import { LetterBrowser, RecentRow } from "../../components/library/LetterBrowser";
import { ActionBar } from "../../components/library/LetterDialogs";
import { LibraryToolbar, ViewToggle } from "../../components/library/LibraryToolbar";
import { ListSkeleton } from "../../components/library/ListSkeleton";
import { useBrowserActions } from "../../components/library/useBrowserActions";
import { Button } from "../../components/ui/Button";
import { cx, FOCUS_RING } from "../../components/ui/classes";
import { EmptyState } from "../../components/ui/EmptyState";
import { ErrorState } from "../../components/ui/ErrorState";
import { PageTop } from "../../components/workspace/PageTop";
import { useFolders, useScheduledShares } from "../../hooks/useLibrary";
import { useLibraryBrowse } from "../../hooks/useLibraryBrowse";
import { useSelection } from "../../hooks/useSelection";
import { usePageMeta } from "../../hooks/usePageMeta";

const WRITE = (
  <Link
    to="/write"
    className={cx(
      "rounded-full bg-primary px-5 py-2.5 font-semibold text-white shadow-soft hover:bg-primary-strong",
      FOCUS_RING,
    )}
  >
    Write a letter
  </Link>
);

/**
 * `/library` (docs/specs/10-web-experience.md section 2.5): the user's letters as a
 * file browser, in the folder the sidebar chose, with search, selection and actions.
 */
export function LibraryPage(): ReactNode {
  usePageMeta({ title: "Your letters", description: "Your WriteNow library." });
  const [params] = useSearchParams();
  /* `all`, `none` (unfiled) or a folder id, chosen in the sidebar's folder tree. */
  const folder = params.get("folder") ?? "all";
  const folders = useFolders().data?.folders ?? [];
  const scheduled = useScheduledShares();
  const pending = new Map((scheduled.data?.shares ?? []).map((share) => [share.letterId, share]));
  const browse = useLibraryBrowse(folder, pending);
  const { letters, shown } = browse;
  const selection = useSelection(shown.map((letter) => letter.id));
  /* A selection belongs to the folder it was made in. */
  const { clear } = selection;
  useEffect(clear, [folder, clear]);
  const { browser, moveTo, dialogs } = useBrowserActions({
    selection,
    terms: browse.terms,
    folders,
    pending,
    sortKey: browse.sort.key,
    shown,
  });
  const folderName =
    folder === "none" ? "Unfiled" : folders.find((candidate) => candidate.id === folder)?.name;
  const untouched = folder === "all" && browse.filter === "all" && browse.terms.length === 0;
  return (
    <BrowserContext.Provider value={browser}>
      <PageTop
        title={folder === "all" ? "Your letters" : (folderName ?? "Folder")}
        crumbs={folder === "all" ? [] : [{ label: "Library", to: "/library" }]}
      >
        <ViewToggle view={browse.view} onView={browse.setView} />
        <Link
          to="/import"
          className={cx(
            "hidden rounded-full px-4 py-2.5 font-medium text-primary-strong hover:bg-blush sm:inline-block",
            FOCUS_RING,
          )}
        >
          Import a photo
        </Link>
        {WRITE}
      </PageTop>
      <div className="flex min-w-0 flex-col gap-6 px-4 py-6 pb-40 sm:px-6">
        <LibraryToolbar
          query={browse.query}
          onQuery={browse.setQuery}
          filter={browse.filter}
          onFilter={browse.setFilter}
          sort={browse.sort}
          onSort={browse.setSort}
        />
        <RecentRow letters={browse.recent} />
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
            title={untouched ? "No letters yet" : "Nothing here"}
            message={
              untouched
                ? "Letters you write appear here. Start your first one."
                : "No letters match. Try another folder, filter or search."
            }
            action={WRITE}
          />
        ) : (
          <section aria-labelledby="all-heading" className="flex flex-col gap-3">
            <h2
              id="all-heading"
              className="text-sm font-semibold tracking-wide text-muted uppercase"
            >
              {browse.terms.length > 0
                ? "Search results"
                : folder === "all"
                  ? "All letters"
                  : "Letters"}
            </h2>
            <LetterBrowser
              letters={shown}
              view={browse.view}
              sort={browse.sort}
              onSort={browse.setSort}
            />
          </section>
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
      <ActionBar
        ids={[...selection.ids]}
        folders={folders}
        onMove={(folderId) => {
          moveTo([...selection.ids], folderId);
        }}
        onDelete={() => {
          browser.requestDelete([...selection.ids]);
        }}
        onClear={selection.clear}
      />
      {dialogs}
    </BrowserContext.Provider>
  );
}
