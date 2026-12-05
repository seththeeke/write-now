import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { formatSendAt } from "../../components/library/badges";
import { ListSkeleton } from "../../components/library/ListSkeleton";
import { Button } from "../../components/ui/Button";
import { cx, FOCUS_RING } from "../../components/ui/classes";
import { Dialog } from "../../components/ui/Dialog";
import { EmptyState } from "../../components/ui/EmptyState";
import { ErrorState } from "../../components/ui/ErrorState";
import { useCancelScheduledShare, useScheduledShares } from "../../hooks/useLibrary";
import { usePageMeta } from "../../hooks/usePageMeta";
import { PageTop } from "../../components/workspace/PageTop";
import type { ScheduledShare } from "../../models/library";

const MODES: Record<ScheduledShare["mode"], string> = {
  LINK: "by link",
  SECRET_CODE: "sealed with a code",
  QR_CODE: "as a QR code",
};

/** `/scheduled` (docs/specs/04-web-app.md section 2.7 rule 4): pending shares in the reader's time zone. */
export function ScheduledPage(): ReactNode {
  usePageMeta({ title: "Scheduled", description: "Letters scheduled to send later." });
  const shares = useScheduledShares();
  const cancel = useCancelScheduledShare();
  const [confirming, setConfirming] = useState<ScheduledShare | null>(null);
  const list = shares.data?.shares ?? [];
  return (
    <div>
      <PageTop title="Scheduled" />
      <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
        <div className="mt-6">
          {shares.isPending ? (
            <ListSkeleton label="Loading your scheduled letters" />
          ) : shares.isError ? (
            <ErrorState
              message="We could not load your scheduled letters."
              onRetry={() => {
                void shares.refetch();
              }}
            />
          ) : list.length === 0 ? (
            <EmptyState
              title="Nothing scheduled"
              message="Schedule a letter from its share options to send it on a date you choose."
              action={
                <Link
                  to="/library"
                  className={cx(
                    "rounded-full bg-primary px-5 py-3 font-semibold text-white",
                    FOCUS_RING,
                  )}
                >
                  Go to your letters
                </Link>
              }
            />
          ) : (
            <ul className="flex flex-col gap-3">
              {list.map((share) => (
                <li
                  key={share.letterId}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4"
                >
                  <div>
                    <h2 className="text-lg font-bold">
                      {share.title.length > 0 ? share.title : "Untitled letter"}
                    </h2>
                    <p className="text-ink/80">
                      Sends {formatSendAt(share)} {MODES[share.mode]}
                      {share.receiverEmail === undefined ? "" : ` to ${share.receiverEmail}`}
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setConfirming(share);
                    }}
                  >
                    Cancel
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <Dialog
          open={confirming !== null}
          title="Cancel scheduled share"
          onClose={() => {
            setConfirming(null);
          }}
          footer={
            <>
              <Button
                variant="secondary"
                onClick={() => {
                  setConfirming(null);
                }}
              >
                Keep it
              </Button>
              <Button
                variant="danger"
                busy={cancel.isPending}
                onClick={() => {
                  if (confirming === null) return;
                  cancel.mutate(confirming.letterId, {
                    onSuccess: () => {
                      setConfirming(null);
                    },
                  });
                }}
              >
                Cancel share
              </Button>
            </>
          }
        >
          <p>The letter stays in your library as a draft and is not sent.</p>
          {cancel.error === null ? null : (
            <p role="alert" className="mt-2 text-danger">
              {cancel.error.message}
            </p>
          )}
        </Dialog>
      </div>
    </div>
  );
}
