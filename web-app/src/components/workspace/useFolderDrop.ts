import { useState, type DragEvent } from "react";
import { bulkMessage, useMoveLetters } from "../../hooks/useLetterActions";
import { draggedLetters, LETTERS_DRAG } from "../library/browserContext";
import { useToast } from "../ui/Toast";

export interface FolderDrop {
  /** The folder a drag is over, highlighted as the drop target. */
  over: string | null;
  targetProps: (
    id: string,
    name: string,
  ) => {
    onDragOver: (event: DragEvent) => void;
    onDragLeave: () => void;
    onDrop: (event: DragEvent) => void;
  };
}

/**
 * Sidebar folders as drop targets for letters dragged from the library
 * (docs/specs/10-web-experience.md section 2.5 rule 5): the folder under the drag
 * highlights, and a drop files the letters there, or unfiles them on Unfiled.
 */
export function useFolderDrop(): FolderDrop {
  const move = useMoveLetters();
  const notify = useToast();
  const [over, setOver] = useState<string | null>(null);
  const carriesLetters = (event: DragEvent): boolean =>
    [...event.dataTransfer.types].includes(LETTERS_DRAG);
  const targetProps = (id: string, name: string) => ({
    onDragOver: (event: DragEvent) => {
      if (!carriesLetters(event)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      setOver(id);
    },
    onDragLeave: () => {
      setOver((current) => (current === id ? null : current));
    },
    onDrop: (event: DragEvent) => {
      event.preventDefault();
      setOver(null);
      const ids = draggedLetters(event.dataTransfer);
      if (ids.length === 0) return;
      move.mutate(
        { ids, folderId: id === "none" ? null : id },
        {
          onSuccess: (result) => {
            const { message, tone } = bulkMessage("move", ids.length, result, name);
            notify(message, tone);
          },
        },
      );
    },
  });
  return { over, targetProps };
}
