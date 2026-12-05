import { useId, type ReactNode } from "react";
import { cx, FOCUS_RING } from "../ui/classes";
import { Checkbox } from "../ui/Checkbox";
import { TextField } from "../ui/TextField";

export type Mode = "LINK" | "SECRET_CODE" | "QR_CODE";
export type Who = { kind: "anyone" } | { kind: "email"; email: string };
export type When = { kind: "now" } | { kind: "later"; at: string };

const MODES: { mode: Mode; label: string; explain: string }[] = [
  { mode: "LINK", label: "Link", explain: "Anyone you give the link to can open it." },
  {
    mode: "SECRET_CODE",
    label: "Secret code",
    explain: "It opens only with a code you send them yourself.",
  },
  {
    mode: "QR_CODE",
    label: "QR code",
    explain: "A code to print or show, which opens the letter when scanned.",
  },
];

function Choice(props: {
  name: string;
  checked: boolean;
  disabled?: boolean;
  label: string;
  explain: string;
  onChoose: () => void;
}): ReactNode {
  const id = useId();
  return (
    <label
      htmlFor={id}
      className={cx(
        "flex cursor-pointer gap-3 rounded-xl border p-3",
        props.checked ? "border-primary bg-primary/5" : "border-ink/20",
        props.disabled === true && "cursor-not-allowed opacity-50",
      )}
    >
      <input
        id={id}
        type="radio"
        name={props.name}
        className={cx("mt-1 size-5", FOCUS_RING)}
        checked={props.checked}
        disabled={props.disabled}
        onChange={props.onChoose}
      />
      <span className="font-semibold">
        {props.label}
        <span className="block font-normal text-ink/80">{props.explain}</span>
      </span>
    </label>
  );
}

export function WhoStep(props: {
  who: Who;
  current: string | undefined;
  onChange: (who: Who) => void;
}): ReactNode {
  const email = props.who.kind === "email" ? props.who.email : "";
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 font-semibold">Who is it for?</legend>
      <Choice
        name="who"
        checked={props.who.kind === "email"}
        label="Someone by email"
        explain="Only they can open it, signed in with this email."
        onChoose={() => {
          props.onChange({ kind: "email", email });
        }}
      />
      {props.who.kind === "email" ? (
        <TextField
          label="Their email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => {
            props.onChange({ kind: "email", email: event.target.value });
          }}
        />
      ) : null}
      <Choice
        name="who"
        checked={props.who.kind === "anyone"}
        label="Anyone with the link"
        explain="Anyone you give the link to can read it."
        onChoose={() => {
          props.onChange({ kind: "anyone" });
        }}
      />
      {props.current === undefined ? null : (
        <p role="note" className="rounded-xl bg-amber-100 p-3 text-amber-900">
          {props.current} will no longer be able to open this letter.
        </p>
      )}
    </fieldset>
  );
}

export function HowStep(props: {
  mode: Mode;
  anyone: boolean;
  onChange: (mode: Mode) => void;
}): ReactNode {
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 font-semibold">How should it open?</legend>
      {MODES.map((option) => (
        <Choice
          key={option.mode}
          name="how"
          checked={props.mode === option.mode}
          disabled={option.mode === "SECRET_CODE" && props.anyone}
          label={option.label}
          explain={
            option.mode === "SECRET_CODE" && props.anyone
              ? "A secret code needs a recipient's email."
              : option.explain
          }
          onChoose={() => {
            props.onChange(option.mode);
          }}
        />
      ))}
    </fieldset>
  );
}

export function WhenStep(props: {
  when: When;
  timeZone: string;
  error?: string;
  onChange: (when: When) => void;
}): ReactNode {
  const at = props.when.kind === "later" ? props.when.at : "";
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 font-semibold">When should it send?</legend>
      <Choice
        name="when"
        checked={props.when.kind === "now"}
        label="Now"
        explain="It sends as soon as you confirm."
        onChoose={() => {
          props.onChange({ kind: "now" });
        }}
      />
      <Choice
        name="when"
        checked={props.when.kind === "later"}
        label="Later"
        explain={`On a date and time in your time zone (${props.timeZone}).`}
        onChoose={() => {
          props.onChange({ kind: "later", at });
        }}
      />
      {props.when.kind === "later" ? (
        <TextField
          label="Send at"
          type="datetime-local"
          value={at}
          {...(props.error === undefined ? {} : { error: props.error })}
          onChange={(event) => {
            props.onChange({ kind: "later", at: event.target.value });
          }}
        />
      ) : null}
    </fieldset>
  );
}

export function ConfirmStep(props: {
  summary: string;
  canNotify: boolean;
  notify: boolean;
  onNotify: (notify: boolean) => void;
}): ReactNode {
  return (
    <div className="flex flex-col gap-3">
      <p>{props.summary}</p>
      <Checkbox
        label="Notify them by email"
        checked={props.notify && props.canNotify}
        disabled={!props.canNotify}
        onChange={(event) => {
          props.onNotify(event.target.checked);
        }}
      />
    </div>
  );
}
