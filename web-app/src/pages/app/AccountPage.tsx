import type { ReactNode } from "react";
import { BlockedSendersSection } from "../../components/account/BlockedSendersSection";
import { DeleteAccountSection } from "../../components/account/DeleteAccountSection";
import { PreferencesSection } from "../../components/account/PreferencesSection";
import { ProfileSection } from "../../components/account/ProfileSection";
import { Spinner } from "../../components/ui/Spinner";
import { usePageMeta } from "../../hooks/usePageMeta";
import { PageTop } from "../../components/workspace/PageTop";
import { useSession } from "../../hooks/useSession";

/** `/account` (docs/specs/04-web-app.md section 2.9). */
export function AccountPage(): ReactNode {
  usePageMeta({
    title: "Account",
    description: "Your profile, email preferences and blocked senders.",
  });
  const session = useSession();
  if (session.status !== "signedIn") return <Spinner label="Loading your account" />;
  return (
    <div>
      <PageTop title="Account" />
      <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-6 sm:px-6">
        <ProfileSection key={session.me.id} me={session.me} />
        <PreferencesSection me={session.me} />
        <BlockedSendersSection />
        <DeleteAccountSection />
      </div>
    </div>
  );
}
