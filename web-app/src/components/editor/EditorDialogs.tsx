import type { ReactNode } from "react";
import { ShareDialog } from "../share/ShareDialog";
import { DeleteLetterDialog } from "./DeleteLetterDialog";

export type EditorDialog = "share" | "delete" | null;

export interface EditorDialogsProps {
  dialog: EditorDialog;
  /** Undefined until the letter's first save creates it. */
  letterId: string | undefined;
  recipient: string | undefined;
  deleting: boolean;
  onClose: () => void;
  onDelete: () => void;
  /** Leaves the editor for the library, after a share or a delete. */
  onDone: () => void;
}

/** The editor's share flow and delete confirmation (docs/specs/04-web-app.md section 2.5 rule 9). */
export function EditorDialogs(props: EditorDialogsProps): ReactNode {
  if (props.dialog === "share" && props.letterId !== undefined) {
    return (
      <ShareDialog
        letterId={props.letterId}
        currentRecipient={props.recipient}
        onClose={props.onClose}
        onDone={props.onDone}
      />
    );
  }
  return (
    <DeleteLetterDialog
      open={props.dialog === "delete"}
      busy={props.deleting}
      onCancel={props.onClose}
      onDelete={props.onDelete}
    />
  );
}
