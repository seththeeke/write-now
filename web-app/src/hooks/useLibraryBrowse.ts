import { useEffect, useState } from "react";
import { isDraft } from "../components/library/badges";
import type { LetterSummary, ScheduledShare } from "../models/library";
import { useLetters } from "./useLibrary";

export type Filter = "all" | "drafts" | "shared";
export type SortKey = "edited" | "created" | "title";
export type View = "grid" | "list";
export interface Sort {
  key: SortKey;
  descending: boolean;
}

export const VIEW_KEY = "writenow:view";
const RECENT = 6;

/** The kept grid or list choice; a blocked store reads as the grid. */
export function readView(store: Pick<Storage, "getItem"> = window.localStorage): View {
  try {
    return store.getItem(VIEW_KEY) === "list" ? "list" : "grid";
  } catch {
    return "grid";
  }
}

/** The words of a search, lowercased; empty when the search is blank. */
export const searchTerms = (query: string): string[] =>
  query
    .toLowerCase()
    .split(/\s+/)
    .filter((term) => term.length > 0);

/** True when every word of the search appears in the letter's title or preview. */
export function matches(letter: LetterSummary, terms: readonly string[]): boolean {
  const text = `${letter.title} ${letter.preview}`.toLowerCase();
  return terms.every((term) => text.includes(term));
}

const COMPARE: Record<SortKey, (a: LetterSummary, b: LetterSummary) => number> = {
  edited: (a, b) => a.lastModifiedTimestamp - b.lastModifiedTimestamp,
  created: (a, b) => a.createdTimestamp - b.createdTimestamp,
  title: (a, b) => b.title.localeCompare(a.title),
};

/** Sorts letters; descending puts the newest, or A for titles, first. */
export function sortLetters(letters: LetterSummary[], sort: Sort): LetterSummary[] {
  const compare = COMPARE[sort.key];
  return [...letters].sort((a, b) => (sort.descending ? compare(b, a) : compare(a, b)));
}

export interface LibraryBrowse {
  letters: ReturnType<typeof useLetters>;
  shown: LetterSummary[];
  recent: LetterSummary[];
  terms: string[];
  filter: Filter;
  setFilter: (filter: Filter) => void;
  sort: Sort;
  setSort: (sort: Sort) => void;
  query: string;
  setQuery: (query: string) => void;
  view: View;
  setView: (view: View) => void;
}

/**
 * What the library shows (docs/specs/10-web-experience.md section 2.5 rules 1 to 3):
 * the folder's letters, filtered, searched and sorted, and the six edited last. A
 * search covers every letter, so it loads the remaining pages of the whole library.
 */
export function useLibraryBrowse(
  folder: string,
  pending: ReadonlyMap<string, ScheduledShare>,
): LibraryBrowse {
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>({ key: "edited", descending: true });
  const [query, setQuery] = useState("");
  const [view, setViewState] = useState<View>(() => readView());
  const terms = searchTerms(query);
  const searching = terms.length > 0;
  const letters = useLetters(searching || folder === "all" ? undefined : folder);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = letters;
  useEffect(() => {
    if (searching && hasNextPage && !isFetchingNextPage) void fetchNextPage();
  }, [searching, hasNextPage, isFetchingNextPage, fetchNextPage]);
  const all = (letters.data?.pages ?? []).flatMap((page) => page.letters);
  const shown = sortLetters(
    all.filter((letter) => {
      if (!matches(letter, terms)) return false;
      if (filter === "all") return true;
      const draft = isDraft(letter.share) && !pending.has(letter.id);
      return filter === "drafts" ? draft : !draft;
    }),
    sort,
  );
  const recent =
    folder === "all" && !searching && filter === "all"
      ? sortLetters(all, { key: "edited", descending: true }).slice(0, RECENT)
      : [];
  const setView = (next: View): void => {
    setViewState(next);
    try {
      window.localStorage.setItem(VIEW_KEY, next);
    } catch {
      /* The choice lasts for this visit when the store is blocked. */
    }
  };
  return {
    letters,
    shown,
    recent,
    terms,
    filter,
    setFilter,
    sort,
    setSort,
    query,
    setQuery,
    view,
    setView,
  };
}
