import { useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cx } from "./classes";
import { CloseIcon } from "./icons";
import { IconButton } from "./IconButton";
import { useFocusTrap } from "./useFocusTrap";

export interface DialogProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Actions, usually buttons, shown at the bottom. */
  footer?: ReactNode;
  /** `center` is a dialog; `side` slides from the right, and from the bottom on small screens. */
  placement?: "center" | "side";
}

const PANELS = {
  center: "dialog-pop m-auto w-full max-w-lg rounded-panel",
  side: "sheet-in mt-auto w-full rounded-t-panel sm:mt-0 sm:ml-auto sm:h-full sm:max-w-md sm:rounded-l-panel sm:rounded-r-none",
};

/** A modal surface with a title, focus kept inside, Escape and backdrop to close. */
export function Dialog({
  open,
  title,
  onClose,
  children,
  footer,
  placement = "center",
}: DialogProps): ReactNode {
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  useFocusTrap(panel, open, onClose);
  if (!open) return null;
  /* The dialog renders at the end of the page, above every stacking context of the panel that opened it. */
  return createPortal(
    <div className="backdrop-in fixed inset-0 z-[60] flex bg-ink/40 p-0 backdrop-blur-sm sm:p-4">
      <button
        type="button"
        aria-label="Close"
        tabIndex={-1}
        className="absolute inset-0 cursor-default"
        onClick={onClose}
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cx(
          "relative flex max-h-full flex-col bg-white p-7 shadow-float",
          PANELS[placement],
        )}
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id={titleId} className="text-2xl font-semibold">
            {title}
          </h2>
          <IconButton label="Close" icon={<CloseIcon />} onClick={onClose} />
        </div>
        <div className="mt-4 overflow-y-auto">{children}</div>
        {footer === undefined ? null : (
          <div className="mt-6 flex flex-wrap justify-end gap-3">{footer}</div>
        )}
      </div>
    </div>,
    document.body,
  );
}
