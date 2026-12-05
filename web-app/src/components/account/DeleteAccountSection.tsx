import { useState, type ReactNode } from "react";
import { useDeleteAccount } from "../../hooks/useAccount";
import { DELETE_CONFIRMATION } from "../../models/account";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { TextField } from "../ui/TextField";

/** Delete account with a typed confirmation (docs/specs/04-web-app.md section 2.9 rule 1). */
export function DeleteAccountSection(): ReactNode {
  const remove = useDeleteAccount();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const close = () => {
    setOpen(false);
    setTyped("");
  };
  return (
    <section aria-labelledby="delete-heading" className="rounded-2xl bg-white p-6">
      <h2 id="delete-heading" className="text-2xl font-bold">
        Delete account
      </h2>
      <p className="mt-1 text-ink/80">
        Deleting your account removes your letters, folders and settings for good. Letters other
        people sent you stay with them.
      </p>
      <Button
        className="mt-4"
        variant="danger"
        onClick={() => {
          setOpen(true);
        }}
      >
        Delete account
      </Button>
      <Dialog
        open={open}
        title="Delete your account"
        onClose={close}
        footer={
          <>
            <Button variant="secondary" onClick={close}>
              Keep my account
            </Button>
            <Button
              variant="danger"
              disabled={typed.trim() !== DELETE_CONFIRMATION}
              busy={remove.isPending}
              onClick={() => {
                remove.mutate(undefined);
              }}
            >
              Delete forever
            </Button>
          </>
        }
      >
        <p>
          This cannot be undone. Your letters, scheduled shares, folders and blocked senders are
          deleted.
        </p>
        <TextField
          className="mt-3"
          label={`Type ${DELETE_CONFIRMATION} to confirm`}
          value={typed}
          autoComplete="off"
          onChange={(event) => {
            setTyped(event.target.value);
          }}
        />
        {remove.isError ? (
          <p role="alert" className="mt-2 text-danger">
            We could not delete your account. Try again.
          </p>
        ) : null}
      </Dialog>
    </section>
  );
}
