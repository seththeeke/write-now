import { AnimatePresence, motion } from "motion/react";
import type { ReactNode } from "react";
import type { Folder } from "../../models/library";
import { useTransition } from "../../motion";
import { Button } from "../ui/Button";
import { cx, FOCUS_RING, TARGET } from "../ui/classes";
import { Dialog } from "../ui/Dialog";
import { FolderIcon } from "../ui/icons";
import { Menu } from "../ui/Menu";

const count = (n: number): string => (n === 1 ? "1 letter" : `${String(n)} letters`);

/** The folders letters can move to, Unfiled first. */
const destinations = (folders: readonly Folder[]): { id: string | null; name: string }[] => [
  { id: null, name: "Unfiled" },
  ...folders.map((folder) => ({ id: folder.id, name: folder.name })),
];

/** "Move to" from the keyboard and on touch (docs/specs/10-web-experience.md section 2.5 rule 5). */
export function MoveDialog({
  ids,
  folders,
  busy,
  onMove,
  onClose,
}: {
  ids: readonly string[];
  folders: readonly Folder[];
  busy: boolean;
  onMove: (folderId: string | null) => void;
  onClose: () => void;
}): ReactNode {
  return (
    <Dialog open title={`Move ${count(ids.length)} to`} onClose={onClose}>
      <ul className="flex flex-col gap-1">
        {destinations(folders).map((folder) => (
          <li key={folder.id ?? "none"}>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                onMove(folder.id);
              }}
              className={cx(
                "flex w-full items-center gap-3 rounded-control px-3 text-left hover:bg-blush",
                TARGET,
                FOCUS_RING,
              )}
            >
              <FolderIcon />
              {folder.name}
            </button>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}

/** Deleting asks once, for one letter or many (docs/specs/10-web-experience.md section 2.5 rule 6). */
export function DeleteLettersDialog({
  ids,
  name,
  busy,
  onDelete,
  onClose,
}: {
  ids: readonly string[];
  /** The title of the one letter being deleted. */
  name?: string;
  busy: boolean;
  onDelete: () => void;
  onClose: () => void;
}): ReactNode {
  const what = ids.length === 1 && name !== undefined ? name : count(ids.length);
  return (
    <Dialog
      open
      title={ids.length === 1 ? "Delete letter" : "Delete letters"}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="danger" busy={busy} onClick={onDelete}>
            Delete
          </Button>
        </>
      }
    >
      <p>Delete {what}? This cannot be undone, and shared links stop working.</p>
    </Dialog>
  );
}

/** The bar that slides up while letters are selected, with the count and what to do with them. */
export function ActionBar({
  ids,
  folders,
  onMove,
  onDelete,
  onClear,
}: {
  ids: readonly string[];
  folders: readonly Folder[];
  onMove: (folderId: string | null) => void;
  onDelete: () => void;
  onClear: () => void;
}): ReactNode {
  const transition = useTransition();
  return (
    <AnimatePresence>
      {ids.length === 0 ? null : (
        <motion.div
          role="region"
          aria-label="Selected letters"
          initial={{ y: 80, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 80, opacity: 0 }}
          transition={transition}
          className="fixed inset-x-4 bottom-24 z-30 mx-auto flex max-w-xl flex-wrap items-center gap-2 rounded-panel bg-ink px-4 py-2 text-white shadow-float sm:bottom-6"
        >
          <p className="mr-auto font-semibold" aria-live="polite">
            {count(ids.length)} selected
          </p>
          <Menu
            label="Move to"
            placement="above"
            triggerClassName="rounded-full px-4 font-medium hover:bg-white/15"
            items={destinations(folders).map((folder) => ({
              label: folder.name,
              onSelect: () => {
                onMove(folder.id);
              },
            }))}
          />
          <button
            type="button"
            onClick={onDelete}
            className={cx("rounded-full px-4 font-medium hover:bg-white/15", TARGET, FOCUS_RING)}
          >
            Delete
          </button>
          <button
            type="button"
            onClick={onClear}
            className={cx("rounded-full px-4 font-medium hover:bg-white/15", TARGET, FOCUS_RING)}
          >
            Clear
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
