import { useCallback, type ReactNode } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router";
import { LetterEditor, type EditableLetter } from "../../components/editor/LetterEditor";
import { ListSkeleton } from "../../components/library/ListSkeleton";
import { cx, FOCUS_RING } from "../../components/ui/classes";
import { ErrorState } from "../../components/ui/ErrorState";
import { NEW_DRAFT_KEY } from "../../hooks/autosave";
import { EMPTY_CONTENT, useLetter, useStoredDraft } from "../../hooks/useLetterEditing";
import { usePageMeta } from "../../hooks/usePageMeta";
import { DEFAULT_LETTER_FONT } from "../../letter/fonts";

/* Letters this page load created; history state alone survives a reload, which must load the letter. */
const createdThisSession = new Set<string>();

/**
 * `/write` starts a letter, optionally on `?stationery=<key>`, and `/write/<id>`
 * edits one (docs/specs/04-web-app.md section 2.5 rule 1). A letter created here
 * keeps its editor when the address gains its id.
 */
export function EditorPage(): ReactNode {
  usePageMeta({ title: "Write a letter", description: "Write a letter on WriteNow." });
  const { id } = useParams();
  const [search] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const createdHere =
    id !== undefined &&
    createdThisSession.has(id) &&
    (location.state as { created?: boolean } | null)?.created === true;
  const letter = useLetter(createdHere ? undefined : id);
  const draft = useStoredDraft(id ?? NEW_DRAFT_KEY, !createdHere);
  const onCreated = useCallback(
    (created: string) => {
      createdThisSession.add(created);
      void navigate(`/write/${encodeURIComponent(created)}`, {
        replace: true,
        state: { created: true },
      });
    },
    [navigate],
  );
  const onDeleted = useCallback(() => {
    void navigate("/library");
  }, [navigate]);

  if (letter.isError) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <ErrorState
          title="We could not open this letter"
          message="It may have been deleted, or it belongs to someone else."
          onRetry={() => {
            void letter.refetch();
          }}
        />
        <Link to="/library" className={cx("mt-4 inline-block text-primary underline", FOCUS_RING)}>
          Back to your letters
        </Link>
      </div>
    );
  }
  if (!createdHere && (draft.isPending || (id !== undefined && letter.isPending))) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10">
        <ListSkeleton label="Opening your letter" />
      </div>
    );
  }
  const base = letter.data;
  const kept = draft.data ?? undefined;
  const restored = kept?.changes;
  const initial: EditableLetter = {
    id: createdHere ? id : base?.id,
    revision: kept?.baseRevision ?? base?.revision ?? 0,
    title: restored?.title ?? base?.title ?? "",
    content: restored?.content ?? base?.content ?? EMPTY_CONTENT,
    fontFamily: restored?.fontFamily ?? base?.fontFamily ?? DEFAULT_LETTER_FONT,
    stationeryKey:
      restored?.stationeryKey ?? base?.stationeryKey ?? search.get("stationery") ?? undefined,
    imageUrls: base?.imageUrls ?? {},
    share: base?.share,
    restored,
  };
  return (
    <LetterEditor
      key={createdHere ? NEW_DRAFT_KEY : (id ?? NEW_DRAFT_KEY)}
      initial={initial}
      openShare={search.get("share") === "1"}
      onCreated={onCreated}
      onDeleted={onDeleted}
    />
  );
}
