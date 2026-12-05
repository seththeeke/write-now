import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { formatSendAt } from "../../components/library/badges";
import { ListSkeleton } from "../../components/library/ListSkeleton";
import { Button } from "../../components/ui/Button";
import { cx, FOCUS_RING } from "../../components/ui/classes";
import { Dialog } from "../../components/ui/Dialog";
import { ScheduleIcon } from "../../components/ui/icons";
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
      <div className="px-4 py-6 pb-32 sm:px-6">
        <div>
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
            <ul
              aria-label="Scheduled letters"
              className="grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] gap-5"
            >
              {list.map((share) => (
                <li
                  key={share.letterId}
                  className="relative flex flex-col gap-3 overflow-hidden rounded-card bg-white p-5 shadow-soft"
                >
                  <span aria-hidden="true" className="text-primary">
                    <ScheduleIcon />
                  </span>
                  <h2 className="font-display text-lg font-semibold break-words">
                    <Link
                      to={`/write/${encodeURIComponent(share.letterId)}`}
                      className={cx("rounded-control", FOCUS_RING)}
                    >
                      {share.title.length > 0 ? share.title : "Untitled letter"}
                    </Link>
                  </h2>
                  <p className="text-muted">
                    Sends {formatSendAt(share)} {MODES[share.mode]}
                    {share.receiverEmail === undefined ? "" : ` to ${share.receiverEmail}`}
                  </p>
                  <Button
                    variant="secondary"
                    className="mt-auto self-start"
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
