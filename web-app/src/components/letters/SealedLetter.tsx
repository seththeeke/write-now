import { useState, type ReactNode } from "react";
import { useUnlockLetter } from "../../hooks/useSharing";
import type { LetterResponse } from "../../models/library";
import { Button } from "../ui/Button";
import { TextField } from "../ui/TextField";

/** A sealed letter's envelope and code form (docs/specs/04-web-app.md section 2.9 rule 2). */
export function SealedLetter({
  letter,
  onOpened,
}: {
  letter: LetterResponse;
  onOpened: () => void;
}): ReactNode {
  const [code, setCode] = useState("");
  const unlock = useUnlockLetter(letter.id);
  const message =
    unlock.error === null
      ? undefined
      : "code" in unlock.error && unlock.error.code === "RATE_LIMITED"
        ? unlock.error.message
        : "That code does not open this letter. Check it and try again.";
  return (
    <section
      aria-label="Sealed letter"
      className="mx-auto flex max-w-md flex-col items-center gap-4 rounded-2xl bg-white p-8 text-center shadow-sm"
    >
      <span aria-hidden="true" className="text-7xl text-amber-800">
        &#9993;
      </span>
      <h1 className="text-2xl font-bold">
        {letter.title.length > 0 ? letter.title : "A letter for you"}
      </h1>
      <p>This letter is sealed. Enter the code its author gave you to open it.</p>
      <form
        className="flex w-full flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (code.trim().length > 0) unlock.mutate(code.trim(), { onSuccess: onOpened });
        }}
      >
        <TextField
          label="Code"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          value={code}
          {...(message === undefined ? {} : { error: message })}
          onChange={(event) => {
            setCode(event.target.value);
          }}
        />
        <Button type="submit" busy={unlock.isPending} disabled={code.trim().length === 0}>
          Open the letter
        </Button>
      </form>
    </section>
  );
}
