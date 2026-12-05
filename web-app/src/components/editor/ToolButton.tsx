import type { ReactNode } from "react";
import { cx, FOCUS_RING, TARGET } from "../ui/classes";

export const INK_NAMES: Readonly<Record<string, string>> = {
  INK_BLACK: "Black",
  INK_BLUE: "Blue",
  INK_NAVY: "Navy",
  INK_RED: "Red",
  INK_GREEN: "Green",
  INK_BROWN: "Brown",
  INK_PURPLE: "Purple",
  INK_GRAY: "Gray",
};

export function ToolButton(props: {
  label: string;
  glyph: ReactNode;
  pressed?: boolean;
  disabled?: boolean;
  onClick: () => void;
}): ReactNode {
  return (
    <button
      type="button"
      aria-label={props.label}
      title={props.label}
      {...(props.pressed === undefined ? {} : { "aria-pressed": props.pressed })}
      disabled={props.disabled}
      onClick={props.onClick}
      className={cx(
        "rounded-lg px-2 text-base disabled:opacity-40",
        TARGET,
        FOCUS_RING,
        props.pressed === true ? "bg-primary text-white" : "hover:bg-ink/10",
      )}
    >
      {props.glyph}
    </button>
  );
}

export const SELECT = cx("rounded-lg border border-ink/20 bg-white px-2", TARGET, FOCUS_RING);
