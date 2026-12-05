import { useState, type ReactNode } from "react";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { TextField } from "../ui/TextField";

export interface FolderDialogProps {
  open: boolean;
  title: string;
  initialName?: string;
  busy: boolean;
  error?: string;
  onSave: (name: string) => void;
  onClose: () => void;
}

/** Names a new folder or renames one: 1 to 60 characters. */
export function FolderDialog({
  open,
  title,
  initialName = "",
  busy,
  error,
  onSave,
  onClose,
}: FolderDialogProps): ReactNode {
  const [name, setName] = useState(initialName);
  const trimmed = name.trim();
  const formId = `folder-form-${title.replace(/\W+/g, "-").toLowerCase()}`;
  return (
    <Dialog
      open={open}
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={formId} busy={busy} disabled={trimmed.length === 0}>
            Save
          </Button>
        </>
      }
    >
      <form
        id={formId}
        onSubmit={(event) => {
          event.preventDefault();
          if (trimmed.length > 0) onSave(trimmed);
        }}
      >
        <TextField
          label="Folder name"
          value={name}
          maxLength={60}
          {...(error === undefined ? {} : { error })}
          onChange={(event) => {
            setName(event.target.value);
          }}
        />
      </form>
    </Dialog>
  );
}
