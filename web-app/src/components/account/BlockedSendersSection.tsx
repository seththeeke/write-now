import type { ReactNode } from "react";
import { useBlocks, useUnblock } from "../../hooks/useAccount";
import { Button } from "../ui/Button";
import { ErrorState } from "../ui/ErrorState";
import { Skeleton } from "../ui/Skeleton";

/** Blocked senders with Unblock (docs/specs/04-web-app.md section 2.9 rule 1). The menu links here as `#blocked`. */
export function BlockedSendersSection(): ReactNode {
  const blocks = useBlocks();
  const unblock = useUnblock();
  const list = blocks.data?.blocks ?? [];
  return (
    <section
      id="blocked"
      aria-labelledby="blocked-heading"
      className="scroll-mt-24 rounded-2xl bg-white p-6"
    >
      <h2 id="blocked-heading" className="text-2xl font-bold">
        Blocked senders
      </h2>
      <p className="mt-1 text-ink/80">
        Letters from people you block stay out of your inbox, and they are not told.
      </p>
      <div className="mt-4">
        {blocks.isPending ? (
          <Skeleton className="h-11 w-full" />
        ) : blocks.isError ? (
          <ErrorState
            message="We could not load your blocked senders."
            onRetry={() => {
              void blocks.refetch();
            }}
          />
        ) : list.length === 0 ? (
          <p>You have not blocked anyone.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {list.map((block) => (
              <li
                key={block.accountId}
                className="flex flex-wrap items-center justify-between gap-3"
              >
                <span className="break-all">{block.name}</span>
                <Button
                  variant="secondary"
                  aria-label={`Unblock ${block.name}`}
                  busy={unblock.isPending && unblock.variables === block.accountId}
                  onClick={() => {
                    unblock.mutate(block.accountId);
                  }}
                >
                  Unblock
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {unblock.isError ? (
        <p role="alert" className="mt-2 text-danger">
          We could not unblock that sender. Try again.
        </p>
      ) : null}
    </section>
  );
}
