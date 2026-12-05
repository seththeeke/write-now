import { useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router";
import {
  useCreateFolder,
  useDeleteFolder,
  useFolders,
  useLetters,
  useRenameFolder,
} from "../../hooks/useLibrary";
import type { Folder } from "../../models/library";
import { FolderDialog } from "../library/FolderDialog";
import { Button } from "../ui/Button";
import { cx, FOCUS_RING, TARGET } from "../ui/classes";
import { Dialog } from "../ui/Dialog";
import { FolderIcon, PlusIcon } from "../ui/icons";
import { Menu } from "../ui/Menu";
import { useFolderDrop } from "./useFolderDrop";

type Editing =
  { kind: "create" } | { kind: "rename"; folder: Folder } | { kind: "delete"; folder: Folder };

/** Letters per folder once every page of the library has loaded; empty before. */
function useFolderCounts(): Map<string, number> {
  const letters = useLetters(undefined);
  const counts = new Map<string, number>();
  if (letters.data === undefined || letters.hasNextPage) return counts;
  for (const letter of letters.data.pages.flatMap((page) => page.letters)) {
    const key = letter.folderId ?? "none";
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

const ROW = cx(
  "flex flex-1 items-center gap-3 truncate rounded-control px-3 text-sm font-medium",
  TARGET,
  FOCUS_RING,
);

/**
 * The folder tree of the sidebar (docs/specs/10-web-experience.md section 2.4 rule 2):
 * Unfiled and each folder with its letter count, opening `/library?folder=<id>`,
 * with "New folder" and each folder's Rename and Delete.
 */
export function FolderTree({ collapsed = false }: { collapsed?: boolean }): ReactNode {
  const folders = useFolders();
  const counts = useFolderCounts();
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [editing, setEditing] = useState<Editing | null>(null);
  const create = useCreateFolder();
  const rename = useRenameFolder();
  const remove = useDeleteFolder();
  const drop = useFolderDrop();
  const current = location.pathname === "/library" ? params.get("folder") : null;
  const close = (): void => {
    setEditing(null);
    create.reset();
    rename.reset();
  };
  const rows: { id: string; name: string; folder?: Folder }[] = [
    { id: "none", name: "Unfiled" },
    ...(folders.data?.folders ?? []).map((folder) => ({
      id: folder.id,
      name: folder.name,
      folder,
    })),
  ];
  if (collapsed) return null;
  return (
    <nav aria-label="Folders" className="flex flex-col gap-1">
      <div className="flex items-center justify-between px-3 pt-2 pb-1">
        <span className="text-xs font-semibold tracking-wide text-muted uppercase">Folders</span>
        <button
          type="button"
          aria-label="New folder"
          title="New folder"
          onClick={() => {
            setEditing({ kind: "create" });
          }}
          className={cx(
            "inline-flex items-center justify-center rounded-full text-muted hover:bg-white hover:text-ink",
            TARGET,
            FOCUS_RING,
          )}
        >
          <PlusIcon />
        </button>
      </div>
      <ul className="flex flex-col gap-0.5">
        {rows.map((row) => (
          <li key={row.id} className="group flex items-center">
            <Link
              to={`/library?folder=${encodeURIComponent(row.id)}`}
              aria-current={current === row.id ? "page" : undefined}
              {...drop.targetProps(row.id, row.name)}
              className={cx(
                ROW,
                drop.over === row.id
                  ? "bg-rose text-ink ring-2 ring-primary"
                  : current === row.id
                    ? "bg-white text-primary-strong shadow-soft"
                    : "text-ink hover:bg-white/70",
              )}
            >
              <FolderIcon />
              <span className="flex-1 truncate">{row.name}</span>
              {counts.has(row.id) ? (
                <span className="text-xs text-muted tabular-nums">{counts.get(row.id)}</span>
              ) : null}
            </Link>
            {row.folder === undefined ? null : (
              <Menu
                label={`Folder actions for ${row.name}`}
                trigger="..."
                triggerClassName="inline-flex items-center rounded-full px-2 text-muted hover:bg-white"
                items={[
                  {
                    label: "Rename",
                    onSelect: () => {
                      setEditing({ kind: "rename", folder: row.folder as Folder });
                    },
                  },
                  {
                    label: "Delete",
                    tone: "danger",
                    onSelect: () => {
                      setEditing({ kind: "delete", folder: row.folder as Folder });
                    },
                  },
                ]}
              />
            )}
          </li>
        ))}
      </ul>
      {editing?.kind === "create" ? (
        <FolderDialog
          open
          title="New folder"
          busy={create.isPending}
          {...(create.error === null ? {} : { error: create.error.message })}
          onClose={close}
          onSave={(name) => {
            create.mutate(name, {
              onSuccess: (folder) => {
                close();
                void navigate(`/library?folder=${encodeURIComponent(folder.id)}`);
              },
            });
          }}
        />
      ) : null}
      {editing?.kind === "rename" ? (
        <FolderDialog
          open
          title="Rename folder"
          initialName={editing.folder.name}
          busy={rename.isPending}
          {...(rename.error === null ? {} : { error: rename.error.message })}
          onClose={close}
          onSave={(name) => {
            rename.mutate({ id: editing.folder.id, name }, { onSuccess: close });
          }}
        />
      ) : null}
      {editing?.kind === "delete" ? (
        <Dialog
          open
          title="Delete folder"
          onClose={close}
          footer={
            <>
              <Button variant="secondary" onClick={close}>
                Cancel
              </Button>
              <Button
                variant="danger"
                busy={remove.isPending}
                onClick={() => {
                  remove.mutate(editing.folder.id, {
                    onSuccess: () => {
                      if (current === editing.folder.id) void navigate("/library");
                      close();
                    },
                  });
                }}
              >
                Delete folder
              </Button>
            </>
          }
        >
          <p>Delete {editing.folder.name}? Its letters stay in your library as unfiled letters.</p>
        </Dialog>
      ) : null}
    </nav>
  );
}
