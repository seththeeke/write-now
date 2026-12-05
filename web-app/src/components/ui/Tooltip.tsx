import { useId, useState, type KeyboardEvent, type ReactElement, type ReactNode } from "react";

/** Props the trigger spreads, so the tooltip opens on hover and focus and closes on Escape. */
export interface TooltipTriggerProps {
  "aria-describedby": string;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  onFocus: () => void;
  onBlur: () => void;
  onKeyDown: (event: KeyboardEvent) => void;
}

export interface TooltipProps {
  text: string;
  children: (trigger: TooltipTriggerProps) => ReactElement;
}

/** A short description shown on hover and on keyboard focus of its trigger. */
export function Tooltip({ text, children }: TooltipProps): ReactNode {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const show = (): void => {
    setVisible(true);
  };
  const hide = (): void => {
    setVisible(false);
  };
  return (
    <span className="relative inline-flex">
      {children({
        "aria-describedby": id,
        onMouseEnter: show,
        onMouseLeave: hide,
        onFocus: show,
        onBlur: hide,
        onKeyDown: (event) => {
          if (event.key === "Escape") hide();
        },
      })}
      <span
        id={id}
        role="tooltip"
        hidden={!visible}
        className="absolute top-full left-1/2 z-30 mt-2 -translate-x-1/2 rounded-full bg-ink px-3 py-1 text-xs font-medium whitespace-nowrap text-white shadow-soft"
      >
        {text}
      </span>
    </span>
  );
}
