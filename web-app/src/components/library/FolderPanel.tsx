import { useState, type ReactNode } from "react";
import { useCreateFolder, useDeleteFolder, useRenameFolder } from "../../hooks/useLibrary";
import type { Folder } from "../../models/library";
import { Button } from "../ui/Button";
import { cx, FOCUS_RING, TARGET } from "../ui/classes";
import { Dialog } from "../ui/Dialog";
import { Menu } from "../ui/Menu";
import { Select } from "../ui/Select";
import { FolderDialog } from "./FolderDialog";

/** `all`, `none` (unfiled) or a folder id. */
export type FolderChoice = string;

export interface FolderPanelProps {
  folders: Folder[];
  selected: FolderChoice;
  onSelect: (choice: FolderChoice) => void;
}

type Editing =
  { kind: "create" } | { kind: "rename"; folder: Folder } | { kind: "delete"; folder: Folder };

/**
 * Folders (docs/specs/04-web-app.md section 2.7 rule 2): a sidebar on wide
 * screens and a select on small ones, with create, rename and delete.
 */
export function FolderPanel({ folders, selected, onSelect }: FolderPanelProps): ReactNode {
  const [editing, setEditing] = useState<Editing | null>(null);
  const create = useCreateFolder();
  const rename = useRenameFolder();
  const remove = useDeleteFolder();
  const close = (): void => {
    setEditing(null);
    create.reset();
    rename.reset();
  };
  const deleting = editing?.kind === "delete" ? editing.folder : null;
  const choices = [
    { value: "all", label: "All letters" },
    { value: "none", label: "Unfiled" },
    ...folders.map((folder) => ({ value: folder.id, label: folder.name })),
  ];
  return (
    <nav aria-label="Folders" className="flex flex-col gap-3">
      <div className="md:hidden">
        <Select
          label="Folder"
          options={choices}
          value={selected}
          onChange={(event) => {
            onSelect(event.target.value);
          }}
        />
      </div>
      <ul className="hidden flex-col gap-1 md:flex">
        {choices.map((choice) => {
          const folder = folders.find((candidate) => candidate.id === choice.value);
          return (
            <li key={choice.value} className="flex items-center gap-1">
              <button
                type="button"
                aria-current={selected === choice.value ? "true" : undefined}
                className={cx(
                  "flex-1 rounded-lg px-3 text-left",
                  TARGET,
                  FOCUS_RING,
                  selected === choice.value
                    ? "bg-primary/10 font-semibold text-primary"
                    : "hover:bg-ink/5",
                )}
                onClick={() => {
                  onSelect(choice.value);
                }}
              >
                {choice.label}
              </button>
              {folder === undefined ? null : (
                <Menu
                  label={`Folder actions for ${folder.name}`}
                  trigger="..."
                  items={[
                    {
                      label: "Rename",
                      onSelect: () => {
                        setEditing({ kind: "rename", folder });
                      },
                    },
                    {
                      label: "Delete",
                      tone: "danger",
                      onSelect: () => {
                        setEditing({ kind: "delete", folder });
                      },
                    },
                  ]}
                />
              )}
            </li>
          );
        })}
      </ul>
      <Button
        variant="secondary"
        onClick={() => {
          setEditing({ kind: "create" });
        }}
      >
        New folder
      </Button>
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
                onSelect(folder.id);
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
      {deleting === null ? null : (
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
                  remove.mutate(deleting.id, {
                    onSuccess: () => {
                      if (selected === deleting.id) onSelect("all");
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
          <p>Delete {deleting.name}? Its letters stay in your library as unfiled letters.</p>
        </Dialog>
      )}
    </nav>
  );
}
