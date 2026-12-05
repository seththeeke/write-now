import { useState, type ReactNode, type SubmitEvent } from "react";
import { useUpdateMe } from "../../hooks/useAccount";
import type { MeResponse } from "../../models/account";
import { Button } from "../ui/Button";
import { TextField } from "../ui/TextField";

/** Name, email and plan. Premium details arrive with docs/specs/05-premium-experience-with-transaction.md. */
export function ProfileSection({ me }: { me: MeResponse }): ReactNode {
  const update = useUpdateMe();
  const [firstName, setFirstName] = useState(me.firstName ?? "");
  const [lastName, setLastName] = useState(me.lastName ?? "");
  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    update.mutate({ firstName: firstName.trim(), lastName: lastName.trim() });
  };
  return (
    <section aria-labelledby="profile-heading" className="rounded-2xl bg-white p-6">
      <h2 id="profile-heading" className="text-2xl font-bold">
        Profile
      </h2>
      <dl className="mt-4 grid gap-2 sm:grid-cols-[8rem_1fr]">
        <dt className="font-semibold">Email</dt>
        <dd className="break-all">{me.email}</dd>
        <dt className="font-semibold">Plan</dt>
        <dd>{me.tier === "PREMIUM" ? "Premium" : "Free"}</dd>
      </dl>
      <form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={submit}>
        <TextField
          label="First name"
          value={firstName}
          maxLength={50}
          autoComplete="given-name"
          onChange={(event) => {
            setFirstName(event.target.value);
          }}
        />
        <TextField
          label="Last name"
          value={lastName}
          maxLength={50}
          autoComplete="family-name"
          onChange={(event) => {
            setLastName(event.target.value);
          }}
        />
        <div className="flex items-center gap-3 sm:col-span-2">
          <Button type="submit" busy={update.isPending}>
            Save name
          </Button>
          <p role="status" className="text-ink/80">
            {update.isSuccess
              ? "Saved."
              : update.isError
                ? "We could not save your name. Try again."
                : ""}
          </p>
        </div>
      </form>
    </section>
  );
}
