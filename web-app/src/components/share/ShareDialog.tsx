import { useState, type ReactNode } from "react";
import { useScheduleShare, useShareLetter } from "../../hooks/useSharing";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { ShareResultView } from "./ShareResultView";
import { ConfirmStep, HowStep, WhenStep, WhoStep, type Mode, type When, type Who } from "./steps";

const STEPS = ["who", "how", "when", "confirm"] as const;
type Step = (typeof STEPS)[number] | "result";
const MINUTE = 60_000;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MODE_NAMES: Record<Mode, string> = {
  LINK: "a link",
  SECRET_CODE: "a secret code",
  QR_CODE: "a QR code",
};

/** A later send is 15 minutes to a year ahead (docs/specs/03-backend.md section 2.10 rule 1). */
export function laterError(at: string, now: number = Date.now()): string | undefined {
  const time = new Date(at).getTime();
  if (Number.isNaN(time)) return "Choose a date and time.";
  if (time < now + 15 * MINUTE) return "Choose a time at least 15 minutes from now.";
  if (time > now + 365 * 24 * 60 * MINUTE) return "Choose a time within a year.";
  return undefined;
}

export interface ShareDialogProps {
  letterId: string;
  currentRecipient: string | undefined;
  onClose: () => void;
  onDone: () => void;
}

/** The share flow (docs/specs/04-web-app.md section 2.8): who, how, when, confirm, then the result. */
export function ShareDialog({
  letterId,
  currentRecipient,
  onClose,
  onDone,
}: ShareDialogProps): ReactNode {
  const [step, setStep] = useState<Step>("who");
  const [who, setWho] = useState<Who>({ kind: "email", email: "" });
  const [mode, setMode] = useState<Mode>("LINK");
  const [when, setWhen] = useState<When>({ kind: "now" });
  const [notify, setNotify] = useState(true);
  const share = useShareLetter(letterId);
  const schedule = useScheduleShare(letterId);
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const email = who.kind === "email" ? who.email.trim().toLowerCase() : undefined;
  const chosen: Mode = who.kind === "anyone" && mode === "SECRET_CODE" ? "LINK" : mode;
  const whenError = when.kind === "later" ? laterError(when.at) : undefined;
  const ready =
    step === "who"
      ? who.kind === "anyone" || EMAIL.test(email ?? "")
      : step !== "when" || whenError === undefined;
  const replaced =
    currentRecipient !== undefined && currentRecipient !== email ? currentRecipient : undefined;
  const request = {
    mode: chosen,
    visibility: who.kind === "anyone" ? ("PUBLIC" as const) : ("PRIVATE" as const),
    ...(email === undefined ? {} : { receiverEmail: email }),
    notifyReceiver: email !== undefined && notify,
  };
  const failure = share.error ?? schedule.error;
  const index = STEPS.indexOf(step as (typeof STEPS)[number]);
  const submit = (): void => {
    const done = {
      onSuccess: () => {
        setStep("result");
      },
    };
    if (when.kind === "now") share.mutate(request, done);
    else schedule.mutate({ ...request, sendAt: when.at, timeZone }, done);
  };
  const summary = `Share ${email === undefined ? "with anyone who has the link" : `with ${email}`} by ${MODE_NAMES[chosen]}, ${when.kind === "now" ? "now" : `on ${new Date(when.at).toLocaleString()}`}.`;
  return (
    <Dialog
      open
      title={step === "result" ? "Shared" : "Share your letter"}
      onClose={onClose}
      footer={
        step === "result" ? (
          <Button onClick={onDone}>Done</Button>
        ) : (
          <>
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            {index > 0 ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setStep(STEPS[index - 1] ?? "who");
                }}
              >
                Back
              </Button>
            ) : null}
            {step === "confirm" ? (
              <Button busy={share.isPending || schedule.isPending} onClick={submit}>
                {when.kind === "now" ? "Share" : "Schedule"}
              </Button>
            ) : (
              <Button
                disabled={!ready}
                onClick={() => {
                  setStep(STEPS[index + 1] ?? "confirm");
                }}
              >
                Next
              </Button>
            )}
          </>
        )
      }
    >
      {step === "who" ? <WhoStep who={who} current={replaced} onChange={setWho} /> : null}
      {step === "how" ? (
        <HowStep mode={chosen} anyone={who.kind === "anyone"} onChange={setMode} />
      ) : null}
      {step === "when" ? (
        <WhenStep
          when={when}
          timeZone={timeZone}
          {...(whenError === undefined || (when.kind === "later" && when.at === "")
            ? {}
            : { error: whenError })}
          onChange={setWhen}
        />
      ) : null}
      {step === "confirm" ? (
        <ConfirmStep
          summary={summary}
          canNotify={email !== undefined}
          notify={notify}
          onNotify={setNotify}
        />
      ) : null}
      {step === "result" ? <ShareResultView result={share.data} scheduled={schedule.data} /> : null}
      {failure === null || step === "result" ? null : (
        <p role="alert" className="mt-3 text-danger">
          {failure.message}
        </p>
      )}
    </Dialog>
  );
}
