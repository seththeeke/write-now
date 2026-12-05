import type { ReactNode } from "react";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";

/** Confirms deleting the open letter (docs/specs/04-web-app.md section 2.5 rule 9). */
export function DeleteLetterDialog(props: {
  open: boolean;
  busy: boolean;
  onCancel: () => void;
  onDelete: () => void;
}): ReactNode {
  return (
    <Dialog
      open={props.open}
      title="Delete this letter?"
      onClose={props.onCancel}
      footer={
        <>
          <Button variant="secondary" onClick={props.onCancel}>
            Keep it
          </Button>
          <Button variant="danger" busy={props.busy} onClick={props.onDelete}>
            Delete letter
          </Button>
        </>
      }
    >
      <p>The letter and its photos are deleted for good.</p>
    </Dialog>
  );
}
