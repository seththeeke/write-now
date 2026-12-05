import type { ReactNode } from "react";
import { useUpdateMe } from "../../hooks/useAccount";
import type { EmailPreferences, MeResponse } from "../../models/account";
import { Switch } from "../ui/Switch";

const LABELS: Record<keyof EmailPreferences, string> = {
  emailOnShareConfirmation: "Email me when I share a letter",
  emailOnReceived: "Email me when someone sends me a letter",
  emailOnOpened: "Email me when my letter is opened",
};

/** Email preferences, each saved as it changes. Push settings arrive with docs/specs/08-push-notifications.md. */
export function PreferencesSection({ me }: { me: MeResponse }): ReactNode {
  const update = useUpdateMe();
  return (
    <section aria-labelledby="preferences-heading" className="rounded-2xl bg-white p-6">
      <h2 id="preferences-heading" className="text-2xl font-bold">
        Email preferences
      </h2>
      <div className="mt-4 flex flex-col gap-2">
        {(Object.keys(LABELS) as (keyof EmailPreferences)[]).map((key) => (
          <Switch
            key={key}
            label={LABELS[key]}
            checked={me.preferences[key]}
            disabled={update.isPending}
            onChange={(checked) => {
              update.mutate({ [key]: checked });
            }}
          />
        ))}
      </div>
      {update.isError ? (
        <p role="alert" className="mt-2 text-danger">
          We could not save that change. Try again.
        </p>
      ) : null}
    </section>
  );
}
