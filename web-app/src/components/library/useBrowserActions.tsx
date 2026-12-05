import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router";
import {
  bulkMessage,
  useDeleteLetters,
  useMoveLetters,
  useRenameLetter,
  type BulkResult,
} from "../../hooks/useLetterActions";
import type { Selection } from "../../hooks/useSelection";
import type { Folder, LetterSummary, ScheduledShare } from "../../models/library";
import { useToast } from "../ui/Toast";
import type { Browser } from "./browserContext";
import { letterTitle } from "./browserContext";
import { DeleteLettersDialog, MoveDialog } from "./LetterDialogs";

/**
 * The library browser's actions (docs/specs/10-web-experience.md section 2.5 rules 4
 * to 6) and the dialogs they open: open, share, rename in place, move and delete.
 */
export function useBrowserActions(input: {
  selection: Selection;
  terms: readonly string[];
  folders: readonly Folder[];
  pending: ReadonlyMap<string, ScheduledShare>;
  sortKey: Browser["sortKey"];
  shown: readonly LetterSummary[];
}): {
  browser: Browser;
  moveTo: (ids: readonly string[], folderId: string | null) => void;
  dialogs: ReactNode;
} {
  const navigate = useNavigate();
  const notify = useToast();
  const [renaming, setRenaming] = useState<string | null>(null);
  const [moving, setMoving] = useState<readonly string[] | null>(null);
  const [deleting, setDeleting] = useState<readonly string[] | null>(null);
  const move = useMoveLetters();
  const rename = useRenameLetter();
  const remove = useDeleteLetters();
  const report = (verb: "move" | "delete", total: number, result: BulkResult, name?: string) => {
    const { message, tone } = bulkMessage(verb, total, result, name);
    notify(message, tone);
  };
  const moveTo = (ids: readonly string[], folderId: string | null): void => {
    const name = input.folders.find((folder) => folder.id === folderId)?.name;
    move.mutate(
      { ids, folderId },
      {
        onSuccess: (result) => {
          setMoving(null);
          input.selection.clear();
          report("move", ids.length, result, name);
        },
      },
    );
  };
  const browser: Browser = {
    ...input,
    renaming,
    open: (id, share = false) => {
      void navigate(`/write/${encodeURIComponent(id)}${share ? "?share=1" : ""}`);
    },
    startRename: setRenaming,
    finishRename: (letter, title) => {
      setRenaming(null);
      const next = title?.trim() ?? "";
      if (next.length === 0 || next === letter.title) return;
      rename.mutate(
        { id: letter.id, title: next },
        {
          onError: (error) => {
            notify(`Could not rename ${letterTitle(letter)}: ${error.message}`, "danger");
          },
        },
      );
    },
    requestMove: setMoving,
    requestDelete: setDeleting,
  };
  const one = deleting?.length === 1 ? input.shown.find((l) => l.id === deleting[0]) : undefined;
  const dialogs = (
    <>
      {moving === null ? null : (
        <MoveDialog
          ids={moving}
          folders={input.folders}
          busy={move.isPending}
          onMove={(folderId) => {
            moveTo(moving, folderId);
          }}
          onClose={() => {
            setMoving(null);
          }}
        />
      )}
      {deleting === null ? null : (
        <DeleteLettersDialog
          ids={deleting}
          {...(one === undefined ? {} : { name: letterTitle(one) })}
          busy={remove.isPending}
          onClose={() => {
            setDeleting(null);
          }}
          onDelete={() => {
            remove.mutate(deleting, {
              onSuccess: (result) => {
                setDeleting(null);
                input.selection.clear();
                report("delete", deleting.length, result);
              },
            });
          }}
        />
      )}
    </>
  );
  return { browser, moveTo, dialogs };
}
