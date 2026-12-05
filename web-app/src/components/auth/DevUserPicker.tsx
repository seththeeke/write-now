import type { ReactNode } from "react";
import type { DevUser } from "../../models/auth";
import { Button } from "../ui/Button";

/**
 * Signs in as a demo user on a developer machine (docs/specs/04-web-app.md section
 * 6 rule 2). Live builds have no dev users, so it renders nothing there.
 */
export function DevUserPicker({
  users,
  onPick,
}: {
  users: DevUser[];
  onPick: (user: DevUser) => void;
}): ReactNode {
  if (users.length === 0) return null;
  return (
    <section
      aria-labelledby="dev-users"
      className="flex flex-col gap-2 rounded-2xl border border-dashed border-primary p-4"
    >
      <h2 id="dev-users" className="font-bold">
        Local users
      </h2>
      <p className="text-sm">
        Development builds only: sign in as a seeded user without a password.
      </p>
      {users.map((user) => (
        <Button
          key={user.id}
          variant="secondary"
          onClick={() => {
            onPick(user);
          }}
        >
          {user.label}
        </Button>
      ))}
    </section>
  );
}
