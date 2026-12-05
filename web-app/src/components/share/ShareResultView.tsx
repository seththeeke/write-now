import { useState, type ReactNode } from "react";
import type { ScheduledShare } from "../../models/library";
import type { ShareResult } from "../../models/share";
import { formatSendAt } from "../library/badges";
import { Button } from "../ui/Button";
import { cx, FOCUS_RING } from "../ui/classes";

/** What a share made (docs/specs/04-web-app.md section 2.8 rule 2): the link, the code or the QR image. */
export function ShareResultView({
  result,
  scheduled,
}: {
  result: ShareResult | undefined;
  scheduled: ScheduledShare | undefined;
}): ReactNode {
  const [copied, setCopied] = useState(false);
  if (scheduled !== undefined) {
    return <p>Scheduled. It sends {formatSendAt(scheduled)}.</p>;
  }
  if (result === undefined) return null;
  return (
    <div className="flex flex-col gap-4">
      <p>Your letter is shared.</p>
      <div className="flex flex-wrap items-center gap-2">
        <code className="min-w-0 flex-1 rounded-lg bg-ink/5 p-2 break-all">{result.url}</code>
        <Button
          variant="secondary"
          onClick={() => {
            void navigator.clipboard.writeText(result.url).then(() => {
              setCopied(true);
            });
          }}
        >
          {copied ? "Copied" : "Copy link"}
        </Button>
      </div>
      {result.letterCode === undefined ? null : (
        <div>
          <p>Send them this code yourself; it opens the letter:</p>
          <p
            className="mt-2 text-center font-mono text-3xl tracking-[0.3em]"
            aria-label={`Secret code ${result.letterCode.split("").join(" ")}`}
          >
            {result.letterCode}
          </p>
        </div>
      )}
      {result.qrUrl === undefined ? null : (
        <div className="flex flex-col items-center gap-2">
          <img src={result.qrUrl} alt="QR code that opens the letter" className="size-48" />
          <a
            href={result.qrUrl}
            download="writenow-letter-qr.png"
            className={cx("text-primary underline", FOCUS_RING)}
          >
            Download the QR code
          </a>
        </div>
      )}
      {result.previousRecipient === undefined ? null : (
        <p className="text-ink/80">{result.previousRecipient} can no longer open it.</p>
      )}
    </div>
  );
}
